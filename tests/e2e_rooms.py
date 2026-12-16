"""교실 단위 탈출 + 학생별 문제 배정 E2E (가짜 AI: server/.dev.vars 에 AI_PROVIDER=mock)
    cd server && npm run db:local && npm run dev:local        # 서버 (빈 D1 로 시작)
    python -m http.server 8765 -d app                         # 게임 (또는 node tools/seal.mjs 후 -d dist)
    python tests/e2e_rooms.py
확인하는 것
  1) 관리자 API 로 교실마다 포스터를 올리고(반·분류 지정) 게임에 올림
  2) 학생 접속 → 문제가 totalQuestions(또는 은행 크기)만큼, 교실마다 고르게(차이 1 이하) 배정됨
  3) 교실 화면: 포스터가 분류별로 나뉘어 보이고, 다 보기 전에는 문제가 잠겨 있음
  4) 포스터를 다 보면 문제가 열리고, 다 풀어 자물쇠를 열면 그 교실 탈출
  5) 협동 미션 3개가 필수: 교실을 다 탈출해도 협동 3개 전에는 최종 탈출이 아님 (finalRooms=1 로 줄여서 시험)
  6) 학생에게 가는 /api/content 에는 정답·코드가 글자 그대로 없음 (관리자 PIN 이 있을 때만 그대로)
"""
import asyncio, base64, io, json, os, sys, urllib.request, urllib.error
from PIL import Image
from playwright.async_api import async_playwright

BASE = os.environ.get("BASE_URL", "http://localhost:8765")
SRV = os.environ.get("SERVER_URL", "http://localhost:8787")
PIN = os.environ.get("ADMIN_PIN", "2026")
CHROME = os.environ.get("CHROME") or ("/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None)
COLOR_NAMES = {"red": "빨강", "orange": "주황", "yellow": "노랑", "green": "초록", "blue": "파랑", "purple": "보라"}
fails = []
def ok(c, m):
    print(("✓ " if c else "✗ ") + m)
    if not c: fails.append(m)

def call(method, path, body=None, pin=True):
    h = {"Content-Type": "application/json"}
    if pin: h["X-Pin"] = PIN
    req = urllib.request.Request(SRV + path, method=method, data=json.dumps(body).encode() if body is not None else None, headers=h)
    try:
        with urllib.request.urlopen(req) as r: return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"{}")

def jpg(w, h, color):
    b = io.BytesIO(); Image.new("RGB", (w, h), color).save(b, "JPEG", quality=70); return base64.b64encode(b.getvalue()).decode()

def rooms_of_game():
    import subprocess
    q = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "questions.js")
    g = subprocess.run(["node", "-e", "global.window={};eval(require('fs').readFileSync(process.argv[1],'utf8'));process.stdout.write(JSON.stringify({rooms:window.GAME.rooms,total:window.GAME.totalQuestions}))", q], capture_output=True, text=True, check=True).stdout
    return json.loads(g)

def init_script(server):
    return "Object.defineProperty(window,'GAME',{configurable:true,get(){return this.__g},set(v){v.serverUrl=%s;v.surpriseAt=[];v.finalRooms=1;this.__g=v}});" % json.dumps(server)

async def answer(pg, key, q):
    t = q["type"]
    if t in ("choice", "ox"):
        await pg.click(f'[data-key="{key}"][data-opt][data-v="{q["answer"][0]}"]')
    elif t == "order":
        for it in q["items"]:
            await pg.click(f'[data-key="{key}"][data-ord][data-v="{it}"]'); await pg.wait_for_timeout(40)
    else:
        await pg.fill(f'[data-key="{key}"][data-in]', q["answer"][0]); await pg.click(f'[data-key="{key}"][data-check]')

async def main():
    meta = rooms_of_game(); rooms = meta["rooms"]; cats = ["club", "contest", "class", "personal"]
    # 1) 교실마다 포스터 1~2장 (교실 번호가 홀수면 2장)
    made = 0
    for i, r in enumerate(rooms):
        for k in range(1 + (i % 2)):
            st, p = call("POST", "/api/admin/posters", {"zone": r["area"], "room": r["id"], "category": cats[(i + k) % 4], "file": f"{r['id']}-{k}.jpg",
                                                         "image": jpg(800, 1100, (240, 240, 230)), "view": jpg(700, 990, (240, 240, 230)), "thumb": jpg(300, 420, (240, 240, 230))})
            if st != 200: ok(False, f"포스터 올리기 {r['id']} {st} {p}"); continue
            st, p2 = call("PUT", f"/api/admin/posters/{p['id']}", {"status": "published", "title": f"{r['name']} 포스터 {k+1}", "code": f"코드{i}{k}"})
            made += st == 200
    ok(made == sum(1 + (i % 2) for i in range(len(rooms))), f"교실 {len(rooms)}곳에 포스터 {made}장 올림 (반·분류 지정)")
    st, pub = call("GET", "/api/content", pin=False)
    st, plain = call("GET", "/api/content")
    txt = json.dumps(pub, ensure_ascii=False)
    sealed = lambda v: isinstance(v, str) and v.startswith("~")
    allq = [q for ps in pub["zones"].values() for p in ps for q in p["quizzes"]]
    ok(pub.get("plain") is False and "코드00" not in txt and all(sealed(p["code"]) for ps in pub["zones"].values() for p in ps)
       and all(all(map(sealed, q.get("answer", []))) and (q["type"] != "order" or sealed(q.get("ordH"))) for q in allq), "학생용 내용에는 정답·코드가 가려져 있음")
    ok(plain.get("plain") is True and "코드00" in json.dumps(plain, ensure_ascii=False), "관리자 PIN 이 있으면 그대로 받음 (인쇄용)")
    ok(all(p.get("room") and p.get("category") for ps in pub["zones"].values() for p in ps), "포스터마다 반·분류가 들어 있음")
    src = {f"p{p['id']}:{i}": q for ps in plain["zones"].values() for p in ps for i, q in enumerate(p["quizzes"])}

    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        await ctx.add_init_script(init_script(SRV))
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE + "/index.html"); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.fill("#sid", "10405"); await pg.fill("#nm", "배정시험"); await pg.click("#seg button[data-g=A]"); await pg.click("#go"); await pg.click("#ok")
        await pg.wait_for_timeout(1500)
        info = await pg.evaluate("() => GAME.zones.map(z => ({ id: z.id, pick: z.pick, bank: z.pool.length, ev: !!z.event, n: __game.zoneSetup(z).n }))")
        bank = sum(x["bank"] for x in info); total = sum(x["pick"] for x in info); want = min(meta["total"] or 100, bank)
        ok(total == want, f"배정된 문제 {total}개 = min(설정 {meta['total']}, 은행 {bank})")
        free = [x["pick"] for x in info if x["pick"] < x["bank"]]
        ok(len(info) == len(rooms) and (not free or max(free) - min(x["pick"] for x in info) <= 1), f"교실 {len(info)}곳에 고르게 나눔 (교실당 {min(x['pick'] for x in info)}~{max(x['pick'] for x in info)}개)")
        evs = [x["id"] for x in info if x["ev"]]
        ok(len(evs) == 3 and set(evs) == {"2-5", "프로젝트 2실", "프로젝트 1실"}, f"협동 미션은 정해진 스테이션 3곳에 꼭 배정 ({evs})")
        ok(await pg.evaluate("document.querySelectorAll('.coophome .rc').length") == 3, "홈에 내 협동 미션 3곳 표시")
        # 지도에서 교실을 누르면 포스터만 (문제·탈출문 없음)
        await pg.evaluate("document.querySelector('#mapinner rect.zr:not(.empty)').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("__game.view.name") == "exhibit" and await pg.locator(".guide .gp").count() > 0 and await pg.locator(".qs, [data-act=door]").count() == 0, "지도에서 교실 누르면 포스터만 보임")
        await pg.click("[data-act=home]"); await pg.wait_for_timeout(400)
        ok(all(x["n"] == x["pick"] for x in info), "협동 미션은 자물쇠 단서와 따로 (보너스)")
        await pg.screenshot(path="/tmp/rooms-home.png", full_page=True)

        # 3) 포스터 2장 있는 교실 (홀수 번째) — 이벤트 없는 곳
        target = next(x for i, x in enumerate(info) if rooms[[r["id"] for r in rooms].index(x["id"])] and [r["id"] for r in rooms].index(x["id"]) % 2 == 1 and not x["ev"])
        rid = target["id"]
        await pg.click(f".rc[data-zone='{rid}']"); await pg.wait_for_timeout(900)
        ncat = await pg.evaluate("document.querySelectorAll('.gcat').length")
        ok(ncat == 2, f"{rid}: 포스터가 분류별로 나뉘어 보임 ({ncat}개 분류)")
        ok(await pg.evaluate("!!document.querySelector('.q.gate') && !document.querySelector('[data-in],[data-opt],[data-ord]')"), "포스터를 다 보기 전에는 문제가 잠겨 있음")
        await pg.screenshot(path="/tmp/rooms-room-locked.png", full_page=True)
        n = await pg.evaluate("document.querySelectorAll('.guide .gp').length")
        for i in range(n):
            await pg.click(f".guide .gp >> nth={i}"); await pg.wait_for_timeout(300)
            await pg.click("#ov [data-close]"); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("!document.querySelector('.q.gate')"), "포스터를 다 보면 문제가 열림")
        await pg.screenshot(path="/tmp/rooms-room-open.png", full_page=True)
        su = await pg.evaluate(f"""() => {{ const z = __game.zoneById({json.dumps(rid)}), su = __game.zoneSetup(z);
          return {{ type: su.type, code: su.code, items: su.items.map(it => it.kind === 'q' ? z.pool[it.i].src : 'ev') }}; }}""")
        ok(len(su["items"]) == target["pick"], f"{rid}: 내 문제 {len(su['items'])}개")
        for k, s in enumerate(su["items"]):
            if await pg.is_visible(".alarm"): await pg.click("#alt"); await pg.wait_for_timeout(150)
            await answer(pg, f"z|{rid}|{k}", src[s]); await pg.wait_for_timeout(150)
        if await pg.is_visible(".alarm"): await pg.click("#alt"); await pg.wait_for_timeout(150)
        await pg.click("[data-act=door]"); await pg.wait_for_timeout(250)
        if su["type"] == "dial":
            for i, c in enumerate(su["code"]):
                for _ in range(int(c)): await pg.click(f'[data-up="{i}"]')
            await pg.click("#dopen")
        else:
            for c in su["code"]:
                label = COLOR_NAMES.get(c, c) if su["type"] == "color" else c
                await pg.evaluate("""(c) => { const b = [...document.querySelectorAll('[data-kk]')].find(b => !b.disabled && (b.getAttribute('aria-label') === c || b.textContent.trim() === c)); b.click(); }""", label)
                await pg.wait_for_timeout(50)
        await pg.wait_for_timeout(400)
        ok(await pg.is_visible(".win"), f"{rid} 자물쇠 열고 탈출")
        await pg.screenshot(path="/tmp/rooms-win.png")
        if await pg.is_visible(".win"): await pg.click("#wn"); await pg.wait_for_timeout(300)
        ok(await pg.evaluate(f"__game.zoneDone({json.dumps(rid)})"), "탈출 기록됨")
        ok(await pg.evaluate("!__game.S.allAt"), "협동 미션 전에는 최종 탈출 아님")
        # 숨은 코드 (가려진 코드로도 맞게 인식)
        code = next(p["code"] for ps in plain["zones"].values() for p in ps if p["room"] == rid)
        await pg.click("#fab"); await pg.wait_for_timeout(200); await pg.fill("#cin", code); await pg.click("#cok"); await pg.wait_for_timeout(300)
        ok("점" in (await pg.inner_text("#cres")), f"서버 포스터 숨은 코드 {code} 입력 → 점수")
        # 협동 스테이션: 서버 없이 조각을 이어 붙인 답으로도 성공 (QR 교환 모드)
        if await pg.is_visible("#ov"): await pg.click("#ov [data-close] >> nth=-1"); await pg.wait_for_timeout(300)
        await pg.screenshot(path="/tmp/rooms-beforehome.png")
        await pg.reload(); await pg.wait_for_timeout(1200)
        if await pg.is_visible(".alarm"): await pg.click("#alt"); await pg.wait_for_timeout(200)
        ok("협동 미션 3개" in await pg.inner_text("#app"), "홈에 '협동 미션을 마치면 최종 탈출' 안내")
        for n in range(3):
            if await pg.is_visible(".alarm"): await pg.click("#alt"); await pg.wait_for_timeout(200)
            await pg.click(f".coophome .rc >> nth={n}"); await pg.wait_for_timeout(700)
            zid = await pg.evaluate("__game.view.id")
            pieces = await pg.evaluate("__game.zoneById(__game.view.id).event.pieces.join('')")
            before = await pg.evaluate("__game.total()")
            ok(await pg.is_visible("#qev"), f"{zid}: 협동 카드가 보임 (포스터를 보기 전에도)")
            if await pg.is_visible(".alarm"): await pg.click("#alt"); await pg.wait_for_timeout(200)
            await pg.click("#qev details.offline summary"); await pg.fill(f'#qev [data-in]', pieces); await pg.click('#qev [data-check]'); await pg.wait_for_timeout(600)
            ok(await pg.evaluate("__game.total()") > before, f"협동 {n+1} 성공 → 점수")
            fin = await pg.evaluate("!!__game.S.allAt")
            ok(fin == (n == 2), f"협동 {n+1}개 뒤 최종 탈출 {'됨' if n == 2 else '아직'}")
            await pg.evaluate("document.querySelectorAll('.full').forEach(e => e.remove())")
            await pg.evaluate("__game.go('home')"); await pg.wait_for_timeout(400)
        await pg.screenshot(path="/tmp/rooms-coop.png")
        ok(not errs, f"페이지 오류 없음 {errs}")
        await b.close()
    print("\n통과" if not fails else f"\n실패 {len(fails)}개"); sys.exit(1 if fails else 0)

asyncio.run(main())

"""협동 미션 E2E 테스트 — 진짜 카메라 경로까지 확인합니다.

    python -m http.server 8765 -d app                 # 다른 터미널
    cd server && npm run db:local && npm run dev      # 다른 터미널 (게임 서버, 8787)
    python tests/e2e_coop.py

확인하는 것
 1) A가 '내 QR 보여 주기'로 방을 엶 → B가 '친구 QR 찍기'(가짜 카메라에 A의 QR 화면을 비춤)로 들어옴
    → 서로 다른 단서 → 오답 공유 → 정답 → 둘 다 단서 획득·협동 점수·서명 기록이 서버에 저장
 2) 4인 파티 방에 휴대폰 기본 카메라로 찍은 것처럼 링크로 들어옴(입장 전) → 입장 후 자동 합류 → 2명으로 시작
 3) QR 교환 모드(서버 없음): 서로의 QR을 찍으면 조각이 모여 풀림
스크린샷은 tests/shots/c-*.png
"""
import asyncio, json, os, re, subprocess, sys, tempfile, urllib.request
from playwright.async_api import async_playwright

BASE = os.environ.get("BASE_URL", "http://localhost:8765")
SRV = os.environ.get("SERVER_URL", "http://localhost:8787")
PIN = os.environ.get("ADMIN_PIN", "2026")
CHROME = os.environ.get("CHROME") or ("/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get("SHOTS", os.path.join(ROOT, "tests", "shots")); os.makedirs(SHOTS, exist_ok=True)
COOP = open(os.path.join(ROOT, "server", "src", "coop.js"), encoding="utf-8").read()
def answers(zone):
    block = COOP.split(f"  {zone}: {{", 1)[1].split("\n  },", 1)[0]
    return re.findall(r'answer: \["([^"]+)"', block)

PHONE = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
fails = []
def ok(c, m):
    print(("✓ " if c else "✗ ") + m)
    if not c: fails.append(m)

def init_script(server):
    # questions.js 가 GAME 을 만들 때 serverUrl 을 끼워 넣음 (파일은 그대로)
    return "Object.defineProperty(window,'GAME',{configurable:true,get(){return this.__g},set(v){v.serverUrl=%s;delete v.rooms;this.__g=v}});" % json.dumps(server)

async def launch(p, cam=None):
    args = ["--use-fake-ui-for-media-stream"]
    if cam: args += ["--use-fake-device-for-media-stream", f"--use-file-for-fake-video-capture={cam}"]
    return await p.chromium.launch(executable_path=CHROME, args=args)

async def page(b, server=SRV):
    ctx = await b.new_context(**PHONE, permissions=["camera"])
    await ctx.add_init_script(init_script(server))
    pg = await ctx.new_page(); pg._errs = []
    pg.on("pageerror", lambda e: pg._errs.append(str(e)))
    await pg.goto(BASE + "/index.html"); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(300)
    return pg

async def login(pg, sid, name, g="A"):
    await pg.fill("#sid", sid); await pg.fill("#nm", name); await pg.click(f"#seg button[data-g={g}]"); await pg.click("#go"); await pg.click("#ok"); await pg.wait_for_timeout(300)

async def enter(pg, zone):
    await pg.click(f".zc[data-zone={zone}]"); await pg.wait_for_timeout(250)

def mjpeg_of(png, out):
    # 크롬 가짜 카메라용: QR 화면 사진을 640x480 Y4M 동영상으로
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-i", png, "-t", "2", "-r", "10",
                    "-vf", "scale=360:360,pad=640:480:(ow-iw)/2:(oh-ih)/2:color=white", "-pix_fmt", "yuv420p", "-f", "yuv4mpegpipe", out], check=True)

async def solve_room(pg, zone):
    for i, a in enumerate(answers(zone)):
        await pg.fill("#rin", a); await pg.click('[data-rx="ans"]')
        for _ in range(30):
            await pg.wait_for_timeout(200)
            if await pg.is_visible(".coopwin"): return True
            if "아니에요" in (await pg.text_content("#rmsg") or ""): break
        if i == 0: await pg.wait_for_timeout(8300)
    return await pg.is_visible(".coopwin")

async def main():
    async with async_playwright() as p:
        b1 = await launch(p)
        A = await page(b1); await login(A, "20101", "가람"); await enter(A, "g2")
        await A.screenshot(path=f"{SHOTS}/c-zone-team.png", full_page=True)
        await A.click('[data-act="coophost"]')
        await A.wait_for_selector(".qrbox svg"); await A.wait_for_timeout(300)
        code = (await A.text_content(".roomcode b")).strip()
        ok(re.fullmatch(r"[2-9A-Z]{4}", code) is not None, f"A: 방 열림, QR 표시 (방 코드 {code})")
        await A.screenshot(path=f"{SHOTS}/c-lobby.png")
        tmp = tempfile.mkdtemp(); qrpng = os.path.join(tmp, "qr.png"); cam = os.path.join(tmp, "qr.y4m")
        await (await A.query_selector(".qrbox")).screenshot(path=qrpng); mjpeg_of(qrpng, cam)

        # B: 가짜 카메라로 A의 QR을 찍음
        b2 = await launch(p, cam)
        B = await page(b2); await login(B, "20202", "나래"); await enter(B, "g2")
        await B.click('[data-act="coopscan"]')
        try:
            await B.wait_for_selector("#roomv .clueset", timeout=15000)
        except Exception:
            await B.screenshot(path=f"{SHOTS}/c-scan-fail.png")
            print("scan:", await B.evaluate("(()=>{const v=document.querySelector('video'),m=document.querySelector('#scanmsg');return [v&&v.videoWidth,v&&v.videoHeight,typeof jsQR,m&&m.textContent,document.querySelector('#roomv')&&document.querySelector('#roomv').innerText.slice(0,200)]})()"))
            raise
        ok(True, "B: 카메라로 QR을 읽고 같은 방에 들어가 시작됨")
        await A.wait_for_selector("#roomv .clueset", timeout=5000)
        ca = await A.text_content(".clueset"); cb = await B.text_content(".clueset")
        ok(ca != cb and len(ca) > 10 and len(cb) > 10, "A와 B의 단서가 서로 다름")
        await A.screenshot(path=f"{SHOTS}/c-play-A.png"); await B.screenshot(path=f"{SHOTS}/c-play-B.png")
        await B.fill("#rin", "0000"); await B.click('[data-rx="ans"]'); await A.wait_for_timeout(600)
        ok("나래" in (await A.text_content("#rmsg") or ""), "B의 오답이 A 화면에도 보임")
        await A.wait_for_timeout(8300)
        ok(await solve_room(A, "g2"), "정답 → A 협동 성공 화면")
        await B.wait_for_selector(".coopwin", timeout=5000); ok(True, "B도 동시에 협동 성공")
        await A.screenshot(path=f"{SHOTS}/c-win.png")
        await A.wait_for_timeout(1200); await A.screenshot(path=f"{SHOTS}/c-win-open.png")
        for pg, sid in ((A, "20101"), (B, "20202")):
            await pg.click("#cw"); await pg.wait_for_timeout(300)
            st = await pg.evaluate("""() => { const g=__game, z=g.zoneById('g2'), su=g.zoneSetup(z), k=su.items.findIndex(i=>i.kind==='ev'); return { solved: !!g.S.zones.g2.solved[k], coop: g.S.pts['coop:g2'] }; }""")
            ok(st["solved"] and st["coop"] == 20, f"{sid}: 팀 미션 단서 획득 + 협동 20점")
        await A.screenshot(path=f"{SHOTS}/c-zone-after.png", full_page=True)
        await A.wait_for_timeout(1500)
        req = urllib.request.Request(f"{SRV}/api/admin/summary", headers={"X-Pin": PIN})
        summ = json.loads(urllib.request.urlopen(req).read())
        coop_rows = [r for r in summ["recent"] if r["type"] == "coop" and r["sid"] in ("20101", "20202")]
        ok(len(coop_rows) >= 2, f"서버 기록에 협동 성공 2건 저장 (총 {summ['n']}건)")

        # 2) 4인 파티: 링크로 들어옴(입장 전) → 입장 후 자동 합류
        await A.click('[data-act="home"]'); await enter(A, "club"); await A.click('[data-act="coophost"]')
        await A.wait_for_selector(".qrbox svg"); code2 = (await A.text_content(".roomcode b")).strip()
        link = await A.evaluate(f"__game.teamLink(__game.zoneById('club'), '{code2}')")
        ctxE = await b1.new_context(**PHONE); await ctxE.add_init_script(init_script(SRV)); E = await ctxE.new_page()
        await E.goto(link); await E.wait_for_timeout(500)
        await login(E, "10303", "다온", "B")
        await E.wait_for_selector("#roomv .seats", timeout=8000)
        await A.wait_for_function("document.querySelectorAll('#roomv .seat.on').length >= 2", timeout=5000)
        ok(True, "링크(휴대폰 기본 카메라)로 들어와 입장 후 자동 합류")
        await A.screenshot(path=f"{SHOTS}/c-lobby-4.png")
        await A.click('[data-rx="start"]'); await E.wait_for_selector("#roomv .clueset", timeout=5000)
        n = await E.evaluate("document.querySelectorAll('.cluecard').length")
        ok(n == 2, "4인 미션을 2명이 시작 → 단서 2장씩")
        await E.screenshot(path=f"{SHOTS}/c-play-club.png")
        ok(await solve_room(E, "club"), "4인 미션 2명이 해결")

        # 3) QR 교환 모드 (서버 없음)
        ctxC = await b1.new_context(**PHONE); await ctxC.add_init_script(init_script("")); C = await ctxC.new_page()
        await C.goto(BASE + "/index.html"); await C.evaluate("localStorage.clear()"); await C.reload(); await login(C, "30101", "라온"); await enter(C, "contest")
        ctxD = await b1.new_context(**PHONE); await ctxD.add_init_script(init_script("")); D = await ctxD.new_page()
        # 조각 번호가 C와 다른 학번 찾기
        pc = await C.evaluate("__game.zoneSetup(__game.zoneById('contest')).piece")
        await D.goto(BASE + "/index.html"); await D.evaluate("localStorage.clear()"); await D.reload()
        sid = None
        for cand in range(30102, 30160):
            await D.evaluate(f"localStorage.setItem('dsescape-v3', JSON.stringify({{player:{{sid:'{cand}',name:'t',group:'A',startedAt:1}},zones:{{}},pts:{{}},outbox:[]}}))"); await D.reload()
            if await D.evaluate("__game.zoneSetup(__game.zoneById('contest')).piece") != pc: sid = cand; break
        await D.evaluate("localStorage.clear()"); await D.reload(); await login(D, str(sid), "마루"); await enter(D, "contest")
        await C.click('[data-act="coopswap"]'); await C.wait_for_selector(".qrbox svg")
        await C.screenshot(path=f"{SHOTS}/c-swap.png")
        linkC = await C.evaluate("__game.teamLink(__game.zoneById('contest'), null)")
        linkD = await D.evaluate("__game.teamLink(__game.zoneById('contest'), null)")
        await D.evaluate(f"__game.joinFrom(__game.parseTeam({json.dumps(linkC)}))")   # D가 C의 QR을 찍음 (스캐너가 부르는 것과 같은 함수)
        await D.wait_for_selector(".coopwin", timeout=3000); ok(True, "QR 교환: D가 C의 조각을 받아 2/2 → 성공")
        await C.evaluate("document.querySelectorAll('.mg').forEach(x=>x.remove())")
        await C.evaluate(f"__game.joinFrom(__game.parseTeam({json.dumps(linkD)}))")
        await C.wait_for_selector(".coopwin", timeout=3000); ok(True, "QR 교환: C도 D의 조각을 받아 성공 (인터넷 없이)")
        bad = await C.evaluate("__game.parseTeam(location.origin + '/index.html#team&z=contest&p=0&v=AAAA')")
        ok(bad["piece"] is None, "조작한 조각 QR은 무시")

        errs = A._errs + B._errs
        ok(not errs, "페이지 오류 없음" + (f": {errs[:3]}" if errs else ""))
        await b1.close(); await b2.close()
    print("\n" + ("모두 통과" if not fails else f"{len(fails)}개 실패"))
    sys.exit(1 if fails else 0)

asyncio.run(main())

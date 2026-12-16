"""포스터 → 안내·퀴즈 자동 채우기 E2E (가짜 AI: server/.dev.vars 에 AI_PROVIDER=mock)

    python -m http.server 8765 -d app
    cd server && npm run db:local && npm run dev:local
    python tests/e2e_posters.py

확인하는 것
 1) 관리자 화면에서 사진(PNG)과 PDF 포스터를 올리면 AI 초안(제목·요약·퀴즈 5개)이 생김
 2) 고쳐서 ‘게임에 올리기’ → 학생 폰의 존 화면에 포스터 안내가 뜨고, 포스터 퀴즈가 문제로 나옴 ([예시] 문제는 빠짐)
 3) 학생이 이미 들어간 존은 나중에 포스터를 내려도 문제가 그대로 (단서 어긋남 방지)
 4) 숨은 코드가 게임 코드 입력·인쇄 페이지에 반영, questions.js 스티커 코드와 같으면 합쳐짐
 5) 잠금을 켜면 서버가 고치기를 거절함
"""
import asyncio, json, os, tempfile, urllib.request
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright

BASE = os.environ.get("BASE_URL", "http://localhost:8765")
SRV = os.environ.get("SERVER_URL", "http://localhost:8787")
PIN = os.environ.get("ADMIN_PIN", "2026")
CHROME = os.environ.get("CHROME") or ("/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "tests", "shots"); os.makedirs(SHOTS, exist_ok=True)
PHONE = dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
fails = []
def ok(c, m):
    print(("✓ " if c else "✗ ") + m)
    if not c: fails.append(m)

def call(method, path, body=None):
    req = urllib.request.Request(SRV + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"X-Pin": PIN, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req) as r: return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"{}")

# 예전 존 방식으로 돌림(교실 방식은 tests/e2e_rooms.py)
def init_script(server):
    return "Object.defineProperty(window,'GAME',{configurable:true,get(){return this.__g},set(v){v.serverUrl=%s;delete v.rooms;this.__g=v}});" % json.dumps(server)

def make_files(d):
    im = Image.new("RGB", (1200, 1700), "white"); dr = ImageDraw.Draw(im)
    dr.rectangle((60, 60, 1140, 300), fill=(0, 75, 61)); dr.rectangle((60, 360, 560, 900), outline="black", width=8)
    dr.ellipse((640, 380, 1100, 860), fill=(200, 220, 120)); dr.rectangle((60, 980, 1140, 1600), outline=(128, 127, 131), width=8)
    png = os.path.join(d, "1-3반 테라리움.png"); im.save(png)
    pdf = os.path.join(d, "1-5반 포스터.pdf"); im.rotate(90, expand=True).save(pdf)
    return png, pdf

async def game(b, sid, name):
    ctx = await b.new_context(**PHONE); await ctx.add_init_script(init_script(SRV))
    pg = await ctx.new_page(); pg._errs = []; pg.on("pageerror", lambda e: pg._errs.append(str(e)))
    await pg.goto(BASE + "/index.html"); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(800)
    await pg.fill("#sid", sid); await pg.fill("#nm", name); await pg.click("#seg button[data-g=A]"); await pg.click("#go"); await pg.click("#ok")
    await pg.wait_for_timeout(1200)
    return pg

async def see_posters(pg):
    n = await pg.eval_on_selector_all(".guide .gp", "e => e.length")
    for i in range(n):
        await pg.locator(".guide .gp").nth(i).click(); await pg.wait_for_timeout(300)
        await pg.click("#ov [data-close]"); await pg.wait_for_timeout(400)
    await pg.wait_for_timeout(300)

async def zone_qs(pg):
    return await pg.eval_on_selector_all(".q:not(.side):not(.ev) .tx", "els => els.map(e => e.textContent)")

async def main():
    # 깨끗한 상태로
    call("POST", "/api/admin/lock", {"locked": False})
    st, d = call("GET", "/api/admin/posters")
    for p in d.get("posters", []): call("DELETE", f"/api/admin/posters/{p['id']}")
    tmp = tempfile.mkdtemp(); png, pdf = make_files(tmp)

    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME)
        ctx = await b.new_context(viewport={"width": 1280, "height": 900}); await ctx.add_init_script(init_script(SRV))
        ad = await ctx.new_page(); ad._errs = []; ad.on("pageerror", lambda e: ad._errs.append(str(e)))
        await ad.goto(BASE + "/admin.html"); await ad.evaluate("sessionStorage.clear()"); await ad.reload()
        await ad.fill("#p", PIN); await ad.click("#go"); await ad.wait_for_timeout(800)
        await ad.click("[data-tab=posters]"); await ad.wait_for_timeout(600)
        await ad.click("[data-z=g1]"); await ad.wait_for_timeout(300)
        await ad.set_input_files("#file", [png, pdf])
        await ad.wait_for_function("document.querySelectorAll('.pc').length >= 2", timeout=30000)
        await ad.wait_for_timeout(800)
        cards = await ad.query_selector_all(".pc")
        ok(len(cards) == 2, "사진·PDF 포스터 2장 → 초안 카드 2개")
        n_q = await ad.eval_on_selector_all(".pc:first-child .qz", "e => e.length")
        ok(n_q == 5, f"AI 초안 퀴즈 5개 ({n_q})")
        await ad.screenshot(path=f"{SHOTS}/p-admin-draft.png", full_page=True)

        # 첫 포스터: 제목 고치고, 퀴즈 하나 빼고, 객관식 정답 바꾸고 올리기
        c1 = ".pc:nth-child(1)"
        await ad.fill(f"{c1} [name=title]", "1-3반 테라리움 이슬 관찰")
        await ad.click(f"{c1} .qz:nth-child(2) [data-a=delq]")
        await ad.wait_for_timeout(200)
        ok(await ad.eval_on_selector_all(f"{c1} .qz", "e => e.length") == 4, "퀴즈 빼기")
        await ad.click(f"{c1} [data-a=publish]"); await ad.wait_for_timeout(800)
        ok("게임에 올렸어요" in (await ad.inner_text(".pc:nth-child(1) [data-msg]")), "게임에 올리기 → 안내 문구")
        # 둘째 포스터: 빈 문제는 막힘, 그다음 숨은 코드를 questions.js 스티커 코드(지도71)로 바꾸고 올리기
        c2 = ".pc:nth-child(2)"
        await ad.fill(f"{c2} .qz:nth-child(1) [data-f=q]", "")
        await ad.click(f"{c2} [data-a=publish]"); await ad.wait_for_timeout(300)
        ok("문제가 비어 있어요" in await ad.inner_text(f"{c2} [data-msg]"), "빈 문제는 올리기 전에 막음")
        await ad.fill(f"{c2} .qz:nth-child(1) [data-f=q]", "이 탐구에서 비교한 테라리움은 몇 개일까요?")
        await ad.fill(f"{c2} [name=code]", "지도71")
        await ad.click(f"{c2} [data-a=publish]"); await ad.wait_for_timeout(800)
        ok("같은 포스터로 합쳐져요" in await ad.inner_text(".pc:nth-child(2)"), "스티커 코드가 같으면 합쳐진다고 안내")
        await ad.screenshot(path=f"{SHOTS}/p-admin-published.png", full_page=True)
        st, d = call("GET", "/api/admin/posters")
        pub = [x for x in d["posters"] if x["status"] == "published"]
        ok(len(pub) == 2 and pub[0]["title"] == "1-3반 테라리움 이슬 관찰", "서버에 2개 올라감, 고친 제목 저장")
        code1 = pub[0]["code"]

        # 학생 폰
        s1 = await game(b, "10301", "가나다")
        await s1.click(".zc[data-zone=g1]"); await s1.wait_for_timeout(500)
        gp = await s1.eval_on_selector_all(".guide .gp", "e => e.length")
        ok(gp == 2, f"존 화면에 포스터 안내 2개 ({gp})")
        ok(await s1.locator(".q.gate").count() == 1, "포스터를 보기 전에는 문제가 잠김")
        await see_posters(s1)
        ok(await s1.locator(".q.gate").count() == 0, "포스터를 모두 보면 문제가 열림")
        qs = await zone_qs(s1)
        ok(not any("[예시]" in q for q in qs), "[예시] 문제 빠짐")
        mock_q = ["몇 개일까요", "하루에 한 번", "○○", "몇 주", "탐구 순서"]
        ok(any(any(m in q for m in mock_q) for q in qs), f"포스터 퀴즈가 문제로 나옴 ({len(qs)}문제)")
        where = await s1.eval_on_selector_all(".wh", "e => e.map(x => x.textContent)")
        ok(any("1-3반 테라리움 이슬 관찰" in w or "[시험]" in w for w in where), "문제에 ‘어느 포스터’ 위치 표시")
        thumb_ok = await s1.evaluate("[...document.querySelectorAll('.guide img')].every(i => i.complete && i.naturalWidth > 0)")
        ok(thumb_ok, "포스터 미리보기 사진이 학생 폰에 뜸")
        await s1.screenshot(path=f"{SHOTS}/p-game-zone.png", full_page=True)
        await s1.click(".guide .gp >> nth=0"); await s1.wait_for_timeout(300)
        txt = await s1.inner_text("#ov")
        ok("1-3반 테라리움 이슬 관찰" in txt and "유리병" in txt, "포스터 안내 열기 (제목·요약)")
        await s1.screenshot(path=f"{SHOTS}/p-game-guide.png")
        await s1.click("#ov [data-close]")

        # 숨은 코드 (서버에서 받은 코드)
        await s1.click("#fab"); await s1.wait_for_timeout(200)
        await s1.fill("#ov input", code1); await s1.keyboard.press("Enter"); await s1.wait_for_timeout(500)
        ok("+10" in await s1.inner_text("body") or await s1.evaluate("Object.keys(JSON.parse(localStorage.getItem('dsescape-v3')).pts).some(k => k.startsWith('hid:'))"), "서버 포스터 숨은 코드 입력 → 점수")
        await s1.evaluate("document.getElementById('ov') && document.getElementById('ov').remove()")

        # 첫 포스터를 내려도, 이미 들어간 학생 문제는 그대로
        call("PUT", f"/api/admin/posters/{pub[0]['id']}", {"status": "draft"})
        await s1.reload(); await s1.wait_for_timeout(1500)
        await s1.click(".zc[data-zone=g1]"); await s1.wait_for_timeout(500)
        ok(await zone_qs(s1) == qs, "이미 들어간 존은 문제 고정")
        ok(await s1.eval_on_selector_all(".guide .gp", "e => e.length") == 2, "이미 들어간 존은 안내도 고정")
        s2 = await game(b, "10302", "라마바")
        await s2.click(".zc[data-zone=g1]"); await s2.wait_for_timeout(500)
        ok(await s2.eval_on_selector_all(".guide .gp", "e => e.length") == 1, "새 학생은 바뀐 내용(포스터 1개)")

        # 인쇄 페이지
        pr = await ctx.new_page(); await pr.goto(BASE + "/print.html"); await pr.fill("#pin", "2026"); await pr.click("#pinok"); await pr.wait_for_timeout(1200)
        body = await pr.inner_text("#out")
        ok(body.count("지도71") >= 1 and ("이 탐구에서 비교한 테라리움은 몇 개일까요?" in body), "인쇄 정답표에 포스터 퀴즈 포함")

        # 잠금
        call("POST", "/api/admin/lock", {"locked": True})
        st, _ = call("PUT", f"/api/admin/posters/{pub[1]['id']}", {"title": "x"})
        ok(st == 423, f"잠금 중 고치기 거절 ({st})")
        await ad.reload(); await ad.wait_for_timeout(1200)
        ok(await ad.is_disabled(".pc:nth-child(1) [name=title]") and await ad.is_disabled("#file"), "잠금 중 관리자 화면 입력 막힘")
        await ad.screenshot(path=f"{SHOTS}/p-admin-locked.png", full_page=True)
        call("POST", "/api/admin/lock", {"locked": False})

        errs = ad._errs + s1._errs + s2._errs
        ok(not errs, f"페이지 오류 없음 {errs[:3]}")
        await b.close()
    print(f"\n{'통과' if not fails else '실패 ' + str(len(fails)) + '개'}")
    raise SystemExit(1 if fails else 0)

asyncio.run(main())

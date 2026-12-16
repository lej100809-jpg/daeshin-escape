"""5개 존을 모두 풀고 존마다 다른 자물쇠(낱말·방향·색깔·기호·숫자 다이얼)를 실제 화면에서 여는 E2E 테스트.

휴대폰 / 아이패드 세로 / 아이패드 가로 세 크기에서 돌립니다.

    python -m http.server 8765 -d app     # 다른 터미널에서
    python tests/e2e_all_zones.py

필요: pip install playwright && playwright install chromium
"""
import asyncio, os, sys
from playwright.async_api import async_playwright

# 정답을 가린 배포판(dist)을 시험할 때: SEALED=1 이면 원본 app/questions.js 의 정답을 시험 쪽에서만 씀
import subprocess as _sp, json as _json, pathlib as _pl
PLAIN_JS = ""
# 이 시험은 예전 존 방식(존 5개)으로 돌림: 교실 목록(rooms)을 빼고 시작
ZONES_JS = "Object.defineProperty(window,'GAME',{configurable:true,get(){return this.__g},set(v){delete v.rooms;v.serverUrl=\"\";this.__g=v}});"
if os.environ.get("SEALED"):
    _q = _pl.Path(__file__).resolve().parent.parent / "app" / "questions.js"
    _g = _sp.run(["node", "-e", "global.window={};eval(require('fs').readFileSync(process.argv[1],'utf8'));process.stdout.write(JSON.stringify(window.GAME))", str(_q)], capture_output=True, text=True, check=True).stdout
    PLAIN_JS = "window.__PLAIN = " + _g + ";"

BASE = os.environ.get("BASE_URL", "http://localhost:8765")
SHOTS = os.environ.get("SHOTS", os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots"))
VIEWPORTS = [("phone", 390, 844), ("ipad", 820, 1180), ("ipadL", 1180, 820)]
COLOR_NAMES = {"red": "빨강", "orange": "주황", "yellow": "노랑", "green": "초록", "blue": "파랑", "purple": "보라"}

async def dismiss_alarm(pg):
    if await pg.is_visible(".alarm"):
        await pg.click("#alt"); await pg.wait_for_timeout(150)

async def answer(pg, key, q):
    t = q["type"]
    if t in ("choice", "ox"):
        await pg.click(f'[data-key="{key}"][data-opt][data-v="{q["answer"][0]}"]')
    elif t == "order":
        for it in q["items"]:
            await pg.click(f'[data-key="{key}"][data-ord][data-v="{it}"]'); await pg.wait_for_timeout(40)
    else:
        await pg.fill(f'[data-key="{key}"][data-in]', q["answer"][0]); await pg.click(f'[data-key="{key}"][data-check]')

async def solve_zone(pg, zid, shot):
    await dismiss_alarm(pg)
    await pg.evaluate(f"document.querySelector('.zc[data-zone={zid}]').click()"); await pg.wait_for_timeout(250)
    info = await pg.evaluate(f"""() => {{ const g = __game, z = g.zoneById('{zid}'), su = g.zoneSetup(z);
      return {{ type: su.type, code: su.code,
        items: su.items.map(it => it.kind === 'ev' ? {{ type: 'ev', answer: [z.event.pieces.join('')] }} : (window.__PLAIN||GAME).zones.find(x=>x.id===z.id).pool[it.i]) }}; }}""")
    for k, q in enumerate(info["items"]):
        await dismiss_alarm(pg)
        if q["type"] == "ev":
            await pg.fill(f'[data-key="z|{zid}|{k}"][data-in]', q["answer"][0]); await pg.click(f'[data-key="z|{zid}|{k}"][data-check]')
        else:
            await answer(pg, f"z|{zid}|{k}", q)
        await pg.wait_for_timeout(120)
    await dismiss_alarm(pg)
    if shot: await pg.screenshot(path=shot + "-zone.png", full_page=True)
    await pg.click("[data-act=door]"); await pg.wait_for_timeout(200)
    if shot: await pg.screenshot(path=shot + "-door.png")
    if info["type"] == "dial":
        for i, c in enumerate(info["code"]):
            for _ in range(int(c)): await pg.click(f'[data-up="{i}"]')
        await pg.click("#dopen")
    else:
        for c in info["code"]:
            label = COLOR_NAMES.get(c, c) if info["type"] == "color" else c
            await pg.evaluate("""(c) => { const b = [...document.querySelectorAll('[data-kk]')].find(b => !b.disabled && (b.getAttribute('aria-label') === c || b.textContent.trim() === c)); b.click(); }""", label)
            await pg.wait_for_timeout(50)
    await pg.wait_for_timeout(300)
    won = await pg.is_visible(".win")
    if won:
        await pg.click("#wn"); await pg.wait_for_timeout(300)
    return info["type"], won

async def main():
    os.makedirs(SHOTS, exist_ok=True)
    ok = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME") or None)
        for name, w, h in VIEWPORTS:
            pg = await b.new_page(viewport={"width": w, "height": h})
            await pg.add_init_script(ZONES_JS)
            if PLAIN_JS: await pg.add_init_script(PLAIN_JS)
            errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(BASE + "/index.html"); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(400)
            await pg.fill("#sid", "21007"); await pg.fill("#nm", "테스트"); await pg.click("#seg button[data-g=A]"); await pg.click("#go"); await pg.click("#ok")
            await pg.wait_for_timeout(700)
            await pg.evaluate("GAME.surpriseAt = []")   # 이 테스트는 자물쇠만 봄 (돌발 미션은 e2e_missions.py)
            await pg.screenshot(path=f"{SHOTS}/{name}-home.png", full_page=True)
            for zid in ["g1", "g2", "read", "club", "contest"]:
                lock, won = await solve_zone(pg, zid, f"{SHOTS}/{name}-{zid}" if name == "phone" else None)
                print(f"{name:6} {zid:8} {lock:7} {'탈출' if won else '실패'}")
                ok &= won
            final = await pg.is_visible(".cert")
            print(f"{name:6} 인증서 {'보임' if final else '안 보임'}  총점 {await pg.evaluate('__game.total()')}  오류 {errs}")
            ok &= final and not errs
            await pg.close()
        await b.close()
    sys.exit(0 if ok else 1)

asyncio.run(main())

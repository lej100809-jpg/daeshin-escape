"""돌발 미션 · 코드 입력 · 미니게임 · 투표 · 점수 · 기록 전송까지 한 바퀴 도는 E2E 테스트.


    python -m http.server 8765 -d app          # 다른 터미널에서
    python tests/mock_record_server.py         # 다른 터미널에서 (기록 받는 가짜 시트, 8766)
    python tests/e2e_missions.py 390 844 phone # 휴대폰 크기
    python tests/e2e_missions.py 820 1180 ipad # 아이패드 세로

스크린샷은 SHOTS 폴더(기본 tests/shots)에 저장됩니다.
"""
import asyncio, json, os, sys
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
MOCK = os.environ.get("MOCK_URL", "http://localhost:8766/exec")
SHOTS = os.environ.get("SHOTS", os.path.join(os.path.dirname(os.path.abspath(__file__)), "shots"))
os.makedirs(SHOTS, exist_ok=True)
SH = os.path.join(SHOTS, "m-")
async def click(pg, sel):
    """알림(돌발 미션)이 무작위 시각에 떠서 클릭을 가로막을 수 있어, 막히면 알림을 닫고 다시 누릅니다."""
    for _ in range(4):
        try:
            await pg.click(sel, timeout=2500); return
        except Exception:
            if sel not in ("#ago", "#alt") and await pg.is_visible(".alarm"):
                await pg.click("#alt"); await pg.wait_for_timeout(200)
    await pg.click(sel)

async def answer_q(pg, key, q):
    t=q["type"]
    if t in ("choice","ox"): await click(pg, f'[data-key="{key}"][data-opt][data-v="{q["answer"][0]}"]')
    elif t=="order":
        for it in q["items"]: await click(pg, f'[data-key="{key}"][data-ord][data-v="{it}"]'); await pg.wait_for_timeout(50)
    else:
        await pg.fill(f'[data-key="{key}"][data-in]', q["answer"][0]); await click(pg, f'[data-key="{key}"][data-check]')
async def main(w,h,tag):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME") or None); pg = await b.new_page(viewport={"width":w,"height":h}, device_scale_factor=2 if w<500 else 1); await pg.add_init_script(ZONES_JS); (await pg.add_init_script(PLAIN_JS)) if PLAIN_JS else None
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        await pg.goto(BASE + "/index.html"); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(400)
        await pg.evaluate(f"GAME.recordUrl='{MOCK}'")
        await pg.fill("#sid","10507"); await pg.fill("#nm","미션테스트"); await click(pg, "#seg button[data-g=A]"); await click(pg, "#go"); await click(pg, "#ok"); await pg.wait_for_timeout(700)
        await pg.screenshot(path=SH+tag+"-home.png", full_page=True)
        await click(pg, ".zc[data-zone=g1]"); await pg.wait_for_timeout(300)
        info = await pg.evaluate("""() => { const g=__game; const z=g.zoneById('g1'); const su=g.zoneSetup(z); return {items:su.items.map(it=>it.kind==='ev'?{type:'ev'}:(window.__PLAIN||GAME).zones.find(x=>x.id===z.id).pool[it.i]), code:su.code, sur:su.sur.map(i=>(window.__PLAIN||GAME).zones.find(x=>x.id===z.id).surprise[i])}; }""")
        await answer_q(pg, "z|g1|0", info["items"][0]); await pg.wait_for_timeout(300)
        # wait for surprise alarm
        for _ in range(25):
            if await pg.is_visible(".alarm"): break
            await pg.wait_for_timeout(1000)
        print(tag,"alarm shown", await pg.is_visible(".alarm"))
        await pg.screenshot(path=SH+tag+"-alarm.png")
        await click(pg, "#ago"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SH+tag+"-sur.png")
        await answer_q(pg, "s|g1|0", info["sur"][0]); await pg.wait_for_timeout(400)
        print(tag,"after surprise total", await pg.evaluate("__game.total()"))
        # solve rest
        for k,q in enumerate(info["items"][1:],1):
            await answer_q(pg, f"z|g1|{k}", q); await pg.wait_for_timeout(150)
            if await pg.is_visible(".alarm"):
                await click(pg, "#alt"); await pg.wait_for_timeout(200)
        await pg.screenshot(path=SH+tag+"-zone.png", full_page=True)
        # 2nd surprise should be active or due; dismiss if alarm appears later
        await pg.wait_for_timeout(500)
        # mini game memory
        await click(pg, "[data-act=mini]"); await pg.wait_for_timeout(300)
        texts={}
        n = await pg.evaluate("document.querySelectorAll('[data-c]').length")
        for i in range(0,n,2):
            await click(pg, f'[data-c="{i}"]'); texts[i]=await pg.inner_text(f'[data-c="{i}"]')
            await click(pg, f'[data-c="{i+1}"]'); texts[i+1]=await pg.inner_text(f'[data-c="{i+1}"]')
            await pg.wait_for_timeout(900)
        await pg.screenshot(path=SH+tag+"-mem.png")
        pairs = await pg.evaluate("__game.zoneById('g1').mini.pairs")
        hit_before = await pg.evaluate("document.querySelectorAll('.mem .hit').length")
        for a,bb in pairs:
            ia=[k for k,v in texts.items() if v==a][0]; ib=[k for k,v in texts.items() if v==bb][0]
            cls = await pg.get_attribute(f'[data-c="{ia}"]',"class")
            if cls and "hit" in cls: continue
            await click(pg, f'[data-c="{ia}"]'); await click(pg, f'[data-c="{ib}"]'); await pg.wait_for_timeout(250)
        await pg.wait_for_timeout(800)
        await pg.screenshot(path=SH+tag+"-memdone.png")
        print(tag,"mini pts", await pg.evaluate("__game.S.pts['mini:g1']"))
        await click(pg, "#mgx"); await pg.wait_for_timeout(300)
        if await pg.is_visible(".alarm"): await click(pg, "#alt"); await pg.wait_for_timeout(200)
        # door
        await click(pg, '[data-act=door]'); await pg.wait_for_timeout(200)
        for c in info["code"]:
            await pg.evaluate("(c)=>{const t=[...document.querySelectorAll('[data-kk]')].find(b=>!b.disabled&&b.textContent.trim()===c); t.click();}", c); await pg.wait_for_timeout(60)
        await pg.wait_for_timeout(400)
        await pg.screenshot(path=SH+tag+"-win.png")
        await click(pg, "#wv"); await pg.wait_for_timeout(200)
        await pg.screenshot(path=SH+tag+"-vote.png")
        await click(pg, ".vote label >> nth=2"); await click(pg, "#vok"); await pg.wait_for_timeout(500)
        if await pg.is_visible(".alarm"): await click(pg, "#alt"); await pg.wait_for_timeout(200)
        # code input: poster codes all g1, booth code, wrong
        codes = await pg.evaluate("((window.__PLAIN||GAME).zones.find(x=>x.id==='g1')).posters.map(p=>p.code)")
        booth = await pg.evaluate("((window.__PLAIN||GAME).zones.find(x=>x.id==='g2')).booths[0].code")
        await click(pg, "#fab"); await pg.wait_for_timeout(200)
        await pg.fill("#cin","없는코드"); await click(pg, "#cok"); await pg.wait_for_timeout(100)
        for c in codes: await pg.fill("#cin",c); await click(pg, "#cok"); await pg.wait_for_timeout(60)
        await pg.fill("#cin",booth); await click(pg, "#cok"); await pg.wait_for_timeout(100)
        await pg.screenshot(path=SH+tag+"-code.png")
        await pg.fill("#cin",codes[0]); await click(pg, "#cok"); await pg.wait_for_timeout(100)
        print(tag,"dup msg", await pg.inner_text("#cres"))
        await click(pg, "#ov [data-close]"); await pg.wait_for_timeout(300)
        # speed ox in g2
        await pg.evaluate("document.querySelector('[data-act=home]')?.click()"); await pg.wait_for_timeout(300)
        if await pg.is_visible(".alarm"): await click(pg, "#alt"); await pg.wait_for_timeout(200)
        await click(pg, ".zc[data-zone=g2]"); await pg.wait_for_timeout(300)
        await click(pg, "[data-act=mini]"); await pg.wait_for_timeout(300)
        items = await pg.evaluate("__game.zoneById('g2').mini.items")
        amap={i["q"]:i["a"] for i in items}
        for _ in range(5):
            qtext = await pg.inner_text("#sx .card div:nth-child(2)")
            await click(pg, f'[data-ox="{amap[qtext]}"]'); await pg.wait_for_timeout(150)
        await pg.wait_for_timeout(300)
        print(tag,"speedox pts", await pg.evaluate("__game.S.pts['mini:g2']"))
        await click(pg, "#mgx"); await pg.wait_for_timeout(300)
        # expire 2nd surprise check: fast-forward
        await pg.evaluate("""()=>{ for(const id in __game.S.zones){ const s=__game.S.zones[id].sur; if(s.active) s.active.deadline=Date.now()-1; } __game.tick(); }""")
        await pg.wait_for_timeout(300)
        # score screen
        if await pg.is_visible(".alarm"): await click(pg, "#alt"); await pg.wait_for_timeout(200)
        await click(pg, "#scorechip"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SH+tag+"-score.png", full_page=True)
        tot = await pg.evaluate("__game.total()"); print(tag,"total", tot, await pg.evaluate("JSON.stringify(__game.S.pts)"))
        assert not errs, errs
        await pg.wait_for_timeout(200)
        print(tag,"outbox", await pg.evaluate("__game.S.outbox.length"), "errors", errs)
        await b.close()
asyncio.run(main(int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]))

// 부하 시험: 가상 학생 N명이 동시에 협동 방을 만들고 풀고, 기록을 보냄
//   node test/load.mjs [학생 수=700]      BASE=https://xxx.workers.dev 로 실서버 시험 가능
import { COOP } from "../src/coop.js";
const BASE = process.env.BASE || "http://localhost:8787", WS = BASE.replace(/^http/, "ws");
const N = +(process.argv[2] || 700);
const ZONES = ["g2", "club", "contest"];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const lat = [], errors = {};
const err = e => { errors[e] = (errors[e] || 0) + 1; };

function conn(path) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(WS + path), q = [], w = [];
    ws.onmessage = e => { q.push(JSON.parse(e.data)); w.splice(0).forEach(f => f()); };
    ws.onerror = () => rej(new Error("ws error"));
    ws.onopen = () => res({ ws, send: o => ws.send(JSON.stringify(o)),
      next: (pred, ms = 15000) => new Promise((r2, j2) => { const t = setTimeout(() => j2(new Error("timeout")), ms);
        const ck = () => { const i = q.findIndex(pred); if (i >= 0) { clearTimeout(t); r2(q.splice(0, i + 1).pop()); } else w.push(ck); }; ck(); }) });
  });
}

async function team(t) {
  const zone = ZONES[t % 3], size = COOP[zone].max, ids = [...Array(size)].map((_, i) => `p${t}x${i}`.padEnd(8, "0"));
  const t0 = Date.now();
  try {
    await sleep(Math.random() * 20000);                    // 20초 동안 고르게 몰림
    const host = await conn(`/room/new?zone=${zone}&pid=${ids[0]}&name=h${t}`);
    const st = await host.next(m => m.t === "state");
    const rest = [];
    for (const id of ids.slice(1)) { await sleep(300 + Math.random() * 1500); rest.push(await conn(`/room/${st.code}?zone=${zone}&pid=${id}&name=m`)); }
    const all = [host, ...rest];
    const play = await host.next(m => m.t === "state" && m.phase === "play");
    await sleep(2000 + Math.random() * 4000);              // 대화로 맞추는 시간
    const ans = COOP[zone].variants.map(v => v.answer[0]);
    for (const a of ans) {
      host.send({ t: "answer", v: a });
      const r = await host.next(m => m.t === "win" || m.t === "wrong");
      if (r.t === "win") break;
      await sleep(8200);
    }
    await Promise.all(rest.map(c => c.next(m => m.t === "win")));
    lat.push(Date.now() - t0);
    all.forEach(c => c.ws.close());
    // 각자 기록 한 묶음 전송
    await Promise.all(ids.map((id, i) => fetch(`${BASE}/api/rec`, { method: "POST", headers: { "Content-Type": "text/plain" },
      body: JSON.stringify([{ rid: `${id}|coop`, sid: String(10000 + t * 4 + i).slice(-5).replace(/^0/, "1"), name: "부하", group: "A", type: "coop", zone, zoneName: zone, item: "협동", pts: 0, total: 0, at: new Date().toISOString() }]) })
      .then(r => { if (!r.ok) err("rec " + r.status); })));
    return size;
  } catch (e) { err(e.message); return 0; }
}

let teams = [], people = 0, t = 0;
while (people < N) { const z = ZONES[t % 3]; people += COOP[z].max; teams.push(t++); }
console.log(`가상 학생 ${people}명 · 협동 방 ${teams.length}개 · 20초 안에 몰림`);
const T0 = Date.now();
const done = (await Promise.all(teams.map(team))).reduce((a, b) => a + b, 0);
lat.sort((a, b) => a - b);
const pct = p => lat.length ? (lat[Math.floor(lat.length * p)] / 1000).toFixed(1) + "초" : "-";
console.log(`성공 ${done}/${people}명 (${(done / people * 100).toFixed(1)}%) · 방 완료 ${lat.length}/${teams.length}`);
console.log(`방 하나 처음~끝 (기다림 포함) 중앙값 ${pct(.5)} · 95% ${pct(.95)} · 전체 ${((Date.now() - T0) / 1000).toFixed(0)}초`);
console.log("오류:", Object.keys(errors).length ? errors : "없음");
process.exit(done === people ? 0 : 1);

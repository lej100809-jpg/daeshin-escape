// 부하 시험: 가상 학생 N명이 동시에 협동 방을 만들고 풀고, 기록을 보냄
//   node test/load.mjs [학생 수=700]      BASE=https://xxx.workers.dev 로 실서버 시험 가능
//   GAME=https://게임주소 를 주면 학생마다 게임 화면 파일과 포스터 내용(/api/content)도 받아 봄
import { COOP } from "../src/coop.js";
const BASE = process.env.BASE || "http://localhost:8787", WS = BASE.replace(/^http/, "ws");
const N = +(process.argv[2] || 700);
const ZONES = ["g2", "club", "contest"];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const lat = [], errors = {};
const err = e => { errors[e] = (errors[e] || 0) + 1; };
const why = e => e.message + (e.cause ? ` (${e.cause.code || e.cause.message})` : "");   // 내 컴퓨터 쪽 문제인지 서버 문제인지 구분용

function conn(path) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(WS + path), q = [], w = []; let closed = 0;
    ws.onclose = e => { closed = e.code; };
    ws.onmessage = e => { q.push(JSON.parse(e.data)); w.splice(0).forEach(f => f()); };
    ws.onerror = () => rej(new Error("ws error"));
    ws.onopen = () => res({ ws, send: o => ws.send(JSON.stringify(o)),
      next: (pred, ms = 15000) => new Promise((r2, j2) => { const t = setTimeout(() => j2(new Error(closed ? `연결 끊김 ${closed}` : "timeout")), ms);
        const ck = () => { const i = q.findIndex(pred); if (i >= 0) { clearTimeout(t); r2(q.splice(0, i + 1).pop()); } else w.push(ck); }; ck(); }) });
  });
}

async function team(t) {
  const zone = ZONES[t % 3], size = COOP[zone].max, ids = [...Array(size)].map((_, i) => `p${t}x${i}`.padEnd(8, "0"));
  const t0 = Date.now(); let step = "방 만들기";
  try {
    await sleep(Math.random() * 20000);                    // 20초 동안 고르게 몰림
    const host = await conn(`/room/new?zone=${zone}&pid=${ids[0]}&name=h${t}`);
    const st = await host.next(m => m.t === "state");
    step = "친구 입장";
    const rest = [];
    for (const id of ids.slice(1)) { await sleep(300 + Math.random() * 1500); rest.push(await conn(`/room/${st.code}?zone=${zone}&pid=${id}&name=m`)); }
    const all = [host, ...rest];
    step = "시작 신호";
    const play = await host.next(m => m.t === "state" && m.phase === "play");
    await sleep(2000 + Math.random() * 4000);              // 대화로 맞추는 시간
    step = "답 확인";
    const ans = COOP[zone].variants.map(v => v.answer[0]);
    for (const a of ans) {
      host.send({ t: "answer", v: a });
      const r = await host.next(m => m.t === "win" || m.t === "wrong");
      if (r.t === "win") break;
      await sleep(8200);
    }
    step = "친구 성공 신호";
    await Promise.all(rest.map(c => c.next(m => m.t === "win")));
    lat.push(Date.now() - t0);
    all.forEach(c => c.ws.close());
    step = "기록 저장";
    // 각자 기록 한 묶음 전송
    await Promise.all(ids.map((id, i) => fetch(`${BASE}/api/rec`, { method: "POST", headers: { "Content-Type": "text/plain" },
      body: JSON.stringify([{ rid: `${id}|coop`, sid: String(10000 + t * 4 + i).slice(-5).replace(/^0/, "1"), name: "부하", group: "A", type: "coop", zone, zoneName: zone, item: "협동", pts: 0, total: 0, at: new Date().toISOString() }]) })
      .then(r => { if (!r.ok) err("rec " + r.status); })));
    return size;
  } catch (e) { err(`${step}: ${why(e)}`); return 0; }
}

// 학생 한 명이 처음 접속할 때 받는 것: 게임 화면 파일 + 포스터 내용 (+ 이후 내용 확인 1번)
const GAME = process.env.GAME || "";
const FILES = ["index.html", "questions.js", "content.js", "map.svg"];
const pageLat = [];
async function student(i) {
  await sleep(Math.random() * 20000);
  const t0 = Date.now();
  try {
    const rs = await Promise.all([...(GAME ? FILES.map(f => fetch(`${GAME}/${f}`)) : []), fetch(`${BASE}/api/content`)]);
    for (const r of rs) { if (!r.ok) err(`page ${new URL(r.url).pathname} ${r.status}`); await r.arrayBuffer(); }
    pageLat.push(Date.now() - t0);
    await sleep(5000 + Math.random() * 20000);
    const r = await fetch(`${BASE}/api/content`); if (!r.ok) err("content " + r.status); await r.arrayBuffer();
  } catch (e) { err("page " + why(e)); }
}

// 학생 한 명이 처음 접속할 때 받는 것: 게임 화면 파일 + 포스터 내용 (+ 이후 2분마다 내용 확인 1번)
const GAME = process.env.GAME || "";
const FILES = ["index.html", "questions.js", "content.js", "map.svg"];
const pageLat = [];
async function student(i) {
  await sleep(Math.random() * 20000);
  const t0 = Date.now();
  try {
    const rs = await Promise.all([...(GAME ? FILES.map(f => fetch(`${GAME}/${f}`)) : []), fetch(`${BASE}/api/content`)]);
    for (const r of rs) { if (!r.ok) err(`page ${new URL(r.url).pathname} ${r.status}`); await r.arrayBuffer(); }
    pageLat.push(Date.now() - t0);
    await sleep(5000 + Math.random() * 20000);
    const r = await fetch(`${BASE}/api/content`); if (!r.ok) err("content " + r.status); await r.arrayBuffer();
  } catch (e) { err("page " + e.message); }
}

let teams = [], people = 0, t = 0;
while (people < N) { const z = ZONES[t % 3]; people += COOP[z].max; teams.push(t++); }
console.log(`가상 학생 ${people}명 · 협동 방 ${teams.length}개 · 20초 안에 몰림`);
const T0 = Date.now();
const [res] = await Promise.all([Promise.all(teams.map(team)), Promise.all([...Array(people)].map((_, i) => student(i)))]);
const done = res.reduce((a, b) => a + b, 0);
lat.sort((a, b) => a - b);
const pct = p => lat.length ? (lat[Math.floor(lat.length * p)] / 1000).toFixed(1) + "초" : "-";
console.log(`성공 ${done}/${people}명 (${(done / people * 100).toFixed(1)}%) · 방 완료 ${lat.length}/${teams.length}`);
console.log(`방 하나 처음~끝 (기다림 포함) 중앙값 ${pct(.5)} · 95% ${pct(.95)} · 전체 ${((Date.now() - T0) / 1000).toFixed(0)}초`);
pageLat.sort((a, b) => a - b);
const pp = p => pageLat.length ? (pageLat[Math.floor(pageLat.length * p)] / 1000).toFixed(1) + "초" : "-";
console.log(`첫 화면 받기 ${pageLat.length}/${people}명 · 중앙값 ${pp(.5)} · 95% ${pp(.95)}${GAME ? "" : " (GAME 주소 없음: 서버 내용만)"}`);
console.log("오류:", Object.keys(errors).length ? errors : "없음");
process.exit(done === people ? 0 : 1);

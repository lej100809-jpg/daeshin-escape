// 협동 방 + 기록 기능 점검:  npm run dev 를 켠 상태에서  node test/coop.test.mjs
const BASE = process.env.BASE || "http://localhost:8787";
const WS = BASE.replace(/^http/, "ws");
let fails = 0;
const ok = (c, m) => { console.log(`${c ? "✓" : "✗"} ${m}`); if (!c) fails++; };

function client(path) {
  const ws = new WebSocket(WS + path); const msgs = []; const waits = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); msgs.push(m); waits.splice(0).forEach(f => f()); };
  const next = (pred, ms = 4000) => new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error("timeout waiting")), ms);
    const check = () => { const i = msgs.findIndex(pred); if (i >= 0) { clearTimeout(t); res(msgs.splice(0, i + 1).pop()); } else waits.push(check); };
    check();
  });
  return { ws, msgs, next, send: o => ws.send(JSON.stringify(o)), open: new Promise(r => ws.onopen = r) };
}

// 1) 짝 미션(g2): 방 만들기 → 합류 → 자동 시작 → 각자 다른 단서 → 오답 → 정답 → 둘 다 서명
const a = client(`/room/new?zone=g2&pid=aaaaaa11&name=가람`); await a.open;
const s1 = await a.next(m => m.t === "state");
ok(/^[2-9A-Z]{4}$/.test(s1.code) && s1.phase === "lobby", `방 생성 ${s1.code}`);
const peek = await (await fetch(`${BASE}/room/${s1.code}/peek`)).json();
ok(peek.ok && peek.count === 1, "peek 인원 1");
const b = client(`/room/${s1.code}?zone=g2&pid=bbbbbb22&name=나래`); await b.open;
const sa = await a.next(m => m.t === "state" && m.phase === "play");
const sb = await b.next(m => m.t === "state" && m.phase === "play");
ok(sa.clues.length === 1 && sb.clues.length === 1 && sa.clues[0] !== sb.clues[0], "2명이 차면 자동 시작, 단서가 서로 다름");
ok(!("answer" in sa) && !JSON.stringify(sa).includes("answer\""), "정답은 폰으로 안 내려감");
const c = client(`/room/${s1.code}?zone=g2&pid=cccccc33&name=다온`);
const ce = await c.next(m => m.t === "error"); ok(/꽉/.test(ce.msg), "3번째 사람은 거절(방 꽉 참)");
a.send({ t: "answer", v: "0000" });
const w = await b.next(m => m.t === "wrong"); ok(w.by === "가람", "오답은 모두에게 알림");
a.send({ t: "answer", v: "1111" }); const tt = await a.next(m => m.t === "toast"); ok(/조금 뒤/.test(tt.msg), "오답 뒤 대기");
await new Promise(r => setTimeout(r, 8200));
// 정답은 서버 파일(coop.js)에서 읽어 시험
const { COOP } = await import("../src/coop.js");
for (const v of COOP.g2.variants) {
  b.send({ t: "answer", v: v.answer[0] });
  const r = await b.next(m => m.t === "win" || m.t === "wrong");
  if (r.t === "win") { b.msgs.unshift(r); break; }
  await new Promise(r => setTimeout(r, 8200));
}
const wa = await a.next(m => m.t === "win"), wb = await b.next(m => m.t === "win");
ok(wa.proof && wb.proof && wa.proof !== wb.proof && wa.team.length === 2, "정답 → 둘 다 성공 + 각자 다른 서명");
// 끝난 방에 다시 들어오면 성공 결과를 다시 받음 (화면 꺼졌다 켜진 경우)
const a2 = client(`/room/${s1.code}?zone=g2&pid=aaaaaa11&name=가람`);
const wa2 = await a2.next(m => m.t === "win"); ok(wa2.proof === wa.proof, "재접속하면 같은 결과 다시 받음");
[a, b, c, a2].forEach(x => x.ws.close());

// 2) 4인 파티(club): 2명이 들어와 '시작' → 4장의 단서를 2장씩 나눠 받음
const h = client(`/room/new?zone=club&pid=hhhhhh44&name=하늘`); const hs = await h.next(m => m.t === "state");
const j = client(`/room/${hs.code}?zone=club&pid=jjjjjj55&name=지우`); await j.next(m => m.t === "state" && m.members.length === 2);
h.send({ t: "start" });
const hp = await h.next(m => m.phase === "play"), jp = await j.next(m => m.phase === "play");
ok(hp.clues.length === 2 && jp.clues.length === 2, "4인 미션을 2명이 하면 단서 2장씩");
const wrongZone = client(`/room/${hs.code}?zone=g2&pid=kkkkkk66&name=다른`);
ok(/다른 존/.test((await wrongZone.next(m => m.t === "error")).msg), "다른 존 사람은 거절");
const none = client(`/room/ZZZZ?zone=g2&pid=kkkkkk66&name=없음`);
ok(/방이 없/.test((await none.next(m => m.t === "error")).msg), "없는 방은 안내");
[h, j, wrongZone, none].forEach(x => x.ws.close());

// 3) 기록: 같은 rid 두 번 보내도 한 번만 저장, 대시보드 집계
const rec = [{ rid: "10101|t1", sid: "10101", name: "테스트", group: "A", type: "zone", zone: "g1", zoneName: "1학년존", item: "", pts: 100, total: 100, at: new Date().toISOString() },
             { rid: "10101|t2", sid: "10101", name: "테스트", group: "A", type: "coop", zone: "g2", zoneName: "2학년존", item: "협동", pts: 0, total: 100, proof: wa.proof, at: new Date().toISOString() }];
for (let i = 0; i < 2; i++) await fetch(`${BASE}/api/rec`, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(rec) });
const bad = await fetch(`${BASE}/api/admin/summary`); ok(bad.status === 401, "대시보드는 비밀번호 필요");
const sum = await (await fetch(`${BASE}/api/admin/summary`, { headers: { "X-Pin": "2026" } })).json();
ok(sum.top.some(t => t.sid === "10101"), `기록 저장·집계 (총 ${sum.n}건)`);
const csv = await (await fetch(`${BASE}/api/admin/csv?pin=2026`)).text();
ok(csv.split("\n").filter(l => l.includes("10101|") || l.includes(",10101,")).length >= 1 && csv.split("10101,").length - 1 >= 2, "CSV 내려받기");

console.log(fails ? `\n${fails}개 실패` : "\n모두 통과");
process.exit(fails ? 1 : 0);

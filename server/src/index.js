/* =====================================================================
   대신고 방탈출 서버 (Cloudflare Workers)

   하는 일은 딱 두 가지입니다. 나머지 게임은 전부 학생 폰 안에서 돌아갑니다.
   1) 협동 미션 방   /room/new · /room/<코드>   (WebSocket, 방 하나 = Durable Object 하나)
   2) 기록 받기      POST /api/rec  → D1 저장 → 1분마다 구글 시트로 복사
   운영 대시보드용   GET  /api/admin/summary · /api/admin/csv   (ADMIN_PIN 필요)
   ===================================================================== */
import { COOP } from "./coop.js";
import { adminPosters, publicContent, thumb } from "./posters.js";

const ROOM_TTL_MS = 15 * 60 * 1000;      // 방은 만든 뒤 15분이면 사라짐
const WRONG_WAIT_MS = 8000;              // 틀리면 방 전체 8초 대기
const CODE_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";   // 헷갈리는 0 O 1 I 뺌

const norm = s => String(s || "").normalize("NFC").toLowerCase().replace(/[\s.,·・'"“”‘’!?~()\[\]{}\-_/:;&]/g, "");
const clip = (s, n) => String(s ?? "").slice(0, n);

function cors(env, extra = {}) {
  return {
    "Access-Control-Allow-Origin": env.ALLOW_ORIGIN || "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,X-Pin",
    "Access-Control-Max-Age": "86400",
    ...extra,
  };
}
const json = (env, obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), { status, headers: cors(env, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra }) });

async function hmac(key, text) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key || "dev-key"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(text)));
  return [...sig.slice(0, 8)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function newCode() {
  const b = crypto.getRandomValues(new Uint8Array(4));
  return [...b].map(x => CODE_CHARS[x % CODE_CHARS.length]).join("");
}
function pinOk(env, req, url) {
  const pin = req.headers.get("X-Pin") || url.searchParams.get("pin") || "";
  return !!env.ADMIN_PIN && pin === env.ADMIN_PIN;
}

/* ---------------- 진입점 ---------------- */
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const p = url.pathname.replace(/\/+$/, "") || "/";
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(env) });

    if (p === "/" || p === "/health") return json(env, { ok: true, service: "daeshin-escape", time: new Date().toISOString() });

    // 협동 방 만들기: 빈 코드를 찾을 때까지 몇 번 시도
    if (p === "/room/new") {
      if (req.headers.get("Upgrade") !== "websocket") return json(env, { error: "websocket only" }, 426);
      if (!COOP[url.searchParams.get("zone")]) return json(env, { error: "협동 미션이 없는 존이에요" }, 400);
      for (let i = 0; i < 6; i++) {
        const code = newCode();
        const u = new URL(req.url); u.searchParams.set("code", code); u.searchParams.set("host", "1");
        const res = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(u, req));
        if (res.status !== 409) return res;
      }
      return json(env, { error: "방을 만들지 못했어요. 다시 눌러 주세요" }, 503);
    }
    const m = p.match(/^\/room\/([2-9A-HJ-NP-Z]{4})(\/peek)?$/i);
    if (m) {
      const code = m[1].toUpperCase();
      const u = new URL(req.url); u.searchParams.set("code", code); u.searchParams.delete("host");
      if (m[2]) u.searchParams.set("peek", "1");
      const res = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(u, req));
      if (m[2]) return new Response(res.body, { status: res.status, headers: cors(env, { "Content-Type": "application/json" }) });
      return res;
    }

    if (p === "/api/rec" && req.method === "POST") return saveRecords(req, env);
    // 포스터: 게임은 올라간 것만 받고, 관리자는 PIN 으로 올리기·고치기
    if (p === "/api/content") return publicContent(env, (o, st, h) => json(env, o, st, h), pinOk(env, req, url));
    const t = p.match(/^\/api\/poster\/(\d+)\/(thumb|view)$/);
    if (t) return thumb(env, +t[1], false, t[2] === "view");
    if (p.startsWith("/api/admin/posters") || p === "/api/admin/lock") {
      if (!pinOk(env, req, url)) return json(env, { error: "pin" }, 401);
      const res = await adminPosters(req, env, url, (o, st, h) => json(env, o, st, h));
      if (res) return res;
    }
    if (p === "/api/admin/summary") { if (!pinOk(env, req, url)) return json(env, { error: "pin" }, 401); return json(env, await summary(env)); }
    if (p === "/api/admin/csv") { if (!pinOk(env, req, url)) return json(env, { error: "pin" }, 401); return csv(env); }
    if (p === "/api/admin/sync" && req.method === "POST") { if (!pinOk(env, req, url)) return json(env, { error: "pin" }, 401); return json(env, await syncSheet(env)); }
    return json(env, { error: "not found" }, 404);
  },

  async scheduled(_ev, env, ctx) { ctx.waitUntil(syncSheet(env)); },
};

/* ---------------- 기록 ---------------- */
const REC_SQL = `INSERT OR IGNORE INTO records (rid, recv_at, type, sid, name, grp, zone, zone_name, item, pts, total, sec, code, manual, at, proof)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)`;
async function saveRecords(req, env) {
  let list;
  try { const d = JSON.parse(await req.text()); list = Array.isArray(d) ? d : [d]; }
  catch { return json(env, { error: "bad json" }, 400); }
  list = list.slice(0, 50).filter(d => d && /^[1-3]\d{4}$/.test(String(d.sid || "")));
  if (!list.length) return json(env, { ok: true, saved: 0 });
  const now = new Date().toISOString(), st = env.DB.prepare(REC_SQL);
  await env.DB.batch(list.map(d => st.bind(
    clip(d.rid || `${d.sid}|${d.type}|${d.zone}|${d.item}|${d.at}`, 120), now,
    clip(d.type, 20), clip(d.sid, 5), clip(d.name, 20), clip(d.group, 2), clip(d.zone, 20), clip(d.zoneName, 40), clip(d.item, 80),
    Number(d.pts) || 0, Number(d.total) || 0, d.sec == null ? null : (Number(d.sec) || 0), clip(d.code, 12), d.manual ? 1 : 0, clip(d.at, 40), clip(d.proof, 40),
  )));
  return json(env, { ok: true, saved: list.length });
}

async function summary(env) {
  const q = (sql, ...b) => env.DB.prepare(sql).bind(...b).all().then(r => r.results);
  const [tot] = await q(`SELECT COUNT(*) n, COUNT(DISTINCT sid) players, SUM(synced=0) unsynced FROM records`);
  const zones = await q(`SELECT zone_name, grp, COUNT(DISTINCT sid) n FROM records WHERE type IN ('zone','ALL') GROUP BY zone_name, grp`);
  const top = await q(`SELECT sid, name, grp, MAX(total) total FROM records GROUP BY sid ORDER BY total DESC LIMIT 30`);
  const coop = await q(`SELECT zone_name, COUNT(*) n FROM records WHERE type='coop' GROUP BY zone_name`);
  const votes = await q(`SELECT zone_name, item, COUNT(DISTINCT sid) n FROM records WHERE type='vote' GROUP BY zone_name, item ORDER BY n DESC LIMIT 15`);
  const recent = await q(`SELECT recv_at, type, sid, name, zone_name, item, pts, total FROM records ORDER BY id DESC LIMIT 25`);
  const perMin = await q(`SELECT substr(recv_at, 12, 5) m, COUNT(*) n FROM records WHERE recv_at >= ?1 GROUP BY m ORDER BY m`, new Date(Date.now() - 30 * 60000).toISOString());
  return { at: new Date().toISOString(), ...tot, zones, top, coop, votes, recent, perMin };
}

async function csv(env) {
  const rows = (await env.DB.prepare(`SELECT recv_at, type, sid, name, grp, zone_name, item, pts, total, sec, code, manual, at, proof FROM records ORDER BY id`).all()).results;
  const head = ["받은 시각", "종류", "학번", "이름", "조", "존", "내용", "얻은 점수", "총점", "걸린 시간(초)", "인증 코드", "수동", "폰 시각", "협동 서명"];
  const cell = v => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const body = "﻿" + [head, ...rows.map(r => Object.values(r))].map(r => r.map(cell).join(",")).join("\r\n");
  return new Response(body, { headers: cors(env, { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="daeshin-escape-records.csv"` }) });
}

// 1분마다: 아직 시트로 안 간 기록을 한 번에 최대 1500개 보냄 → Apps Script 동시 실행 한도와 무관
async function syncSheet(env) {
  if (!env.SHEET_URL) return { synced: 0, note: "SHEET_URL 없음" };
  const rows = (await env.DB.prepare(`SELECT * FROM records WHERE synced=0 ORDER BY id LIMIT 1500`).all()).results;
  if (!rows.length) return { synced: 0 };
  const body = rows.map(r => ({ type: r.type, sid: r.sid, name: r.name, group: r.grp, zoneName: r.zone_name, item: r.item, pts: r.pts, total: r.total, sec: r.sec, code: r.code, manual: !!r.manual, at: r.at, proof: r.proof, recvAt: r.recv_at }));
  const res = await fetch(env.SHEET_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), redirect: "follow" });
  const text = await res.text();
  if (!res.ok || !/^ok/.test(text.trim())) return { synced: 0, error: `sheet ${res.status} ${text.slice(0, 80)}` };
  const ids = rows.map(r => r.id);
  await env.DB.prepare(`UPDATE records SET synced=1 WHERE id BETWEEN ?1 AND ?2 AND synced=0`).bind(Math.min(...ids), Math.max(...ids)).run();
  return { synced: rows.length };
}

/* ---------------- 협동 방 (Durable Object) ---------------- */
export class Room {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }

  async load() { if (this.s === undefined) this.s = (await this.ctx.storage.get("s")) || null; return this.s; }
  async keep() { await this.ctx.storage.put("s", this.s); }

  async fetch(req) {
    const url = new URL(req.url), q = url.searchParams;
    let s = await this.load();
    if (s && Date.now() - s.createdAt > ROOM_TTL_MS) { await this.wipe(); s = null; }
    if (q.get("peek")) return Response.json(s ? { ok: true, zone: s.zone, phase: s.phase, count: s.order.length, max: COOP[s.zone].max } : { ok: false }, { status: s ? 200 : 404 });
    if (req.headers.get("Upgrade") !== "websocket") return new Response("websocket only", { status: 426 });

    const pid = clip(q.get("pid"), 24), name = clip(q.get("name") || "친구", 10), zone = q.get("zone");
    const fail = msg => this.refuse(msg);
    if (!/^[a-z0-9]{6,24}$/.test(pid)) return fail("잘못된 접속이에요");

    if (q.get("host")) {
      if (s) return new Response("taken", { status: 409 });
      const cfg = COOP[zone];
      this.s = s = { code: q.get("code"), zone, createdAt: Date.now(), phase: "lobby", variant: Math.floor(Math.random() * cfg.variants.length), order: [], names: {}, wrongUntil: 0, tries: 0 };
      await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL_MS);
    } else {
      if (!s) return fail("방이 없거나 시간이 지나 닫혔어요");
      if (zone && zone !== s.zone) return fail(`다른 존의 방이에요 (${s.zone})`);
      if (!s.order.includes(pid)) {
        if (s.phase === "done") return fail("이미 끝난 방이에요");
        if (s.order.length >= COOP[s.zone].max) return fail("방이 꽉 찼어요");
      }
    }
    if (!s.order.includes(pid)) s.order.push(pid);
    s.names[pid] = name;
    await this.keep();

    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [pid]);
    pair[1].serializeAttachment({ pid });
    if (s.phase === "lobby" && s.order.length >= COOP[s.zone].max) { s.phase = "play"; await this.keep(); }
    this.broadcast();
    if (s.phase === "done") await this.sendWin(pair[1], pid);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  refuse(msg) {
    const pair = new WebSocketPair();
    pair[1].accept();
    pair[1].send(JSON.stringify({ t: "error", msg }));
    pair[1].close(4000, "refused");
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  online(pid) { return this.ctx.getWebSockets(pid).length > 0; }

  view(pid) {
    const s = this.s, cfg = COOP[s.zone], v = cfg.variants[s.variant];
    const n = s.order.length, slot = s.order.indexOf(pid);
    const play = s.phase !== "lobby";
    return {
      t: "state", code: s.code, zone: s.zone, phase: s.phase, min: cfg.min, max: cfg.max,
      me: slot, members: s.order.map((p, i) => ({ name: s.names[p], slot: i, online: this.online(p), me: p === pid })),
      ask: play ? v.ask : null, input: v.input,
      clues: play ? v.clues.filter((_, i) => i % n === slot) : [],
      wrongUntil: s.wrongUntil, expiresAt: s.createdAt + ROOM_TTL_MS,
    };
  }
  broadcast(extra) {
    for (const ws of this.ctx.getWebSockets()) {
      const { pid } = ws.deserializeAttachment() || {};
      try { ws.send(JSON.stringify(this.view(pid))); if (extra) ws.send(JSON.stringify(extra)); } catch {}
    }
  }
  async sendWin(ws, pid) {
    const s = this.s;
    const proof = await hmac(this.env.SIGN_KEY, `${s.code}|${s.zone}|${pid}`);
    try { ws.send(JSON.stringify({ t: "win", zone: s.zone, code: s.code, proof, team: s.order.map(p => s.names[p]) })); } catch {}
  }

  async webSocketMessage(ws, raw) {
    const s = await this.load(); if (!s) return ws.close(4001, "gone");
    const { pid } = ws.deserializeAttachment() || {};
    let m; try { m = JSON.parse(raw); } catch { return; }
    const cfg = COOP[s.zone];
    if (m.t === "ping") return ws.send(JSON.stringify({ t: "pong" }));
    if (m.t === "start") {
      if (s.phase !== "lobby") return;
      if (s.order.length < cfg.min) return ws.send(JSON.stringify({ t: "toast", msg: `${cfg.min}명 이상 모여야 시작할 수 있어요` }));
      s.phase = "play"; await this.keep(); return this.broadcast();
    }
    if (m.t === "leave") {
      if (s.phase === "lobby") { s.order = s.order.filter(p => p !== pid); await this.keep(); }
      ws.close(1000, "bye"); return this.broadcast();
    }
    if (m.t === "answer") {
      if (s.phase !== "play") return;
      const now = Date.now();
      if (s.wrongUntil > now) return ws.send(JSON.stringify({ t: "toast", msg: "잠깐! 조금 뒤에 다시 넣어 주세요" }));
      const v = cfg.variants[s.variant];
      s.tries++;
      if (v.answer.some(a => norm(a) === norm(m.v) && norm(m.v))) {
        s.phase = "done"; await this.keep();
        this.broadcast();
        for (const w of this.ctx.getWebSockets()) await this.sendWin(w, (w.deserializeAttachment() || {}).pid);
        return;
      }
      s.wrongUntil = now + WRONG_WAIT_MS; await this.keep();
      return this.broadcast({ t: "wrong", by: s.names[pid], v: clip(m.v, 20) });
    }
  }
  async webSocketClose(ws) {
    const s = await this.load(); if (!s) return;
    const { pid } = ws.deserializeAttachment() || {};
    // 대기실에서 나간 사람은 자리를 비움 (같은 사람이 다시 들어오면 다시 앉음)
    if (s.phase === "lobby" && pid && this.ctx.getWebSockets(pid).filter(w => w !== ws).length === 0) {
      s.order = s.order.filter(p => p !== pid); await this.keep();
    }
    this.broadcast();
  }
  async webSocketError(ws) { return this.webSocketClose(ws); }

  async alarm() { await this.wipe(); }
  async wipe() {
    for (const ws of this.ctx.getWebSockets()) { try { ws.close(4002, "expired"); } catch {} }
    await this.ctx.storage.deleteAll(); this.s = null;
  }
}

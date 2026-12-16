import { SEAL } from "./seal.js";
/* =====================================================================
   포스터 → 안내 + 퀴즈 자동 생성

   관리자 화면이 포스터 사진(JPEG, 긴 변 1600px)과 작은 미리보기를 올리면
   1) AI 가 포스터를 읽고 제목·요약·핵심 내용·퀴즈 초안을 만들고 (draft)
   2) 선생님이 고친 뒤 '게임에 올리기' (published)
   3) 게임은 GET /api/content 로 올라간 것만 받아 존 화면과 문제 풀에 넣습니다.
   잠금(locked)을 켜면 더는 바꿀 수 없습니다. 행사 중 문제가 바뀌면 학생들 단서가 어긋나기 때문.

   AI: Cloudflare Workers AI 의 오픈 모델 (기본 @cf/google/gemma-4-26b-a4b-it — 사진을 읽고 한국어가 되는 오픈 모델)
       무료 한도(하루 1만 뉴런) 안에서 포스터 하루 약 70장. 모델은 wrangler.toml 의 AI_MODEL 로 바꿀 수 있음.
   AI_PROVIDER: "workers-ai"(기본) | "mock"(시험용) | "none"(빈 양식만)
   ===================================================================== */
const ZONES = { g1: "1학년존", g2: "2학년존", read: "독서&통계 전시관", club: "동아리존", contest: "외부대회존" };
const TYPES = ["choice", "ox", "text", "number", "order"];
const CATS = { club: "동아리", contest: "외부대회", class: "학급 특색 사업", personal: "개인 탐구" };
const cat = c => CATS[c] ? c : "";
const clip = (s, n) => String(s ?? "").slice(0, n);

/* ---------- AI 가 돌려줄 모양 (게임의 questions.js 문제 형식과 같음) ---------- */
const str = d => ({ type: "string", description: d });
const strs = d => ({ type: "array", items: { type: "string" }, description: d });
const QUIZ = {
  type: "object", additionalProperties: false,
  required: ["type", "q", "options", "answer", "items", "chosung"],
  properties: {
    type: { type: "string", enum: TYPES },
    q: str("학생에게 보일 문제. 포스터를 봐야만 풀 수 있게."),
    options: strs("choice 일 때 보기 4개(정답 포함). 다른 형식이면 빈 배열."),
    answer: strs("정답. choice 는 보기 중 하나 그대로, ox 는 O 또는 X, text 는 1~6글자 낱말과 다른 표기들, number 는 숫자만. order 는 빈 배열."),
    items: strs("order 일 때 정답 순서대로 3~4개. 다른 형식이면 빈 배열."),
    chosung: { type: "boolean", description: "text 문제에 초성 힌트를 보여 줄지" },
  },
};
const DRAFT = {
  type: "object", additionalProperties: false,
  required: ["title", "team", "summary", "points", "quizzes", "unreadable"],
  properties: {
    title: str("포스터 제목 (포스터에 쓰인 그대로, 30자 이내)"),
    team: str("만든 반·동아리·학생 이름이 보이면 그대로, 없으면 빈 문자열"),
    summary: str("2~3문장 요약 (‘~해요’ 체)"),
    points: strs("핵심 내용 3~5개, 각 40자 이내"),
    quizzes: { type: "array", items: QUIZ, description: "퀴즈 10개. 형식을 섞고 포스터 곳곳의 내용을 고르게 물어보기." },
    unreadable: { type: "boolean", description: "포스터 글씨를 거의 읽을 수 없으면 true" },
  },
};

const SYSTEM = `당신은 대전대신고등학교 성과공유회 방탈출 게임의 문제 출제자입니다.
학생들은 휴대폰을 들고 학교 곳곳에 붙은 탐구 포스터를 직접 보며 문제를 풉니다.
포스터 사진을 보고, 그 포스터 앞에 서 있어야만 풀 수 있는 문제를 냅니다.

원칙
- 포스터에 실제로 쓰인 내용만 씁니다. 포스터에 없는 사실을 지어내지 않습니다.
- 답은 포스터에서 눈으로 찾을 수 있어야 합니다. 상식으로 맞힐 수 있는 문제는 내지 않습니다.
- 형식을 섞습니다: choice(4지선다) 2개, ox 1개, text 또는 number 1개, order 1개를 기본으로 하되 포스터에 순서가 없으면 order 대신 choice.
- choice 오답 보기는 그럴듯하지만 포스터를 보면 확실히 틀린 것으로.
- text 정답은 1~6글자의 짧은 낱말로, 띄어쓰기·표기 차이는 answer 에 함께 넣습니다.
- 문제 문장은 짧고 분명하게, ‘~은 무엇일까요?’ 처럼 존댓말로.
- 학생 개인정보(전화번호 등)는 옮기지 않습니다.`;

async function generateWorkersAI(env, imageB64, zoneName, category = "") {
  if (!env.AI) throw new Error("서버에 AI 연결(wrangler.toml 의 [ai])이 없어요");
  const model = env.AI_MODEL || "@cf/google/gemma-4-26b-a4b-it";
  const out = await env.AI.run(model, {
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: [
        { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageB64}` } },
        { type: "text", text: `${zoneName}에 전시되는 ${CATS[category] ? `‘${CATS[category]}’ 분류 ` : ""}포스터입니다. 안내 내용과 퀴즈 10개를 JSON 으로 만들어 주세요. 모든 글은 한국어로.` },
      ] },
    ],
    response_format: { type: "json_schema", json_schema: { name: "poster_draft", schema: DRAFT, strict: true } },
    chat_template_kwargs: { enable_thinking: false },
    max_tokens: 6000, temperature: 0.3,
  });
  // OpenAI 형식(choices) 과 예전 Workers AI 형식(response) 둘 다 받음
  const msg = out?.choices?.[0]?.message;
  const raw = msg?.content ?? out?.response;
  if (msg?.refusal) throw new Error("AI 가 이 포스터를 처리하지 않았어요. 직접 입력해 주세요.");
  if (raw && typeof raw === "object") return raw;
  try { return JSON.parse(String(raw || "").replace(/^```(?:json)?\s*|\s*```$/g, "")); }
  catch { throw new Error("AI 응답을 읽지 못했어요. ‘다시 만들기’를 눌러 주세요."); }
}

function generateMock(zoneName) {
  return {
    title: `[시험] ${zoneName} 탐구 포스터`, team: "1-1반 2모둠",
    summary: "물이 증발하고 다시 맺히는 과정을 작은 유리병 안에서 관찰했어요. 2주 동안 이슬이 맺히는 양을 기록했어요.",
    points: ["유리병 테라리움 3개를 비교", "하루 두 번 이슬 양을 기록", "햇빛이 많을수록 이슬이 많았음"],
    unreadable: false,
    quizzes: [
      { type: "choice", q: "이 탐구에서 비교한 테라리움은 몇 개일까요?", options: ["1개", "2개", "3개", "5개"], answer: ["3개"], items: [], chosung: false },
      { type: "ox", q: "이슬 양은 하루에 한 번 기록했다.", options: [], answer: ["X"], items: [], chosung: false },
      { type: "text", q: "이슬이 가장 많이 맺힌 조건은 ○○이 많을 때예요. ○○은?", options: [], answer: ["햇빛", "햇볕"], items: [], chosung: true },
      { type: "number", q: "관찰한 기간은 몇 주일까요?", options: [], answer: ["2"], items: [], chosung: false },
      { type: "order", q: "탐구 순서대로 누르세요.", options: [], answer: [], items: ["재료 준비", "테라리움 만들기", "이슬 관찰", "결과 정리"], chosung: false },
    ],
  };
}
function blankDraft() { return { title: "", team: "", summary: "", points: [], quizzes: [], unreadable: false }; }

/* ---------- 검사·정리: AI 가 낸 것도, 선생님이 고친 것도 같은 규칙으로 ---------- */
export function cleanQuiz(x) {
  const type = TYPES.includes(x?.type) ? x.type : "text";
  const q = { type, q: clip(x?.q, 200).trim() };
  const arr = (a, n) => (Array.isArray(a) ? a : []).map(v => clip(v, 60).trim()).filter(Boolean).slice(0, n);
  if (type === "choice") { q.options = arr(x.options, 6); q.answer = arr(x.answer, 4).filter(a => q.options.includes(a)); }
  else if (type === "ox") q.answer = [String((x.answer || [])[0] || "O").toUpperCase() === "X" ? "X" : "O"];
  else if (type === "order") q.items = arr(x.items, 6);
  else { q.answer = arr(x.answer, 6); if (type === "number") q.answer = q.answer.map(a => a.replace(/[^0-9.]/g, "")).filter(Boolean); if (x.chosung) q.chosung = true; }
  const ok = q.q && (type === "order" ? q.items.length >= 2 : type === "choice" ? q.options.length >= 2 && q.answer.length : q.answer.length);
  return ok ? q : null;
}
function cleanDraft(d) {
  return {
    title: clip(d.title, 60).trim(), team: clip(d.team, 60).trim(), summary: clip(d.summary, 400).trim(),
    points: (d.points || []).map(p => clip(p, 80).trim()).filter(Boolean).slice(0, 6),
    quizzes: (d.quizzes || []).map(cleanQuiz).filter(Boolean).slice(0, 12),
    unreadable: !!d.unreadable,
  };
}

/* 숨은 코드: 낱말 + 두 자리 숫자 (기존 questions.js 코드와 겹치지 않게 서버 안에서만 확인) */
const WORDS = ["별빛", "바람", "구름", "나무", "하늘", "노을", "새싹", "파도", "달빛", "햇살", "이슬", "단풍", "열매", "씨앗", "무지개", "나비", "고래", "사슴", "참새", "여우", "호박", "자두", "모래", "조약돌"];
async function newCode(env) {
  for (let i = 0; i < 20; i++) {
    const b = crypto.getRandomValues(new Uint8Array(2));
    const code = WORDS[b[0] % WORDS.length] + String(10 + (b[1] % 90));
    const hit = await env.DB.prepare(`SELECT 1 FROM posters WHERE code=?1`).bind(code).first();
    if (!hit) return code;
  }
  return "P" + Date.now().toString(36).slice(-5).toUpperCase();
}

/* ---------- 저장소 ---------- */
async function getMeta(env, k) { const r = await env.DB.prepare(`SELECT v FROM meta WHERE k=?1`).bind(k).first(); return r ? r.v : null; }
async function setMeta(env, k, v) { await env.DB.prepare(`INSERT INTO meta(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=excluded.v`).bind(k, String(v)).run(); }
async function bump(env) { await setMeta(env, "contentVersion", Date.now().toString(36)); }
export async function isLocked(env) { return (await getMeta(env, "locked")) === "1"; }

const COLS = "id, zone, room, category, status, title, team, summary, points, quizzes, code, unreadable, file, sort, error, created_at, updated_at"; // 사진(thumb·view)은 빼고 읽음
const row2poster = r => ({
  id: r.id, zone: r.zone, room: r.room || "", category: r.category || "", status: r.status, title: r.title, team: r.team, summary: r.summary,
  points: JSON.parse(r.points || "[]"), quizzes: JSON.parse(r.quizzes || "[]"), code: r.code,
  unreadable: !!r.unreadable, file: r.file, sort: r.sort, updatedAt: r.updated_at, error: r.error || "",
});

/* ---------- 관리자 API ---------- */
export async function adminPosters(req, env, url, json) {
  const p = url.pathname.replace(/\/+$/, "");
  const locked = await isLocked(env);
  const guard = () => locked ? json({ error: "잠겨 있어요. 잠금을 풀어야 바꿀 수 있어요." }, 423) : null;

  if (p === "/api/admin/posters" && req.method === "GET") {
    const rows = (await env.DB.prepare(`SELECT ${COLS} FROM posters ORDER BY zone, sort, id`).all()).results;
    return json({ locked, version: await getMeta(env, "contentVersion"), ai: env.AI_PROVIDER || "workers-ai", model: env.AI_MODEL || "@cf/google/gemma-4-26b-a4b-it", posters: rows.map(row2poster) });
  }
  if (p === "/api/admin/lock" && req.method === "POST") {
    const { locked: want } = await req.json().catch(() => ({}));
    await setMeta(env, "locked", want ? "1" : "0"); return json({ locked: !!want });
  }
  // 새 포스터: { zone, image (긴 변 1600, AI용, 저장 안 함), view (긴 변 1400, 학생이 확대해서 읽는 용), thumb (긴 변 600), file }
  if (p === "/api/admin/posters" && req.method === "POST") {
    const g = guard(); if (g) return g;
    const b = await req.json().catch(() => null);
    if (!b || !ZONES[b.zone] || !b.image || !b.thumb) return json({ error: "존과 포스터 사진이 필요해요" }, 400);
    if (b.thumb.length > 700000 || b.image.length > 4_000_000 || (b.view && b.view.length > 1_900_000)) return json({ error: "사진이 너무 커요" }, 413);
    const code = await newCode(env), now = new Date().toISOString();
    const { meta } = await env.DB.prepare(`INSERT INTO posters (zone, room, category, status, title, team, summary, points, quizzes, code, unreadable, file, thumb, view, sort, created_at, updated_at)
      VALUES (?1,?7,?8,'analyzing','','','','[]','[]',?2,0,?3,?4,?6,(SELECT COALESCE(MAX(sort),0)+1 FROM posters WHERE zone=?1),?5,?5)`)
      .bind(b.zone, code, clip(b.file, 120), b.thumb, now, b.view || null, clip(b.room, 30), cat(b.category)).run();
    const id = meta.last_row_id;
    return json(await analyze(env, id, b.zone, b.image, cat(b.category)));
  }
  const m = p.match(/^\/api\/admin\/posters\/(\d+)(\/regen|\/thumb)?$/);
  if (m) {
    const id = +m[1];
    if (m[2] === "/thumb") return thumb(env, id, true);
    const r = await env.DB.prepare(`SELECT ${COLS} FROM posters WHERE id=?1`).bind(id).first();
    if (!r) return json({ error: "없는 포스터예요" }, 404);
    const g = guard(); if (g) return g;
    if (m[2] && req.method === "POST") {
      const b = await req.json().catch(() => ({}));
      if (!b.image) return json({ error: "다시 만들려면 원본 사진이 필요해요" }, 400);
      return json(await analyze(env, id, r.zone, b.image, r.category || ""));
    }
    if (req.method === "PUT") {
      const b = await req.json().catch(() => ({}));
      const d = cleanDraft({ ...row2poster(r), ...b });
      const status = ["draft", "published"].includes(b.status) ? b.status : r.status === "analyzing" ? "draft" : r.status;
      const code = b.code !== undefined ? clip(b.code, 12).replace(/\s/g, "") : r.code;
      if (status === "published" && (!d.title || d.quizzes.length < 1)) return json({ error: "제목과 퀴즈 1개 이상이 있어야 게임에 올릴 수 있어요" }, 400);
      if (code && code !== r.code) { const dup = await env.DB.prepare(`SELECT 1 FROM posters WHERE code=?1 AND id<>?2`).bind(code, id).first(); if (dup) return json({ error: "다른 포스터와 숨은 코드가 겹쳐요" }, 409); }
      await env.DB.prepare(`UPDATE posters SET status=?2, title=?3, team=?4, summary=?5, points=?6, quizzes=?7, code=?8, sort=?9, updated_at=?10, room=?11, category=?12 WHERE id=?1`)
        .bind(id, status, d.title, d.team, d.summary, JSON.stringify(d.points), JSON.stringify(d.quizzes), code, Number.isFinite(+b.sort) ? +b.sort : r.sort, new Date().toISOString(),
          b.room !== undefined ? clip(b.room, 30) : (r.room || ""), b.category !== undefined ? cat(b.category) : (r.category || "")).run();
      await bump(env);
      return json(row2poster(await env.DB.prepare(`SELECT ${COLS} FROM posters WHERE id=?1`).bind(id).first()));
    }
    if (req.method === "DELETE") { await env.DB.prepare(`DELETE FROM posters WHERE id=?1`).bind(id).run(); await bump(env); return json({ ok: true }); }
  }
  return null;
}

async function analyze(env, id, zone, imageB64, category = "") {
  const provider = env.AI_PROVIDER || "workers-ai";
  let draft, error = "";
  try {
    draft = provider === "workers-ai" ? await generateWorkersAI(env, imageB64, ZONES[zone], category)
          : provider === "mock" ? generateMock(ZONES[zone]) : blankDraft();
  } catch (e) { draft = blankDraft(); error = clip(e?.message || String(e), 200); }
  const d = cleanDraft(draft);
  await env.DB.prepare(`UPDATE posters SET status='draft', title=?2, team=?3, summary=?4, points=?5, quizzes=?6, unreadable=?7, error=?8, updated_at=?9 WHERE id=?1`)
    .bind(id, d.title, d.team, d.summary, JSON.stringify(d.points), JSON.stringify(d.quizzes), d.unreadable ? 1 : 0, error, new Date().toISOString()).run();
  return row2poster(await env.DB.prepare(`SELECT ${COLS} FROM posters WHERE id=?1`).bind(id).first());
}

/* ---------- 게임용 (공개) ---------- */
// plain = 관리자 PIN 이 맞을 때만 정답·코드를 그대로 (인쇄용). 학생에게는 seal.js 로 가린 판
export async function publicContent(env, json, plain = false) {
  const rows = (await env.DB.prepare(`SELECT id, zone, room, category, title, team, summary, points, quizzes, code, sort, updated_at FROM posters WHERE status='published' ORDER BY zone, sort, id`).all()).results;
  const zones = {};
  for (const r of rows) {
    const quizzes = JSON.parse(r.quizzes);
    (zones[r.zone] ||= []).push({ id: r.id, room: r.room || "", category: r.category || "", title: r.title, team: r.team, summary: r.summary, points: JSON.parse(r.points),
      quizzes: plain ? quizzes : quizzes.map(SEAL.sealQ), code: plain || !r.code ? r.code : SEAL.codeKey(r.code), v: r.updated_at });
  }
  return json({ version: (await getMeta(env, "contentVersion")) || "0", locked: await isLocked(env), plain, zones }, 200, { "Cache-Control": plain ? "private, no-store" : "public, max-age=30" });
}
export async function thumb(env, id, any = false, big = false) {
  const r = await env.DB.prepare(`SELECT thumb, view FROM posters WHERE id=?1 ${any ? "" : "AND status='published'"}`).bind(id).first();
  if (!r) return new Response("not found", { status: 404 });
  const b64 = (big && r.view) || r.thumb; // 예전에 올린 포스터는 큰 사진이 없어서 미리보기로 대신함
  const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  return new Response(bin, { headers: { "Content-Type": "image/jpeg", "Cache-Control": any ? "private, no-cache" : "public, max-age=604800, immutable", "Access-Control-Allow-Origin": "*" } });
}

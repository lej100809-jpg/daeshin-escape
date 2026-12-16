/* =====================================================================
   관리자 화면에서 올린 포스터를 questions.js 존 설정에 합칩니다.
   index.html(게임) · print.html(인쇄) · admin.html(관리자)가 같이 씁니다.

   - 포스터 퀴즈가 하나라도 올라간 존은 [예시] 문제를 빼고, 포스터 퀴즈 + 직접 쓴 문제로 문제 풀을 만듭니다.
     (그래도 pick 개수보다 적으면 [예시] 문제로 채웁니다.)
   - 숨은 코드: 포스터마다 받은 코드가 도감에 더해집니다.
     questions.js 에 이미 있는 스티커 코드와 같으면 같은 포스터로 합칩니다.
   ===================================================================== */
(function(){
  const norm = s => String(s || "").normalize("NFC").toLowerCase().replace(/[\s.,·・'"“”‘’!?~()\[\]{}\-_/:;&]/g, "");
  const key = c => window.SEAL ? window.SEAL.codeKey(c) : norm(c);   // 가린 코드·원래 코드 모두 같은 열쇠로
  const isExample = q => /^\s*\[예시\]/.test(String(q && q.q || ""));

  function mergeZone(base, posters){
    if(!posters || !posters.length) return base;
    const z = Object.assign({}, base);
    const gen = [];
    posters.forEach(p => (p.quizzes || []).forEach((q, i) =>
      gen.push(Object.assign({}, q, { where: `${base.name} · ${p.title}`, src: `p${p.id}:${i}` }))));
    const pool = (base.pool || []), real = pool.filter(q => !isExample(q)), ex = pool.filter(isExample);
    let merged = gen.concat(real);
    if(merged.length < (z.pick || 0)) merged = merged.concat(ex.slice(0, z.pick - merged.length));
    z.pool = merged;
    const byCode = new Map();
    (base.posters || []).forEach(p => byCode.set(key(p.code), Object.assign({}, p)));
    posters.forEach(p => {
      if(!p.code) return;
      const k = key(p.code), prev = byCode.get(k) || {};
      byCode.set(k, Object.assign({}, prev, { name: p.title || prev.name, code: p.code, pid: p.id }));
    });
    z.posters = [...byCode.values()];
    z.guide = posters.map(p => ({ id: p.id, title: p.title, team: p.team, summary: p.summary, points: p.points || [] }));
    return z;
  }

  // base: questions.js 존 배열 (원본), content: /api/content 결과, frozen: { 존id: 포스터 목록 } (학생이 이미 들어간 존)
  function apply(base, content, frozen){
    const zs = (content && content.zones) || {};
    return base.map(z => mergeZone(z, (frozen && frozen[z.id]) || zs[z.id] || []));
  }

  // 같은 코드가 questions.js 의 어느 포스터에 이미 있는지 (관리자 화면 안내용)
  function codeOwner(base, code){
    const k = key(code);
    for(const z of base) for(const p of (z.posters || [])) if(key(p.code) === k) return { zone: z, poster: p };
    for(const z of base) for(const b of (z.booths || [])) if(key(b.code) === k) return { zone: z, poster: b, booth: true };
    return null;
  }

  /* ---------- 반(교실) 단위 탈출 ----------
     questions.js 의 rooms 목록으로 반마다 작은 탈출방을 만듭니다. 존(areas)은 지도 색·이야기·자물쇠 모양·돌발 미션·미니게임·협동 미션을 물려줘요.
     반 문제 은행: 그 반에 올라간 포스터 퀴즈 전부. 포스터가 아직 없으면 그 존의 [예시] 문제로 채워 둡니다.
     학생마다 몇 문제를 풀지(pick)는 게임(index.html)이 학번으로 나눠 정해요 (allocate). */
  const CATS = [
    { id: "club", name: "동아리" }, { id: "contest", name: "외부대회" },
    { id: "class", name: "학급 특색 사업" }, { id: "personal", name: "개인 탐구" },
  ];
  function roomBase(G, r){
    const a = (G.zones || []).find(z => z.id === r.area) || {};
    const mine = x => x && x.room === r.id;
    return {
      id: r.id, area: a.id, name: r.name || r.id, place: r.place || a.name || "", color: r.color || a.color, story: r.story || a.story || "",
      lock: r.lock || a.lock, pick: 999,
      pool: (a.pool || []).filter(q => mine(q) || (!q.room && isExample(q))),
      posters: (a.posters || []).filter(mine), booths: (a.booths || []).filter(mine),
      surprise: a.surprise, mini: a.mini, event: r.event === false ? undefined : a.event,
    };
  }
  // areas: questions.js 의 존 배열, content: /api/content, frozen: { 반id: 포스터 목록 }
  function buildRooms(G, areas, content, frozen){
    const g = Object.assign({}, G, { zones: areas });
    const zs = (content && content.zones) || {};
    return (G.rooms || []).map(r => {
      const posters = (frozen && frozen[r.id]) || (zs[r.area] || []).filter(p => p.room === r.id);
      const z = mergeZone(roomBase(g, r), posters);
      z.guide = posters.map(p => ({ id: p.id, title: p.title, team: p.team, summary: p.summary, points: p.points || [], category: p.category || "", room: r.id }));
      if(posters.some(p => (p.quizzes || []).length)) z.pool = z.pool.filter(q => !isExample(q));   // 포스터가 있으면 [예시] 문제는 안 섞음
      z.pick = z.pool.length;
      z.example = !posters.length;
      return z;
    }).filter(z => z.pool.length);
  }

  // 학생 한 명의 문제 수를 교실마다 고르게 나눔: 무작위 순서로 한 문제씩 돌려 담기 (교실 문제 수를 넘지 않게)
  //   rooms: [{id, pool}], total: 목표 수, rnd: 0~1 난수 함수, fixed: { 교실id: 이미 정해진 수 }
  function allocate(rooms, total, rnd, fixed){
    const q = {}, cap = {}; let left = total;
    rooms.forEach(z => { cap[z.id] = z.pool.length; q[z.id] = 0; });
    for(const id in (fixed || {})) if(id in q){ q[id] = Math.min(fixed[id], cap[id]); left -= q[id]; }
    const order = rooms.map(z => z.id).filter(id => !(fixed && id in fixed));
    for(let i = order.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    let moved = true;
    while(left > 0 && moved){ moved = false; for(const id of order){ if(left <= 0) break; if(q[id] < cap[id]){ q[id]++; left--; moved = true; } } }
    return q;
  }

  window.GAME_CONTENT = { apply, mergeZone, codeOwner, norm, isExample, buildRooms, allocate, CATS, cacheKey: "dsescape-content" };
})();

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

  window.GAME_CONTENT = { apply, mergeZone, codeOwner, norm, isExample, cacheKey: "dsescape-content" };
})();

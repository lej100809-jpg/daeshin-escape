/* 정답 가리기 — 공개 주소에는 정답·코드·비밀번호가 글자 그대로 들어가지 않게 바꿔서 올림
   (배포할 때 tools/seal.mjs 가 questions.js 를 가린 판으로 바꾸고, 게임은 같은 방식으로 맞는지만 확인)
   이 파일은 server/src/seal.js 와 내용이 같아야 해요. */
(function(root){
  const norm = s => String(s || "").normalize("NFC").toLowerCase().replace(/[\s.,·・'"“”‘’!?~()\[\]{}\-_/:;&]/g, "");
  const numOnly = s => String(s || "").replace(/[^0-9.]/g, "");
  const chosung = s => { const C = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"; return [...String(s)].map(ch => { const c = ch.charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 ? C[Math.floor((c - 0xAC00) / 588)] : ch; }).join(""); };
  function h53(str, seed){ // cyrb53 (public domain)
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for(let i = 0, ch; i < str.length; i++){ ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  const H = s => "~" + h53("dsescape|" + s, 7) + h53("|" + s, 11);
  const sealed = a => typeof a === "string" && a[0] === "~";
  // 학생이 넣은 값이 정답인지 (가린 정답, 원래 정답 둘 다 됨)
  function ansOk(q, val){
    const n = norm(val), d = numOnly(val);
    return (q.answer || []).some(a => {
      if(sealed(a)) return (n !== "" && a === H(n)) || (q.type === "number" && d !== "" && a === H("n:" + d));
      if(q.type === "number" && numOnly(a)) return numOnly(a) === d;
      return n !== "" && norm(a) === n;
    });
  }
  const orderOk = (q, picks) => q.ordH ? H(picks.map(norm).join("|")) === q.ordH : picks.every((v, i) => v === q.items[i]);
  const codeKey = c => sealed(c) ? c : H("c:" + norm(c));     // 저장·비교용 열쇠 (가렸든 안 가렸든 같음)
  const pinOk = (pin, v) => sealed(String(pin)) ? H("p:" + String(v)) === pin : String(v) === String(pin);
  function sealQ(q){
    if(!q || typeof q !== "object") return q;
    const o = Object.assign({}, q);
    if(o.type === "order" && Array.isArray(o.items) && !o.ordH){ o.ordH = H(o.items.map(norm).join("|")); o.items = o.items.slice().sort(); }
    if(Array.isArray(o.answer)){
      if(o.chosung && o.answer[0] && !sealed(o.answer[0])) o.cho = chosung(o.answer[0]);
      o.answer = o.answer.map(a => sealed(a) ? a : (o.type === "number" && numOnly(a)) ? H("n:" + numOnly(a)) : H(norm(a)));
    }
    return o;
  }
  const sealCode = p => Object.assign({}, p, { code: codeKey(p.code) });
  function sealGame(G){
    const g = JSON.parse(JSON.stringify(G));
    if(g.adminPin !== undefined && !sealed(String(g.adminPin))) g.adminPin = H("p:" + String(g.adminPin));
    for(const z of g.zones || []){
      z.pool = (z.pool || []).map(sealQ);
      z.surprise = (z.surprise || []).map(sealQ);
      z.posters = (z.posters || []).map(sealCode);
      z.booths = (z.booths || []).map(sealCode);
    }
    g.sealed = true;
    return g;
  }
  root.SEAL = { norm, numOnly, chosung, H, sealed, ansOk, orderOk, codeKey, pinOk, sealQ, sealCode, sealGame };
})(typeof window !== "undefined" ? window : globalThis);

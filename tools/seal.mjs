// 배포용 폴더 만들기: node tools/seal.mjs  →  dist/ (app 을 복사하고 questions.js 를 정답 가린 판으로 바꿈)
// print.html(정답표)은 공개 주소에 올리지 않음. 인쇄는 PC 에서: npx serve app  →  http://localhost:3000/print.html
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), app = path.join(root, "app"), dist = path.join(root, "dist");
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(app, "seal.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(app, "questions.js"), "utf8"), ctx);
const G = ctx.window.GAME, S = ctx.window.SEAL;
if(!G || !S) throw new Error("questions.js 또는 seal.js 를 읽지 못했어요");
const sealed = S.sealGame(G);
// 확인: 코드·비밀번호·정답이 글자 그대로 남지 않았는지
const left = [];
if(!S.sealed(String(sealed.adminPin))) left.push("adminPin");
for(const z of sealed.zones){
  for(const p of [...z.posters, ...z.booths]) if(!S.sealed(p.code)) left.push(z.id + " 코드 " + p.code);
  for(const q of [...z.pool, ...z.surprise]) if((q.answer || []).some(a => !S.sealed(a)) || (q.type === "order" && !q.ordH)) left.push(z.id + " 문제 " + q.q);
}
if(left.length) throw new Error("가리지 못한 것: " + left.join(", "));
fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(app, dist, { recursive: true, filter: src => !/print\.html$|apps-script\.gs$|\.bak/.test(src) });
fs.writeFileSync(path.join(dist, "questions.js"), "/* 공개용: 정답·코드는 가려져 있어요. 고칠 때는 app/questions.js 를 고치고 tools/seal.mjs 를 다시 돌리세요. */\nwindow.GAME = " + JSON.stringify(sealed, null, 1) + ";\n");
console.log("dist/ 준비 끝 (존 " + sealed.zones.length + "개, 정답 가림)");

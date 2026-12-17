// 오프라인 대비: 한 번 열린 화면·지도·글꼴을 폰에 저장해 두고, 인터넷이 끊겨도 게임이 계속되게 합니다.
const CACHE = "dsescape-v13";
const FILES = ["./", "index.html", "questions.js", "content.js", "seal.js", "map.svg", "map-bg.jpg",
  "fonts/Paperlogy-4Regular.woff2", "fonts/Paperlogy-6SemiBold.woff2", "fonts/Paperlogy-8ExtraBold.woff2",
  "vendor/qrcode.min.js", "vendor/jsQR.min.js", "vendor/hairline-vault.min.js", "manifest.webmanifest",
  "img/logo-seal.png", "img/emblem-brass.png", "img/emblem-ivory.png", "img/icon-192.png", "img/apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;   // 기록 전송 등은 그대로 통과
  const fresh = (url.pathname.endsWith(".html") || url.pathname.endsWith(".js") || url.pathname.endsWith("/")) && !url.pathname.includes("/vendor/");
  if (fresh) {   // 문제 파일은 최신 우선, 안 되면 저장본
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true })));
  } else {       // 지도·글꼴은 저장본 우선
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(m => m || fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(e.request, c)); return r; })));
  }
});

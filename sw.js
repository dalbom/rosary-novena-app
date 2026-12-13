// 오프라인 캐시. VERSION 은 build.sh 가 빌드할 때마다 바꿔 넣는다.
const VERSION = 'novena-20261213223039';
const FILES = ['./', 'index.html', 'style.css', 'prayers.js', 'app.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-192-dark.png', 'icons/icon-512.png',
  ...['1-add', '2-calendar', '3-tap', '4-beads', '5-finish', '6-free'].flatMap((n) => [`help/${n}.jpg`, `help/${n}-dark.jpg`]),
  ...['1-list', '2-calendar', '3-rosary', '4-meditation', '5-free'].flatMap((n) => [`shots/${n}.jpg`, `shots/${n}-dark.jpg`])];

// 고른 글꼴은 쓸 때 받아 따로 보관 (업데이트해도 지우지 않음, 파일이 바뀌지 않으므로 캐시 우선)
const isFont = (req) => /\/fonts\/[^/]+\.woff2$/.test(new URL(req.url).pathname);
// GitHub Pages 앞단(CDN)은 같은 주소의 파일을 최대 10분간 옛것으로 줄 수 있다.
// 그래서 우리 파일은 주소 끝에 매번 다른 표시(?_=시각)를 붙여 항상 서버의 최신 파일을 받는다.
const fresh = (url) => { const u = new URL(url, location.href); u.searchParams.set('_', Date.now().toString(36)); return fetch(u.href, { cache: 'no-store' }); };

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(FILES.map((f) => fresh(f).then((r) => { if (r.ok) return c.put(new URL(f, location.href).href, r); }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && k !== 'fonts').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const same = new URL(req.url).origin === location.origin;
  if (!same) return; // 다른 서버(통계 등)는 브라우저에 맡긴다
  if (isFont(req)) {
    e.respondWith(caches.open('fonts').then((c) => c.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  // 네트워크 우선(새 버전 즉시 반영), 실패하면 캐시
  const key = new URL(req.url); key.search = ''; // 캐시는 표시 없는 주소로 보관
  e.respondWith(
    fresh(req.url).then((r) => {
      if (r.ok) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(key.href, cp)); }
      return r;
    }).catch(() => caches.match(key.href).then((r) => r || caches.match(req, { ignoreSearch: true })).then((r) => r || caches.match(new URL('index.html', location.href).href)))
  );
});

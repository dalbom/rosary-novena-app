// 오프라인 캐시. VERSION 은 build.sh 가 빌드할 때마다 바꿔 넣는다.
const VERSION = 'novena-20261213222755';
const FILES = ['./', 'index.html', 'style.css', 'prayers.js', 'app.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-192-dark.png', 'icons/icon-512.png',
  ...['1-add', '2-calendar', '3-tap', '4-beads', '5-finish', '6-free'].flatMap((n) => [`help/${n}.jpg`, `help/${n}-dark.jpg`]),
  ...['1-list', '2-calendar', '3-rosary', '4-meditation', '5-free'].flatMap((n) => [`shots/${n}.jpg`, `shots/${n}-dark.jpg`])];

// 고른 글꼴은 쓸 때 받아 따로 보관 (업데이트해도 지우지 않음)
const isFont = (req) => /\/fonts\/[^/]+\.woff2$/.test(new URL(req.url).pathname);
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && k !== 'fonts').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // 네트워크 우선(새 버전 즉시 반영), 실패하면 캐시
  e.respondWith(
    // 같은 주소의 파일(도움말 이미지 등)이 바뀌어도 옛 파일이 나오지 않게, 브라우저 캐시를 건너뛰고 서버에 확인
    fetch(e.request, new URL(e.request.url).origin === location.origin ? { cache: 'no-cache' } : {}).then((r) => {
      if (r.ok && new URL(e.request.url).origin === location.origin) { const cp = r.clone(); caches.open(isFont(e.request) ? 'fonts' : VERSION).then((c) => c.put(e.request, cp)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});

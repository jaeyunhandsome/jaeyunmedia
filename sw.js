/* JaeyunMedia sw.js — network-first 정적 앱 셸 캐시 (jaeyunmedia-v6).
 * - 설치(install) 시 앱 셸(index.html · manifest.webmanifest · 아이콘)만 프리캐시한다.
 *   파일 하나가 없어도(예: PNG 아이콘 업로드 전) 나머지는 캐시되도록 개별로 담는다.
 * - 네트워크 우선: 온라인이면 항상 최신 배포를 받고, 오프라인이면 캐시에서 연다
 *   (내비게이션 요청은 캐시된 index.html로 폴백).
 * - 범위(scope)는 /jaeyunmedia/ 안으로만 한정한다. 다른 저장소 사이트 경로와
 *   외부 출처(넷플릭스·밀리의서재·Steam 검색 링크 등) 요청은 절대 가로채지 않는다.
 *   POST 등 비-GET 요청도 건드리지 않는다.
 * - 활성화(activate) 시에는 이름이 'jaeyunmedia-'로 시작하는 이전 캐시만 지운다
 *   (같은 출처에 있는 다른 앱의 캐시는 그대로 둔다). */
const CACHE = 'jaeyunmedia-v6';
const CACHE_PREFIX = 'jaeyunmedia-';
const SCOPE_PATH = new URL('./', self.location.href).pathname;
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(ASSETS.map((asset) => cache.add(asset).catch(() => {}))))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf(CACHE_PREFIX) === 0 && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  /* 외부 출처(다른 사이트 · 검색 링크)는 절대 가로채지 않는다 → 캐시도 안 됨. */
  if (url.origin !== self.location.origin) return;
  /* 서비스워커 범위(/jaeyunmedia/) 밖의 경로(다른 저장소 사이트 등)는 건드리지 않는다. */
  if (url.pathname.indexOf(SCOPE_PATH) !== 0) return;
  event.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
    return res;
  } catch (e) {
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    if (req.mode === 'navigate') {
      const shell = await cache.match('./index.html');
      if (shell) return shell;
    }
    throw e;
  }
}

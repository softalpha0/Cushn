/*
 * Cushn service worker (TDD §9.3): caches the app's static files only, so it opens fast and
 * installs as an app. Never caches pages, API answers, quotes, balances or prices: those always
 * come from the network.
 */
const CACHE = 'cushn-static-v1';
const STATIC = [/^\/_next\/static\//, /^\/icons\//, /^\/(icon|apple-icon)\.png/];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (!STATIC.some((re) => re.test(url.pathname))) return; // network only
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(event.request);
      if (hit) return hit;
      const res = await fetch(event.request);
      if (res.ok) cache.put(event.request, res.clone());
      return res;
    }),
  );
});

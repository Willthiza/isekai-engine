/* Isekai Engine — Service Worker v4.11.0
   Network-First para o index.html (e navegações): sempre tenta a versão nova do GitHub Pages
   e só usa o cache se estiver offline. Demais arquivos do mesmo domínio: Network-First com
   fallback ao cache. Requisições de outros domínios (Gemini, Pollinations, Horde, Puter) não são interceptadas. */
const CACHE = 'isekai-engine-v4.11.0';
const CORE = ['./', './index.html', './style.css', './app.js', './image-router.js', './creator-studio.js', './icon-512.png', './manifest.json', './favicon-32.png', './apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(CORE.map((u) => c.add(new Request(u, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(CACHE);
  try {
    const fresh = await fetch(request, { cache: 'no-store' });   /* ignora o cache HTTP do GitHub Pages */
    if (fresh && fresh.ok) cache.put(request, fresh.clone()).catch(() => {});
    return fresh;
  } catch (err) {
    const hit = (await cache.match(request, { ignoreSearch: true })) || (fallbackUrl && (await cache.match(fallbackUrl)));
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')) {
    event.respondWith(networkFirst(req, './index.html'));
    return;
  }
  event.respondWith(networkFirst(req, null));
});

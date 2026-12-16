// Service worker: makes the site installable and lets the page shell open offline.
// Always tries the network first so users never get stale prices or old code.
const CACHE = 'companion-v2';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;          // prices/tracker always go straight to the network
  // always re-check the server so new versions show up right away (no stale page from the browser cache)
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok && !u.pathname.includes('/data/')) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});

// Service worker: makes the site installable and lets the page shell open offline.
// Always tries the network first so users never get stale prices or old code.
const CACHE = 'companion-v3', CFG = 'cp-cfg';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== CFG).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;          // prices/tracker always go straight to the network
  // always re-check the server so new versions show up right away (no stale page from the browser cache)
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok && !u.pathname.includes('/data/')) { const c = r.clone(); caches.open(CACHE).then(ca => ca.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});

// Phone alerts: the tracker sends an empty push; we fetch the alert text with the saved group settings and show it.
self.addEventListener('push', e => e.waitUntil((async () => {
  let cfg = null; try { const r = await (await caches.open(CFG)).match('cfg'); cfg = r ? await r.json() : null; } catch { }
  let alerts = [];
  if (cfg && cfg.url && cfg.code && cfg.me) { try { const r = await fetch(cfg.url.replace(/\/$/, '') + '/api/alerts?person=' + encodeURIComponent(cfg.me), { headers: { 'x-group': cfg.code } }); if (r.ok) alerts = (await r.json()).alerts || []; } catch { } }
  if (!alerts.length) alerts = [{ title: "Adventurer's Companion", body: 'You have a new alert. Tap to open.', url: self.registration.scope }];
  await Promise.all(alerts.slice(0, 3).map(a => self.registration.showNotification(a.title, { body: a.body, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'cp-' + (a.id || Date.now()), data: { url: a.url || self.registration.scope } })));
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { for (const c of cs) if (c.url.startsWith(self.registration.scope)) { c.navigate(url).catch(() => { }); return c.focus(); } return self.clients.openWindow(url); })); });

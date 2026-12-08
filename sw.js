// Service worker mínimo: shell offline + stale-while-revalidate para todo lo del mismo origen.
const V = 'pz-v24';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/state.js', 'js/session.js', 'js/api.js', 'js/navidad.js', 'img/club/mascota-jarra.webp', 'img/club/mascota-vaso.webp', 'fonts/bagel.woff2', 'fonts/outfit-700.woff2', 'fonts/outfit-800.woff2', 'club/index.html', 'club/club.css', 'club/club.js', 'club/game.js', 'club/art.js', 'css/navidad.css', 'js/icons.js', 'js/checkout.js', 'data/config.json', 'data/products.json', 'icons/icon-192.png', 'icons/logo-160.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(r, { ignoreSearch: true });
    const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});

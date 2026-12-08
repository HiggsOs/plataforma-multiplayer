// Service worker: permite instalar la app y jugar sin internet (menos el modo en línea).
// Red primero: si hay conexión siempre se usa la versión nueva del juego; si no, la última guardada.
const CACHE = 'pmaker-v1';
const CORE = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

// La página manda la lista de archivos que ya cargó (los módulos de src/), para tenerlos sin internet desde la primera visita
self.addEventListener('message', e => {
  const urls = (e.data?.cache ?? []).filter(u => typeof u === 'string' && new URL(u).origin === location.origin);
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(urls.map(u => c.add(u).catch(() => {})))));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/ws')) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r ?? caches.match('index.html'))));
});

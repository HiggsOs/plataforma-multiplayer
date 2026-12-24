// Service worker: permite instalar la app y jugar sin internet (menos el modo en línea).
// Red primero: si hay conexión siempre se usa la versión nueva del juego; si no, la última guardada.
// Si la red no responde en 3 s (servidor apagado, señal mala) se abre la versión guardada en vez de esperar.
const CACHE = 'pmaker-v9';
const WAIT = 3000;
let slowUntil = 0;   // hasta cuándo se considera que la red no responde
const CORE = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'src/campaign/aid.js', 'src/campaign/coils.js',
  'src/campaign/style.css', 'src/campaign/art/bahia.webp', 'src/campaign/art/turbina.webp',
  'src/campaign/art/equipo.webp', 'src/campaign/art/k17.webp',
  'src/campaign/art/mercado.webp', 'src/campaign/art/jardin.webp', 'src/campaign/art/bombas.webp',
  'src/campaign/art/bodega.webp', 'src/campaign/art/eclipse.webp', 'src/campaign/art/estacion.webp',
  'src/campaign/art/archivo.webp', 'src/campaign/art/senales.webp'];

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
  const cached = () => caches.match(e.request, { ignoreSearch: true }).then(r => r ?? (e.request.mode === 'navigate' ? caches.match('index.html') : undefined));
  const net = fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  });
  net.then(() => { slowUntil = 0; }, () => {});   // la red volvió (y un error tardío no importa)
  // Lo que llegue primero entre la red y "3 s y hay copia guardada"; si no hay copia, se espera a la red.
  // Después de un plazo vencido, el resto de los archivos sale directo de la copia por un rato (no 3 s cada uno).
  const wait = Date.now() < slowUntil ? 0 : WAIT;
  const slow = new Promise(r => setTimeout(r, wait)).then(cached).then(r => {
    if (!r) return net;
    if (wait) slowUntil = Date.now() + 15000;
    return r;
  });
  e.respondWith(Promise.race([net, slow]).catch(() => cached().then(r => r ?? Response.error())));
});

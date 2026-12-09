// Guarda solo la pantalla para que abra rápido. Nunca guarda datos de clientes (esos vienen del servidor de Google).
const C = 'referido-v10';
const BASE = new URL('./', self.location).pathname;
const FILES = ['', 'index.html', 'yenny.html', 'estilos.css', 'comun.js', 'vendedor.js', 'yenny.js', 'config.js', 'logo.webp', 'icon.svg']
  .map(f => BASE + f);
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;   // el servidor de Google nunca pasa por aquí
  const key = u.pathname;                                                  // sin ?t= en la copia guardada
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(key, copy)); }
    return r;
  }).catch(() => caches.match(key)));
});

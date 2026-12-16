// Guarda la app en la tablet para que abra sin internet. Al cambiar algÃƒÂºn archivo, subir el nÃƒÂºmero de VERSION.
const VERSION = 'otprev-114';
const ARCHIVOS = ['./', 'index.html', 'manifest.webmanifest', 'icono.svg', 'icono-192.png', 'icono-512.png', 'jsQR.js', 'planos/cel-4ss-cocheras.jpg', 'planos/cel-1ss-cocheras.jpg', 'planos/cel-2ss-cocheras.jpg', 'planos/cel-3ss-cocheras.jpg', 'planos/cel-1ss-tomas.jpg', 'planos/cel-2ss-tomas.jpg', 'planos/cel-3ss-tomas.jpg', 'planos/cel-4ss-tomas.jpg', 'planos/cen-3ss-cocheras.jpg', 'planos/cen-3ss-com-cocheras.jpg', 'planos/cen-1ss-cocheras.jpg', 'planos/cen-1ss-com-cocheras.jpg', 'planos/cen-2ss-cocheras.jpg', 'planos/cen-2ss-com-cocheras.jpg', 'planos/cen-4ss-com-cocheras.jpg', 'planos/cen-4ss-cocheras.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // los envÃƒÂ­os al mini ERP no pasan por acÃƒÂ¡
  // Primero la red (para recibir versiones nuevas); sin seÃƒÂ±al, lo guardado
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});

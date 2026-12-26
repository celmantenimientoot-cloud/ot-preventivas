// Guarda la app en la tablet para que abra sin internet. Al cambiar algÃƒÂºn archivo, subir el nÃƒÂºmero de VERSION.
const VERSION = 'otprev-121';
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

// Envio en segundo plano (JT, 18/12/2026): Chrome en Android dispara "sync" cuando hay senal, aunque la app este cerrada.
// Manda lo guardado (la misma cola de la app); si la app esta abierta en pantalla, lo hace la app. El sistema no repite lo ya recibido.
const SERVIDOR_SW = 'https://script.google.com/macros/s/AKfycbzOiXPcVwqBXRH0CSJH7ikE489uxdT1rbTJg7Gs9spmGIXSq891K76aFthpctjoFge0Ew/exec';
function swDB(){ return new Promise((ok, mal) => { const r = indexedDB.open('ot-preventivas', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('cola', { keyPath: 'uid' }); };
  r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); }); }
function swTx(db, st, modo, f){ return new Promise((ok, mal) => { const t = db.transaction(st, modo), r = f(t.objectStore(st)); t.oncomplete = () => ok(r && r.result); t.onerror = () => mal(t.error); }); }
async function swEnviarCola(){
  const vis = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (vis.some(c => c.visibilityState === 'visible')) return; // la app abierta ya manda sola
  const db = await swDB();
  if (Number(await swTx(db, 'kv', 'readonly', s => s.get('enviandoHasta')) || 0) > Date.now()) throw new Error('la app esta enviando'); // se reintenta despues
  const tab = (await swTx(db, 'kv', 'readonly', s => s.get('tablet'))) || (await swTx(db, 'kv', 'readonly', s => s.get('tabletVieja')));
  if (!tab) return;
  for (let vuelta = 0; vuelta < 20; vuelta++){
    const cola = await swTx(db, 'cola', 'readonly', s => s.getAll());
    if (!cola.length) return;
    let lote = [];
    for (const r of cola){ if (r.video || (r.fotos && Object.keys(r.fotos).length)){ if (!lote.length) lote = [r]; break; } lote.push(r); if (lote.length >= 5) break; }
    const fin = cola.filter(r => !(r.tipo === 'CORR' && r.ev !== 'fin'));
    const cuerpo = { tablet: tab.id, clave: tab.clave, pend: cola.length, pendDesde: cola.reduce((m, r) => !m || String(r.ts || '') < m ? String(r.ts || '') : m, ''),
      pendFin: fin.length, pendOts: [...new Set(fin.map(r => r.tipo === 'CORR' ? 'OT ' + r.ot : (r.tipo || 'Control') + ' ' + (r.pos || r.otsem || '')))].join(', ').slice(0, 300),
      pendErr: '', op: 'subir', registros: lote, segundoPlano: true };
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 120000);
    let j; try { const r = await fetch(SERVIDOR_SW, { method: 'POST', body: JSON.stringify(cuerpo), signal: ctl.signal }); j = await r.json(); } finally { clearTimeout(tm); }
    if (j.error) throw new Error(j.error);
    const rec = j.recibidos || [];
    for (const uid of rec) await swTx(db, 'cola', 'readwrite', s => s.delete(uid));
    if (!rec.length) throw new Error('no se recibio nada'); // el celular lo vuelve a intentar mas tarde
  }
}
self.addEventListener('sync', e => { if (e.tag === 'enviar-cola') e.waitUntil(swEnviarCola()); });

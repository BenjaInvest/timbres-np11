// Guarda o app para funcionar sem internet. Busca a versão nova primeiro; os sons gravados vêm do aparelho depois do primeiro uso.
const C = 'np11-v3', SONS = 'np11-sons-v1', FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/engine.js', 'js/presets.js', 'js/recorded.js', 'js/levels.js', 'js/sf2.js', 'js/samples.js', 'js/render-worker.js', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('np11-') && x !== C && x !== SONS).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('.np11')) { e.respondWith(caches.open(SONS).then(async c => { const hit = await c.match(u.pathname); if (hit) return hit; const r = await fetch(e.request); if (r.ok) c.put(u.pathname, r.clone()).catch(() => { }); return r; })); return; }
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

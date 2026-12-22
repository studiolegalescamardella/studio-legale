// Service worker: permette di aprire l'app e leggere i documenti anche senza connessione.
const CACHE = 'studio-legale-v6';
const LIB_CACHE = 'studio-legale-lib-v1'; // da aumentare solo se cambiano i file della cartella lib
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon.svg'];
const LIB = ['pdf.min.js', 'pdf.worker.min.js', 'mammoth.browser.min.js', 'tesseract.min.js', 'worker.min.js', 'tesseract-core-simd-lstm.wasm.js', 'ita.traineddata.gz'].map(f => './lib/' + f);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== LIB_CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
// I lettori (circa 8 MB) si scaricano in sottofondo, su richiesta dell'app, una volta sola.
self.addEventListener('message', e => {
  if (e.data !== 'prepara-lettori') return;
  e.waitUntil(caches.open(LIB_CACHE).then(async c => { for (const f of LIB) if (!await c.match(f)) await c.add(f); }).catch(() => {}));
});
// App: rete prima (così gli aggiornamenti arrivano subito), copia locale come riserva.
// Lettori: copia locale prima. Le chiamate a Google non passano mai da qui.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/lib/')) {
    e.respondWith(caches.open(LIB_CACHE).then(async c => {
      const hit = await c.match(e.request.url); if (hit) return hit;
      const r = await fetch(e.request); if (r.ok) c.put(e.request.url, r.clone()); return r;
    }));
    return;
  }
  e.respondWith(
    fetch(e.request)
      .then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
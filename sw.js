/* Offline shell cache. Data always comes live from the database. */
const CACHE = 'thatha-shell-bdebdc2c';
const SHELL = ['./', './index.html', './styles.css', './fonts.css', './supabase.js', './html2canvas.min.js', './jspdf.umd.min.js',
  './config.js', './seed.js', './api-demo.js', './api-supabase.js', './core.js', './busy.js', './effects.js', './view-dashboard.js', './view-lineage.js',
  './view-ledger.js', './view-events.js', './view-reports.js', './view-adoption.js', './view-admin.js', './photo-editor.js', './command.js', './updates.js', './autofill.js', './app.js', './logo.png', './t-icon.png', './icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Network first so updates arrive immediately; cache as offline fallback
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});

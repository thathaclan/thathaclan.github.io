/* App shell cache. Files open instantly from the phone's cache and are refreshed in the background;
   a new release installs a fresh cache and the page offers a reload. Data always comes live from the database. */
const CACHE = 'thatha-shell-1197bd04';
const SHELL = ['./', './index.html', './styles.css', './fonts.css', './supabase.js', './html2canvas.min.js', './jspdf.umd.min.js',
  './config.js', './seed.js', './api-demo.js', './api-supabase.js', './core.js', './busy.js', './effects.js', './view-dashboard.js', './view-lineage.js', './view-parents.js',
  './view-ledger.js', './view-events.js', './view-reports.js', './view-adoption.js', './view-summaries.js', './view-celebrate.js', './view-social.js', './view-stories.js', './view-react.js', './view-champions.js', './view-connect.js', './view-wallside.js', './view-pay.js', './view-paycontacts.js', './view-banking.js', './view-cards.js', './view-admin.js', './photo-editor.js', './command.js', './updates.js', './autofill.js', './app.js', './logo.png', './t-icon.png', './phone-icon-192.png', './au.svg'];
// 'reload' and 'no-cache' skip the browser's own 10-minute copy, so a new release never stores yesterday's files
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('sw.js') || u.pathname.endsWith('version.json') || u.pathname.includes('/desktop/')) return;
  // Stale-while-revalidate: answer from cache at once, refresh the copy in the background.
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: e.request.mode === 'navigate' });
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r && r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (await c.match('./index.html')) || Response.error();
  }));
});

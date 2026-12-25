// Offline shell: cache-first. Bump VERSION in sync with the VERSION file on every release, otherwise old files stay cached.
const VERSION = '1.3.0';
const CACHE = `timko-${VERSION}`;
const FILES = [
  './', 'index.html', 'VERSION', 'style.css', 'manifest.webmanifest', 'app.js', 'db.js', 'store.js', 'logic.js', 'norms.js', 'views/norm.js', 'format.js', 'ui.js', 'sheets.js', 'who.js',
  'views/today.js', 'views/history.js', 'views/charts.js', 'views/health.js', 'views/more.js', 'views/rows.js', 'views/teeth.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(e.request)));
});

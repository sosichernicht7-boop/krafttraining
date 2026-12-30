/* Hält die App offline bereit. Die Versionsnummer ändert sich mit jedem Stand, dann lädt der Browser alles neu. */
const V = 'kraft-4bc90514099d', FILES = ['./', ...["index.html", "fonts.css", "app.css", "figures.js", "exercises.js", "mobility.js", "coach.js", "rad.js", "store.js", "app.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png"]];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('kraft-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const page = e.request.mode === 'navigate';
  e.respondWith(caches.open(V).then(c => c.match(page ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});

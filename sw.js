// Offline-Speicher: Die App-Dateien werden auf dem Gerät gespeichert.
const CACHE = 'selbstoptimierung-v36';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './vendor/supabase.js', './interview.js?v=36', './plans.js?v=36', './klein.js?v=36', './erklaer.js?v=36', './lektion.js?v=36', './matura.js?v=36', './kurs.js?v=36', './pruefung.js?v=36', './cal.js?v=36', './coach.js?v=36', './connect.js?v=36', './essay.js?v=36', './app.js?v=36', './app.css?v=36', './fonts/urbanist.woff2', './fonts/figtree.woff2', './fonts/barlow700.woff2', './fonts/dmserif.woff2', './fonts/mono500.woff2'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
// Zuerst online versuchen (damit Updates sofort ankommen), sonst die gespeicherte Version.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request))
  );
});
// Mitteilung vom Server anzeigen (Satz, Überraschung oder Antreiber).
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch (_) { m = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(m.title || 'Selbstoptimierung', {
    body: m.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    data: { url: './' }
  }));
});
// Tippen auf die Mitteilung öffnet die App.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});

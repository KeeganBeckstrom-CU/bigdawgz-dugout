/* Basepaths: shows phone notifications (Dec 20, 2026). Only push and taps: it never caches or changes pages,
   so the app keeps loading and updating exactly as before. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  var here = new URL('./', self.registration.scope).href;
  var url = typeof d.url === 'string' && d.url.indexOf(new URL(self.registration.scope).origin) === 0 ? d.url : here;
  e.waitUntil(self.registration.showNotification(d.title || 'Basepaths', {
    body: d.body || '',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    icon: here + 'icon-192.png?v=3',
    badge: here + 'icon-192.png?v=3',
    data: { url: url }
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.url.split('#')[0] === url.split('#')[0] && 'focus' in c) { if (url.indexOf('#') > 0 && 'navigate' in c) c.navigate(url); return c.focus(); }
    }
    return self.clients.openWindow(url);
  }));
});

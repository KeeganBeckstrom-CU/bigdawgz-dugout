/* Basepaths: shows phone notifications (Dec 20, 2026). Only push and taps: it never caches or changes pages,
   so the app keeps loading and updating exactly as before. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

/* Dec 31: one alert per chat. A new message takes the older alert's place and keeps its last lines ("Coaches & parents (3)").
   iPhones don't replace an alert by its tag, so the older one is closed here. The app icon shows how many are waiting. */
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  var reg = self.registration, here = new URL('./', reg.scope).href;
  var url = typeof d.url === 'string' && d.url.indexOf(new URL(reg.scope).origin) === 0 ? d.url : here;
  e.waitUntil(up().then(function (all) {
    var old = d.chat && d.tag ? all.filter(function (n) { return n.data && n.data.tag === d.tag; }) : [], was = {};
    old.forEach(function (n) { if (n.data && n.data.lines && (n.data.at || 0) >= (was.at || 0)) was = n.data; });
    var lines = (was.lines || []).concat(d.line || d.body || '').slice(-3), n = (was.n || 0) + 1, now = Date.now();
    var body = d.chat && n > 1 ? lines.map(function (x) { return x.length > 90 ? x.slice(0, 89) + '\u2026' : x; }).join('\n') : d.body || '';
    return reg.showNotification((d.title || 'Basepaths') + (d.chat && n > 1 ? ' (' + n + ')' : ''), {
      body: body + (d.team ? '\n' + d.team : ''),
      tag: d.tag || undefined,
      renotify: !!d.tag && !(was.at && now - was.at < 60000),   /* a fast back-and-forth buzzes once a minute, not every message (Android) */
      icon: here + 'icon-192.png?v=3',
      badge: here + 'badge-96.png',
      data: { url: url, tag: d.tag || '', lines: lines, n: n, k: now, at: was.at && now - was.at < 60000 ? was.at : now }
    }).then(up).then(function (L) {   /* look again: on Android the older one is already gone, on an iPhone both are there */
      var gone = d.chat && d.tag ? L.filter(function (x) { return x.data && x.data.tag === d.tag && x.data.k !== now; }) : [];
      gone.forEach(function (x) { x.close(); }); return count(Math.max(1, L.length - gone.length));
    }).catch(function () {});
  }));
});
/* the alerts on this phone now. Never waits more than a second: showing the new one matters most. */
function up() {
  return Promise.race([new Promise(function (ok) { setTimeout(function () { ok([]); }, 1000); }),
    Promise.resolve().then(function () { return self.registration.getNotifications(); }).then(function (L) { return L || []; }, function () { return []; })]);
}
function count(n) { try { return Promise.resolve(n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(function () {}); } catch (e) { return Promise.resolve(); } }

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(up().then(function (l) { return count(l.length); }));
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c.url.split('#')[0] === url.split('#')[0] && 'focus' in c) { if (url.indexOf('#') > 0 && 'navigate' in c) c.navigate(url); return c.focus(); }
    }
    return self.clients.openWindow(url);
  }));
});

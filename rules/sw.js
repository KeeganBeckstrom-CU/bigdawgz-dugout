/* Keeps Ask the rulebook working at a field with no signal. It only looks after the rules/ page and the files that page uses.
   Always tries the network first, so updates come through; the saved copy is used when there's no answer in 4 seconds. */
var C = 'bp-rules-1', FILES = ['./', '../assets/net.js', '../assets/finance.css', '../assets/team-colors.css', '../assets/team-colors.js', '../assets/simple.css', '../assets/rulebook.css', '../assets/night.css', '../assets/rules-data.js', '../assets/rulebook.js', '../assets/simple.js', '../assets/auto-update.js', '../assets/fonts/ui/archivo.woff2'];
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open(C).then(function (c) { return Promise.all(FILES.map(function (f) { return c.add(new Request(f, { cache: 'no-cache' })).catch(function () {}); })); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (K) { return Promise.all(K.filter(function (k) { return /^bp-rules-/.test(k) && k !== C; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || /version\.json$/.test(u.pathname) || r.headers.get('range')) return;
  if (r.mode === 'navigate' && !/\/rules\/(index\.html)?$/.test(u.pathname)) return;
  var key = u.origin + u.pathname.replace(/index\.html$/, '');
  e.respondWith(new Promise(function (ok, no) {
    var done = 0, t = setTimeout(old, 4000);
    function old() { caches.open(C).then(function (c) { return c.match(key); }).then(function (m) { if (m && !done) { done = 1; ok(m); } }); }
    fetch(r).then(function (res) {
      clearTimeout(t); if (res.ok) { var k = res.clone(); e.waitUntil(caches.open(C).then(function (c) { return c.put(key, k); }).catch(function () {})); }
      if (!done) { done = 1; ok(res); }
    }, function (x) { clearTimeout(t); caches.open(C).then(function (c) { return c.match(key); }).then(function (m) { if (done) return; done = 1; if (m) ok(m); else no(x); }); });
  }));
});

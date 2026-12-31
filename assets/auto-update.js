/* Auto-update: players never have to close the app to get a new version.
   Every page carries <meta name="bp-build" content="…"> and the site has version.json with the newest build
   (tools/stamp.py sets both before each push). When the app is opened again, comes back to the front,
   or every few minutes, it checks version.json. If there's a newer build it refreshes this page's files
   in the phone's cache and reloads, but only when nothing is open or being typed, so no one loses work. */
(function () {
  var meta = document.querySelector('meta[name="bp-build"]'), cur = meta && meta.content;
  if (!cur || location.protocol === 'file:') return;
  var root = new URL(document.querySelector('script[src$="auto-update.js"]').src, location.href).href.replace(/assets\/auto-update\.js.*$/, '');
  /* this page's address with the update mark set or taken off; everything else in it stays, such as which game is open */
  function here(u) { var q = new URLSearchParams(location.search); if (u) q.set('u', u); else q.delete('u'); q = q.toString(); return location.pathname + (q ? '?' + q : '') + location.hash; }
  try { if (/[?&]u=/.test(location.search)) history.replaceState(null, '', here()); } catch (e) {}
  var last = 0, waiting = null;

  function busy() {
    if (document.documentElement.dataset.game) return true;                   /* an arcade game is being played */
    var a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'hidden') return true;
    if (document.querySelector('#zdp.on, #zfilm.on, #zact.on')) return true;
    try { if (typeof G !== 'undefined' && G) return true; } catch (e) {}       /* a game in the team app */
    try { if (document.querySelector('.game-live, .playing, #stage.on')) return true; } catch (e) {}
    try { if (typeof sheet !== 'undefined' && Array.isArray(sheet) && sheet.length && sheet[0] !== 'vid') return true; } catch (e) {}
    try { if (window.CC && CC.sh) return true; } catch (e) {}
    var s = document.querySelector('#zcsheet'); if (s && s.offsetParent) return true;
    return false;
  }
  async function go(build) {
    if (sessionStorage.getItem('bp-upd-' + build)) return;           /* never loop */
    sessionStorage.setItem('bp-upd-' + build, '1');
    /* refresh this page's own scripts and styles in the cache so the reload gets the new ones */
    var urls = [].slice.call(document.querySelectorAll('script[src], link[rel="stylesheet"][href]')).map(function (e) { return e.src || e.href; })
      .filter(function (u) { return u.indexOf(location.origin) === 0; });
    urls.push(location.origin + here().replace(/#.*$/, ''));           /* and the page itself, for the next visit */
    await Promise.all(urls.map(function (u) { return fetch(u, { cache: 'reload' }).catch(function () {}); }));
    if (busy()) { sessionStorage.removeItem('bp-upd-' + build); tryNow(build); return; }   /* they started something while we were fetching */
    try { if (typeof NET !== 'undefined' && NET && typeof netFlush === 'function') await netFlush(); } catch (e) {}
    try { if (window.zTeamSync && zTeamSync.push) await zTeamSync.push(); } catch (e) {}
    location.replace(here(build));
  }
  function tryNow(build) {
    if (!busy()) { waiting = null; go(build); return; }
    waiting = build; setTimeout(function () { if (waiting === build) tryNow(build); }, 5000);
  }
  async function check(force) {
    if (!force && Date.now() - last < 20000) return; last = Date.now();
    try {
      var j = await fetch(root + 'version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); });
      if (j && j.build && j.build !== cur) tryNow(j.build);
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
  addEventListener('pageshow', function (e) { if (e.persisted) check(true); });
  addEventListener('focus', function () { check(); });
  setInterval(function () { if (document.visibilityState === 'visible') check(true); }, 180000);
  setTimeout(function () { check(true); }, 1500);
})();

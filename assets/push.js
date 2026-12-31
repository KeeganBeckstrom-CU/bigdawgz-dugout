/* Phone notifications (Dec 20, 2026).
   - window.zPush: is this phone able to get them, turn them on/off, which kinds this person wants, send one.
   - Sending goes to the "push" edge function (supabase/functions/push). The database (basepaths-push.sql,
     dg_push_plan) decides who gets it and what it says; the app only says what just happened.
   - Hooks here: coach announcement (annAdd), "Can't make it" (dz_rsvp_set), a parent's sore-arm flag
     (parentPush kind 'pain'), a join request (dz_org_join). Homework and schedule changes are in coach-cal.js,
     forms in simple.js, chat in parents-chat/. Kinds: ann, chat, hw, sched, coach (see dz_push_prefs).
   Loads before simple.js. Does nothing with sample data (no NET) except draw the page. */
(function () {
  var SITE = /\/bigdawgz-dugout-next\//.test(location.pathname) ? 'test' : 'live';
  function safe(f, d) { try { return f(); } catch (e) { return d; } }
  function net() { return safe(function () { return !!(NET && NET.url && TOK); }, false); }
  function peek() { return safe(function () { return !!S.peek; }, false); }
  function fnUrl() { return NET.url.replace(/\/$/, '') + '/functions/v1/push'; }
  async function call(body) {
    var r; try { r = await fetch(fnUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: NET.key }, body: JSON.stringify(body) }); }
    catch (e) { throw new Error('offline'); }
    var j = await r.json().catch(function () { return null; });
    if (!r.ok || !j || j.error) throw new Error((j && j.error) || 'push_failed');
    return j;
  }
  var LOG = [];   /* what this phone asked to send (the checks read it) */
  function send(kind, data) {
    LOG.push({ kind: kind, data: data || {} });
    if (!net() || peek()) return Promise.resolve(null);
    return call({ action: 'send', tok: TOK, kind: kind, data: data || {}, site: SITE }).catch(function (e) { if (kind === 'test') throw e; return null; });
  }

  /* ---- this phone ---- */
  var iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var standalone = safe(function () { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }, false);
  function supported() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function u8(b64) {
    var t = String(b64).replace(/[^A-Za-z0-9_-]/g, ''), s = (t + '='.repeat((4 - t.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'), raw = atob(s), a = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i);
    return a;
  }
  async function reg() {
    var r = await navigator.serviceWorker.register('sw.js', { scope: './' });
    await navigator.serviceWorker.ready; return r;
  }
  /* where things stand: 'sample' | 'ios-home' | 'unsupported' | 'blocked' | 'off' | 'on' */
  async function state() {
    if (!net()) return 'sample';
    if (!supported()) return iOS && !standalone ? 'ios-home' : 'unsupported';
    if (Notification.permission === 'denied') return 'blocked';
    var r = await navigator.serviceWorker.getRegistration('./').catch(function () { return null; });
    var s = r && await r.pushManager.getSubscription().catch(function () { return null; });
    return s && Notification.permission === 'granted' ? 'on' : 'off';
  }
  /* the server's public key and this phone's worker are fetched ahead of time, so after "Allow" the phone
     can sign up with its push service right away (iPhones refuse if it waits on the network first) */
  var KEY = safe(function () { return localStorage.getItem('bp-push-key') || ''; }, '');
  function getKey() { return KEY ? Promise.resolve(KEY) : call({ action: 'key' }).then(function (k) { KEY = k.key; try { localStorage.setItem('bp-push-key', KEY); } catch (e) {} return KEY; }); }
  setTimeout(function () { if (net() && supported()) { reg().catch(function () {}); getKey().catch(function () {}); } }, 2500);
  function step(name, e) { var x = new Error(name + ': ' + ((e && (e.name + ' ' + e.message)) || e)); x.step = name; return x; }
  async function on() {
    if (!net()) throw new Error('sample');
    if (!supported()) throw new Error(iOS && !standalone ? 'ios-home' : 'unsupported');
    var p = await Notification.requestPermission();   /* must come first, straight from the tap */
    if (p !== 'granted') throw new Error(p === 'denied' ? 'blocked' : 'not_now');
    var r, key, s;
    try { r = (await navigator.serviceWorker.getRegistration('./')) || await reg(); } catch (e) { throw step('worker', e); }
    try { key = u8(await getKey()); } catch (e) { throw step('key', e); }
    try {
      s = await r.pushManager.getSubscription();
      if (s && s.options && s.options.applicationServerKey) {
        var old = new Uint8Array(s.options.applicationServerKey), same = old.length === key.length && old.every(function (x, i) { return x === key[i]; });
        if (!same) { await s.unsubscribe(); s = null; }
      }
      if (!s) s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    } catch (e) { throw step('signup', e); }
    try { await rpc('dz_push_sub', { p_tok: TOK, p_sub: s.toJSON(), p_ua: navigator.userAgent.slice(0, 120) }); } catch (e) { throw step('save', e); }
    return 'on';
  }
  async function off() {
    var r = await navigator.serviceWorker.getRegistration('./').catch(function () { return null; });
    var s = r && await r.pushManager.getSubscription().catch(function () { return null; });
    if (s) { var ep = s.endpoint; await s.unsubscribe().catch(function () {}); if (net()) await rpc('dz_push_unsub', { p_tok: TOK, p_endpoint: ep }).catch(function () {}); }
    return 'off';
  }
  async function prefs(k) { if (!net()) return { kinds: {}, phones: 0 }; return rpc('dz_push_prefs', k ? { p_tok: TOK, p_kinds: k } : { p_tok: TOK }); }
  /* a phone that already said yes stays saved for whoever is signed in on it now */
  async function refresh() {
    if (!net() || !supported() || Notification.permission !== 'granted') return;
    var r = await navigator.serviceWorker.getRegistration('./').catch(function () { return null; });
    var s = r && await r.pushManager.getSubscription().catch(function () { return null; });
    if (s) rpc('dz_push_sub', { p_tok: TOK, p_sub: s.toJSON(), p_ua: navigator.userAgent.slice(0, 120) }).catch(function () {});
  }
  var refreshed = '';
  setInterval(function () { var t = safe(function () { return TOK; }, ''); if (t && t !== refreshed) { refreshed = t; refresh(); } }, 4000);

  /* Dec 31: opening the app clears the number on its icon; opening the bell or a chat clears those alerts off the lock screen */
  function icon0() { safe(function () { if (navigator.clearAppBadge) navigator.clearAppBadge().catch(function () {}); }); }
  function tidy() {
    icon0(); safe(function () { navigator.serviceWorker.getRegistration('./').then(function (r) { return r && r.getNotifications ? r.getNotifications() : []; }).then(function (L) { L.forEach(function (n) { n.close(); }); }).catch(function () {}); });
  }
  icon0(); document.addEventListener('visibilitychange', function () { if (!document.hidden) icon0(); });

  window.zPush = { tidy: tidy, send: send, state: state, on: on, off: off, prefs: prefs, test: function () { return send('test', {}); }, log: LOG, site: SITE, iOS: iOS, standalone: standalone };

  /* ---- hooks: things that just happened ---- */
  if (typeof annAdd === 'function') {
    var _ann = annAdd;
    annAdd = function () {
      var t = safe(function () { return (document.getElementById('annt').value || '').trim(); }, ''), n = (S.ann || []).length;
      var r = _ann.apply(this, arguments);
      if (t && (S.ann || []).length > n) send('ann', { text: t }).then(function (x) {   /* tell the coach how it went */
        if (!net() || peek()) return;
        toast(!x ? 'Posted in the app, but phone notifications didn\u2019t go out.' : x.sent ? 'Posted. Sent to ' + x.sent + ' phone' + (x.sent === 1 ? '' : 's') + '.' : 'Posted. No phones have notifications on yet.');
      });
      return r;
    };
  }
  if (typeof parentPush === 'function') {
    var _pp = parentPush;
    parentPush = async function (kid, item) {
      var ok = await _pp.apply(this, arguments);
      if (ok && item && item.kind === 'pain') send('arm', { kid: kid });
      return ok;
    };
  }
  if (typeof rpc === 'function') {
    var _rpc = rpc;
    rpc = async function (fn, a) {
      var r = await _rpc.apply(this, arguments);
      safe(function () {
        if (fn === 'dz_org_join' && a && a.p_org && !(r && r.status === 'active')) send('join', { org: a.p_org });
        if (fn === 'dz_rsvp_set' && a && a.p_out) {
          var e = (schedList() || []).filter(function (x) { return x.id === a.p_event; })[0];
          var day = e && e.d ? new Date(e.d + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '';
          send('out', { event: a.p_event, kid: a.p_kid, text: e ? e.t + (day ? ' · ' + day : '') + (e.time ? ' · ' + e.time : '') : '' });
        }
      });
      return r;
    };
  }
})();

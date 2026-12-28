/* Announcements (Dec 28, 2026): one list, in Chat > Announcements (room 'ann', supabase/basepaths-announcements.sql).
   Coaches post there or from Today > Post announcement; both land in the same place. The app keeps S.ann filled from
   it, so Home, Schedule and the bell show the same messages. Adds the newest one to the parent's and player's first
   screen, and a count on the Chat tab until it's been read. Loads after simple.js and push.js. */
(function () {
  if (typeof render !== 'function' || !window.zUI) return;
  function safe(f, d) { try { var v = f(); return v == null ? d : v; } catch (e) { return d; } }
  function net() { return safe(function () { return !!(NET && TOK) && !S.peek; }, false); }
  function role() { return safe(function () { return zUI.role(); }, ''); }
  var CHAT = '../parents-chat/#ann', L = null, OK = false, busy = false, at = 0, tok = '';
  function day(t) { var d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function apply() { if (L) S.ann = L.slice(-20).map(function (m) { return { id: 'c' + m.id, t: m.body, at: day(m.at), n: m.id, mine: m.mine }; }); }
  function pull(force) {
    if (busy || !net() || !/^(coach|parent|player)$/.test(role()) || (!force && Date.now() - at < 60000)) return Promise.resolve();
    busy = true; at = Date.now(); var t0 = TOK;
    return rpc('dz_pchat_get', { p_tok: TOK, p_after: 0, p_room: 'ann' }).then(function (r) {
      busy = false; if (t0 !== TOK) return; var was = JSON.stringify((L || []).map(function (m) { return m.id; }));
      L = r.msgs || []; OK = true; apply(); if (JSON.stringify(L.map(function (m) { return m.id; })) !== was && !document.querySelector('textarea:focus,input:focus')) render(); else dress();
    }, function () { busy = false; });   /* not switched on yet, or offline: what the app already had stays */
  }
  if (typeof applyServer === 'function') { var _as = applyServer; applyServer = function () { var x = _as.apply(this, arguments); safe(apply); return x; }; }
  setInterval(function () { var t = safe(function () { return TOK; }, ''); if (t !== tok) { tok = t; L = null; OK = false; at = 0; } if (!document.hidden) pull(false); }, 3000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) pull(true); });

  /* posting from Today */
  var _add = annAdd;
  annAdd = function () {
    if (!net() || !OK) return _add.apply(this, arguments);
    var el = document.getElementById('annt'), t = ((el && el.value) || '').trim(); if (!t) { toast('Type the announcement first'); return; }
    if (annAdd.busy) return; annAdd.busy = true;
    rpc('dz_pchat_send', { p_tok: TOK, p_body: t, p_room: 'ann' }).then(function () {
      annAdd.busy = false; if (el) { el.value = ''; el.blur(); }
      toast('Posted'); pull(true);
      return zPush.send('chat', {}).then(function (x) { toast(!x ? 'Posted in the app, but phone notifications didn\u2019t go out.' : x.sent ? 'Posted. Sent to ' + x.sent + ' phone' + (x.sent === 1 ? '' : 's') + '.' : 'Posted. No phones have notifications on yet.'); });
    }, function (e) { annAdd.busy = false; toast(/bad_words/.test(e && e.message) ? 'Not posted. Keep it clean.' : 'Not posted. Check your connection and try again.'); });
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-a^="anndel:c"]'); if (!b || !net()) return; e.preventDefault(); e.stopImmediatePropagation();
    rpc('dz_pchat_del', { p_tok: TOK, p_id: +b.dataset.a.slice(8), p_room: 'ann' }).then(function () { toast('Deleted'); pull(true); }, function () { toast('Not deleted. Try again.'); });
  }, true);

  /* anything that used to open the Announcements page (More, the bell, a notification) opens the room */
  zUI.view('znews', 'coach parent player', { coach: 'chat', parent: 'chat', player: 'me' }, function () { setTimeout(function () { if (view === 'znews') location.replace(CHAT); }, 0); return zUI.title('Announcements') + '<div class="sm-note">Opening\u2026</div>'; });

  function unread() { var s = +safe(function () { return localStorage.getItem('bp-ann-seen'); }, 0) || 0; return (L || []).filter(function (m) { return !m.mine && m.id > s; }).length; }
  function dress() {
    var ta = document.getElementById('annt'); if (ta && OK) ta.maxLength = 1000;
    var n = unread(), a = document.querySelector('#zbar a[href*="parents-chat"]');
    if (a) { var i = a.querySelector('i.z-ann'); if (n && !i) { i = document.createElement('i'); i.className = 'z-ann'; a.appendChild(i); } if (i) { if (n) i.textContent = n > 9 ? '9+' : n; else i.remove(); } a.setAttribute('aria-label', n ? 'Chat, ' + n + ' new announcement' + (n === 1 ? '' : 's') : 'Chat'); }
    var r = role(), m = document.querySelector('#app > main'); if (!m || !(r === 'parent' && view === 'fam' || r === 'player' && view === 'home')) return;
    var x = (S.ann || []).slice(-1)[0], old = m.querySelector('.z-annc'); if (old) old.remove();
    if (!x || (!n && Date.now() - new Date(x.at + 'T12:00').getTime() > 7 * 864e5)) return;
    var c = document.createElement('a'); c.className = 'sm-card z-annc' + (n ? ' new' : ''); c.href = CHAT;
    c.innerHTML = '<small>\uD83D\uDCE3 Announcement from your coach' + (n ? ' <em>New</em>' : '') + '</small><b>' + zUI.E(x.t.length > 160 ? x.t.slice(0, 157) + '\u2026' : x.t) + '</b><span>Read all announcements \u203A</span>';
    var after = m.querySelector('.sm-pask') || m.querySelector('.sm-title') || m.querySelector('.sm-toprow'); if (after && after.parentNode === m) after.after(c); else m.prepend(c);
  }
  var st = document.createElement('style'); st.textContent = '.z-annc{display:block;margin:4px 0 14px;color:inherit;text-decoration:none}.z-annc.new{border-color:var(--ta,#FFC93D)!important;border-width:2px}.z-annc small{display:block;font-size:14px;font-weight:600;color:rgba(255,255,255,.88)}.z-annc em{font-style:normal;font-weight:800;font-size:12px;padding:2px 8px;border-radius:6px;background:var(--ta,#FFC93D);color:#1a1208;margin-left:4px}.z-annc b{display:block;margin:6px 0;font-size:18px;line-height:1.4;overflow-wrap:anywhere}.z-annc span{font-size:15px;font-weight:600;text-decoration:underline;text-underline-offset:4px}'; document.head.appendChild(st);
  var _r = render; render = function () { _r.apply(this, arguments); safe(dress); setTimeout(function () { safe(dress); }, 60); };
  safe(dress);
})();

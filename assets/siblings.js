/* Family members (siblings).
   A sibling is a regular player account the coach marks as family: they get every game, the Arcade,
   cards and the leaderboards, but they don't show with the players (roster, Masterfile, dues, families,
   homework counts). Saved in the team save as S.sibs = { playerId: 1 (family) | 0 (back on the roster) },
   and S.sibOf = { playerId: brother/sister's playerId } when the coach says whose sibling they are.
   Players can invite a brother or sister: a link (copy it, or show a QR code). Whoever joins the team
   through that link is marked as a sibling automatically (their record gets sibOf); the coach can move
   anyone back to the roster. Loads before app-paint.js so it can read the invite link first. */
(function () {
  var KEY = 'bp-sib-invite';
  function safe(f, d) { try { return f(); } catch (e) { return d; } }
  function E(s) { return safe(function () { return esc(String(s == null ? '' : s)); }, ''); }
  function getInv() { return safe(function () { return JSON.parse(localStorage.getItem(KEY) || 'null'); }, null); }
  function setInv(v) { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) {} }

  /* ---- an invite link: app/#sib=<team>&by=<name>&pid=<player>&t=<team name> ---- */
  (function () {
    var h = decodeURIComponent(location.hash.replace(/^#/, '')); if (!/(^|&)sib=/.test(h)) return;
    var o = {}; h.split('&').forEach(function (x) { var i = x.indexOf('='); if (i > 0) o[x.slice(0, i)] = x.slice(i + 1); });
    setInv({ org: o.sib, by: o.by || '', pid: o.pid || '', t: o.t || 'the team', at: Date.now() });
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
  })();

  function ofWho(p) { return (S.sibOf || {})[p.id] || p.sibOf; }
  function isSib(p) { var m = S.sibs || {}; return m[p.id] === 1 || (m[p.id] !== 0 && !!p.sibOf); }
  function mark() {
    (S.players || []).forEach(function (p) {
      if (p.id === 'preview' || p.id === 'coach-play') return;
      if (isSib(p)) { p.sib = 1; if (safe(function () { return isCoach(); }, false)) p.tmp = 1; }
      else if (p.sib) { delete p.sib; delete p.tmp; }
    });
  }

  /* ---- the team save carries S.sibs ---- */
  var td = teamDoc; teamDoc = function () { var d = td.apply(this, arguments); d.sibs = S.sibs || null; d.sibOf = S.sibOf || null; return d; };
  var tdo = teamDocOf; teamDocOf = function (b) { var d = tdo.apply(this, arguments); d.sibs = (b && b.sibs) || null; d.sibOf = (b && b.sibOf) || null; return d; };
  var as = applyServer; applyServer = function (r) {
    var T = (r && r.team) || {};
    var d = as.apply(this, arguments);
    try { if (S) { S.sibs = T.sibs || null; S.sibOf = T.sibOf || null; mark(); } } catch (e) {}
    try { claim(); } catch (e) {}
    return d;
  };

  /* the invited sibling: once they're in the team as a player, mark their own record */
  function claim() {
    var inv = getInv(); if (!inv) return;
    if (safe(function () { return !NET || !ME || isCoach() || isParent(); }, true)) return;
    var p = safe(function () { return me(); }, null); if (!p) return;
    var org = safe(function () { return (BP.org && BP.org.id) || window._zOrg; }, null);
    if (inv.org && org && inv.org !== org) return;
    if (inv.pid && inv.pid === p.id) { setInv(null); return; }   /* the inviting player opened their own link */
    if (!p.sibOf) { p.sibOf = inv.pid || 'yes'; p.sib = 1; setTimeout(function () { try { save(); } catch (e) {} }, 0); }
    setInv(null);
  }

  function setSib(id, on, of) {
    S.sibs = S.sibs || {}; S.sibs[id] = on ? 1 : 0;
    S.sibOf = S.sibOf || {}; if (on && of) S.sibOf[id] = of; else if (!on) delete S.sibOf[id];
    var p = (S.players || []).filter(function (x) { return x.id === id; })[0];
    if (p) { if (on) { p.sib = 1; p.tmp = 1; } else { delete p.sib; delete p.tmp; } }
    save(); toast(on ? (p ? p.n.split(' ')[0] + ' is now listed as a sibling' : 'Done') : (p ? p.n.split(' ')[0] + ' is back on the roster' : 'Done')); render();
  }

  window.zSetSib = setSib;   /* Team requests can approve someone straight in as a sibling */

  /* ---- coach: Family members on the Players tab ---- */
  function famHTML() {
    var sibs = S.players.filter(function (p) { return p.sib; }), roster = S.players.filter(function (p) { return !p.tmp; });
    return '<section class="zsib" id="zsibs"><h3>👨‍👩‍👦 Family members <small>siblings</small></h3>' +
      '<p>They play every game, open packs and show up on the leaderboards, but they aren\'t on the roster, homework, dues or family lists.</p>' +
      (sibs.length ? '<div class="zsib-l">' + sibs.map(function (p) {
        var by = (S.players || []).filter(function (x) { return x.id === ofWho(p); })[0];
        return '<div class="zsib-r"><span class="zav" style="--c:' + E(p.col) + '"><b>' + E(p.num || '') + '</b></span><span><b>' + E(p.n) + '</b><small>' + (by ? E(by.n.split(' ')[0]) + '\'s sibling · ' : '') + E(safe(function () { return level(p.xp).n; }, '')) + ' · ' + (p.xp || 0) + ' XP</small></span><button class="ghost sm" data-a="zsib:off:' + E(p.id) + '">Back to roster</button></div>';
      }).join('') + '</div>' : '<p class="zsib-e">No family members yet.</p>') +
      (roster.length ? '<div class="zsib-add"><select id="zsibp" aria-label="Player to make a family member"><option value="">Pick a player…</option>' + roster.map(function (p) { return '<option value="' + E(p.id) + '">' + E(p.n) + (p.num ? ' #' + E(p.num) : '') + '</option>'; }).join('') + '</select><select id="zsibof" aria-label="Whose brother or sister"><option value="">Sibling of… (optional)</option>' + roster.map(function (p) { return '<option value="' + E(p.id) + '">' + E(p.n) + (p.num ? ' #' + E(p.num) : '') + '</option>'; }).join('') + '</select><button class="cta sm" data-a="zsib:on">Make family</button></div>' : '') +
      '</section>';
  }

  /* ---- player: invite a brother or sister ---- */
  function link() {
    var p = me(), org = safe(function () { return BP.org && BP.org.id; }, '') || 'team';
    var t = safe(function () { return BP.org && BP.org.name; }, '') || S.team || 'the team';
    var base = location.origin + location.pathname.replace(/index\.html$/, '');
    return base + '#sib=' + encodeURIComponent(org) + '&by=' + encodeURIComponent(String(p.n || '').split(' ')[0]) + '&pid=' + encodeURIComponent(p.id) + '&t=' + encodeURIComponent(t);
  }
  function qrSVG(text) {
    if (typeof qrcode !== 'function') return '';
    var q = qrcode(0, 'M'); q.addData(text); q.make();
    var n = q.getModuleCount(), m = 3, sz = n + m * 2, d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
    return '<svg viewBox="0 0 ' + sz + ' ' + sz + '" role="img" aria-label="QR code for the invite link" shape-rendering="crispEdges"><rect width="' + sz + '" height="' + sz + '" rx="2" fill="#fff4dc"/><path d="' + d + '" fill="#2a1406"/></svg>';
  }
  function invCard() {
    return '<section class="zsibinv"><span aria-hidden="true">👨‍👩‍👧</span><div><b>Invite a brother or sister</b><small>They can play every game and get on the leaderboards with you.</small></div><button class="cta sm" data-a="zsib:inv">Invite</button></section>';
  }
  function openInv() {
    var u = link(), o = document.getElementById('zsibm'); if (!o) { o = document.createElement('div'); o.id = 'zsibm'; document.body.appendChild(o); }
    o.className = 'on';
    o.innerHTML = '<div class="zsibm-bg" data-zsibx></div><div class="zsibm-sh" role="dialog" aria-modal="true" aria-label="Invite a brother or sister" tabindex="-1"><button class="zsibm-x" data-zsibx aria-label="Close">✕</button>' +
      '<small>Invite a brother or sister</small><h3>Scan to join ' + E(safe(function () { return BP.org && BP.org.name; }, '') || S.team || 'the team') + '</h3>' +
      '<div class="zsibm-qr">' + qrSVG(u) + '</div>' +
      '<p>Or send them this link. They make an account, ask to join, and once Coach says yes they\'re in as your family.</p>' +
      '<div class="zsibm-l"><input readonly value="' + E(u) + '" aria-label="Invite link"><button class="cta sm" data-zsibc>Copy link</button></div>' +
      (navigator.share ? '<button class="ghost zsibm-s" data-zsibs>Share…</button>' : '') + '</div>';
    setTimeout(function () { var s = o.querySelector('.zsibm-sh'); if (s) s.focus(); }, 30);
  }
  function closeInv() { var o = document.getElementById('zsibm'); if (o) { o.className = ''; o.innerHTML = ''; } }

  /* ---- someone opened an invite link ---- */
  function invBanner(signedIn) {
    var v = getInv(); if (!v) return '';
    return '<section class="zsibj"><b>🎉 ' + (v.by ? E(v.by) + ' invited you' : 'You\'re invited') + ' to ' + E(v.t) + '!</b>' +
      '<p>' + (signedIn ? 'Ask to join as ' + (v.by ? E(v.by) + '\'s' : 'a player\'s') + ' brother or sister. You\'ll get every game and the leaderboards once Coach says yes.' : 'Make your own account (or sign in), then come back here to join as ' + (v.by ? E(v.by) + '\'s' : 'a') + ' brother or sister.') + '</p>' +
      (signedIn ? '<div><button class="cta" data-a="zsib:join">Ask to join</button><button class="ghost" data-a="zsib:forget">Not now</button></div>' : '') + '</section>';
  }
  window.zSibBanner = function () { return getInv() ? invBanner(!!safe(function () { return TOK || localStorage.getItem('dz-token'); }, null)) : ''; };
  async function join() {
    var v = getInv(); if (!v) return;
    try { if (!TOK) TOK = localStorage.getItem('dz-token'); } catch (e) {}
    try {
      var r = await rpc('dz_org_join', { p_tok: TOK, p_org: v.org, p_role: 'player' });
      toast(r && r.status === 'active' ? 'You\'re in!' : 'Asked! Coach will let you in.');
      try { await bpLoadHome(); } catch (e) {}
      if (r && r.status === 'active') { try { await bpEnter(v.org); } catch (e) {} } else render();
    } catch (e) {
      var m = String(e.message || '');
      toast(/grownups/.test(m) ? 'This is a grown-up\'s account. Make the kid their own sign-in under My players, then open the link on their profile.' : safe(function () { return nmsg(e); }, 'Couldn\'t send that. Try again.'));
    }
  }

  /* ---- put it all on screen ---- */
  var r0 = render;
  render = function () {
    r0.apply(this, arguments);
    try {
      var app = document.getElementById('app'); if (!app) return;
      var coach = safe(function () { return isCoach(); }, false), parent = safe(function () { return isParent(); }, false);
      if (coach && view === 'team' && !S.peek && (window._ct || 'players') === 'players') {
        var m = app.querySelector('main'); if (m && !m.querySelector('#zsibs')) m.insertAdjacentHTML('beforeend', famHTML());
      }
      if (!coach && !parent && !S.peek && view === 'home' && safe(function () { return me(); }, null)) {
        var h = app.querySelector('main'); if (h && !h.querySelector('.zsibinv')) h.insertAdjacentHTML('beforeend', invCard());
      }
      var net = safe(function () { return !!NET; }, false);
      if (net && getInv() && !app.querySelector('.zsibj')) {
        var signed = safe(function () { return !!TOK; }, false);
        var tokNow = signed || !!safe(function () { return localStorage.getItem('dz-token'); }, null);
        if (view === 'zlaunch') { var z = app.querySelector('.zl-brand'); if (z) z.insertAdjacentHTML('afterend', invBanner(tokNow)); }
        else if (view === 'auth' || (signed && (view === 'bphome' || view === 'bwwho'))) {
          var first = app.querySelector('.pick, .bp, main, div'); if (first) first.insertAdjacentHTML('afterbegin', invBanner(signed && view === 'bphome'));
        }
      }
    } catch (e) {}
  };

  window.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('[data-zsibx]')) { closeInv(); return; }
    var c = e.target.closest('[data-zsibc]');
    if (c) { var i = document.querySelector('#zsibm input'); var u = i ? i.value : link(); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { toast('Link copied'); }, function () { if (i) { i.select(); try { document.execCommand('copy'); toast('Link copied'); } catch (x) {} } }); return; }
    if (e.target.closest('[data-zsibs]')) { navigator.share({ title: 'Join my team', text: 'Join me on the team app!', url: link() }).catch(function () {}); return; }
    var t = e.target.closest('[data-a^="zsib:"]'); if (!t) return;
    e.stopImmediatePropagation(); e.preventDefault();
    var a = t.dataset.a.split(':');
    if (a[1] === 'inv') openInv();
    else if (a[1] === 'on') { var s = document.getElementById('zsibp'), o = document.getElementById('zsibof'); if (!s || !s.value) toast('Pick a player first'); else if (o && o.value === s.value) toast('Pick a different player for "Sibling of"'); else setSib(s.value, true, o && o.value); }
    else if (a[1] === 'off') setSib(a.slice(2).join(':'), false);
    else if (a[1] === 'join') join();
    else if (a[1] === 'forget') { setInv(null); render(); }
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeInv(); });

  try { if (S && S.players) mark(); } catch (e) {}   /* the on-device test team keeps S.sibs in its own save */

  var st = document.createElement('style');
  st.textContent =
    '.zsib{margin:18px 0 8px;padding:14px;border-radius:18px;background:rgba(40,20,8,.45);box-shadow:inset 0 0 0 1.5px rgba(255,227,168,.22);color:#fff4dc;font-family:Fredoka,sans-serif}' +
    '.zsib h3{margin:0;font:700 19px Fredoka,sans-serif;color:#ffe27a}.zsib h3 small{font:500 13px Fredoka,sans-serif;color:#f3d9ae;margin-left:6px}.zsib>p{margin:4px 0 10px;font:500 13.5px Fredoka,sans-serif;color:#f3e2c0}' +
    '.zsib-l{display:flex;flex-direction:column;gap:6px;margin-bottom:10px}.zsib-r{display:grid;grid-template-columns:36px 1fr auto;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;background:rgba(40,20,8,.5)}' +
    '.zsib-r .zav{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--c,#ffd35a)}.zsib-r .zav b{color:#fff;font:700 14px Fredoka,sans-serif;text-shadow:0 1px 2px rgba(0,0,0,.5)}' +
    '.zsib-r span:nth-child(2){display:flex;flex-direction:column;min-width:0}.zsib-r b{font:700 15px Fredoka,sans-serif}.zsib-r small{font:500 12px Fredoka,sans-serif;color:#f3d9ae}.zsib-e{font:500 13.5px Fredoka,sans-serif;color:#f3d9ae}' +
    '.zsib-add{display:flex;flex-wrap:wrap;gap:8px}.zsib-add select{flex:1 1 40%;min-width:0}' +
    '.zsibinv{display:flex;align-items:center;gap:12px;margin:16px 0;padding:14px;border-radius:18px;background:linear-gradient(180deg,rgba(255,211,90,.18),rgba(40,20,8,.5));box-shadow:inset 0 0 0 1.5px rgba(255,211,90,.45);color:#fff4dc;font-family:Fredoka,sans-serif}' +
    '.zsibinv>span{font-size:30px}.zsibinv div{flex:1;display:flex;flex-direction:column}.zsibinv b{font:700 16px Fredoka,sans-serif}.zsibinv small{font:500 13px Fredoka,sans-serif;color:#f3d9ae}' +
    '#zsibm{display:none}#zsibm.on{display:block;position:fixed;inset:0;z-index:9999}.zsibm-bg{position:absolute;inset:0;background:rgba(15,7,2,.6)}' +
    '.zsibm-sh{position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:min(440px,100%);box-sizing:border-box;max-height:92vh;overflow:auto;padding:18px 16px calc(18px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;background:linear-gradient(180deg,#7a4a26,#4e2c14);box-shadow:0 -10px 40px rgba(0,0,0,.5),inset 0 0 0 2px #ffd35a;color:#fff4dc;font-family:Fredoka,sans-serif;text-align:center;outline:none}' +
    '.zsibm-sh>small{font:600 12.5px Fredoka,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#ffe27a}.zsibm-sh h3{margin:2px 0 12px;font:700 22px Fredoka,sans-serif}' +
    '.zsibm-x{position:absolute;right:14px;top:14px;width:38px;height:38px;border:0;border-radius:50%;background:rgba(40,20,8,.6);color:#ffe27a;font:700 18px Fredoka,sans-serif;cursor:pointer}' +
    '.zsibm-qr{width:min(240px,70vw);margin:0 auto;padding:10px;border-radius:18px;background:rgba(40,20,8,.55);box-shadow:inset 0 0 0 2px #ffd35a}.zsibm-qr svg{display:block;width:100%;height:auto;border-radius:10px}' +
    '.zsibm-sh p{margin:12px 4px;font:500 14px Fredoka,sans-serif;color:#f3e2c0}' +
    '.zsibm-l{display:flex;gap:8px}.zsibm-l input{flex:1;min-width:0;padding:10px 12px!important;border:0;border-radius:12px;background:rgba(0,0,0,.3)!important;color:#fff4dc!important;font:500 13px Fredoka,sans-serif!important}' +
    '.zsibm-s{margin-top:10px;width:100%}' +
    '.zsibj{margin:0 0 14px;padding:14px;border-radius:18px;background:linear-gradient(180deg,rgba(255,211,90,.25),rgba(40,20,8,.6));box-shadow:inset 0 0 0 2px #ffd35a;color:#fff4dc;font-family:Fredoka,sans-serif;text-align:left}.zsibj b{font:700 17px Fredoka,sans-serif;color:#ffe27a}.zsibj p{margin:6px 0 10px;font:500 14px Fredoka,sans-serif}.zsibj div{display:flex;gap:8px}.zsibj button{flex:1}';
  document.head.appendChild(st);
})();

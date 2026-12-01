/* Opening the app (team database on) — Nov 30, 2026:
   - The last account used on this phone signs in by itself, then "My teams" opens so you pick the team
     (the app never picks the team for you). "Sign in with a different account" sits at the top of My teams.
   - Inside one visit (sessionStorage 'bp-pick'), and whenever the app is opened from a park link (#go=…),
     it goes straight into your team: tapping things never drops you back on "Who's here?".
   - "Who's here?" only shows when no account is saved on this phone, or when you ask to switch account.
   Older notes:
   1. "Who's here?"  Player · Coach · Parent / Family · Sibling
   2. the profiles on this phone that fit, each with its team (a kid can be a player on one team and a
      sibling on another); one match goes straight in. Profiles with a PIN still ask for it.
   3. that team opens and you land on its park.
   For the rest of the session (sessionStorage 'bp-pick'), opening the team app from the park (Coach's View,
   Cards, Locker…) goes straight into that team, never the "My teams" screen.
   'bp-rolemap' (this phone) remembers each profile's teams and whether they're a sibling there. */
(function () {
  if (typeof netBoot !== 'function') return;
  var I = '../assets/img/';
  function safe(f, d) { try { return f(); } catch (e) { return d; } }
  function E(s) { return safe(function () { return esc(String(s == null ? '' : s)); }, ''); }
  function lsGet(k) { return safe(function () { return JSON.parse(localStorage.getItem(k) || 'null'); }, null); }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function ssGet(k) { return safe(function () { return JSON.parse(sessionStorage.getItem(k) || 'null'); }, null); }
  function ssSet(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function net() { return safe(function () { return !!NET; }, false); }

  /* ---- remember each profile's teams ---- */
  function remember(h) {
    if (!h || !h.user) return;
    var M = lsGet('bp-rolemap') || {}, u = M[h.user.id] || { orgs: {} };
    u.name = h.user.name; u.kid = !!h.user.kid; u.admin = !!h.user.admin;
    var keep = u.orgs || {}; u.orgs = {};
    (h.orgs || []).forEach(function (o) { u.orgs[o.id] = { n: o.name + (o.age ? ' ' + o.age : ''), role: o.role, head: !!o.head, sib: keep[o.id] ? !!keep[o.id].sib : false, st: o.status }; });
    M[h.user.id] = u; lsSet('bp-rolemap', M);
  }
  var lh = bpLoadHome; bpLoadHome = async function () { var h = await lh.apply(this, arguments); try { remember(h); } catch (e) {} return h; };
  var as = applyServer; applyServer = function () {
    var d = as.apply(this, arguments);
    try {
      var M = lsGet('bp-rolemap') || {}, org = (BP.org && BP.org.id) || window._zOrg;
      if (ME && org && M[ME.id] && M[ME.id].orgs[org]) { var p = me(); M[ME.id].orgs[org].sib = !!(p && p.sib); lsSet('bp-rolemap', M); }
    } catch (e) {}
    return d;
  };

  /* ---- entering a team: remember it for this session; land on the park when the launch screen asked ---- */
  var be = bpEnter; bpEnter = async function (id) {
    window._zOrg = id;
    var r = await be.apply(this, arguments);
    try {
      if (!BP.out && ME) {
        window._zOrg = (BP.org && BP.org.id) || id;
        ssSet('bp-pick', { uid: ME.id, org: window._zOrg });
        lsSet('bp-last', { uid: ME.id, org: window._zOrg });
        var w = ssGet('bp-want');
        if (w && w.park) { ssSet('bp-want', null); try { if (window.zTeamSync && zTeamSync.mirror) zTeamSync.mirror(); } catch (e) {} setTimeout(function () { location.href = '../'; }, 150); }
      }
    } catch (e) {}
    return r;
  };

  /* ---- boot ---- */
  var BOOTHASH = decodeURIComponent(location.hash.replace(/^#/, ''));   /* read before app-paint.js clears it */
  var fromLink = /(^|&)(go|a)=/.test(BOOTHASH) || /^(coach|parent|p\w+)$/.test(BOOTHASH);
  var wantTeams = /^(signin|teams)$/.test(BOOTHASH);
  /* every sign-in saved on this phone, best first: the last account used, the current token, then the rest (newest first) */
  function toks(uid) {
    var A = safe(function () { return bwAccts(); }, []), out = [];
    function add(t) { if (t && out.indexOf(t) < 0) out.push(t); }
    if (uid) A.filter(function (x) { return x.id === uid; }).forEach(function (a) { add(a.tok); });
    add(safe(function () { return localStorage.getItem('dz-token'); }, null));
    A.slice().reverse().forEach(function (a) { add(a.tok); });
    return out;
  }
  function tokFor(uid) { return toks(uid)[0] || null; }
  async function enterPick(pick) {
    var tok = toks(pick.uid).filter(function (t) { var a = safe(function () { return bwAccts(); }, []).filter(function (x) { return x.tok === t; })[0]; return !a || a.id === pick.uid; })[0];
    if (!tok) return false;
    try {
      TOK = tok; localStorage.setItem('dz-token', tok); auth.busy = true; auth.msg = 'Loading your team…'; render();
      var h = await bpLoadHome(); auth.busy = false; auth.msg = '';
      if (h && h.user && h.user.id === pick.uid && (h.orgs || []).some(function (o) { return o.id === pick.org && o.status !== 'pending'; })) { await bpEnter(pick.org); return true; }
    } catch (e) { auth.busy = false; auth.msg = ''; }
    return false;
  }
  /* sign in an account saved on this phone and show My teams (no team picked for you).
     Tries each saved sign-in until one still works; expired ones are forgotten. */
  async function autoAccount() {
    var last = lsGet('bp-last'), list = toks(last && last.uid);
    for (var i = 0; i < list.length; i++) {
      var tok = list[i];
      try {
        TOK = tok; localStorage.setItem('dz-token', tok); auth.busy = true; auth.msg = 'Signing you in…'; render();
        var h = await bpLoadHome(); auth.busy = false; auth.msg = '';
        if (!h || !h.user) continue;
        try { bwRemember(tok, h.user); } catch (x) {}
        ssSet('bp-want', { uid: h.user.id, org: null, park: true });
        BP.out = true; ME = null; view = 'bphome'; render(); scrollTo(0, 0);
        return true;
      } catch (e) {
        auth.busy = false; auth.msg = '';
        if (e && e.message === 'signed_out') {
          try { if (localStorage.getItem('dz-token') === tok) localStorage.removeItem('dz-token'); } catch (x) {}
          safe(function () { bwAccts().filter(function (a) { return a.tok === tok; }).forEach(function (a) { bwForget(a.id); }); });
        } else break;   /* offline or the server is down: don't throw away good sign-ins */
      }
    }
    TOK = null; try { localStorage.removeItem('dz-token'); } catch (x) {}
    return false;
  }
  /* nobody signed in on this phone: the sign-in screen (the role is only asked there) */
  function signInScreen() {
    ssSet('bp-want', { uid: null, org: null, park: true, any: true });
    TOK = null; BP.home = null; view = 'auth';
    auth = { mode: 'in', msg: '', busy: false, pw: '', role: null, keep: {} }; render(); scrollTo(0, 0);
  }
  window.zSignIn = signInScreen;

  /* Sign in first, no role question: email (or a player's username) + password. The account already knows if
     it's a coach, parent or player. "Who are you?" is only asked when creating a new account. */
  var ah = authHTML;
  authHTML = function () {
    try {
      if (net() && !auth.role && auth.mode !== 'up' && !(TOK && auth.busy)) {
        var k = auth.keep || {}, profiles = safe(function () { return bwAccts().length; }, 0);
        return '<div class="bp bpc">' + (profiles ? '<button class="bpback" data-a="bwbackwho">‹ Back to profiles</button>' : '') +
          '<div class="bpbrand">' + safe(function () { return BPMARK(64) + BPWM; }, '') + '<p>Run practice. Teach the game.</p></div>' +
          '<h2 class="bpt2">Sign in</h2><div class="form">' +
          '<label>Email or username<input id="ae" value="' + E(k.ae) + '" placeholder="you@email.com" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="username"></label>' +
          '<label>Password<input id="ap" type="password" value="' + E(auth.pw) + '" placeholder="Your password" autocomplete="current-password"></label>' +
          (auth.msg ? '<p class="amsg" role="status">' + E(auth.msg) + '</p>' : '') +
          '<button class="cta" data-a="auin" ' + (auth.busy ? 'disabled' : '') + '>Sign in</button></div>' +
          '<button class="zl-new" data-zl="newacct">New to Basepaths? <b>Create an account</b></button>' +
          '<p class="fine">Forgot your password? Ask your coach to reset it. Players: a parent can reset yours.</p></div>';
      }
      if (net() && !auth.role && auth.mode === 'up') {
        return ah.apply(this, arguments).replace(/(<div class="bp bpc">)/, '$1<button class="bpback" data-zl="backsignin">‹ Back to sign in</button>').replace("Who's signing in?", 'Create an account: who are you?');
      }
    } catch (e) {}
    return ah.apply(this, arguments);
  };
  var nb = netBoot;
  netBoot = async function () {
    if (!net() || safe(function () { return BW.test || BP.legacy; }, false)) return nb.apply(this, arguments);
    if (!wantTeams) {
      var pick = ssGet('bp-pick') || (fromLink ? lsGet('bp-last') : null);
      if (pick && await enterPick(pick)) return;
      ssSet('bp-pick', null);
    }
    if (await autoAccount()) return;
    signInScreen();
  };

  /* ---- the launch screen ---- */
  var L = { step: 'role' };
  var ROLES = [
    ['player', 'Player', 'Drills, games and your player card', 'bats.png'],
    ['coach', 'Coach', 'Run your team, plan practice, assign work', 'team-logo.png'],
    ['parent', 'Parent / Family', 'Your player\'s week, schedule and payments', 'scoreboard.png'],
    ['sib', 'Sibling', 'Brother or sister of a player: games and leaderboards', 'glove.png']
  ];
  function roleName(r) { return (ROLES.filter(function (x) { return x[0] === r; })[0] || [])[1] || ''; }

  async function candidates(role) {
    var rows = []; try { rows = await bwDevLoad(); } catch (e) { rows = safe(function () { return bwAccts(); }, []); }
    var M = lsGet('bp-rolemap') || {}, out = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i], m = M[r.id];
      if (r.tok && (!m || !m.orgs)) { try { var h = await rpc('dz_home', { p_tok: r.tok }); remember(h); M = lsGet('bp-rolemap') || {}; m = M[r.id]; } catch (e) {} }
      var orgs = m ? m.orgs : null, adult = safe(function () { return bwAdult(r); }, false);
      if (orgs && Object.keys(orgs).length) {
        Object.keys(orgs).forEach(function (oid) {
          var o = orgs[oid], ok = role === 'coach' ? o.role === 'coach' : role === 'parent' ? (o.role === 'parent' || o.role === 'fan') : role === 'sib' ? (o.role === 'player' && o.sib) : (o.role === 'player' && !o.sib);
          if (ok && o.st !== 'pending') out.push({ row: r, org: oid, team: o.n });
        });
      } else if (!adult && role === 'player') out.push({ row: r, org: null, team: '' });   /* a kid whose teams this phone hasn't seen yet */
      else if (adult && m && m.admin && role === 'coach') out.push({ row: r, org: null, team: 'All teams' });
    }
    return out;
  }
  async function chooseRole(role) {
    L = { step: 'list', role: role, busy: true }; render();
    var c = await candidates(role);
    L.list = c; L.busy = false;
    render();
  }
  function go(c) {
    ssSet('bp-want', { uid: c.row.id, org: c.org, park: true });
    L.busy = true; render();
    var needPin = safe(function () { return bwAdult(c.row) && bwMulti(); }, false);
    if (needPin) { L = { step: 'role' }; view = 'bwwho'; BW.pinFor = c.row.id; BW.pinv = ''; BW.pin1 = ''; BW.setPw = ''; render(); return; }
    bwOpenRow(c.row);
  }
  /* after the profile opens (it lands on "My teams"), open the team that was picked */
  var busy = false;
  function follow() {
    var w = ssGet('bp-want'); if (!w || busy || view !== 'bphome' || !BP.home || !BP.home.user) return;
    if (BP.home.user.id !== w.uid) return;
    var orgs = (BP.home.orgs || []).filter(function (o) { return o.status !== 'pending'; });
    var id = w.org && orgs.some(function (o) { return o.id === w.org; }) ? w.org : null;
    if (!id) return;                                  /* no team picked yet: they pick it on My teams, then it goes to the park */
    busy = true; bpEnter(id).then(function () { busy = false; }, function () { busy = false; });
  }

  function html() {
    var logo = safe(function () { return LOGOF; }, I + 'team-logo.png');
    var head = '<a class="zl-park" href="../?park" aria-label="Back to the park">‹ Park</a><div class="zl-brand"><img src="' + E(logo) + '" alt=""><h1>Who\'s here?</h1><p>Pick one and we\'ll take you to your team.</p></div>';
    head += window.zSibBanner ? zSibBanner() : '';
    if (L.step === 'role') {
      return '<div class="zl">' + head + '<div class="zl-roles">' + ROLES.map(function (r) {
        return '<button class="zl-r" data-zl="role:' + r[0] + '"><img src="' + I + r[3] + '" alt=""><span><b>' + r[1] + '</b><small>' + r[2] + '</small></span><i>›</i></button>';
      }).join('') + '</div></div>';
    }
    var list = L.list || [];
    if (L.step === 'accts') {
      return '<div class="zl">' + head.replace("<h1>Who\'s here?</h1><p>Pick one and we\'ll take you to your team.</p>", '<h1>Switch account</h1><p>Pick an account on this phone, or sign in with a different email.</p>') +
        (L.busy ? '<div class="zl-spin" aria-label="Loading"></div>' : '<div class="zl-roles">' + list.map(function (c, i) {
          return '<button class="zl-r" data-zl="apick:' + i + '"><span class="zl-av">' + E(safe(function () { return bpInit(c.row.name); }, (c.row.name || '?')[0])) + '</span><span><b>' + E(c.row.name) + '</b><small>' + E(c.team) + '</small></span><i>›</i></button>';
        }).join('') + '</div>') +
        '<div class="zl-acts"><button class="cta" data-zl="signin">Sign in with a different email</button>' + (safe(function () { return TOK && BP.home; }, false) ? '<button class="ghost" data-zl="teams">‹ My teams</button>' : '') + '</div></div>';
    }
    return '<div class="zl">' + head + '<h2 class="zl-h">' + E(roleName(L.role)) + '</h2>' +
      (L.busy ? '<div class="zl-spin" aria-label="Loading"></div>' :
        list.length ? '<div class="zl-roles">' + list.map(function (c, i) {
          return '<button class="zl-r" data-zl="pick:' + i + '"><span class="zl-av">' + E(safe(function () { return bpInit(c.row.name); }, (c.row.name || '?')[0])) + '</span><span><b>' + E(c.row.name) + '</b><small>' + (c.team ? E(c.team) : 'Open to see your teams') + '</small></span><i>›</i></button>';
        }).join('') + '</div>'
          : '<p class="zl-none">No ' + E(roleName(L.role).toLowerCase()) + ' profile on this phone yet.</p>') +
      '<div class="zl-acts"><button class="cta" data-zl="signin">' + (list.length ? 'Sign in someone else' : 'Sign in as a ' + E(L.role === 'sib' ? 'sibling' : roleName(L.role).toLowerCase())) + '</button><button class="ghost" data-zl="back">‹ Back</button></div>' +
      (L.role === 'sib' && !list.length ? '<p class="zl-tip">Got an invite link from your brother or sister? Open it first, then sign in.</p>' : '') + '</div>';
  }

  var r0 = render;
  render = function () {
    if (view === 'zlaunch' && net()) { var a = document.getElementById('app'); if (a) a.innerHTML = html(); var s = document.getElementById('sheet'); if (s) { s.innerHTML = ''; s.className = ''; } return; }
    r0.apply(this, arguments);
    if (net() && view === 'bphome') setTimeout(follow, 0);
  };

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-zl]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var a = b.dataset.zl.split(':');
    if (a[0] === 'role') chooseRole(a[1]);
    else if (a[0] === 'accts') showAccts();
    else if (a[0] === 'newacct') { try { keepAuth(); } catch (x) {} auth.mode = 'up'; auth.role = null; auth.msg = ''; render(); scrollTo(0, 0); }
    else if (a[0] === 'backsignin') { auth.mode = 'in'; auth.role = null; auth.msg = ''; render(); scrollTo(0, 0); }
    else if (a[0] === 'teams') { view = 'bphome'; BP.out = true; render(); scrollTo(0, 0); }
    else if (a[0] === 'apick') { var c0 = (L.list || [])[+a[1]]; if (c0) go(c0); }
    else if (a[0] === 'pick') { var c = (L.list || [])[+a[1]]; if (c) go(c); }
    else if (a[0] === 'back') { L = { step: 'role' }; render(); }
    else if (a[0] === 'signin') {
      var role = L.step === 'accts' ? null : L.role === 'sib' ? 'player' : (L.role || 'player');
      ssSet('bp-want', { uid: null, org: null, park: true, any: true });
      TOK = null; BP.home = null; view = 'auth';
      auth = { mode: 'in', msg: '', busy: false, pw: '', role: role, keep: {} }; render(); scrollTo(0, 0);
    }
  }, true);

  /* signing in someone new from the launch screen: when they land on My teams with one team, open it */
  var r1 = render;
  render = function () {
    r1.apply(this, arguments);
    try { var w = ssGet('bp-want'); if (w && w.any && view === 'bphome' && BP.home && BP.home.user) { w.uid = BP.home.user.id; delete w.any; ssSet('bp-want', w); setTimeout(follow, 0); } } catch (e) {}
  };

  /* ---- "Sign in with a different account": every account on this phone, plus a new email ---- */
  async function showAccts() {
    try { if (ME && !BP.out) await netFlush(); } catch (e) {}
    ssSet('bp-pick', null); ssSet('bp-want', null);
    L = { step: 'accts', busy: true }; view = 'zlaunch'; render(); scrollTo(0, 0);
    var rows = []; try { rows = await bwDevLoad(); } catch (e) { rows = safe(function () { return bwAccts(); }, []); }
    var cur = safe(function () { return BP.home && BP.home.user ? BP.home.user.id : (ME ? ME.id : null); }, null);
    L.list = rows.map(function (r) { return { row: r, org: null, team: (r.id === cur ? 'Signed in now · ' : '') + (r.email || (r.kid ? 'Player profile' : r.role === 'coach' ? 'Coach' : r.role === 'parent' ? 'Parent' : 'Player')) }; });
    L.busy = false; render();
  }
  window.zAccts = showAccts;
  /* My teams: a "Sign in with a different account" button at the top */
  var r2 = render;
  render = function () {
    r2.apply(this, arguments);
    try {
      if (net() && view === 'bphome') {
        var bp = document.querySelector('#app .bp'), hd = bp && bp.querySelector('.bph');
        if (hd && !bp.querySelector('.zl-other')) hd.insertAdjacentHTML('afterend', '<button class="zl-other" data-zl="accts"><span>⇄</span><b>Sign in with a different account</b><i>›</i></button>');
      }
    } catch (e) {}
  };

  /* "switch who's signed in" (the park's crest): back to the launch screen */
  window.zLaunch = function () { ssSet('bp-pick', null); ssSet('bp-want', null); if (TOK && typeof bpGoHome === 'function') bpGoHome(false); else signInScreen(); };

  var st = document.createElement('style');
  st.textContent =
    '.zl{min-height:100vh;box-sizing:border-box;padding:calc(18px + env(safe-area-inset-top)) 18px 40px;max-width:520px;margin:0 auto;color:#fff4dc;font-family:Fredoka,sans-serif}' +
    '.zl-park{display:inline-flex;align-items:center;gap:4px;padding:8px 14px;border-radius:999px;background:rgba(40,20,8,.6);color:#ffe27a;font:600 15px Fredoka,sans-serif;text-decoration:none}' +
    '.zl-brand{text-align:center;margin:14px 0 18px}.zl-brand img{width:110px;height:110px;object-fit:contain;filter:drop-shadow(0 6px 14px rgba(0,0,0,.45))}' +
    '.zl-brand h1{margin:8px 0 2px;font:700 30px Fredoka,sans-serif;text-shadow:0 2px 0 rgba(0,0,0,.35)}.zl-brand p{margin:0;font:500 15px Fredoka,sans-serif;color:#f3e2c0}' +
    '.zl-h{margin:0 0 10px;font:700 22px Fredoka,sans-serif;color:#ffe27a}' +
    '.zl-roles{display:flex;flex-direction:column;gap:10px}' +
    '.zl-r{display:grid;grid-template-columns:56px 1fr 18px;align-items:center;gap:12px;width:100%;padding:12px 14px!important;border:0;border-radius:18px;background:linear-gradient(180deg,#7a4a26,#55301a);box-shadow:inset 0 0 0 2px rgba(255,211,90,.45),0 4px 0 rgba(0,0,0,.3);color:#fff4dc;text-align:left!important;cursor:pointer;font-family:Fredoka,sans-serif}' +
    '.zl-r img{width:52px;height:52px;object-fit:contain}.zl-r span{display:flex;flex-direction:column;min-width:0}.zl-r b{font:700 19px Fredoka,sans-serif}.zl-r small{font:500 13.5px Fredoka,sans-serif;color:#f3d9ae}.zl-r i{font-style:normal;color:#ffe27a;font:700 22px Fredoka,sans-serif}' +
    '.zl-av{width:52px;height:52px;border-radius:50%;display:grid!important;place-items:center;background:#ffd35a;color:#3a1d06;font:700 20px Fredoka,sans-serif}' +
    '.zl-none{font:500 15px Fredoka,sans-serif;color:#f3e2c0;text-align:center;margin:18px 0}.zl-tip{font:500 13.5px Fredoka,sans-serif;color:#f3d9ae;text-align:center;margin-top:12px}' +
    '.zl-acts{display:flex;flex-direction:column;gap:8px;margin-top:16px}' +
    '.zl-spin{width:42px;height:42px;margin:30px auto;border-radius:50%;border:4px solid rgba(255,227,168,.25);border-top-color:#ffd35a;animation:zlsp 1s linear infinite}@keyframes zlsp{to{transform:rotate(360deg)}}';
  st.textContent += '.zl-new{display:block;width:100%;margin:14px 0 4px;padding:12px;border:0;border-radius:14px;background:rgba(0,0,0,.25);color:inherit;font:500 15px inherit;cursor:pointer;text-align:center}.zl-new b{color:#ffd35a}';
  st.textContent += '.zl-other{display:grid;grid-template-columns:28px 1fr 16px;align-items:center;gap:10px;width:100%;margin:4px 0 12px;padding:12px 14px;border:0;border-radius:16px;background:linear-gradient(180deg,#ffd35a,#e8a21c);color:#3a1d06;font:600 16px Fredoka,sans-serif;text-align:left;cursor:pointer;box-shadow:0 3px 0 #9a5a10}.zl-other span{font-size:20px;text-align:center}.zl-other b{font-weight:700}.zl-other i{font-style:normal;font-weight:700;font-size:20px}';
  document.head.appendChild(st);
})();

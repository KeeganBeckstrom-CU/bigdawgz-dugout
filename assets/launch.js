/* Opening the app (team database on) — Nov 30, 2026:
   - Opening the app: the account(s) saved on this phone sign in by themselves, then "Who's here?"
     (Player / Coach / Parent / Sibling), then you pick the profile + team (never picked for you).
     Nothing saved on the phone: the Sign in screen asks the role, then email + password, then My teams.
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
    window._zOrg = id; window.zOpening = !booting;   /* keeps "Opening your team" up until we know if the app reloads */
    var r; try { r = await be.apply(this, arguments); } finally { window.zOpening = false; }
    /* Dec 18: the new design draws its own screens, so take the "Opening your team" screen down here too */
    /* Dec 18 night: when the app is about to reload into the team, keep "Opening your team" up the whole way (no flash of a half-drawn screen) */
    var reloadSoon = !booting && safe(function () { return !BP.out && !!ME; }, false) && !safe(function () { return isParent() && (ssGet('bp-want') || {}).park; }, false);
    try {
      var tl0 = document.getElementById('zteamload');
      if (reloadSoon) { if (!tl0) { tl0 = document.createElement('div'); tl0.id = 'zteamload'; tl0.innerHTML = teamLoadHTML((BP.org && BP.org.id) || id); document.body.appendChild(tl0); } }
      else if (tl0 && !BP.busy && !window.zLeaving) tl0.remove();
    } catch (e) {}
    try {
      if (!BP.out && ME) {
        window._zOrg = (BP.org && BP.org.id) || id;
        ssSet('bp-pick', { uid: ME.id, org: window._zOrg });
        lsSet('bp-last', { uid: ME.id, org: window._zOrg });
        var w = ssGet('bp-want');
        if (w && w.park && safe(function () { return isParent(); }, false)) ssSet('bp-want', null);
        /* Dec 18 night: the new design never stops at the park page on the way in. It stays in the app (loading screen, then the team). */
        else if (w && w.park && document.documentElement.classList.contains('simple')) { ssSet('bp-want', null); if (!booting) { window.zLeaving = true; try { if (window.zTeamSync && zTeamSync.mirror) zTeamSync.mirror(); } catch (e) {} setTimeout(function () { location.replace(location.pathname); }, 150); } }
        else if (w && w.park) { ssSet('bp-want', null); window.zLeaving = true; try { if (window.zTeamSync && zTeamSync.mirror) zTeamSync.mirror(); } catch (e) {} setTimeout(function () { location.href = '../'; }, 150); }
        /* Dec 18: opened (or switched) from My teams after the app was already running: reload so every page picks up
           this team's colors, logo and background from the start (the boot reopens this team by itself) */
        else if (!booting) { window.zLeaving = true; try { if (window.zTeamSync && zTeamSync.mirror) zTeamSync.mirror(); } catch (e) {} setTimeout(function () { location.replace(location.pathname); }, 150); }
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
      TOK = tok; localStorage.setItem('dz-token', tok); auth.busy = true; render();
      var hp = bpLoadHome().catch(function () { return null; });   /* in parallel: My teams info (head coach etc.) */
      await bpEnter(pick.org);
      await hp; auth.busy = false; auth.msg = '';
      if (!BP.out && ME && ME.id === pick.uid) return true;
    } catch (e) { auth.busy = false; auth.msg = ''; }
    return false;
  }
  /* sign in an account saved on this phone and show My teams (no team picked for you).
     Tries each saved sign-in until one still works; expired ones are forgotten. */
  async function autoAccount(then) {
    var last = lsGet('bp-last'), list = toks(last && last.uid);
    for (var i = 0; i < list.length; i++) {
      var tok = list[i];
      try {
        TOK = tok; localStorage.setItem('dz-token', tok); auth.busy = true; auth.msg = 'Signing you in…'; render();
        var h = await bpLoadHome(); auth.busy = false; auth.msg = '';
        if (!h || !h.user) continue;
        try { bwRemember(tok, h.user); } catch (x) {}
        ssSet('bp-want', { uid: h.user.id, org: null, park: true });
        BP.out = true; ME = null;
        var one = safe(function () { return bwAccts().length <= 1; }, true);   /* Dec 17: one account on this phone → straight to My teams */
        if (then === 'teams' || one) view = 'bphome';
        else { L = { step: 'role' }; view = 'zlaunch'; }   /* signed in: now "Who's here?", then the team */
        render(); scrollTo(0, 0);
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
    booting = false;
    ssSet('bp-want', { uid: null, org: null, park: true, any: true });
    TOK = null; BP.home = null;
    if (window.zSign) return zSign('in');   /* Dec 17: one sign-in screen, no "who are you?" first (assets/signin.js) */
    L = { step: 'role', login: true }; view = 'zlaunch'; render(); scrollTo(0, 0);
  }
  window.zBooting = function () { return booting && net(); };
  /* after the role is picked on the login screen: the sign-in form for that role */
  function signInAs(role) {
    ssSet('bp-want', { uid: null, org: null, park: true, any: true });
    TOK = null; BP.home = null; view = 'auth';
    auth = { mode: 'in', msg: '', busy: false, pw: '', role: role === 'sib' ? 'player' : role, keep: {} }; render(); scrollTo(0, 0);
  }
  window.zSignIn = signInScreen;
  /* "‹ I'm not a coach" on the sign-in form goes back to the login role question */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-a="xrole:"]'); if (!b || !net() || TOK) return;
    e.preventDefault(); e.stopImmediatePropagation(); signInScreen();
  }, true);

  /* ---- whose look: parents get the clean team-color look, players/coaches/siblings the painted park ---- */
  function hex6(v) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : ''; }
  function aud() {
    if (document.documentElement.classList.contains('simple')) return 'par';   /* Dec 17: the new design has one clean look outside a team */
    var u = safe(function () { return BP.home && BP.home.user; }, null);
    if (u) return u.role === 'parent' ? 'par' : 'kid';
    var T = lsGet('dugout12u-v3') || {};
    if (T.who) return T.who === 'parent' ? 'par' : 'kid';
    var A = safe(function () { return bwAccts(); }, []), last = lsGet('bp-last'), a = A.filter(function (x) { return last && x.id === last.uid; })[0] || A[A.length - 1];
    return a && a.role === 'parent' ? 'par' : 'kid';
  }
  /* outside a team these screens are the app's own: Basepaths name, mark and colors (a team's name and logo only show inside that team) */
  function look() { return { aud: aud(), tp: '#24406E', ta: '#3D8BFF' }; }
  function mark(s) { return safe(function () { return BPMARK(s); }, ''); }
  window.zLook = look;
  function loadHTML() {
    var k = look(), st = ' style="--tp:' + k.tp + ';--ta:' + k.ta + '"';
    if (true) return '<div class="zload zp"' + st + ' role="status" aria-label="Loading"><div class="zlcard"><span class="zllogo">' + mark(96) + '</span>' + safe(function () { return BPWM; }, '<b>Basepaths</b>') + '<small>Loading…</small><i class="zlspin"></i></div></div>';
    return '<div class="zload zk"' + st + ' role="status" aria-label="Loading"><img class="zlbg" src="' + I + 'park.jpg" alt=""><div class="zlmid"><span class="zllogo">' + mark(120) + '</span>' +
      '<span class="zlboard"><img src="' + I + 'plank.png" alt=""><span><b>Basepaths</b><small>Loading…</small></span></span><img class="zlball" src="' + I + 'ball.png" alt=""></div></div>';
  }

  /* opening a team (from My teams): a full loading screen with that team's logo and name */
  function teamLoadHTML(id) {
    var o = safe(function () { return (BP.home.orgs || []).filter(function (x) { return x.id === id; })[0]; }, null) || {};
    var c = lsGet('bp-brand-' + id), b = (c && c.b) || {}, bd = b.preset === 'bigdawgz';
    var tp = bd ? '#6A3BD6' : hex6(b.primary) || '#24406E', ta = bd ? '#FFC93D' : hex6(b.accent) || '#3D8BFF';
    var name = (o.name || 'Your team') + (o.age ? ' ' + o.age : ''), st = ' style="--tp:' + tp + ';--ta:' + ta + '"';
    var logo = safe(function () { return bpLogoOf(o, b); }, '');
    var img = logo ? '<img class="zllogo" src="' + E(logo) + '" alt="">' : '<span class="zllogo">' + mark(110) + '</span>';
    var l3 = typeof b.logo3 === 'string' && /^data:image\//.test(b.logo3) ? '<img class="zlstamp" src="' + E(b.logo3) + '" alt="">' : '';   /* Dec 18: the team's other logo, faint */
    if (true) return '<div class="zload zp"' + st + ' role="status" aria-label="Opening ' + E(name) + '"><div class="zlcard">' + l3 + img + '<small>' + E(name) + '</small><b>Opening your team</b><i class="zlspin"></i></div></div>';
    return '<div class="zload zk"' + st + ' role="status" aria-label="Opening ' + E(name) + '"><img class="zlbg" src="' + I + 'park.jpg" alt=""><div class="zlmid">' + img +
      '<span class="zlboard"><img src="' + I + 'plank.png" alt=""><span><b>' + E(name) + '</b><small>Loading your team…</small></span></span><img class="zlball" src="' + I + 'ball.png" alt=""></div></div>';
  }

  var booting = true;
  /* the first-moment loading screen (#zsplash in app/index.html) comes down once a real screen is drawn */
  (function () {
    var t = setInterval(function () {
      try {
        var sp = document.getElementById('zsplash'); if (!sp) { clearInterval(t); return; }
        var a = document.getElementById('app'), drawn = a && a.firstElementChild;
        var wait = window.zLeaving || window.zOpening || (net() && ((booting && safe(function () { return view === 'auth'; }, false)) || safe(function () { return !!BP.busy; }, false)));
        if (drawn && !wait) { sp.remove(); clearInterval(t); }
      } catch (e) {}
    }, 80);
  })();
  var ahb = authHTML;
  authHTML = function () {
    if (booting && net()) return loadHTML();
    return ahb.apply(this, arguments);
  };
  var nb = netBoot;
  netBoot = async function () {
    try { return await netBoot2.apply(this, arguments); } finally { booting = false; if (view === 'auth') render(); }
  };
  var netBoot2 = async function () {
    if (!net() || safe(function () { return BW.test || BP.legacy; }, false)) return nb.apply(this, arguments);
    if (!wantTeams) {
      var pick = ssGet('bp-pick') || (fromLink ? lsGet('bp-last') : null);
      if (pick && await enterPick(pick)) return;
      ssSet('bp-pick', null);
    }
    if (await autoAccount(wantTeams ? 'teams' : 'role')) return;
    signInScreen();
  };

  /* ---- the launch screen ---- */
  var L = { step: 'role' };
  var ROLES = [
    ['player', 'Player', 'Drills, games and your player card', 'bats.png'],
    ['coach', 'Coach', 'Run your team, plan practice, assign work', 'binder.png'],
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
    /* one row per person (their teams listed under the name); the team is picked on the next screen */
    var by = {}, merged = [];
    out.forEach(function (c) {
      var k = c.row.id;
      if (!by[k]) { by[k] = { row: c.row, org: null, teams: [] }; merged.push(by[k]); }
      if (c.team) by[k].teams.push(c.team);
    });
    merged.forEach(function (c) { c.team = c.teams.length > 2 ? c.teams.length + ' teams' : c.teams.join(' · '); });
    return merged;
  }
  async function chooseRole(role) {
    if (L.login) return signInAs(role);
    L = { step: 'list', role: role, busy: true }; render();
    var c = await candidates(role);
    L.list = c; L.busy = false;
    render();
  }
  function go(c) {
    ssSet('bp-want', { uid: c.row.id, org: null, park: true });   /* lands on My teams: they pick the team */
    L.busy = true; render();
    var needPin = safe(function () { return bwNeedPin(c.row); }, false);
    if (needPin) { L = { step: 'role' }; view = 'bwwho'; BW.pinFor = c.row.id; BW.fg = null; BW.pinv = ''; BW.pin1 = ''; BW.setPw = ''; render(); return; }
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

  function retitle(h, t, p) { return h.replace("<h1>Who\'s here?</h1>", '<h1>' + t + '</h1>').replace("<p>Pick one and we\'ll take you to your team.</p>", '<p>' + p + '</p>'); }
  function html() {
    var logo = safe(function () { return LOGOF; }, I + 'team-logo.png');
    var head = '<a class="zl-park" href="../?park" aria-label="Back to the park">‹ Park</a><div class="zl-brand"><span class="zl-mark">' + mark(84) + '</span><div class="zl-title"><img src="' + I + 'plank.png" alt=""><h1>Who\'s here?</h1></div><p>Pick one and we\'ll take you to your team.</p></div>';
    head += window.zSibBanner ? zSibBanner() : '';
    if (L.step === 'role') {
      if (L.login) head = retitle(head, 'Sign in', 'Who are you?');
      var SHORT = { player: 'Drills · games', coach: 'Run your team', parent: 'Schedule · payments', sib: 'Games · leaderboards' };
      return '<div class="zl zlsigns">' + head + '<div class="zl-signs">' + ROLES.map(function (r, i) {
        return '<button class="zl-s" data-zl="role:' + r[0] + '" style="--d:' + (-i * .7) + 's" aria-label="' + E(r[1] + ': ' + r[2]) + '"><img class="zl-si" src="' + I + r[3] + '" alt=""><span class="zl-sb"><img src="' + I + 'plank.png" alt=""><span><b>' + (r[0] === 'parent' ? 'Parent' : r[1]) + '</b><small>' + SHORT[r[0]] + '</small></span></span></button>';
      }).join('') + '</div></div>';
    }
    var list = L.list || [];
    if (L.step === 'accts') {
      var grown = safe(function () { var u = BP.home && BP.home.user; return !!(TOK && u && !u.kid && u.role !== 'player'); }, false);
      return '<div class="zl">' + retitle(head, 'Switch account', 'Pick someone already on this phone, or sign in someone new.') +
        (L.busy ? '<div class="zl-spin" aria-label="Loading"></div>' : '<div class="zl-roles">' + list.map(function (c, i) {
          return '<button class="zl-r" data-zl="apick:' + i + '"><span class="zl-av">' + E(safe(function () { return bpInit(c.row.name); }, (c.row.name || '?')[0])) + '</span><span><b>' + E(c.row.name) + '</b><small>' + E(c.team) + '</small></span><i>›</i></button>';
        }).join('') + '</div>') +
        '<div class="zl-acts"><button class="cta" data-zl="signin">Sign in someone new</button>' +
        (grown ? '<button class="ghost" data-zl="kids">Make my child\'s sign-in</button>' : '') +
        (safe(function () { return TOK && BP.home; }, false) ? '<button class="ghost" data-zl="teams">‹ My teams</button>' : '') + '</div>' +
        (grown ? '<p class="zl-tip">Kids under 13 sign in with the username and password you make for them. Make it first, then tap <b>Sign in someone new</b> and type their username.</p>' : '') + '</div>';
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
    else if (a[0] === 'teams') { view = 'bphome'; BP.out = true; render(); scrollTo(0, 0); }
    else if (a[0] === 'kids') { view = 'bphome'; BP.out = true; render(); var kb = document.createElement('button'); kb.dataset.a = 'bkkids'; kb.hidden = true; document.body.appendChild(kb); kb.click(); kb.remove(); }
    else if (a[0] === 'apick') { var c0 = (L.list || [])[+a[1]]; if (c0) go(c0); }
    else if (a[0] === 'pick') { var c = (L.list || [])[+a[1]]; if (c) go(c); }
    else if (a[0] === 'back') { L = { step: 'role' }; render(); }
    else if (a[0] === 'signin' && L.step === 'accts') { signInScreen(); }
    else if (a[0] === 'signin') {
      var role = L.step === 'accts' ? null : L.role === 'sib' ? 'player' : (L.role || 'player');
      ssSet('bp-want', { uid: null, org: null, park: true, any: true });
      TOK = null; BP.home = null;
      if (window.zSign) return zSign('in');
      view = 'auth';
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
        /* Dec 18: no big button at the top any more. "Add or switch account" sits with My players under the teams. */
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

  /* ---- Dec 1: themed loading screen, park-sign Who's here, My teams in the park or parent look ---- */
  st.textContent +=
    /* loading: kids/coaches = painted park */
    '.zload{position:fixed;inset:0;z-index:50;display:grid;place-items:center;overflow:hidden;font-family:Fredoka,system-ui,sans-serif}' +
    '.zload.zk{background:#3c1e0c}.zload .zlbg{position:absolute;inset:-30px;width:calc(100% + 60px);height:calc(100% + 60px);object-fit:cover;filter:blur(6px) brightness(.72) saturate(1.1)}' +
    '.zlmid{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px}' +
    '.zload .zllogo{width:150px;height:150px;object-fit:contain;filter:drop-shadow(0 10px 18px rgba(0,0,0,.5));animation:zlbob 1.8s ease-in-out infinite}' +
    '.zlboard{position:relative;display:grid;place-items:center;width:max-content;padding:16px 40px 22px;filter:drop-shadow(0 6px 8px rgba(40,20,8,.5))}.zlboard>img{position:absolute;inset:0;width:100%;height:100%;object-fit:fill}' +
    '.zlboard>span{position:relative;display:flex;flex-direction:column;align-items:center;color:#fff4dc;white-space:nowrap}.zlboard b{font-weight:700;font-size:23px;text-shadow:0 2px 0 #5a3418}.zlboard small{font-weight:600;font-size:14px;color:#ffe3a8;text-shadow:0 1px 0 #5a3418}' +
    '.zlball{width:42px;height:42px;margin-top:6px;animation:zlspin 1s linear infinite,zlhop .5s ease-in-out infinite alternate}' +
    '@keyframes zlbob{50%{transform:translateY(-6px)}}@keyframes zlspin{to{rotate:360deg}}@keyframes zlhop{to{translate:0 -10px}}' +
    /* loading: parents = team colors, clean */
    '.zload.zp{background:radial-gradient(120% 50% at 50% 0%,color-mix(in srgb,var(--tp) 55%,transparent),transparent 70%),color-mix(in srgb,var(--tp) 14%,#07060b);font-family:Inter,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    '.zlcard{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center}.zp .zllogo{width:120px;height:120px;margin-bottom:8px;animation:none}' +
    '.zp small{font-size:12.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--ta)}.zp b{font-size:22px;font-weight:800;letter-spacing:-.01em;color:#fff}' +
    '.zlspin{width:30px;height:30px;margin-top:18px;border-radius:50%;border:3px solid color-mix(in srgb,var(--ta) 22%,transparent);border-top-color:var(--ta);animation:zlspin .8s linear infinite}' +
    '@media (prefers-reduced-motion:reduce){.zload *{animation:none!important}}' +
    /* Who's here: title on a plank, roles as hanging park signs */
    '.zl-title{position:relative;display:grid;place-items:center;width:max-content;max-width:100%;margin:8px auto 4px;padding:16px 40px 22px;box-sizing:border-box;filter:drop-shadow(0 6px 8px rgba(40,20,8,.45))}.zl-brand .zl-title>img{position:absolute;inset:0;width:100%!important;height:100%!important;object-fit:fill!important;filter:none}' +
    '.zl-title h1{position:relative;margin:0!important;font-size:28px!important;line-height:1.1;white-space:nowrap}' +
    '.zl-signs{display:grid;grid-template-columns:1fr 1fr;gap:16px 12px;margin-top:6px}' +
    '.zl-s{position:relative;display:flex;flex-direction:column;align-items:center;padding:0;border:0;background:none;cursor:pointer;font-family:Fredoka,sans-serif;color:#fff4dc;animation:zlsway 4s ease-in-out infinite;animation-delay:var(--d);transform-origin:50% 0}' +
    '.zl-s:active{transform:scale(.96)}.zl-si{position:relative;z-index:1;width:68px;height:68px;object-fit:contain;margin-bottom:-6px;filter:drop-shadow(0 4px 4px rgba(40,20,8,.45))}' +
    '.zl-sb{position:relative;display:grid;place-items:center;width:max-content;min-width:132px;max-width:100%;padding:12px 22px 18px;box-sizing:border-box;filter:drop-shadow(0 5px 6px rgba(40,20,8,.45))}.zl-sb>img{position:absolute;inset:0;width:100%;height:100%;object-fit:fill}' +
    '.zl-sb>span{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;line-height:1.1;white-space:nowrap}.zl-sb b{font-weight:700;font-size:21px;text-shadow:0 2px 0 #5a3418}.zl-sb small{margin-top:3px;font-weight:600;font-size:12.5px;color:#ffe3a8;text-shadow:0 1px 0 #5a3418}' +
    '@keyframes zlsway{0%,100%{rotate:-1.2deg}50%{rotate:1.2deg}}@media (prefers-reduced-motion:reduce){.zl-s{animation:none}}' +
    /* My teams etc. for kids/coaches: painted wood */
    'html.zlk body.bpm{background:linear-gradient(180deg,rgba(40,20,8,.78),rgba(40,20,8,.9)),url(../assets/img/park.jpg) center/cover fixed!important}' +
    'html.zlk .bp{--g:#3c1e0c;--s:linear-gradient(180deg,#7a4a26,#55301a);--s2:#5a3418;--b:rgba(255,211,90,.5);--t:#fff4dc;--m:#f3d9ae;--a:#ffd35a;font-family:Fredoka,system-ui,sans-serif}' +
    'html.zlk .bpt{font:700 32px/1.05 Fredoka,sans-serif!important;text-shadow:0 2px 0 #4a2a14}html.zlk .bpot b{font:700 19px/1.15 Fredoka,sans-serif}html.zlk .bpo{box-shadow:0 4px 0 rgba(0,0,0,.3)}' +
    'html.zlk .bpch{background:rgba(40,20,8,.55);color:#ffe27a}html.zlk .bpol{background:rgba(40,20,8,.35)}' +
    /* My teams etc. for parents: the team-color parent look */
    'html.zlp body.bpm{background:radial-gradient(120% 40% at 50% -6%,color-mix(in srgb,var(--tp) 45%,transparent),transparent 70%),color-mix(in srgb,var(--tp) 14%,#07060b)!important}' +
    'html.zlp .bp{--g:color-mix(in srgb,var(--tp) 14%,#07060b);--s:color-mix(in srgb,var(--tp) 18%,#100e17);--s2:color-mix(in srgb,var(--tp) 26%,#14111d);--b:color-mix(in srgb,var(--tp) 38%,#24202e);--t:#f3f1f7;--m:color-mix(in srgb,var(--tp) 22%,#a7a3b4);--a:var(--ta)}' +
    'html.zlp .bpt{font:800 30px/1.05 Inter,-apple-system,sans-serif!important;letter-spacing:-.02em}html.zlp .bpot b{font:700 17px/1.15 Inter,-apple-system,sans-serif}' +
    'html.zlp .bpch{background:color-mix(in srgb,var(--ta) 14%,transparent);color:var(--ta)}html.zlp .zl-other{background:var(--ta);box-shadow:none}' +
    /* the Basepaths mark on these screens */
    '#zteamload .zlcard{position:relative;overflow:hidden}#zteamload .zlstamp{position:absolute;right:-30px;bottom:-34px;width:170px;height:170px;object-fit:contain;opacity:.13;transform:rotate(-12deg);pointer-events:none}' +
    '#zteamload .zload{z-index:200}.zload img.zllogo{object-fit:contain;border-radius:0}.zload .zllogo{display:block}.zllogo svg{display:block;width:100%;height:100%;border-radius:22%}.zp .zllogo{width:96px;height:96px}.zp .bpwm{font:italic 800 30px/1 Archivo,"Arial Black",sans-serif;font-stretch:125%;color:#fff}.zp .bpwm span{color:var(--ta)}.zp small{color:#98A1B3}' +
    '.zl-mark{display:block;width:84px;height:84px;margin:0 auto;filter:drop-shadow(0 8px 14px rgba(0,0,0,.45))}.zl-mark svg{display:block;width:100%;height:100%;border-radius:22%}' +
    'html.zlk .bpwm{color:#fff4dc;text-shadow:0 2px 0 #4a2a14}html.zlk .bpwm span{color:#ffd35a}html.zlp .zl-other{color:#fff}';
  document.head.appendChild(st);

  /* My teams and the other pages outside a team: the park look or the parent look, with the Basepaths mark up top */
  var r3 = render;
  render = function () {
    r3.apply(this, arguments);
    try {
      var H = document.documentElement, out = net() && TOK && BP.out && /^(bphome|bpfind|bpmake|bwwho|bwfan|bpkids|bpdel)$/.test(view), k = look();
      /* while a team opens from My teams: the full loading screen */
      var tl = document.getElementById('zteamload');
      if (net() && BP.busy && BP.out) {
        if (!tl || tl.dataset.id !== BP.busy) { if (tl) tl.remove(); tl = document.createElement('div'); tl.id = 'zteamload'; tl.dataset.id = BP.busy; tl.innerHTML = teamLoadHTML(BP.busy); document.body.appendChild(tl); }
      } else if (tl && !window.zLeaving && !window.zOpening) tl.remove();
      /* team colors only inside a team: Who's here, loading, sign-in and My teams stay Basepaths */
      if (window.ZTC) {
        var inTeam = !net() || (ME && !BP.out && view !== 'auth' && view !== 'zlaunch' && !booting);
        H.classList.toggle('ztc', !!inTeam); H.classList.toggle(window.ZTC.style, !!inTeam);
      }
      H.classList.toggle('zlk', !!out && k.aud === 'kid');
      H.classList.toggle('zlp', !!out && k.aud === 'par');
      if (out) {
        H.style.setProperty('--tp', k.tp); H.style.setProperty('--ta', k.ta);
        if (k.aud === 'par') H.classList.remove('paint');
      }
    } catch (e) {}
  };
})();

/* Team app bridge: runs after the app's own code (same rules, data and actions as bigdawgz-dugout)
   and gives every screen the park design: painted sign-in, a park-style header, painted icons,
   and the new Bullpen, Arcade, Clubhouse and Film Room pages instead of the old ones. */
(function () {
  var I = '../assets/img/';
  function TLOGO() { try { if (typeof LOGO === 'string' && LOGO) return LOGO; } catch (e) {} return I + 'team-logo.png'; }   /* Dec 18 */
  var M = {
    '💪': 'cat/arm', '🎯': 'cat/throw', '⚾': 'cat/pitch', '🏏': 'cat/hit', '🧤': 'cat/field', '🌤️': 'cat/of', '🌤': 'cat/of', '🛡️': 'cat/catch', '🛡': 'cat/catch',
    '💨': 'cat/run', '⚡': 'cat/ath', '🧠': 'cat/iq', '🎉': 'cat/fun', '🛋️': 'cat/inside', '🛋': 'cat/inside', '🎬': 'cat/film', '🏆': 'trophy', '🃏': 'binder',
    '🎮': 'games/derby', '🏟️': 'trophy', '🏟': 'trophy', '⭐': 'cat/star', '🎁': 'chest', '📚': 'bats', '🧭': 'cat/path', '🔁': 'chest-open', '⚔️': 'bats', '⚔': 'bats',
    '🥊': 'glove', '📊': 'scoreboard', '🎞️': 'cat/film', '🎞': 'cat/film', '🎥': 'cat/film', '📥': 'chest-open', '🎒': 'chest', '🧢': 'team-logo', '🏠': 'park-home',
    '👥': 'team-logo', '🗂️': 'binder', '🗂': 'binder', '💵': 'coin', '📅': 'scoreboard', '📝': 'cat/goal', '⚙️': 'cat/star', '⚙': 'cat/star', '👪': 'team-logo', '🎴': 'pack'
  };
  var SEL = '.nav button>span,.dic,.cle,.rowb>span:first-child,.cat>span,.shd .big,.cltile .cle,.xth>span,.pcard>span,.dd .ddc span,.cardsbtn>span:first-child,.bdent button>span,.seg button>span,.tiles.four button>span';
  function swap(root) {
    (root || document).querySelectorAll(SEL).forEach(function (e) {
      if (e.dataset.pi) return;
      var t = (e.textContent || '').trim(), k = M[t] || M[t.replace(/️/g, '')];
      if (!k || e.children.length || k === 'park-home') return;
      e.dataset.pi = 1; e.innerHTML = '<img class="pi" src="' + (k === 'team-logo' ? TLOGO() : I + k + '.png') + '" alt="">';
    });
  }
  var link = document.querySelector('link[href$="app-theme.css"]');
  function keepLast() { if (link && link !== document.head.lastElementChild) document.head.appendChild(link); }
  var q = false;
  new MutationObserver(function () { if (q) return; q = true; requestAnimationFrame(function () { q = false; swap(); keepLast(); }); }).observe(document.documentElement, { childList: true, subtree: true });

  if (typeof render !== 'function' || typeof S === 'undefined') { swap(); keepLast(); return; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var lvl = function (xp) { try { return level(xp || 0); } catch (e) { return { n: '' }; } };

  /* ---------- test copy: give the sample players XP to spend and a starting card collection ---------- */
  try {
    if (!window.NET && S && S.players && !S.zSeed2 && typeof openPack === 'function') {
      S.players.forEach(function (p, i) {
        if (p.tmp) return; econ(p);
        p.bank = Math.max(p.bank || 0, Math.round((p.xp || 0) * 3) + 800);
        p.cards = p.cards || [];
        if (p.cards.length < 8) for (var k = 0; k < 2 + (i % 3); k++) p.cards = p.cards.concat(openPack(p, PACKS[k === 2 ? 1 : 0]));
      });
      S.zSeed2 = 1; save();
    }
  } catch (e) {}

  /* ---------- painted sign-in ---------- */
  var pickMode = '';
  pickHTML = function () {
    var players = (S.players || []).filter(function (p) { return !p.tmp; });
    var big = function (a, img, b, s) { return '<button class="zzsgn" ' + a + '><img src="' + I + img + '" alt=""><span><b>' + b + '</b><small>' + s + '</small></span><i>›</i></button>'; };
    var h = '<div class="zzpk"><div class="zzhd"><a class="zzback" href="../" aria-label="Back to the park"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><span>Park</span></div>' +
      '<div class="zzhero"><img src="' + TLOGO() + '" alt="Team logo"><h1>' + esc(S.team) + '</h1><p>Drills, games and baseball smarts</p></div>';
    if (pickMode !== 'player') {
      h += '<h2 class="zzq">Who\'s signing in?</h2><div class="zzsgns">' +
        big('data-zk="player"', 'cat/hit.png', 'Player', 'Drills, games and your own player card') +
        big('data-a="who:coach"', 'team-logo.png', 'Coach', 'Plan practice, assign drills, run your team') +
        big('data-a="who:parent"', 'scoreboard.png', 'Parent', 'Your player\'s week, schedule and payments') + '</div>';
    } else {
      h += '<h2 class="zzq">Who\'s playing?</h2><div class="zzgrid">' + players.map(function (p) {
        return '<button class="zzpc" data-a="who:' + p.id + '" style="--c:' + p.col + '"><span class="zzav"><b>' + esc(p.num) + '</b></span><b>' + esc(p.n) + '</b><small>' + esc(lvl(p.xp).n) + '</small></button>';
      }).join('') + '</div><button class="ghost zzb" data-zk="">‹ Not a player</button>';
    }
    return h + '</div>';
  };
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-zk]'); if (!b) return; e.stopPropagation(); pickMode = b.dataset.zk; render(); scrollTo(0, 0); }, true);

  /* ---------- new pages replace the old Library, Arcade, Clubhouse and Film Room ---------- */
  var OUT = { lib: '../bullpen/', finder: '../bullpen/#finder', prog: '../bullpen/#program', play: '../play/', club: '../clubhouse/', film: '../clubhouse/film.html' };
  var _go = go;
  go = function (v) { if (OUT[v] && S && S.who) { save(); location.href = OUT[v]; return; } return _go(v); };

  /* ---------- park header, page titles with painted icons, a Park button in the dock ---------- */
  var TI = { team: 'team-logo', home: 'chest-open', me: 'cat/star', xp: 'coin', cards: 'binder', locker: 'glove', fam: 'team-logo', money: 'coin', sched: 'scoreboard', acct: 'cat/star', assign: 'cat/goal', plans: 'cat/path', boards: 'trophy', hsp: 'trophy', hstab: 'scoreboard', more: 'cat/star', arm: 'cat/arm', trade: 'chest-open', chal: 'bats', duel: 'glove', live: 'scoreboard', cguide: 'binder', vdb: 'cat/film', vrev: 'cat/film', inbox: 'chest-open', qdrill: 'bats', newdrill: 'bats', pprof: 'glove', osp: 'cat/ath', reels: 'cat/film', path: 'cat/path' };
  function chrome() {
    var app = document.getElementById('app'); if (!app) return;
    var top = app.querySelector('.top');
    if (top && !top.querySelector('.parkb')) top.insertAdjacentHTML('afterbegin', '<a class="parkb" href="../" aria-label="Back to the park"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a>');
    var ph = app.querySelector('.ph');
    if (ph && !ph.querySelector('.phi')) { var k = TI[view] || 'team-logo'; ph.insertAdjacentHTML('afterbegin', '<img class="phi" src="' + (k === 'team-logo' ? TLOGO() : I + k + '.png') + '" alt="">'); }
    var nav = app.querySelector('.nav') || document.querySelector('nav.nav');
    if (nav && !nav.querySelector('.navpark')) nav.insertAdjacentHTML('afterbegin', '<a class="navpark" href="../"><span>⛳</span><small>Park</small></a>');
    if (window.zSteps) window.zSteps();
    if (window.zDates) window.zDates();
    var zh = app.querySelector('.zhero');
    if (zh) { app.querySelectorAll('.xphero').forEach(function (x) { x.remove(); }); var qs = app.querySelector('main > .qsport'); if (qs && qs.nextElementSibling === zh) zh.after(qs); }
    document.body.classList.toggle('pk-on', !S.who || view === 'pick');
  }
  var _r = render;
  render = function () { _r(); try { chrome(); } catch (e) {} };

  /* ---------- links from the park: #coach, #parent, #p3, #go=home, #a=drill:t1 ---------- */
  /* with the team database on, the team loads after sign-in: hold the link until it has */
  var pend = '';
  function ready() { try { return !NET || (!!ME && !!S.who && S.who !== 'pending' && !BP.out && view !== 'auth'); } catch (e) { return true; } }
  function later() {
    if (!pend) return;
    if (ready()) { var h = pend; pend = ''; route(h); }
  }
  var _r2 = render; render = function () { _r2.apply(this, arguments); if (pend) setTimeout(later, 0); };
  /* a link still waiting for the team to load is dropped once they tap something themselves (Dec 17) */
  document.addEventListener('click', function (e) { if (e && e.isTrusted === false) return; want = null; ssDrop(); if (pend && view !== 'auth' && view !== 'zsign') pend = ''; }, true);
  /* Dec 19: a link to a screen (Leaderboards, Challenges...) must survive the team loading or the app reloading.
     Remember it for a few seconds and go there again if the app lands on the home screen instead. A real tap cancels it. */
  var want = null;
  function ssDrop() { try { sessionStorage.removeItem('bp-go'); } catch (e) {} }
  function isHome(v) { return v === 'team' || v === 'ztoday' || v === 'home' || v === 'fam'; }
  /* the coach's Today screen is drawn without the old draw step, so the waiting link was never picked up there: check on a timer too */
  setInterval(function () { if (pend) { try { later(); } catch (e) {} } }, 250);
  setInterval(function () {
    if (!want) return;
    if (Date.now() > want.until) { want = null; ssDrop(); return; }
    try {
      if (ready() && !BP.busy && view !== want.to && isHome(view) && want.n < 4) { want.n++; _go(want.to); }
      else if (view === want.to && Date.now() > want.until - 4000) { want = null; ssDrop(); }
    } catch (e) {}
  }, 300);
  function fromHash() {
    var h = decodeURIComponent(location.hash.replace(/^#/, '')); if (!h) return;
    try {
      if (NET) {
        if (/(^|&)go=/.test(h)) { try { sessionStorage.setItem('bp-go', JSON.stringify({ h: h, t: Date.now() })); } catch (e) {} }
        history.replaceState(null, '', location.pathname);
        /* #signin / #teams (the park's crest): opening the app shows My teams for the signed-in account (launch.js);
           while the app is already open, go to My teams */
        if (/^(signin|teams)$/.test(h)) { if (booted && typeof bpGoHome === 'function' && TOK) bpGoHome(false); else if (booted && window.zLaunch) zLaunch(); return; }
        if (!ready()) { pend = h; return; } return route(h);
      }
    } catch (e) {}
    route(h);
  }
  function route(h) {
    var parts = h.split('&'), who = '', to = '', act = '';
    parts.forEach(function (x) { if (/^go=/.test(x)) to = x.slice(3); else if (/^a=/.test(x)) act = x.slice(2); else if (x) who = x; });
    history.replaceState(null, '', location.pathname);
    var net = false; try { net = !!NET; } catch (e) {}
    if (!net) {   /* on-device test team only: the link can pick who is signed in */
      if (who === 'signin') { S.who = null; view = 'pick'; pickMode = ''; render(); return; }
      if (who && (who === 'coach' || who === 'parent' || (S.players || []).some(function (p) { return p.id === who; }))) { try { setWho(who); } catch (e) {} }
      if (!S.who) { view = 'pick'; render(); return; }
    }
    if (to) {
      if (isCoach() && ['home', 'me', 'xp', 'fam', 'sched'].indexOf(to) >= 0) to = to === 'sched' ? 'team' : 'team';
      if (isParent() && ['home', 'me', 'xp', 'locker', 'cards', 'cguide', 'team', 'more'].indexOf(to) >= 0) to = 'fam';
      if (/^z(more|today)$/.test(to)) { view = to; render(); } else   /* the new design's own screens */
      try { _go(to); } catch (e) { try { _go(homeView()); } catch (e2) {} }      if (net && !isHome(to) && !/^z(more|today)$/.test(to)) want = { to: to, until: Date.now() + 8000, n: 0 };
    }
    if (act) { var b = document.createElement('button'); b.dataset.a = act; b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); }
  }
  var booted = false;
  window.addEventListener('hashchange', fromHash);
  if (location.hash.length > 1) fromHash();
  else {
    /* the app reloaded while a link was being followed: pick the link back up */
    try { var sg = JSON.parse(sessionStorage.getItem('bp-go') || 'null'); if (sg && sg.h && Date.now() - sg.t < 15000 && NET) pend = sg.h; else ssDrop(); } catch (e) {}
    render();
  }
  booted = true;
  swap(); keepLast();
})();

/* Simpler layout (Dec 2026), layered on top of the existing app.
   One bottom bar on every page. Player: Today, Drills, Play, Me. Parent: Home, Schedule, Payments, Chat, More.
   Coach: Today, Calendar, Players, Chat, More.
   It only moves, folds or hides what the app already draws, and every button calls the app's own actions, so no
   saved data changes shape. Turn it off with localStorage 'bp-simple' = '0' and the old design is back.
   Load last (just before auto-update.js). Styles: assets/simple.css. */
(function () {
  try { if (localStorage.getItem('bp-simple') === '0') return; } catch (e) {}
  try { var jh = /[#&]join=([0-9a-f-]{8,})(?:&t=([^&]*))?/i.exec((window.ZHASH || '') + location.hash); if (jh) { sessionStorage.setItem('bp-join', JSON.stringify({ id: jh[1], t: decodeURIComponent(jh[2] || '') })); history.replaceState(null, '', location.pathname + location.search); } } catch (e) {}
  var H = document.documentElement, ROOT = document.currentScript.src.replace(/assets\/simple\.js.*$/, ''), IMG = ROOT + 'assets/img/';
  var page = location.href.replace(ROOT, '').replace(/[?#].*$/, '').replace(/index\.html$/, '');
  var APP = page === 'app/' && typeof render === 'function' && typeof S !== 'undefined';
  function safe(f, d) { try { return f(); } catch (e) { return d; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $1(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function role() {
    var w = APP ? safe(function () { return S.who; }, null) : safe(function () { return (JSON.parse(localStorage.getItem('dugout12u-v3') || 'null') || {}).who; }, null);
    return !w || w === 'pending' || w === 'claim' ? '' : w === 'coach' ? 'coach' : w === 'parent' ? 'parent' : 'player';
  }

  /* Pages the bottom bar replaces: the park (signed in) and the Clubhouse room */
  if (role() && page === '') { location.replace(ROOT + 'app/#go=' + (role() === 'coach' ? 'ztoday' : role() === 'parent' ? 'fam' : 'home')); return; }
  if (page === 'clubhouse/') { location.replace(ROOT + 'play/'); return; }
  if (!role() && page === 'more/') { location.replace(ROOT + 'app/'); return; }   /* Dec 18: nobody lands on the old More page */
  if (role() && page === 'more/') { location.replace(ROOT + 'app/#go=' + (role() === 'player' ? 'me' : 'zmore')); return; }   /* the old second More page */
  if (role() && /^(cards|packs)\//.test(page)) { location.replace(ROOT + 'app/#go=' + (role() === 'player' ? 'me' : role() === 'coach' ? 'ztoday' : 'fam')); return; }
  H.classList.add('simple');

  /* ---------- icons ---------- */
  var P = {
    today: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
    drills: '<path d="M14.5 4.5l5 5L9 20H4v-5z"/><path d="M12 7l5 5"/>',
    play: '<rect x="3" y="7" width="18" height="11" rx="5"/><path d="M8 10.5v4M6 12.5h4M15.5 11.5h.01M18 13.5h.01"/>',
    me: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1.2-4 4.200-5.500 8-5.500s6.800 1.500 8 5.500"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    pay: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10.500h18M7 15h4"/>',
    chat: '<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>',
    more: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    team: '<circle cx="9" cy="9" r="3.500"/><path d="M2.500 19c.8-3.500 3.200-5 6.500-5s5.700 1.500 6.500 5"/><path d="M15.500 5.800a3.500 3.500 0 0 1 0 6.400M17.500 14.500c2.200.6 3.500 2 4 4.500"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15z"/><path d="M10 20.500a2 2 0 0 0 4 0"/>',
    star: '<path d="M12 4l2.500 5.200 5.500.7-4 3.900 1 5.700-5-2.800-5 2.800 1-5.700-4-3.900 5.500-.7z"/>',
    book: '<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h12"/>',
    gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + P[k] + '</svg>'; }

  /* ---------- the bottom bar ---------- */
  var A = function (v) { return ROOT + 'app/#go=' + v; };
  var TABS = {
    player: [['today', 'Today', A('home'), 'home'], ['drills', 'Drills', ROOT + 'bullpen/'], ['play', 'Play', ROOT + 'play/'], ['me', 'Me', A('me'), 'me']],
    parent: [['today', 'Home', A('fam'), 'fam'], ['cal', 'Schedule', A('sched'), 'sched'], ['pay', 'Player management', A('zpm'), 'zpm'], ['chat', 'Chat', ROOT + 'parents-chat/'], ['more', 'More', A('zmore'), 'zmore']],
    coach: [['today', 'Today', A('ztoday'), 'ztoday'], ['cal', 'Calendar', A('team&a=ct:cal'), 'ct:cal'], ['team', 'Team management', A('zteam'), 'zteam'], ['chat', 'Chat', ROOT + 'parents-chat/'], ['more', 'More', A('zmore'), 'zmore']]
  };
  var VTAB = {
    player: { znotif: 'me', znews: 'today', home: 'today', sched: 'today', me: 'me', xp: 'me', cards: 'me', cguide: 'me', locker: 'me', trade: 'me', osp: 'me', acct: 'me', hsp: 'play', boards: 'play', duel: 'play', chal: 'play', live: 'play', game: 'play', reels: 'drills', path: 'drills' },
    parent: { fam: 'today', sched: 'cal', money: 'pay', zpm: 'pay', zpforms: 'pay', zuse: 'pay', acct: 'more', live: 'more', znotif: 'more', znews: 'today' },
    coach: { ztoday: 'today', assign: 'today', plans: 'cal', zteam: 'team', zreq: 'team', zstaff: 'team', zatt: 'team', zforms: 'team', zscrt: 'team', live: 'more', znotif: 'more', znews: 'today', zwho: 'team' }
  };
  /* Dec 20: pages opened from a Team/Player management tile that aren't management pages themselves get a back button to it */
  var MGV = /^(acct|pguide|bplook|fam|sched)$/;
  window.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.sm-tile, #zbar'); if (!t) return;
    window._zMg = t.id !== 'zbar' && (view === 'zteam' || view === 'zpm') ? view : '';
  }, true);
  function ct() { return safe(function () { return window._ct || 'players'; }, 'players'); }
  function tabNow() {
    var r = role();
    if (APP && window._zMg && MGV.test(view)) return r === 'parent' ? 'pay' : 'team';   /* opened from a management tile */
    if (!APP) {
      if (/^finance\//.test(page)) return r === 'parent' ? 'pay' : 'team';   /* Dec 20: Team Finance lives under the management tabs */
      if (/^play\/|^clubhouse\/(leaders|soon)/.test(page)) return r === 'player' ? 'play' : 'more';
      if (/^(bullpen|museum)\/|^clubhouse\/film/.test(page)) return r === 'player' ? 'drills' : 'more';
      if (/^parents-chat/.test(page)) return 'chat';
      return r === 'player' ? 'me' : 'more';
    }
    if (r === 'coach' && view === 'team') return ct() === 'cal' ? 'cal' : /^(players|hw|act|watch|master|meet)$/.test(ct()) ? 'team' : 'more';
    return (VTAB[r] || {})[view] || (r === 'player' ? 'me' : 'more');
  }
  function rootView() {          /* the first screen of a tab: no back arrow */
    var r = role(); if (!APP) return /^(bullpen\/|play\/|parents-chat\/|clubhouse\/film\.html|museum\/)$/.test(page);
    if (r === 'player') return view === 'home' || view === 'me';
    if (r === 'parent') return /^(fam|sched|money|zmore|zpm)$/.test(view);
    return view === 'ztoday' || view === 'zmore' || view === 'zteam' || (view === 'team' && /^(cal)$/.test(ct()));
  }
  function goTo(v) {
    if (v === 'ct:money' || v === 'ct:spon') { location.href = ROOT + 'finance/'; return; }   /* Dec 18: Team Finance replaced the old Money and Sponsors screens */
    if (/^ct:/.test(v)) { window._ct = v.slice(3); v = 'team'; }
    if (v === 'fam') window._ptab = window._ptab && window._ptab !== 'today' ? 'today' : window._ptab;
    go(v);
  }
  function bar() {
    var r = role(), el = document.getElementById('zbar');
    var hide = !r || (APP && safe(function () { return view === 'pick' || view === 'auth' || view === 'zsign' || view === 'zlaunch' || view === 'bwwho' || view === 'bphome' || /^bp/.test(view) || (NET && (!ME || BP.out)) || (view === 'game' && G); }, false));
    if (hide) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('nav'); el.id = 'zbar'; el.setAttribute('aria-label', 'Main'); document.body.appendChild(el); }
    var t = tabNow(), key = r + t + badge();
    if (el.dataset.k === key) return; el.dataset.k = key; el.className = r;
    el.innerHTML = '<div>' + TABS[r].map(function (x) {
      return '<a href="' + x[2] + '" data-sm="' + (x[3] || '') + '"' + (x[0] === t ? ' class="on" aria-current="page"' : '') + '>' + svg(x[0]) + '<b>' + x[1] + '</b>' + (x[0] === 'chat' && badge() ? '<i>' + badge() + '</i>' : '') + '</a>';
    }).join('') + '</div>';
  }
  function badge() { var d = $1('#app .tbchat .dot, #app .zchat .dot'); return d && !d.hidden ? (d.textContent.trim() || '1') : ''; }
  /* a page opened from More gets a "‹ More" button back (sessionStorage 'sm-from' = that page) */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('a'); if (!t) return;
    if (t.closest('#zbar')) { safe(function () { sessionStorage.removeItem('sm-from'); }); return; }
    if (t.classList.contains('sm-row') && APP && view === 'zmore') safe(function () { sessionStorage.setItem('sm-from', t.href.replace(ROOT, '').replace(/[?#].*$/, '').replace(/index\.html$/, '')); });
  }, true);
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-sm]'); if (!a) return;
    var v = a.dataset.sm; if (!v) return;                    /* a plain link to another page */
    if (!APP) return;
    e.preventDefault(); e.stopImmediatePropagation(); goTo(v);
  }, true);

  function row(o) {               /* o: img or ic, t, s, go | a | href, tag */
    var head = o.img ? '<img src="' + IMG + o.img + '.png" alt="">' : svg(o.ic), body = head + '<span><b>' + o.t + '</b>' + (o.s ? '<small>' + o.s + '</small>' : '') + '</span>' + (o.tag ? '<em>' + o.tag + '</em>' : '');
    return o.href ? '<a class="sm-row" href="' + o.href + '">' + body + '</a>' : '<button type="button" class="sm-row" ' + (o.go ? 'data-sm="' + o.go + '"' : 'data-a="' + o.a + '"') + '>' + body + '</button>';
  }
  function sec(t, rows) { return '<h2 class="sm-sec">' + t + '</h2><div class="sm-list">' + rows.join('') + '</div>'; }
  function title(t, back, sub) { return '<div class="sm-title">' + (back ? '<button type="button" data-sm="' + back + '" aria-label="Back">' + svg('back') + '</button>' : '') + '<div><h1>' + t + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div></div>'; }
  var OPEN = {};
  function fold(k, t, nodes) {    /* tuck existing pieces of a screen under one button; stays open while you work in it */
    nodes = nodes.filter(Boolean); if (!nodes.length) return null;
    var d = document.createElement('details'); d.className = 'sm-fold'; d.open = !!OPEN[k];
    d.innerHTML = '<summary>' + t + '</summary><div></div>'; nodes.forEach(function (n) { d.lastChild.appendChild(n); });
    d.addEventListener('toggle', function () { OPEN[k] = d.open; });
    return d;
  }
  function el(h) { var d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; }
  function drop(m, s) { $$(':scope > ' + s, m).forEach(function (x) { x.remove(); }); }
  function kid(m, s) { return $1(':scope > ' + s, m); }

  /* ================= the team app ================= */
  if (APP) {
    var _home = homeView; homeView = function () { return isCoach() ? 'ztoday' : _home(); };
    tutMark = function () {};                                /* no step-by-step checklist, so no pop-ups about it */
    var MINE = { ztoday: 'coach', zmore: 'coach parent', zreq: 'coach', zteam: 'coach', zpm: 'parent', zstaff: 'coach', zatt: 'coach', zforms: 'coach', zscrt: 'coach', zpforms: 'parent', zuse: 'parent', znotif: 'coach parent player', znews: 'coach parent player', zwho: 'coach' };
    /* Dec 20: other files can add a screen of their own (assets/team-cards.js): zUI.view(name, roles, tab, draw) */
    var XV = {};
    window.zUI = { title: title, tile: tile, tiles: tiles, row: row, sec: sec, E: E, svg: svg, role: role, el: el,
      view: function (name, roles, tab, fn) { XV[name] = fn; MINE[name] = roles; ['coach', 'parent', 'player'].forEach(function (r) { if (tab[r]) VTAB[r][name] = tab[r]; }); } };
    var NOCARDS = /^(cards|trade|cguide|prog)$/;   /* + the old throwing program screen (removed Dec 17) */                 /* cards are left out for now; everyone's saved cards stay as they are */
    var _r = render;
    render = function () {
      var r = role();
      if (MINE[view] && MINE[view].indexOf(r || '-') < 0) view = r ? homeView() : view;
      var ready = safe(function () { return S.who && !(NET && (!ME || BP.out)); }, false);
      if (MINE[view] && r && ready) {
        $1('#app').innerHTML = topbar() + '<main class="zmain">' + (XV[view] ? safe(XV[view], '') : view === 'ztoday' ? coachToday() : view === 'zreq' ? reqPage() : view === 'zteam' ? teamMgmt() : view === 'zpm' ? playerMgmt() : view === 'zstaff' ? staffPage() : view === 'zatt' ? attPage() : view === 'zforms' ? formsPage() : view === 'zscrt' ? scrTeamPage() : view === 'zpforms' ? pFormsPage() : view === 'zuse' ? usePage() : view === 'znotif' ? notifPage() : view === 'znews' ? newsPage() : view === 'zwho' ? whoPage() : r === 'coach' ? coachMore() : parentMore()) + '</main>';
        /* a drill, player or video sheet opened from here is drawn by the app's own code */
        if (typeof sheet !== 'undefined' && sheet) {
          var keep = $1('#app').innerHTML, v0 = view; view = 'team'; _r(); view = v0; $1('#app').innerHTML = keep;
        } else { $1('#sheet').innerHTML = ''; $1('#sheet').className = ''; document.body.classList.remove('lock'); }
        safe(chromeFix); after(); return;
      }
      _r.apply(this, arguments); after();
    };

    /* ---- coach: Today ---- */
    /* siblings (p.tmp) aren't on the roster, so they don't belong in "Needs a nudge" either (Dec 20) */
    if (typeof nudgeHTML === 'function') { var _nudge = nudgeHTML; nudgeHTML = function () { var all = S.players; try { S.players = (all || []).filter(function (p) { return !p.tmp; }); return _nudge.apply(this, arguments); } finally { S.players = all; } }; }
    function coachToday() {
      var t = today(), U = safe(upcoming, [])[0], PL = S.players.filter(function (p) { return !p.tmp; });
      var act = PL.filter(function (p) { return p.last === t; }).length, dn = 0, op = 0, late = 0;
      PL.forEach(function (p) { dn += hwDone(p).length; op += hwOpen(p).length; if (hwOpen(p).some(function (h) { return h.due && h.due < t; })) late++; });
      var ann = (S.ann || []).slice(-1)[0];
      return title('Today', '', nice(t) + ' · ' + E(S.team)) + safe(startCard, '') +
        '<div class="sm-two"><button type="button" class="sm-big" data-zx="assign"><img src="' + IMG + 'chest-open.png" alt="">Assign homework</button>' +
        '<button type="button" class="sm-big alt" data-zx="ann" aria-expanded="' + !!OPEN.ann + '"><img src="' + IMG + 'cat/star.png" alt="">Post announcement</button></div>' +
        (OPEN.ann ? '<div class="sm-fold"><div style="padding-top:12px"><label for="annt">Everyone on the team sees this</label><textarea id="annt" maxlength="280" placeholder="No practice Saturday."></textarea><button class="cta" data-a="annadd">Post to everyone</button></div></div>' : '') +
        '<div class="sm-tiles"><button type="button" data-sm="ct:hw"><b>' + dn + '/' + (dn + op) + '</b><small>Homework done</small></button><button type="button" data-sm="ct:hw"><b>' + late + '</b><small>Players behind</small></button><button type="button" data-sm="ct:act"><b>' + act + '/' + PL.length + '</b><small>Active today</small></button></div>' +
        '<h2 class="sm-sec">Next up</h2>' + (U ? row({ img: 'scoreboard', t: E(U.t), s: (U.d === t ? 'Today' : nice(U.d)) + (U.time ? ' · ' + E(U.time) : '') + (U.at ? ' · ' + E(U.at) : ''), go: 'ct:cal' }) + (window.zRsvpNames && zRsvpNames(U.id) ? '<p class="sm-outline">' + E(zRsvpNames(U.id)) + '</p>' : '') : row({ img: 'scoreboard', t: 'Nothing scheduled', s: 'Add a practice or game', go: 'ct:cal' })) +
        '<div class="sm-list" style="margin-top:8px">' + row({ img: 'cat/film', t: 'Player videos', s: 'Clips waiting for you to watch', a: 'bpvopen' }) + '</div>' +
        (function () { var n = safe(reqCount, 0); return n ? '<div class="sm-list" style="margin-top:8px">' + row({ ic: 'team', t: n + ' team request' + (n === 1 ? '' : 's'), s: 'Tap to approve or match them', go: 'zreq' }) + '</div>' : ''; })() +
        safe(nudgeHTML, '') +
        (ann ? '<h2 class="sm-sec">Last announcement</h2><div class="annrow form"><span class="dtx"><b>' + E(ann.t) + '</b><small>' + nice(ann.at) + '</small></span><button class="lnk" data-a="anndel:' + ann.id + '">Delete</button></div>' : '');
    }
    /* ---- coach: "Get your team started" (Dec 18): shows on Today until the basics are done, or the coach hides it ---- */
    function startSteps() {
      var real = safe(function () { return !!(NET && TOK); }, false), b = safe(function () { return BP.brand || {}; }, {});
      var hasLogo = !!(b.logo), hasPl = (S.players || []).some(function (p) { return !p.tmp; }), hasEv = safe(function () { return schedList().length > 0; }, false), hasAnn = (S.ann || []).length > 0, joined = (S.players || []).some(function (p) { return p && (p.xp > 0 || (p.act && Object.keys(p.act).length)); });   /* players already using the app: families are in */
      return [
        { ok: hasLogo, t: 'Add your logo and colors', s: 'Make the app look like your team', a: 'data-a="zlook"' },
        { ok: hasPl, t: 'Add your players', s: 'Build the roster, then families can join', a: 'data-sm="ct:master"' },
        { ok: hasEv, t: 'Put your first practice on the calendar', s: 'It can repeat every week', a: 'data-sm="ct:cal"' },
        { ok: hasAnn || !!S.invited || joined, t: 'Invite your families', s: 'Send them the link to join your team', a: 'data-zx="invite"' }
      ];
    }
    function startCard() {
      if (S.startHide || safe(function () { return BP.brand && BP.brand.preset === 'bigdawgz'; }, false)) return '';
      var L = startSteps(), done = L.filter(function (x) { return x.ok; }).length; if (done === L.length) return '';
      if (!safe(function () { return NET && TOK; }, false) && (S.players || []).length > 3) return '';   /* the sample team is already set up */
      return '<section class="sm-start" aria-label="Get your team started"><div class="sm-start-h"><b>Get your team started</b><small>' + done + ' of ' + L.length + ' done</small></div>' +
        '<div class="sm-start-bar"><i style="width:' + Math.round(done / L.length * 100) + '%"></i></div>' +
        L.map(function (x, i) { return '<button type="button" class="sm-start-r' + (x.ok ? ' ok' : '') + '" ' + x.a + '><i aria-hidden="true">' + (x.ok ? '✓' : i + 1) + '</i><span><b>' + x.t + '</b><small>' + (x.ok ? 'Done' : x.s) + '</small></span><em aria-hidden="true">›</em></button>'; }).join('') +
        '<button type="button" class="sm-start-x" data-zx="starthide">Hide this</button></section>';
    }
    window.zInviteText = function () { var nm = safe(function () { return S.team; }, 'our team'), u = safe(function () { return inviteUrl(); }, location.origin + location.pathname); return { title: 'Join ' + nm + ' on Basepaths', text: 'Join ' + nm + ' on Basepaths. Tap the link, make your account, and ask to join the team.', url: u }; };
    function inviteUrl() { var o = safe(function () { return BP.org; }, null), base = location.href.replace(/[?#].*$/, ''); return o && o.id ? base + '#join=' + o.id + '&t=' + encodeURIComponent(o.name || '') : base; }
    /* ---- invite families (Dec 18): a link and a QR code that open the app on this team's join screen ---- */
    function inviteOpen() {
      var iv = zInviteText(), old = document.getElementById('sm-inv'); if (old) old.remove();
      var real = safe(function () { return !!(NET && TOK && BP.org && BP.org.id); }, false);
      var d = document.createElement('div'); d.id = 'sm-inv'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Invite your families');
      d.innerHTML = '<div class="sm-inv-c"><button type="button" class="sm-inv-x" data-zx="invclose" aria-label="Close">✕</button><h2>Invite your families</h2>' +
        '<p>Parents and players open this link, make an account and ask to join. You approve them in <b>Team requests</b>.</p>' +
        (real ? '<div class="sm-inv-qr" id="sm-inv-qr" aria-label="QR code for the invite link"></div><p class="sm-inv-u">' + E(iv.url) + '</p>' : '<p class="sm-inv-u">The invite link and QR code work with real sign-in. This is the sample team.</p>') +
        '<button type="button" class="cta" data-zx="invshare">Send the invite</button><button type="button" class="ghost" data-zx="invcopy">Copy the message</button></div>';
      document.body.appendChild(d);
      if (real) {
        var put = function () { var q = window.zQR && zQR(iv.url), box = document.getElementById('sm-inv-qr'); if (q && box) box.innerHTML = q; else if (box) box.remove(); };
        if (window.zQR) put(); else { var sc = document.createElement('script'); sc.src = ROOT + 'assets/qr-lib.js'; sc.onload = put; sc.onerror = put; document.head.appendChild(sc); }
      }
    }
    window.zInviteOpen = inviteOpen;
    /* ---- coach: More ---- */
    /* ---- coach: Team requests (Dec 17): everyone waiting on the coach, in one place, with Refresh ---- */
    function reqs() {
      var A = safe(accts, []) || [], Ls = safe(links, []) || [], L = (S.players || []).filter(function (p) { return !p.tmp; }), took = {};
      (S.players || []).forEach(function (p) { if (p.claimed) took[p.claimed] = 1; });   /* siblings count too: they have a spot, it's just off the roster */
      return {
        coach: A.filter(function (a) { return a.role === 'coach' && a.status === 'pending'; }),
        join: A.filter(function (a) { return a.status === 'pending' && a.role !== 'coach'; }),
        par: Ls.filter(function (l) { return l.status === 'pending'; }),
        match: A.filter(function (a) { return a.role === 'player' && a.status !== 'pending' && !took[a.id]; }),
        open: L.filter(function (p) { return !p.claimed; }), A: A, L: L
      };
    }
    function reqCount() { var q = reqs(); return q.coach.length + q.join.length + q.par.length + q.match.length; }
    /* Dec 19 morning: approving a player puts them on the roster by itself. The coach doesn't add a roster spot first.
       If a spot with their name is already there and nobody has it, they get that one (Matt S = Matthew Stanbury, BK = Bentley Klann);
       otherwise a new spot is made from the name on their account. "Sibling" does the same and marks them a brother or sister. */
    function nmWords(n) { return String(n || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean); }
    function spotFor(name, open) {
      var a = nmWords(name); if (!a.length) return null;
      var hits = (open || []).filter(function (p) {
        var b = nmWords(p.n); if (!b.length) return false;
        if (a.join(' ') === b.join(' ')) return true;
        var af = a[0], bf = b[0], al = a.length > 1 ? a[a.length - 1] : '', bl = b.length > 1 ? b[b.length - 1] : '';
        var first = af === bf || (Math.min(af.length, bf.length) >= 3 && (af.indexOf(bf) === 0 || bf.indexOf(af) === 0));
        if (first && al && bl && al[0] === bl[0] && (al.length === 1 || bl.length === 1 || al === bl)) return true;
        if (b.length === 1 && a.length > 1 && /^[A-Z]{2,3}$/.test(String(p.n).trim()) && b[0] === a.map(function (x) { return x[0]; }).join('')) return true;
        return false;
      });
      return hits.length === 1 ? hits[0] : null;
    }
    window.zSpotFor = spotFor;
    async function putOnRoster(u, sib, of) {
      var spot = spotFor(u.name, reqs().open), pid = spot && spot.id;
      if (!pid) {
        var had = {}; (S.players || []).forEach(function (p) { had[p.id] = 1; });
        await rpc('dz_admin', { p_tok: TOK, p_action: 'player_add', p_val: { name: u.name, num: '', pos: '' } }); await netPull(false);
        var want = String(u.name || '').trim().slice(0, 40).toLowerCase();
        var np = (S.players || []).filter(function (p) { return !had[p.id] && !p.claimed && String(p.n || '').trim().toLowerCase() === want; })[0];
        if (!np) throw new Error('no_spot'); pid = np.id;
      }
      await rpc('dz_admin', { p_tok: TOK, p_action: 'claim', p_uid: pid, p_val: u.id }); await netPull(false);
      if (sib && window.zSetSib) zSetSib(pid, true, of || '');
      return { pid: pid, spot: spot };
    }
    document.addEventListener('click', async function (e) {
      var b = e.target.closest && e.target.closest('[data-zq]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation();
      var a = b.dataset.zq.split(':'), k = a[0], uid = a[1], u = (safe(accts, []) || []).filter(function (x) { return x.id === uid; })[0];
      if (k === 'sib') { REQ.sib = REQ.sib === uid ? '' : uid; render(); return; }
      if (k === 'sibno') { REQ.sib = ''; render(); return; }
      if (!u || REQ.work) return;
      if (S.peek) { toast('This is a preview. Nothing is saved.'); return; }
      if (!safe(function () { return !!(NET && TOK); }, false)) { if (k === 'ok') safe(function () { xcall('dz_admin', { p_action: 'approve', p_uid: uid }, 'Approved'); }); else toast('This needs real sign-in'); return; }
      var sib = k === 'sibgo', of = sib ? ((document.getElementById('sm-sibof') || {}).value || '') : '', first = String(u.name || '').split(' ')[0];
      REQ.work = uid; render();
      try {
        if (u.status === 'pending') { await rpc('dz_admin', { p_tok: TOK, p_action: 'approve', p_uid: uid }); await netPull(false); }
        var r = await putOnRoster(u, sib, of);
        REQ.work = ''; REQ.sib = ''; REQ.t = Date.now();
        toast(sib ? first + ' is in as a brother or sister' : r.spot ? first + ' is in, matched to ' + r.spot.n + ' on the roster' : first + ' is in and on the roster'); render();
      } catch (x) { REQ.work = ''; safe(function () { toast(nmsg(x)); }); try { await netPull(false); } catch (y) {} render(); }
    }, true);
    window.zReqCount = reqCount;
    /* Dec 18: "My teams" in the top-left of each main screen, to switch teams (parents and coaches on more than one team) */
    var _rt = render;
    render = function () {
      _rt.apply(this, arguments);
      /* Dec 18: the old Payments, Money and Sponsors screens are gone: Team Finance does all of it */
      try { if (role() && (view === 'money' || (view === 'team' && (window._ct === 'money' || window._ct === 'spon')))) { location.replace(ROOT + 'finance/'); return; } } catch (e) {}
      /* Dec 18: an invite link (#join=<team id>&t=<name>) lands on Find your team with that team found */
      try {
        var jn = JSON.parse(sessionStorage.getItem('bp-join') || 'null');
        if (jn && safe(function () { return NET && TOK && view === 'bphome' && BP.home && BP.home.user; }, false)) {
          sessionStorage.removeItem('bp-join');
          if ((BP.home.orgs || []).some(function (o) { return o.id === jn.id; })) toast('You\u2019re already on ' + (jn.t || 'that team') + '.');
          else { BP.q = jn.t || ''; BP.joinId = jn.id; view = 'bpfind'; _rt.apply(this, arguments); var qi = document.getElementById('bpq'); if (qi) { qi.value = jn.t || ''; safe(function () { bpSearch(); }); } }
        }
        if (view === 'bpfind' && BP.joinId) { var jc = document.querySelector('[data-a="bpjoin:' + BP.joinId + '"]'); if (jc) { var card = jc.closest('.bpo,.bpr,.form,div'); if (card && !card.classList.contains('sm-joinme')) { card.classList.add('sm-joinme'); card.scrollIntoView({ block: 'center' }); } } }
      } catch (e) {}
      /* Dec 18: the team's other logo as a faint stamp in the corner of the Today card */
      try {
        var l3 = safe(function () { return LOGO3; }, '');
        if (l3 && ['home', 'ztoday', 'fam'].indexOf(view) >= 0) { var mm = $1('#app main'), hero = $1('#app main .zhero'); if (mm && !$1('.sm-stamp', mm)) {
          if (hero) { hero.classList.add('sm-stamped'); hero.insertAdjacentHTML('afterbegin', '<img class="sm-stamp" src="' + E(l3) + '" alt="" aria-hidden="true">'); }
          else { mm.classList.add('sm-topstamp'); mm.insertAdjacentHTML('afterbegin', '<img class="sm-stamp sm-stamp-top" src="' + E(l3) + '" alt="" aria-hidden="true">'); } } }
      } catch (e) {}
      try {
        var m = $1('#app main'); if (!m || !rootView() || !role() || $1('.sm-teams', m)) return;
        if (safe(function () { return S.peek || (NET && (!ME || BP.out || BP.legacy)); }, false)) return;   /* not while previewing as a player or parent */
        var lg = safe(function () { return LOGO2 || LOGO; }, IMG + 'team-logo.png');   /* the second logo when the team has one */
        m.insertAdjacentHTML('afterbegin', '<button type="button" class="sm-teams" data-smteams="1" aria-label="My teams: switch team"><img src="' + E(lg) + '" alt=""><span>My teams</span><i aria-hidden="true">⇄</i></button>');
      } catch (e) {}
    };
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-smteams]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation();
      if (safe(function () { return !!(NET && TOK); }, false)) { bpGoHome(true); return; }
      toast('My teams works with real sign-in. Here it\u2019s one sample team.');
    }, true);
    var REQ = { t: 0, busy: false };
    function reqPage() {
      var q = reqs(), n = q.coach.length + q.join.length + q.par.length + q.match.length;
      var nm = function (id) { return q.A.filter(function (a) { return a.id === id; })[0] || { name: 'Someone', email: '' }; };
      var kid = function (id) { return (q.L.filter(function (p) { return p.id === id; })[0] || {}).n || 'a player'; };
      var card = function (b, sm, btns) { return '<div class="sm-req"><span><b>' + b + '</b>' + (sm ? '<small>' + sm + '</small>' : '') + '</span><div>' + btns + '</div></div>'; };
      var yesno = function (yes, no) { return '<button type="button" class="sm-ok" data-a="' + yes + '">Approve</button><button type="button" class="sm-no" data-a="' + no + '">Deny</button>'; };
      var h = title('Team requests', 'zteam', n ? n + ' waiting on you' : 'All caught up') +
        '<button type="button" class="sm-refresh" data-zr="refresh"' + (REQ.busy ? ' disabled' : '') + '>' + (REQ.busy ? 'Checking…' : '↻ Refresh') + '</button>' +
        (REQ.t ? '<p class="sm-upd">Checked ' + new Date(REQ.t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + '</p>' : '');
      if (!n) return h + '<div class="sm-none">Nobody is waiting. New requests show up here when you tap Refresh.</div>';
      var sibPick = function (u) {
        return '<select id="sm-sibof" aria-label="Whose brother or sister is ' + E(u.name) + '?"><option value="">Whose brother or sister? (optional)</option>' + q.L.map(function (p) { return '<option value="' + E(p.id) + '">' + E(p.n) + '</option>'; }).join('') + '</select>' +
          '<button type="button" class="sm-ok" data-zq="sibgo:' + u.id + '">Add as a sibling</button><button type="button" class="sm-no" data-zq="sibno:' + u.id + '">Cancel</button>';
      };
      var plBtns = function (u, yes) {
        if (REQ.work === u.id) return '<button type="button" class="sm-ok" disabled>Adding\u2026</button>';
        if (REQ.sib === u.id) return sibPick(u);
        return '<button type="button" class="sm-ok" data-zq="' + (u.status === 'pending' ? 'ok' : 'add') + ':' + u.id + '">' + yes + '</button><button type="button" class="sm-sib" data-zq="sib:' + u.id + '">Sibling</button>' +
          (u.status === 'pending' ? '<button type="button" class="sm-no" data-a="xrm:' + u.id + '">Deny</button>' : '');
      };
      var hint = function (u) { var sp = spotFor(u.name, q.open); return sp ? 'Will take ' + E(sp.n) + '\u2019s spot on the roster' : 'Will be added to the roster'; };
      if (q.join.length) h += sec('Want to join the team', q.join.map(function (u) {
        return u.role === 'player' ? card(E(u.name) + ' · Player', E(u.email) + '<br>' + hint(u), plBtns(u, 'Approve'))
          : card(E(u.name) + ' · ' + E(safe(function () { return bpRole(u.role); }, u.role)), E(u.email), yesno('xapr:' + u.id, 'xrm:' + u.id));
      }));
      if (q.coach.length) h += sec('Want to be a coach', q.coach.map(function (u) { return card(E(u.name), E(u.email), yesno('xapr:' + u.id, 'xrm:' + u.id)); }));
      if (q.par.length) h += sec('Parents of a player', q.par.map(function (l) { var u = nm(l.parent); return card(E(u.name) + ' says they\u2019re ' + E(kid(l.kid)) + '\u2019s parent', E(u.email), yesno('xlok:' + l.parent + ':' + l.kid, 'xunl:' + l.parent + ':' + l.kid)); }));
      if (q.match.length) h += sec('Approved, not on the roster yet', q.match.map(function (u) {
        return card(E(u.name), E(u.email) + '<br>' + hint(u), plBtns(u, 'Add to roster') +
          (q.open.length && REQ.sib !== u.id && REQ.work !== u.id ? '<select class="mfas2" data-uid="' + u.id + '" aria-label="Or pick which player ' + E(u.name) + ' is"><option value="">Or pick their spot\u2026</option>' + q.open.map(function (p) { return '<option value="' + p.id + '">' + E(p.n) + (p.num ? ' #' + p.num : '') + '</option>'; }).join('') + '</select>' : ''));
      }));
      return h;
    }
    document.addEventListener('click', async function (e) {
      var b = e.target.closest && e.target.closest('[data-zr="refresh"]'); if (!b || REQ.busy) return; e.preventDefault(); e.stopImmediatePropagation();
      REQ.busy = true; render();
      try { if (typeof netPull === 'function' && NET) await netPull(false); } catch (x) {}
      REQ.busy = false; REQ.t = Date.now(); render(); toast('Up to date');
    }, true);
    /* ---- Dec 20 evening: the management pages are big tiles, not stacked lines ----
       tile(o): o.img or o.ic, t, s (short), go | a | href, tag (a badge), wide (full width), big (feature tile) */
    function tile(o) {
      var icon = o.img ? '<img src="' + IMG + o.img + '.png" alt="">' : svg(o.ic);
      var txt = '<b>' + o.t + '</b>' + (o.s ? '<small>' + o.s + '</small>' : '');
      var body = '<span class="sm-ti">' + icon + '</span>' + (o.wide ? '<span class="sm-tx">' + txt + '</span>' : txt) + (o.tag ? '<em>' + o.tag + '</em>' : '') + (o.big ? '<i class="sm-tgo" aria-hidden="true">›</i>' : '');
      var cls = 'sm-tile' + (o.wide ? ' wide' : '') + (o.big ? ' big' : '') + (o.hot ? ' hot' : '');
      return o.href ? '<a class="' + cls + '" href="' + o.href + '">' + body + '</a>' : '<button type="button" class="' + cls + '" ' + (o.go ? 'data-sm="' + o.go + '"' : 'data-a="' + o.a + '"') + '>' + body + '</button>';
    }
    function tiles(t, list) { return (t ? '<h2 class="sm-sec">' + t + '</h2>' : '') + '<div class="sm-tgrid">' + list.join('') + '</div>'; }
    /* the money tiles both pages share. Sponsors is its own tile. */
    function moneyCards(coach) {
      var f = function (h) { return ROOT + 'finance/#' + h; };
      return coach
        ? tiles('', [tile({ big: true, img: 'coin', t: 'Team Finance', s: 'Dues, fundraising, campaigns and families', href: f('home') }), tile({ big: true, img: 'cat/star', t: 'Sponsors', s: 'Find local sponsors and track who paid', href: f('spons') })])
        : tiles('', [tile({ big: true, img: 'coin', t: 'Dues', s: 'What you owe and your plan', href: f('dues') }), tile({ big: true, img: 'chest-open', t: 'Fundraising', s: 'Your family and the team goal', href: f('home') }), tile({ big: true, wide: true, img: 'cat/star', t: 'Sponsors', s: 'Pick a business to ask and share the sponsor page', href: f('spons') })]);
    }
    /* ---- coach: Team management (Dec 20; was the Players tab) ---- */
    function teamMgmt() {
      var rq = safe(reqCount, 0), PL = (S.players || []).filter(function (p) { return !p.tmp; }), nf = (S.forms || []).length; X.staff = null;
      var sd = S.scrDef && (S.scrDef.lim || S.scrDef.bed) ? (S.scrDef.lim ? S.scrDef.lim + ' min a day' : 'Bedtime set') : 'Set a starting limit';
      return title('Team management', '', E(S.team) + ' · ' + PL.length + ' player' + (PL.length === 1 ? '' : 's')) + moneyCards(true) +
        tiles('', [tile({ ic: 'cal', t: 'Find near you', s: 'Tournaments, fields and ways to raise money', href: ROOT + 'find/', wide: true })]) +
        tiles('Players', [tile({ ic: 'team', t: 'Players and homework', s: 'Progress and who\u2019s active', go: 'ct:players' }), tile({ ic: 'team', t: 'Team requests', s: rq ? 'Waiting on you' : 'All caught up', go: 'zreq', tag: rq ? String(rq) : '', hot: !!rq }), tile({ img: 'binder', t: 'Roster and logins', s: 'Players and parents', go: 'ct:master' }), tile({ ic: 'team', t: 'Invite families', s: 'Link and QR code', a: '" data-zx="invite' })]) +
        tiles('Schedule and families', [tile({ ic: 'bell', t: 'Who gets notifications', s: 'See which parents you can reach', go: 'zwho', wide: true }), tile({ ic: 'cal', t: 'Attendance', s: 'Who can\u2019t make it', go: 'zatt' }), tile({ ic: 'book', t: 'Forms', s: nf ? nf + ' form' + (nf === 1 ? '' : 's') + ' sent' : 'Permission and more', go: 'zforms' }), tile({ ic: 'star', t: 'Team cards', s: (window.zPass ? 'Photos, season pass and awards' : 'Photos and the team set'), go: 'zcards', wide: true })]) +
        tiles('Team setup', [tile({ img: 'cat/star', t: 'Logo and colors', s: 'Your team\u2019s look', a: 'zlook' }), tile({ img: 'coin', t: 'Team Venmo', s: 'Where dues go', a: 'zlook:venmo' }), tile({ img: 'cat/arm', t: 'Throwing drills', s: S.throwOpen ? '\uD83D\uDD13 Players can see them' : '\uD83D\uDD12 Locked for players', a: 'tlock' }), tile({ img: 'cat/iq', t: 'Parent meetings', s: 'Private notes', go: 'ct:meet' })]) +
        tiles('Coaches and rules', [tile({ ic: 'team', t: 'Coaches and roles', s: 'Titles and access', go: 'zstaff' }), tile({ ic: 'gear', t: 'Team screen time', s: sd, go: 'zscrt' })]);
    }
    /* ---- parent: Player management (Dec 20; was Payments, which opened Team Finance) ---- */
    function playerMgmt() {
      var K = safe(kidsOf, []) || [], nm = K.map(function (p) { return String(p.n || '').split(' ')[0]; }).filter(Boolean).join(' & '), n = formsDue().length;
      return title('Player management', '', (nm ? E(nm) + ' · ' : '') + E(S.team)) +
        (n ? tiles('', [tile({ wide: true, hot: true, ic: 'book', t: 'Forms to sign', s: 'Your coach needs your signature', go: 'zpforms', tag: String(n) })]) : '') + moneyCards(false) +
        tiles('Your player', [tile({ ic: 'cal', t: 'This week', s: 'Homework and practice', a: '" data-zx="ptab:week' }), tile({ ic: 'cal', t: 'Schedule', s: 'Games, practices, \u201cCan\u2019t make it\u201d', go: 'sched' }), tile({ ic: 'star', t: 'Usage', s: 'App time this week', go: 'zuse' }), tile({ ic: 'gear', t: 'Screen time', s: 'Limits and bedtime', a: '" data-zx="ptab:screen' }), tile({ ic: 'star', t: 'Team cards', s: 'Make cards from your photos', go: 'zcards', wide: true })]) +
        tiles('Account and help', [tile({ ic: 'me', t: 'Player sign-in', s: 'Username and password', go: 'acct' }), tile({ ic: 'book', t: 'Forms', s: (S.forms || []).length ? 'What you\u2019ve signed' : 'Nothing to sign', go: 'zpforms' }), tile({ ic: 'book', t: 'Parent guide', s: 'How the app works', go: 'pguide', wide: true })]);
    }
    /* =====================================================================
       Dec 20 (test site): Coaches and roles, Attendance, Forms, Screen time for the team, Usage this week
       ===================================================================== */
    var X = { staff: null, sbusy: false, serr: '', rm: '', fnew: false };
    function realNet() { return safe(function () { return !!(NET && TOK) && !S.peek; }, false); }
    /* the team's settings that ride along with the rest of the team (the coach saves them; every phone reads them) */
    var XKEYS = ['forms', 'scrDef', 'tourn'];
    if (typeof teamDoc === 'function') { var _td = teamDoc; teamDoc = function () { var d = _td.apply(this, arguments); XKEYS.forEach(function (k) { d[k] = S[k] || null; }); return d; }; }
    if (typeof teamDocOf === 'function') { var _tdo = teamDocOf; teamDocOf = function (b) { var d = _tdo.apply(this, arguments); XKEYS.forEach(function (k) { d[k] = (b && b[k]) || null; }); return d; }; }
    if (typeof applyServer === 'function') { var _as = applyServer; applyServer = function (r) { var x = _as.apply(this, arguments); try { var T = (r && r.team) || {}; XKEYS.forEach(function (k) { S[k] = T[k] || null; }); } catch (e) {} return x; }; }
    /* team screen-time default: used for a player whose parent hasn't set their own */
    if (typeof scrSet === 'function') { scrSet = function (p) { return Object.assign({ lim: 0, mode: 'fun', bed: '' }, p.scrl ? {} : (S.scrDef || {}), p.scrl || {}); }; }
    /* a parent's signature rides to the player's record the same way screen-time limits do */
    if (typeof mergeInbox === 'function') { var _mi = mergeInbox; mergeInbox = function (p, items) { var ch = false; (items || []).forEach(function (it) { if (!it || !it.aid || (p.got && p.got[it.aid])) return; if (it.kind === 'form' && it.fid) { p.forms = p.forms || {}; p.forms[it.fid] = { by: String(it.by || '').slice(0, 60), at: it.at || today() }; ch = true; } }); return _mi(p, items) || ch; }; }
    function seg(key, opts, cur) { return '<div class="sm-seg" role="group">' + opts.map(function (o) { return '<button type="button" data-zx="' + key + ':' + o[0] + '" class="' + (String(o[0]) === String(cur) ? 'on' : '') + '" aria-pressed="' + (String(o[0]) === String(cur)) + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
    function dd(id, opts, cur, label) { return '<div class="sm-dd"><select id="' + id + '" aria-label="' + label + '">' + opts.map(function (o) { return '<option value="' + E(String(o[0])) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + E(o[1]) + '</option>'; }).join('') + '</select></div>'; }
    function realPlayers() { return (S.players || []).filter(function (p) { return !p.tmp; }); }

    /* ---- Coaches and roles ---- */
    function staffLoad() {
      if (!realNet() || X.sbusy) return; X.sbusy = true;
      rpc('dz_staff', { p_tok: TOK, p_action: 'list' }).then(function (r) { X.sbusy = false; X.staff = r; X.serr = ''; if (view === 'zstaff') render(); })
        .catch(function (e) { X.sbusy = false; X.serr = /dz_staff|PGRST202|schema cache/i.test(String(e && e.message)) ? 'Coaches and roles isn\u2019t switched on for this team yet.' : 'Couldn\u2019t load your coaches. Check your connection.'; if (view === 'zstaff') render(); });
    }
    function staffPage() {
      var h = title('Coaches and roles', 'zteam', 'Who coaches this team and what they can do');
      if (!realNet()) return h + '<div class="sm-note">Coaches and roles works with real sign-in. On a real team you\u2019ll see every coach here, give each a title (like Pitching coach), choose who can open Team Finance, hand off head coach, and remove a coach.</div>';
      if (X.serr) return h + '<div class="sm-note">' + E(X.serr) + '</div>';
      if (!X.staff) { staffLoad(); return h + '<div class="sm-note">Loading your coaches\u2026</div>'; }
      var st = X.staff, head = st.head;
      return h + (head ? '' : '<div class="sm-note">Only the head coach can change titles and access.</div>') + '<div class="sm-list">' + (st.coaches || []).map(function (c) {
        var me = c.id === st.me, pend = c.status !== 'active';
        return '<div class="sm-card"><div class="sm-card-h"><b>' + E(c.name) + (me ? ' (you)' : '') + '</b><em>' + (c.head ? 'Head coach' : pend ? 'Waiting for approval' : E(c.title || 'Coach')) + '</em></div><small>' + E(c.email || '') + '</small>' +
          (head && !pend ? '<label class="sm-lbl" for="ttl_' + c.id + '">Title</label><div class="sm-inrow"><input id="ttl_' + c.id + '" maxlength="30" placeholder="Assistant coach, Pitching coach\u2026" value="' + E(c.title || '') + '"><button type="button" class="ghost sm" data-zx="sttl:' + c.id + '">Save</button></div>' : '') +
          (head && !c.head && !pend ? '<label class="sm-lbl">Team Finance (dues, fundraising, sponsors)</label>' + seg('smon:' + c.id, [['1', 'Can open'], ['0', 'No access']], c.money ? '1' : '0') : !c.head ? '<p class="sm-fine">Team Finance: ' + (c.money ? 'can open' : 'no access') + '</p>' : '') +
          (head && !c.head && !pend ? '<div class="sm-two" style="margin-top:10px"><button type="button" class="ghost sm" data-zx="shead:' + c.id + '">Make head coach</button><button type="button" class="ghost sm warn" data-zx="srm:' + c.id + '">' + (X.rm === c.id ? 'Tap again to remove' : 'Remove from team') + '</button></div>' : '') +
          (pend ? '<button type="button" class="ghost sm" data-sm="zreq" style="margin-top:8px">Approve in Team requests</button>' : '') + '</div>';
      }).join('') + '</div><p class="sm-fine">Coaches join with the team link and pick Coach. You approve them in Team requests.</p>';
    }
    function staffDo(action, id, val) {
      var v = Object.assign({ account: id }, val || {});
      rpc('dz_staff', { p_tok: TOK, p_action: action, p_val: v }).then(function () { toast(action === 'title' ? 'Title saved' : action === 'money' ? (v.on ? 'They can open Team Finance' : 'Team Finance is off for them') : action === 'head' ? 'Head coach handed off' : 'Removed from the team'); X.staff = null; X.rm = ''; staffLoad(); })
        .catch(function (e) { toast(/head_only/.test(String(e && e.message)) ? 'Only the head coach can do that' : 'Didn\u2019t save. Try again.'); });
    }

    /* ---- Attendance: who can't make it, by event ---- */
    function attPage() {
      var t = today(), from = addDays(t, -14), to = addDays(t, 28), PL = realPlayers();
      var EV = (safe(schedList, []) || []).filter(function (e) { return e && e.d >= from && e.d <= to; }).sort(function (a, b) { return (a.d + (a.time || '')).localeCompare(b.d + (b.time || '')); });
      var out = safe(function () { return RS.ok ? RS.out : null; }, null);
      var who = function (e) { return out ? out.filter(function (x) { return x.e === String(e.id); }) : []; };
      var nm = function (pid) { var p = PL.filter(function (q) { return String(q.id) === String(pid); })[0]; return p ? String(p.n) : 'A player'; };
      var card = function (e) { var o = who(e); return '<div class="sm-card"><div class="sm-card-h"><b>' + E(e.t || 'Event') + '</b><em>' + (out ? (PL.length - o.length) + ' of ' + PL.length + ' coming' : '') + '</em></div><small>' + (e.d === t ? 'Today' : nice(e.d)) + (e.time ? ' · ' + E(e.time) : '') + (e.at ? ' · ' + E(e.at) : '') + '</small>' +
        (o.length ? '<ul class="sm-out">' + o.map(function (x) { return '<li><b>' + E(nm(x.p)) + '</b>' + (x.note ? ' <span>' + E(x.note) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : out ? '<p class="sm-fine">Nobody said they can\u2019t make it.</p>' : '') + '</div>'; };
      var up = EV.filter(function (e) { return e.d >= t; }), past = EV.filter(function (e) { return e.d < t; }).reverse();
      return title('Attendance', 'zteam', 'Who can\u2019t make it, from the families\u2019 \u201cCan\u2019t make it\u201d taps') +
        (out ? '' : '<div class="sm-note">' + (realNet() ? 'Loading who\u2019s out\u2026' : 'Real sign-in shows who can\u2019t make it. With sample data you see the events only.') + '</div>') +
        '<h2 class="sm-sec">Coming up</h2>' + (up.length ? '<div class="sm-list">' + up.map(card).join('') + '</div>' : '<div class="sm-note">Nothing on the calendar in the next 4 weeks.</div>') +
        (past.length ? '<h2 class="sm-sec">Last 2 weeks</h2><div class="sm-list">' + past.map(card).join('') + '</div>' : '');
    }

    /* ---- Forms and permission: the coach writes a form; each family signs it for their player ---- */
    function signedBy(p, f) { return p && p.forms && p.forms[f.id]; }
    function formsPage() {
      var F = S.forms || [], PL = realPlayers();
      var h = title('Forms and permission', 'zteam', 'What families need to sign, and who has');
      h += X.fnew ? '<div class="sm-card"><label class="sm-lbl" for="fm_t">Form name</label><input id="fm_t" maxlength="60" placeholder="Parent permission, Medical release\u2026"><label class="sm-lbl" for="fm_b">What they\u2019re agreeing to</label><textarea id="fm_b" rows="7" maxlength="4000" placeholder="Paste or type the form here."></textarea><div class="sm-two" style="margin-top:10px"><button type="button" class="cta" data-zx="fmsave">Send to families</button><button type="button" class="ghost" data-zx="fmcancel">Cancel</button></div></div>'
        : '<button type="button" class="cta" data-zx="fmnew">New form</button>';
      if (!F.length && !X.fnew) h += '<div class="sm-note">No forms yet. Make one (a permission form, a medical release, a code of conduct) and every parent sees it on Player management to sign.</div>';
      return h + F.map(function (f) {
        var yes = PL.filter(function (p) { return signedBy(p, f); }), no = PL.filter(function (p) { return !signedBy(p, f); });
        return '<div class="sm-card" style="margin-top:12px"><div class="sm-card-h"><b>' + E(f.t) + '</b><em>' + yes.length + ' of ' + PL.length + ' signed</em></div><div class="sm-bar"><i style="width:' + (PL.length ? Math.round(yes.length / PL.length * 100) : 0) + '%"></i></div>' +
          (no.length ? '<p class="sm-lbl">Not signed yet</p><p class="sm-fine">' + no.map(function (p) { return E(p.n); }).join(', ') + '</p>' : '<p class="sm-fine">Everyone has signed.</p>') +
          (yes.length ? '<details class="sm-det"><summary>Who signed</summary>' + yes.map(function (p) { var s = signedBy(p, f); return '<div class="sm-kv"><span>' + E(p.n) + '</span><small>' + E(s.by) + ' · ' + nice(s.at) + '</small></div>'; }).join('') + '</details>' : '') +
          '<details class="sm-det"><summary>Read the form</summary><p class="sm-ftext">' + E(f.b).replace(/\n/g, '<br>') + '</p></details>' +
          '<button type="button" class="ghost sm warn" style="margin-top:8px" data-zx="fmdel:' + f.id + '">' + (X.rm === f.id ? 'Tap again to delete this form' : 'Delete form') + '</button></div>';
      }).join('');
    }
    function formsDue() { var K = safe(kidsOf, []) || []; return (S.forms || []).filter(function (f) { return K.some(function (p) { return !signedBy(p, f); }); }); }
    function pFormsPage() {
      var K = safe(kidsOf, []) || [], F = S.forms || [];
      var h = title('Forms to sign', 'zpm', 'From your coach');
      if (!F.length) return h + '<div class="sm-note">Nothing to sign right now.</div>';
      return h + F.map(function (f) {
        var left = K.filter(function (p) { return !signedBy(p, f); });
        return '<div class="sm-card" style="margin-bottom:12px"><div class="sm-card-h"><b>' + E(f.t) + '</b><em>' + (left.length ? 'Needs your signature' : 'Signed') + '</em></div><p class="sm-ftext">' + E(f.b).replace(/\n/g, '<br>') + '</p>' +
          (left.length ? '<label class="sm-lbl" for="fs_' + f.id + '">Type your full name to sign for ' + E(left.map(function (p) { return String(p.n).split(' ')[0]; }).join(' and ')) + '</label><input id="fs_' + f.id + '" maxlength="60" autocomplete="name"><label class="sm-chk"><input type="checkbox" id="fc_' + f.id + '"> I\u2019m their parent or guardian and I agree</label><button type="button" class="cta" data-zx="fmsign:' + f.id + '">Sign</button>'
            : K.map(function (p) { var s = signedBy(p, f); return '<p class="sm-fine">\u2713 ' + E(String(p.n).split(' ')[0]) + ': signed by ' + E(s.by) + ', ' + nice(s.at) + '</p>'; }).join('')) + '</div>';
      }).join('');
    }

    /* ---- Screen time for the team (coach) ---- */
    function scrTeamPage() {
      var d = Object.assign({ lim: 0, mode: 'fun', bed: '' }, S.scrDef || {}), lims = [[0, 'No limit'], [30, '30 minutes'], [45, '45 minutes'], [60, '1 hour'], [90, '1 hour 30 minutes'], [120, '2 hours']];
      var beds = (typeof SCR_BED !== 'undefined' ? SCR_BED : [['', 'Off']]).map(function (b) { return [b[0], b[0] ? b[1] : 'Off']; });
      return title('Screen time for the team', 'zteam', 'A starting point for every player') +
        '<div class="sm-note">This applies to players whose parent hasn\u2019t set their own. A parent\u2019s own setting always wins.</div>' +
        '<div class="sm-card"><label class="sm-lbl" for="sd_lim">Daily limit</label>' + dd('sd_lim', lims, d.lim, 'Daily limit') +
        '<label class="sm-lbl">The limit counts</label>' + seg('sdmode', [['fun', 'Games only'], ['all', 'The whole app']], d.mode) +
        '<label class="sm-lbl" for="sd_bed">App bedtime</label>' + dd('sd_bed', beds, d.bed, 'App bedtime') +
        '<button type="button" class="cta" style="margin-top:14px" data-zx="sdsave">Save for the team</button></div>' +
        '<p class="sm-fine">Drills and homework stay open when \u201cGames only\u201d is picked.</p>';
    }

    /* ---- Usage this week (parent) ---- */
    /* ---- Dec 20: Notifications (phone notifications; assets/push.js does the work) ---- */
    var NS = { st: '', busy: false, kinds: null, err: '', msg: '' };
    function nsLoad() {
      if (!window.zPush || NS.busy) return; NS.busy = true;
      Promise.all([zPush.state().catch(function () { return 'unsupported'; }), zPush.prefs().catch(function () { return null; })]).then(function (a) {
        NS.busy = false; NS.st = a[0]; NS.kinds = (a[1] && a[1].kinds) || {}; if (view === 'znotif') render(); bellRe();
      });
    }
    var KANN = ['ann', 'Announcements', 'Messages from your coach to the whole team'], KCHAT = ['chat', 'Team chat', 'Every new message in the team chat'], KSCH = ['sched', 'Schedule changes', 'When a practice or game is added, moved or canceled'];
    var NKIND = {
      coach: [['coach', 'Coach alerts', 'Someone asks to join, a family can\u2019t make it, or a parent flags a sore arm'], ['ann', 'Announcements', 'When another coach posts one'], KCHAT],
      parent: [KANN, KSCH, ['hw', 'Forms to sign', 'When your coach needs your signature'], KCHAT],
      player: [KANN, ['hw', 'New homework', 'When your coach sends you something to work on'], KSCH, KCHAT]
    };
    function kOn(k) { var K = NS.kinds || {}, v = K[k]; if (v == null && k === 'chat') v = K.ann; return v !== false; }   /* chat was part of ann before Dec 28 */
    var NERRS = { blocked: 'Notifications are blocked for Basepaths on this phone. Turn them on in your phone\u2019s settings, then come back.', not_now: 'Nothing changed. Tap the button again and pick Allow.', offline: 'You\u2019re offline. Try again when you have signal.', 'ios-home': 'On iPhone, add Basepaths to your Home Screen first (see below).', slow_down: 'That\u2019s a lot of test notifications. Try again in a bit.' };
    function notifPage() {
      var r = role(), back = r === 'player' ? 'me' : 'zmore', st = NS.st;
      if (!st && !NS.busy) nsLoad();
      return title('Notifications', back, 'What this phone tells you about') + notifInner(r);
    }
    function bellRe() { if (window.zBellRefresh) safe(function () { zBellRefresh(); }); }
    /* Dec 28: big numbered steps with a picture of each button, for parents who don't do this often */
    var SI = {
      dots: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></g></svg>',
      share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 6.5 12 3l4 3.5M7 10H5v11h14V10h-2"/></svg>',
      add: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
      app: '<img src="' + ROOT + 'icon-192.png?v=3" alt="">', key: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/></svg>',
      bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/></svg>',
      check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19.5 7"/></svg>',
      gear: '<em>\u2699\uFE0F</em>'
    };
    function steps(L) { return '<ol class="sm-big-steps">' + L.map(function (x) { return '<li><i>' + SI[x[0]] + '</i><span><b>' + x[1] + '</b>' + (x[2] ? '<small>' + x[2] + '</small>' : '') + '</span></li>'; }).join('') + '</ol>'; }
    function iosSteps(any) {   /* any: shown on some other device, so go by a current iPhone */
      var u = any ? 'iPhone Version/26.0 Safari/' : navigator.userAgent, v = parseFloat((u.match(/Version\/(\d+\.\d+)/) || [])[1]) || 0, chrome = /CriOS/.test(u), pad = !/iPhone|iPod/.test(u);
      if (/FBAN|FBAV|Instagram|Line\//.test(u) || !/Safari\//.test(u)) return '<p>You opened this inside another app. Copy the link, open <b>Safari</b> and paste it into the web address box.</p><button type="button" class="cta" data-zn="copy">Copy the link</button><p class="sm-fine">Then come back to this page in Safari for the next steps.</p>';
      var L = chrome ? [['share', 'Tap the Share button', 'It\u2019s at the top, next to the web address']]
        : v >= 26 && !pad ? [['dots', 'Tap the three dots', 'Next to the web address. If you see the Share button instead, skip to step 2.'], ['share', 'Tap Share', '']]
        : [['share', 'Tap the Share button', pad ? 'At the top of the screen, next to the web address' : 'At the bottom of the screen. Don\u2019t see it? Scroll up a little.']];
      return steps(L.concat([['add', 'Tap Add to Home Screen', 'Scroll down the list to find it. Then tap Add. If you see \u201cOpen as Web App\u201d, leave it on.'], ['app', 'Open Basepaths from its new icon', 'It\u2019s on your Home Screen with your other apps. Use it from now on.'], ['key', 'Sign in if it asks', 'Same email and password as before'], ['bell', 'Tap Turn on, then Allow', 'You\u2019ll see the button on the first screen']]));
    }
    var DROID = /Android/.test(navigator.userAgent);
    function droidHome() { return [['dots', 'Tap the three dots', 'At the top right of Chrome'], ['add', 'Tap Add to Home screen', 'Then tap Install or Add'], ['app', 'Open Basepaths from its new icon', 'Sign in if it asks']]; }
    function droidSteps() { return steps([['app', 'Open Basepaths in Chrome', 'Sign in with your email and password'], ['bell', 'Tap Turn on', 'The yellow button on the first screen'], ['check', 'Tap Allow', 'Your phone asks if Basepaths can send notifications']]) + '<h3>Want it to open like an app? (optional)</h3>' + steps(droidHome()); }
    function droidBlocked() { return zPush.standalone ? steps([['app', 'Press and hold the Basepaths icon', 'On your Home screen'], ['gear', 'Tap App info', 'It may be a small \u201ci\u201d in a circle'], ['bell', 'Tap Notifications, then turn them on', '']])
      : steps([['gear', 'Tap the small icon next to the web address', 'At the top of Chrome, on the left'], ['bell', 'Tap Permissions, then Notifications', ''], ['check', 'Turn them on', '']]); }
    function bothPhones() { return '<details class="sm-help"><summary>Steps for iPhone</summary>' + iosSteps(true) + '</details><details class="sm-help"><summary>Steps for Android</summary>' + droidSteps() + '</details>'; }
    function notifInner(r) {
      var st = NS.st, h = '';
      if (!st && !NS.busy) nsLoad();
      if (NS.err) h += '<div class="sm-note" role="alert">' + E(NS.err) + '</div>';
      if (NS.msg && (!NS.msgAt || Date.now() - NS.msgAt > 60000 || (st && st !== 'on'))) { if (NS.msgAt) { NS.msg = ''; NS.msgAt = 0; } else NS.msgAt = Date.now(); }   /* a good-news note goes away after a minute */
      if (NS.msg) h += '<div class="sm-note sm-ok" role="status">' + E(NS.msg) + '</div>';
      if (!st) return h + '<div class="sm-note">Checking this phone\u2026</div>';
      if (st === 'sample') return h + '<div class="sm-note">Notifications work with real sign-in. On a real team this is where you turn them on for this phone and pick what you hear about.</div>' + nkinds(r, true);
      function card(cls, t, b) { return '<div class="sm-card sm-nst ' + cls + '"><h2>' + t + '</h2>' + b + '</div>'; }
      if (st === 'on') return h + card('on', '\u2705 Notifications are on', '<p>This phone will tell you when something happens. You don\u2019t need to do anything else.</p><button type="button" class="ghost" data-zn="test">Send me a test</button>') + nkinds(r, false) +
        '<details class="sm-help"><summary>Not getting them?</summary>' + steps([['bell', 'Tap \u201cSend me a test\u201d above', 'It should show up in a few seconds'], ['gear', 'Check your phone\u2019s settings', 'Settings \u2192 Notifications \u2192 Basepaths. Make sure they\u2019re allowed.'], ['gear', 'Turn off Do Not Disturb or Focus', 'Those hide notifications until you turn them off']]) + '</details>' +
        (r === 'coach' ? '<h2 class="sm-sec">Helping a parent?</h2>' + bothPhones() : '') +
        '<button type="button" class="sm-nlink" data-zn="off">Turn off notifications on this phone</button>';
      if (st === 'off') h += card('', 'Turn on notifications', '<p>Tap the button below. Your phone will ask you a question. Tap <b>Allow</b>.</p><button type="button" class="cta" data-zn="on">\uD83D\uDD14 Turn on</button>') + (DROID && !zPush.standalone ? '<details class="sm-help"><summary>Make it open like an app (optional)</summary>' + steps(droidHome()) + '</details>' : '');
      else if (st === 'blocked') h += card('', 'Your phone is blocking them', '<p>You can fix this in your phone\u2019s settings:</p>' +
        (zPush.iOS ? steps([['gear', 'Open the Settings app', 'The gray gear on your iPhone'], ['bell', 'Tap Notifications', ''], ['app', 'Tap Basepaths', 'Scroll down to find it'], ['bell', 'Turn on Allow Notifications', '']])
          : droidBlocked()) +
        '<button type="button" class="cta" data-zn="check">I did it, check again</button>');
      else if (st === 'ios-home') h += card('', 'Put Basepaths on your Home Screen first', '<p>iPhones only allow notifications from apps on your Home Screen. This takes about a minute, and you only do it once.</p>' + iosSteps());
      else h += zPush.iOS ? card('', 'Your iPhone needs an update', '<p>Notifications need iOS 16.4 or newer.</p>' + steps([['gear', 'Open the Settings app', ''], ['gear', 'Tap General, then Software Update', ''], ['app', 'Update, then open Basepaths again', '']]))
        : card('', 'This browser can\u2019t get notifications', '<p>Copy the link, open <b>Chrome</b> on your phone and paste it into the web address box.</p><button type="button" class="cta" data-zn="copy">Copy the link</button>');
      if (r === 'coach') h += '<h2 class="sm-sec">Helping a parent?</h2>' + bothPhones();
      return h;   /* the choices show once notifications are on, so there's only one thing to do here */
    }
    window.zNotifSettings = { html: function () { return notifInner(role()); }, load: function () { NS.st = ''; nsLoad(); }, need: function () { return !!NS.st && NS.st !== 'on' && NS.st !== 'sample'; } };
    function nkinds(r, sample) {
      return '<h2 class="sm-sec">Pick what you get</h2><div class="sm-list">' + (NKIND[r] || []).map(function (k) {
        var onv = kOn(k[0]), must = k[0] === 'ann' && r !== 'coach';
        return '<div class="sm-card sm-nk' + (must ? ' must' : '') + '"><div class="sm-card-h"><b>' + k[1] + '</b></div><small>' + k[2] + '</small>' +
          (must ? (onv ? '<p class="sm-keep">Please keep this one on. It\u2019s how your coach reaches you.</p>' : '<p class="sm-keep off" role="status">This is off, so you could miss important team news. Please turn it back on.</p>') : '') +
          seg('znk:' + k[0], [['1', 'On'], ['0', 'Off']], onv ? '1' : '0') + '</div>';
      }).join('') + '</div>' + (sample ? '' : '<p class="sm-fine">Changes save by themselves.' + (r === 'parent' ? ' Your coach can see if your notifications and announcements are on.' : '') + '</p>');
    }
    /* ---- Dec 28: Announcements: every one in full, newest first. A tap on an announcement notification opens this ---- */
    function newsPage() {
      var r = role(), L = (S.ann || []).slice().reverse();
      return title('Announcements', r === 'coach' ? 'ztoday' : r === 'parent' ? 'fam' : 'home', 'Messages from your coach to the whole team') +
        (L.length ? '<div class="sm-list">' + L.map(function (a, i) { return '<div class="sm-card sm-news' + (i ? '' : ' first') + '"><small>' + E(safe(function () { return nice(a.at); }, '')) + (i ? '' : ' \u00B7 Newest') + '</small><p>' + E(a.t) + '</p></div>'; }).join('') + '</div>' : '<div class="sm-note">Nothing yet. When your coach posts something, it shows up here.</div>');
    }
    /* ---- Dec 28: coach: who gets notifications (dz_push_who) ---- */
    var NW = { L: null, err: '', busy: false, at: 0 };
    function whoLoad() {
      if (NW.busy) return; NW.busy = true;
      rpc('dz_push_who', { p_tok: TOK }).then(function (r) { NW.L = (r && r.people) || []; NW.err = ''; }, function (e) { NW.err = /dz_push_who|PGRST202|schema cache|Could not find/i.test(String(e && e.message)) ? 'This page isn\u2019t switched on yet.' : 'Couldn\u2019t load the list. Check your connection.'; })
        .then(function () { NW.busy = false; NW.at = Date.now(); if (view === 'zwho') render(); });
    }
    function whoPage() {
      var h = title('Who gets notifications', 'zteam', 'Which parents your announcements reach');
      if (!realNet()) return h + '<div class="sm-note">With real sign-in, this shows which parents have notifications on and who still needs a nudge.</div>';
      if (Date.now() - NW.at > 30000 && !NW.busy) whoLoad();
      if (NW.err) return h + '<div class="sm-note">' + E(NW.err) + '</div>';
      if (!NW.L) return h + '<div class="sm-note">Loading\u2026</div>';
      var PL = realPlayers(), nm = {}; (S.players || []).forEach(function (p) { nm[p.id] = p.n; });
      var ok = NW.L.filter(function (x) { return x.on && x.ann; }), off = NW.L.filter(function (x) { return !x.on; }), mute = NW.L.filter(function (x) { return x.on && !x.ann; });
      var has = function (L, p) { return L.some(function (x) { return (x.kids || []).indexOf(p.id) >= 0; }); }, none = PL.filter(function (p) { return !has(NW.L, p); }), good = PL.filter(function (p) { return has(ok, p); }).length;
      function who(x) { var k = (x.kids || []).map(function (i) { return nm[i]; }).filter(Boolean).join(', '); return '<li><b>' + E(x.name) + '</b><small>' + (k ? 'Parent of ' + E(k) : 'Not linked to a player yet') + '</small></li>'; }
      function grp(t, s, L) { return L.length ? '<h2 class="sm-sec">' + t + ' (' + L.length + ')</h2><div class="sm-card sm-who"><small>' + s + '</small><ul>' + L.join('') + '</ul></div>' : ''; }
      return h + '<div class="sm-card sm-nst' + (PL.length && good === PL.length ? ' on' : '') + '"><h2>' + good + ' of ' + PL.length + ' players</h2><p>have a parent who gets your announcements on their phone.</p>' + (off.length || none.length || mute.length ? '<button type="button" class="cta" data-zn="nudge">Copy a reminder to text</button>' : '') + '</div>' +
        grp('No parent signed up', 'Nobody is linked to these players. Text these families yourself.', none.map(function (p) { return '<li><b>' + E(p.n) + '</b></li>'; })) +
        grp('Not turned on yet', 'They have an account but no phone set up.', off.map(who)) + grp('Announcements turned off', 'Their phone is on, but they switched announcements off.', mute.map(who)) + grp('All set', 'They get your announcements.', ok.map(who)) + '<h2 class="sm-sec">Helping a parent?</h2>' + bothPhones();
    }
    function copyText(t, okMsg) {
      var bad = function () { window.prompt('Copy this:', t); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast(okMsg); }, bad); else bad();
    }
    function appLink(join) { var o = safe(function () { return BP.org; }, null); return new URL(ROOT + 'app/', location.href).href.split(/[?#]/)[0] + (join && o && o.id ? '#join=' + o.id + '&t=' + encodeURIComponent(o.name || '') : ''); }
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-zn]'); if (!b || !window.zPush) return; e.preventDefault(); e.stopImmediatePropagation();
      var k = b.dataset.zn;
      if (k === 'copy') { copyText(appLink(false), 'Link copied'); return; }
      if (k === 'nudge') { copyText('Hi! Please open Basepaths and turn on notifications so you don\u2019t miss team news from me: ' + appLink(true) + '\n\nSign in, then tap the notifications box on the first screen. On an iPhone it shows you how to add the app to your Home Screen first. On an Android, tap Turn on, then Allow.', 'Copied. Paste it into a text.'); return; }
      NS.err = ''; NS.msg = ''; NS.msgAt = 0;
      var done = function (s) { NS.st = s || NS.st; render(); bellRe(); }, fail = function (x) { NS.err = NERRS[x && x.message] || ('That didn\u2019t work. Send Coach Keegan this: ' + String((x && x.message) || x).slice(0, 160)); nsLoad(); render(); bellRe(); };
      if (k === 'on') { b.disabled = true; zPush.on().then(function (s) { firstTest(); done(s); }, function (x) { if (x && x.message === 'blocked') NS.st = 'blocked'; fail(x); }); }
      if (k === 'off') zPush.off().then(function (s) { NS.msg = 'Turned off on this phone.'; done(s); }, fail);
      if (k === 'test') zPush.test().then(function (r) { NS.msg = r && r.sent ? 'Sent. It should show up in a few seconds.' : 'This phone isn\u2019t saved yet. Turn notifications off and on again.'; render(); bellRe(); }, fail);
      if (k === 'check') { NS.st = ''; nsLoad(); render(); bellRe(); }
    }, true);
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-zx^="znk:"]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation();
      var a = b.dataset.zx.split(':'), k = a[1], v = a[2] === '1', o = {}; o[k] = v;
      NS.kinds = Object.assign({}, NS.kinds || {}, o); render(); bellRe();
      if (window.zPush && safe(function () { return !!(NET && TOK); }, false)) zPush.prefs(o).then(function (r) { if (r && r.kinds) { NS.kinds = r.kinds; if (r.kinds[k] !== v) { toast('Didn\u2019t save. Try again in a minute.'); render(); bellRe(); } } }, function () { toast('Didn\u2019t save. Check your connection.'); });
    }, true);
    /* right after turning on: send one by itself, so they see it work */
    function firstTest() {
      NS.msgAt = 0; NS.msg = 'You\u2019re all set. A test notification is on its way.';
      zPush.test().then(function (r) { if (!(r && r.sent)) throw 0; }).catch(function () { NS.msg = 'Notifications are on. Tap \u201cSend me a test\u201d to see one.'; if (view === 'znotif') render(); bellRe(); });
    }
    function usePage() {
      var K = safe(kidsOf, []) || [], t = today(), days = []; for (var i = 6; i >= 0; i--) days.push(addDays(t, -i));
      var h = title('Usage this week', 'zpm', 'Time in the app and practice, last 7 days');
      if (!K.length) return h + '<div class="sm-note">Once your player is linked, their week shows here.</div>';
      return h + K.map(function (p) {
        var mins = days.map(function (d) { return Math.round(((p.scr || {})[d] || 0) / 60); }), fun = days.map(function (d) { return Math.round(((p.scrf || {})[d] || 0) / 60); });
        var tot = mins.reduce(function (a, b) { return a + b; }, 0), ftot = fun.reduce(function (a, b) { return a + b; }, 0), mx = Math.max.apply(null, mins.concat([30]));
        var hw = (p.hw || []).filter(function (x) { return x.done && x.done >= days[0]; }).length, xt = (p.xtra || []).filter(function (x) { return x.d >= days[0]; }), xm = xt.reduce(function (a, x) { return a + (+x.min || 0); }, 0);
        var act = days.filter(function (d) { return (p.act || {})[d] || ((p.scr || {})[d] || 0) > 60; }).length, s = safe(function () { return scrSet(p); }, { lim: 0 });
        return '<div class="sm-card" style="margin-bottom:12px"><div class="sm-card-h"><b>' + E(p.n) + '</b><em>' + tot + ' min this week</em></div>' +
          '<div class="sm-week" role="img" aria-label="Minutes in the app each day: ' + mins.join(', ') + '">' + days.map(function (d, j) { return '<div><i style="height:' + Math.round(mins[j] / mx * 100) + '%"><u style="height:' + (mins[j] ? Math.round(fun[j] / mins[j] * 100) : 0) + '%"></u></i><span>' + ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][new Date(d + 'T12:00').getDay()] + '</span></div>'; }).join('') + '</div>' +
          '<p class="sm-fine"><i class="sm-key g"></i> Games <i class="sm-key"></i> Drills and everything else</p>' +
          '<div class="sm-kv"><span>Games</span><b>' + ftot + ' min</b></div><div class="sm-kv"><span>Drills, videos and the rest</span><b>' + (tot - ftot) + ' min</b></div>' +
          '<div class="sm-kv"><span>Homework done</span><b>' + hw + '</b></div><div class="sm-kv"><span>Extra practice logged</span><b>' + (xm ? xm + ' min' : 'None') + '</b></div><div class="sm-kv"><span>Active days</span><b>' + act + ' of 7</b></div>' +
          '<div class="sm-kv"><span>Daily limit</span><b>' + (s.lim ? s.lim + ' min' + (s.mode === 'all' ? ' (whole app)' : ' (games)') : 'None') + (p.scrl ? '' : S.scrDef && S.scrDef.lim ? ' · team default' : '') + '</b></div></div>';
      }).join('') + '<button type="button" class="ghost" data-zx="ptab:screen">Change screen time limits</button><p class="sm-fine">App time is counted on your player\u2019s phone while Basepaths is open.</p>';
    }

    /* ---- actions ---- */
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-zx]'); if (!b) return;
      var k = b.dataset.zx, a = k.split(':'), c = a[0], v = a.slice(1).join(':');
      if (!/^(sttl|smon|shead|srm|fmnew|fmcancel|fmsave|fmdel|fmsign|sdmode|sdsave)$/.test(c)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (S.peek) { toast('This is a preview. Nothing is saved.'); return; }
      if (c === 'sttl') { var ti = document.getElementById('ttl_' + v); staffDo('title', v, { title: ti ? ti.value : '' }); }
      if (c === 'smon') { var id = v.split(':')[0], on = v.split(':')[1] === '1'; staffDo('money', id, { on: on }); }
      if (c === 'shead') { if (X.rm !== 'h' + v) { X.rm = 'h' + v; toast('Tap Make head coach again to hand it off. You become an assistant.'); return; } staffDo('head', v); }
      if (c === 'srm') { if (X.rm !== v) { X.rm = v; render(); return; } staffDo('remove', v); }
      if (c === 'fmnew') { X.fnew = true; render(); var ft = document.getElementById('fm_t'); if (ft) ft.focus(); }
      if (c === 'fmcancel') { X.fnew = false; render(); }
      if (c === 'fmsave') { var tt = (document.getElementById('fm_t') || {}).value || '', bb = (document.getElementById('fm_b') || {}).value || ''; if (!tt.trim() || !bb.trim()) { toast('Give the form a name and its text'); return; }
        S.forms = (S.forms || []).concat([{ id: 'f' + Date.now().toString(36), t: tt.trim().slice(0, 60), b: bb.trim().slice(0, 4000), at: today() }]); X.fnew = false; save(); if (window.zPush) zPush.send('form', { text: tt.trim().slice(0, 60) }); toast('Sent. Parents see it on Player management.'); render(); }
      if (c === 'fmdel') { if (X.rm !== v) { X.rm = v; render(); return; } S.forms = (S.forms || []).filter(function (f) { return f.id !== v; }); X.rm = ''; save(); toast('Form deleted'); render(); }
      if (c === 'fmsign') {
        var nmI = document.getElementById('fs_' + v), ck = document.getElementById('fc_' + v), by = nmI ? nmI.value.trim() : '';
        if (by.split(/\s+/).length < 2) { toast('Type your first and last name'); if (nmI) nmI.focus(); return; }
        if (!ck || !ck.checked) { toast('Check the box to agree'); return; }
        var K2 = (safe(kidsOf, []) || []).filter(function (p) { return !signedBy(p, { id: v }); }), at = today();
        Promise.all(K2.map(function (p) { return parentPush(p.id, { kind: 'form', fid: v, by: by, at: at }).then(function (ok) { if (ok && NET) { p.forms = p.forms || {}; p.forms[v] = { by: by, at: at }; } return ok; }); }))
          .then(function (r) { if (r.every(Boolean)) { toast('Signed. Your coach sees it.'); render(); } });
      }
      if (c === 'sdmode') { X.sdmode = v; $$('[data-zx^="sdmode:"]').forEach(function (x) { x.classList.toggle('on', x.dataset.zx === k); x.setAttribute('aria-pressed', x.dataset.zx === k); }); }
      if (c === 'sdsave') {
        var L = +((document.getElementById('sd_lim') || {}).value || 0), B2 = (document.getElementById('sd_bed') || {}).value || '', M = X.sdmode || (S.scrDef && S.scrDef.mode) || 'fun';
        S.scrDef = L || B2 ? { lim: L, mode: M, bed: B2 } : null; save(); toast(S.scrDef ? 'Saved. Players\u2019 apps pick it up on the next sync.' : 'Team screen time is off'); render();
      }
    }, true);
    /* ---- coach: More (Dec 20: team rows moved to Team management) ---- */
    function coachMore() {
      return title('More') +
        sec('Team game night', [row({ img: 'scoreboard', t: 'Basepaths Live', s: 'Host live team trivia. Everyone plays on their own phone.', go: 'live' })]) +
        sec('Drills and arms', [row({ img: 'bats', t: 'Drill library', s: 'Every drill, with videos', href: ROOT + 'bullpen/' }), row({ img: 'cat/arm', t: 'Arm care', s: 'Pitch counts and who can pitch', go: 'arm' }), row({ img: 'cat/goal', t: 'Review videos', s: 'One at a time', go: 'vrev' }), row({ img: 'chest-open', t: 'Drill inbox', s: 'Clips you saved from social media', go: 'inbox' }), row({ img: 'cat/hit', t: 'Add a drill', s: 'Paste a video link', go: 'qdrill' }), row({ img: 'cat/film', t: 'Who watched what', s: 'Every video and its views', go: 'vdb' })]) +
        sec('What the kids use', [row({ img: 'glove', t: 'Arcade', href: ROOT + 'play/' }), row({ img: 'scoreboard', t: 'High scores', go: 'hstab' }), row({ img: 'cat/path', t: 'Film Room', href: ROOT + 'clubhouse/film.html' }), row({ img: 'museum-icon', t: 'Baseball history', href: ROOT + 'museum/' })]) +
        sec('See the app as someone else', [row({ ic: 'me', t: 'Player or parent view', s: 'Nothing you tap there is saved', a: 'pvopen' })]) +
        sec('Help and account', [row({ ic: 'bell', t: 'Notifications', s: 'Get alerts on this phone', go: 'znotif' }), row({ ic: 'book', t: 'Parent guide', go: 'pguide' }), row({ ic: 'gear', t: 'My settings', go: 'acct' })]);
    }
    /* ---- parent: More ---- */
    function parentMore() {
      return title('More') +
        sec('Messages from your coach', [row({ ic: 'bell', t: 'Notifications', s: 'Turn them on and pick what you get', go: 'znotif' }), row({ ic: 'book', t: 'Announcements', s: 'Read every one again', go: 'znews' })]) +
        sec('For your player', [row({ ic: 'drills', t: 'Drills', s: 'Every drill, with videos', href: ROOT + 'bullpen/' }), row({ ic: 'star', t: 'Leaderboards', s: 'Team top scores', go: 'boards' }), row({ img: 'scoreboard', t: 'Basepaths Live', s: 'Watch the team\u2019s live trivia game', a: 'xlive' })]) +
        sec('Help and account', [row({ ic: 'book', t: 'Parent guide', s: 'How the app works', go: 'pguide' }), row({ ic: 'gear', t: 'Account and players', s: 'Passwords, add a player, sign out', go: 'acct' })]);
    }
    /* Players don't pick their name from the roster (Dec 17). They wait; the coach matches them in Roster and logins. */
    if (typeof claimHTML === 'function') claimHTML = function () {
      return '<div class="pick authp"><div class="glow"></div><div class="lgp"><img src="' + LOGOF + '" alt=""></div><div class="form"><b class="pgn">You asked to join, ' + E(String(ME.name || '').split(' ')[0]) + '!</b>' +
        '<p class="pgs">Your coach adds you to the team. Once they do, tap Check again and you\u2019re in.</p><button class="cta" data-a="nref">Check again</button><button class="ghost" data-a="auout">Sign out</button></div></div>';
    };
    if (typeof masterPanel === 'function') { var mp0 = masterPanel; masterPanel = function () {
      var h = mp0.apply(this, arguments);
      try {
        var A = accts(), L = S.players.filter(function (p) { return !p.tmp; }), took = {}; S.players.forEach(function (p) { if (p.claimed) took[p.claimed] = 1; });   /* siblings have a spot too, just off the roster */
        var free = A.filter(function (a) { return a.role === 'player' && !took[a.id]; }), open = L.filter(function (p) { return !p.claimed; });
        h = h.replace('Players pick their name from this list when they sign up.', 'Players ask to join, then you match them to their name here.');
        if (!free.length) return h;
        var box = '<h3 class="sec">✋ Players asking to join <span>' + free.length + '</span></h3>' + free.map(function (a) {
          return '<div class="fam pend"><span class="dtx"><b>' + E(a.name) + '</b><small>' + E(a.email || '') + '</small></span>' +
            (open.length ? '<select class="mfas2" data-uid="' + a.id + '" aria-label="Which player is ' + E(a.name) + '?"><option value="">Which player is this?</option>' + open.map(function (p) { return '<option value="' + p.id + '">' + E(p.n) + (p.num ? ' #' + p.num : '') + '</option>'; }).join('') + '</select>'
              : '<small>Add them to the roster below, then match them here.</small>') + '</div>';
        }).join('');
        return box + h;
      } catch (e) { return h; }
    }; }
    document.addEventListener('change', function (e) {
      var t = e.target; if (!t || !t.classList || !t.classList.contains('mfas2') || !t.value) return;
      safe(function () { xcall('dz_admin', { p_action: 'claim', p_uid: t.value, p_val: t.dataset.uid }, 'Added to the team'); });
    });
    /* Find your team (and the admin's people search): matches show while you type, no Search button needed */
    var liveT = 0, liveN = 0;
    document.addEventListener('input', function (e) {
      var i = e.target; if (!i || (i.id !== 'bpq' && i.id !== 'saq')) return;
      clearTimeout(liveT); var q = i.value.trim(), id = i.id;
      liveT = setTimeout(async function () {
        var n = ++liveN;
        if (id === 'bpq') {
          BP.q = q;
          if (q.length < 2) { BP.res = null; }
          else { try { var r = await rpc('dz_org_search', { p_tok: TOK, p_q: q }); if (n !== liveN) return; BP.res = r.orgs || []; } catch (x) { return; } }
        } else { BP.saQ = q; try { await bpSaUsers(); } catch (x) {} if (n !== liveN) return; }
        var cur = document.getElementById(id), pos = cur ? cur.selectionStart : null, val = cur ? cur.value : '';
        render();
        var nw = document.getElementById(id); if (nw) { if (nw.value !== val) nw.value = val; nw.focus(); try { nw.setSelectionRange(pos, pos); } catch (x) {} }
      }, 250);
    }, true);
    /* Team logo, colors and Venmo: the Team look screen (needs the team database) */
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-a^="zlook"]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation();
      if (!safe(function () { return NET && ME && !BP.legacy; }, false)) { toast(window.BP_TEST ? 'Team look needs real sign-in. Gold tag → Real sign-in.' : 'Sign in to change your team\u2019s look.'); return; }
      BP.lk = null; var lkFrom = view === 'zteam' ? 'zteam' : 'zmore'; go('bplook'); window._zlkBack = lkFrom;
      if (b.dataset.a === 'zlook:venmo') setTimeout(function () { var i = document.getElementById('lk-venmo'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } }, 120);
    }, true);
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-zx]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation();
      var k = b.dataset.zx;
      if (k === 'assign') { if (window.zCalAssign) zCalAssign([]); else go('assign'); }
      if (k === 'ann') { OPEN.ann = !OPEN.ann; render(); var t = $1('#annt'); if (t) t.focus(); }
      if (k === 'starthide') { S.startHide = 1; safe(function () { save(); }); render(); }
      if (k === 'invite') { safe(inviteOpen); }
      if (k.indexOf('ptab:') === 0) { window._ptab = k.slice(5); go('fam'); scrollTo(0, 0); }
      if (k === 'rsvp') { rsvpTap(b); }
      if (k === 'invcopy') { var iv = zInviteText(); try { navigator.clipboard.writeText(iv.text + ' ' + iv.url); toast('Copied. Paste it in a text or email.'); } catch (x) { toast('Press and hold the link to copy it.'); } S.invited = 1; safe(function () { save(); }); }
      if (k === 'invshare') { var iv2 = zInviteText(); if (navigator.share) navigator.share(iv2).catch(function () {}); else { try { navigator.clipboard.writeText(iv2.text + ' ' + iv2.url); toast('Copied. Paste it in a text or email.'); } catch (x) {} } S.invited = 1; safe(function () { save(); }); }
      if (k === 'invclose') { var ivb = document.getElementById('sm-inv'); if (ivb) ivb.remove(); render(); }
      if (k === 'vn' || k === 'vp') { VR += k === 'vn' ? 1 : -1; oneVideo(); scrollTo(0, 0); }
    }, true);
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-a="annadd"]')) { var t = $1('#annt'); if (!t || t.value.trim()) OPEN.ann = false; } }, true);

    /* ---- Dec 20: long single-pick pill groups in the older screens become a dropdown.
       Only groups known to be one-at-a-time (drill library kind, sport); the pill buttons stay in the page, hidden,
       and the dropdown taps the matching one, so the app's own code runs. ---- */
    var DDPICK = /^(cat|sp):/;
    function pickify() {
      $$('#app :is(.fr,.lqc,.chg,.lkf,.bdchips):not([data-smdd])').forEach(function (g) {
        var B = $$(':scope > .fchip', g); if (B.length < 6 || B.length !== g.children.length) return;
        var acts = B.map(function (b) { return b.dataset.a || ''; }); if (!acts.every(function (a) { return DDPICK.test(a); })) return;
        var pre = acts[0].replace(/:[^:]*$/, ':'); if (!acts.every(function (a) { return a.indexOf(pre) === 0; })) return;
        if (B.filter(function (b) { return b.classList.contains('on'); }).length > 1) return;
        g.dataset.smdd = 1; g.style.display = 'none';
        var w = document.createElement('div'); w.className = 'sm-dd';
        var sel = document.createElement('select'); sel.setAttribute('aria-label', 'Pick one');
        var on0 = B.filter(function (b) { return b.classList.contains('on'); })[0];
        sel.innerHTML = '<option value=""' + (on0 ? '' : ' selected') + '>All</option>';   /* tapping the picked pill again clears it */
        B.forEach(function (b, i) { var o = document.createElement('option'); o.value = i; o.textContent = b.textContent.replace(/\s+/g, ' ').trim(); if (b.classList.contains('on')) o.selected = true; sel.appendChild(o); });
        sel.addEventListener('change', function () { var b = sel.value === '' ? on0 : B[+sel.value]; if (b) b.click(); });
        w.appendChild(sel); g.before(w);
      });
    }
    /* ---- reshape the screens the app draws ---- */
    function after() {
      safe(pickify);
      var r = role();
      if (view === 'more' && r) { setTimeout(function () { go(r === 'player' ? 'me' : 'zmore'); }, 0); return; }   /* the old app's own More screen */
      if (NOCARDS.test(view) && r) { setTimeout(function () { go(r === 'player' ? 'me' : homeView()); }, 0); return; }
      if (window._zMg && !MGV.test(view)) window._zMg = '';
      bar(); safe(chromeFix);
      safe(mgBack);
      $$('#app [data-a="go:cards"], #app [data-a="go:trade"], #app .cardsbtn, #app [data-a="prog:"], #app [data-a="go:prog"]').forEach(function (b) { b.remove(); });
      H.classList.toggle('sm-coins', r === 'player' && /^(locker)$/.test(view));
      var m = $1('#app > main'); if (!m || m.dataset.smok) return; m.dataset.smok = 1;
      drop(m, '.tutc'); drop(m, '.tuttip');
      if (view === 'live') liveAuto(r);
      try { if (S.peek && S.who === 'parent') sessionStorage.setItem('tf-preview', String((S.kids || [])[0] || '1')); else sessionStorage.removeItem('tf-preview'); } catch (x) {}   /* Team Finance shows one family's view in a coach's parent preview */
      if (view === 'sched' && (r === 'parent' || r === 'player')) rsvpSched(m, r);
      if (view === 'sched' && (r === 'parent' || r === 'player')) safe(function () { tournSec(m, false); });
      if (r) rsvpLoad();
      if (r === 'player') { if (view === 'home') playerToday(m); else if (view === 'me') playerMe(m); else if (view === 'locker') m.classList.add('sm-lock'); }
      if (r === 'parent') { if (view === 'fam') parentHome(m); else if (view === 'money') parentPay(m); else if (view === 'acct') parentAcct(m); }
      if (r === 'coach') { if (view === 'team') coachTeam(m); else if (view === 'vrev') oneVideo(); }
      safe(function () { pushAsk(m, r); });
      m.classList.add('sm-done');
    }
    function mgBack() {
      var to = window._zMg, m = $1('#app > main') || $1('#app main'); if (!to || !m || !MGV.test(view) || $1('.sm-mgb', m)) return;
      var b = el('<button type="button" class="sm-mgb" data-sm="' + to + '">' + svg('back') + '<b>' + (to === 'zpm' ? 'Player management' : 'Team management') + '</b></button>');
      m.insertBefore(b, m.firstChild);
    }
    /* The first screen asks to turn on notifications (phones only show "Allow?" after a tap). "Not now" hides it for
       14 days (3 for parents, since it's how the coach reaches them). Dec 28: also when the phone is blocking them,
       and for a parent who switched Announcements off. */
    function pushAsk(m, r) {
      if (!window.zPush || !r || S.peek || !safe(function () { return !!(NET && TOK); }, false)) return;
      if (!(r === 'coach' ? view === 'ztoday' : r === 'parent' ? view === 'fam' : view === 'home')) return;
      var t = +safe(function () { return localStorage.getItem('bp-push-ask'); }, 0) || 0; if (Date.now() - t < (r === 'parent' ? 3 : 14) * 864e5) return;
      zPush.state().then(function (st) {
        if (st === 'on') { if (r === 'parent' && !NS.kinds && !NS.busy) nsLoad(); if (r === 'parent' && NS.kinds && !kOn('ann')) st = 'annoff'; }
        if (!/^(off|ios-home|blocked|annoff)$/.test(st) || !m.isConnected || $1('.sm-pask', m)) return;
        var par = r === 'parent', b = st === 'off' ? ['on', 'Turn on'] : st === 'annoff' ? ['ann', 'Turn back on'] : ['how', 'Show me how'];
        var c = el('<div class="sm-card sm-pask" role="region" aria-label="Notifications"><h2>\uD83D\uDD14 ' + (st === 'annoff' ? 'Your announcements are off' : st === 'blocked' ? 'Your phone is blocking notifications' : 'Turn on notifications') + '</h2><p>' +
          (r === 'coach' ? 'Join requests, families who can\u2019t make it, sore arms and team chat.' : par ? 'This is how your coach reaches you about practices, games and team news.' : 'New homework, announcements and schedule changes.') + (st === 'off' ? ' When your phone asks, tap <b>Allow</b>.' : '') + '</p>' +
          '<button type="button" class="cta" data-zpa="' + b[0] + '">' + b[1] + '</button><button type="button" class="sm-nlink" data-zpa="no">Not now</button></div>');
        var after = $1('.sm-title', m) || $1('.sm-toprow', m) || $1('.sm-teams', m); if (after && after.parentNode === m) after.after(c); else m.insertBefore(c, m.firstChild);
      });
    }
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-zpa]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation();
      var k = b.dataset.zpa, card = b.closest('.sm-pask');
      if (k === 'no') { safe(function () { localStorage.setItem('bp-push-ask', String(Date.now())); }); if (card) card.remove(); return; }
      if (k === 'how') { NS.st = ''; go('znotif'); return; }
      if (k === 'ann') { b.disabled = true; zPush.prefs({ ann: true }).then(function (r) { NS.kinds = (r && r.kinds) || {}; if (card) card.remove(); toast('Announcements are back on'); }, function () { b.disabled = false; toast('Didn\u2019t save. Check your connection.'); }); return; }
      b.disabled = true;
      zPush.on().then(function () { if (card) card.remove(); NS.err = ''; NS.st = 'on'; firstTest(); go('znotif'); nsLoad(); },
        function (x) { b.disabled = false; var w = x && x.message;
          if (w === 'blocked') { NS.st = 'blocked'; go('znotif'); }
          else if (w === 'not_now') toast('No problem. Tap Turn on any time, or More \u2192 Notifications.');
          else { NS.err = 'That didn\u2019t work. Send Coach Keegan this: ' + String(w || x).slice(0, 160); go('znotif'); } });
    }, true);
    /* the app adds its back-to-the-park arrow after drawing: hide it on a tab's first screen, else make it go back to the tab */
    function chromeFix() {
      $$('#app .top .parkb').forEach(function (a) {
        a.classList.toggle('sm-hide', rootView() || (view === 'team'));
        a.setAttribute('aria-label', 'Back'); var x = TABS[role()].filter(function (y) { return y[0] === tabNow(); })[0] || TABS[role()][0];
        a.setAttribute('href', x[2]); a.dataset.sm = x[3] || '';
      });
      $$('#app .backclub, #app main > .back').forEach(function (b) { b.style.display = 'none'; });
    }
    new MutationObserver(function () { if (role()) safe(chromeFix); }).observe($1('#app'), { childList: true, subtree: true });

    /* Dec 19: "Coach is live" on the player's Today, so nobody has to hunt for the game */
    var LVF = { at: 0, pin: '' };
    function liveNow(m) {
      if (!safe(function () { return !!(NET && TOK) && !S.peek; }, false)) return;
      if (LVF.pin) { var t = m.querySelector('.sm-teamtop'), b = el('<button class="sm-livenow" data-a="xlive"><i></i><span><b>Coach is live now</b><small>Basepaths Live \u00B7 Tap to join the game</small></span><em>Join</em></button>'); if (t) t.after(b); else m.prepend(b); }
      if (Date.now() - LVF.at < 20000) return; LVF.at = Date.now();
      safe(function () { rpc('dz_live_find', { p_tok: TOK }).then(function (r) { var pin = r && r.pin && r.phase !== 'done' ? String(r.pin) : ''; if (pin !== LVF.pin) { LVF.pin = pin; if (view === 'home') render(); } }).catch(function () {}); });
    }
    /* ---- Dec 19: "Can't make it". A parent (for their player) or a player marks an event they'll miss; coaches see who's out.
       Backend: supabase/basepaths-rsvp.sql. Until that's run the buttons simply don't show. ---- */
    var RS = { at: 0, ok: null, out: [], busy: false };
    window.zRsvp = RS;
    function rsvpLoad(force) {
      if (!safe(function () { return !!(NET && TOK) && !S.peek; }, false) || RS.ok === false || RS.busy) return;
      if (!force && Date.now() - RS.at < 30000) return; RS.at = Date.now(); RS.busy = true;
      safe(function () {
        rpc('dz_rsvp_get', { p_tok: TOK }).then(function (r) { var was = JSON.stringify(RS.out), first = RS.ok === null; RS.busy = false; RS.ok = true; RS.out = (r && r.out) || []; if (first || was !== JSON.stringify(RS.out)) { var m = $1('#app > main'); if (m && /^(sched|ztoday)$/.test(view)) render(); } })
          .catch(function (e) { RS.busy = false; if (/dz_rsvp_get|PGRST202|schema cache|Could not find/i.test(String(e && e.message) + ' ' + String(e && e.code))) RS.ok = false; });
      });
    }
    function rsvpIs(ev, pid) { return RS.out.some(function (x) { return x.e === String(ev) && String(x.p) === String(pid); }); }
    window.zRsvpNames = function (ev) {          /* for coaches: who's out for this event */
      if (!RS.ok) return '';
      var names = RS.out.filter(function (x) { return x.e === String(ev); }).map(function (x) { var p = (S.players || []).filter(function (q) { return String(q.id) === String(x.p); })[0]; return p ? String(p.n).split(' ')[0] + (x.note ? ' (' + x.note + ')' : '') : ''; }).filter(Boolean);
      return names.length ? 'Can\u2019t make it: ' + names.join(', ') : '';
    };
    function rsvpSched(m, r) {
      if (!RS.ok) return;
      var kids = safe(function () { return r === 'parent' ? kidsOf() : [me()].filter(Boolean); }, []); if (!kids.length) return;
      var L = safe(function () { var U = upcoming(); return window._sall ? U : U.slice(0, 14); }, []);
      $$('.ev', m).forEach(function (rowEl, i) {
        var ev = L[i]; if (!ev || !ev.id) return;
        var box = el('<div class="sm-rsvp"></div>');
        kids.forEach(function (k) {
          var out = rsvpIs(ev.id, k.id), who = kids.length > 1 ? E(String(k.n).split(' ')[0]) + ' ' : '';
          box.append(el('<button type="button" class="sm-rsvp-b' + (out ? ' out' : '') + '" data-zx="rsvp" data-ev="' + E(ev.id) + '" data-day="' + E(ev.d) + '" data-kid="' + E(k.id) + '" aria-pressed="' + out + '">' + (out ? (who ? who + 'can\u2019t make it' : 'Can\u2019t make it') + ' \u00B7 Undo' : (kids.length > 1 ? who + 'can\u2019t make it' : 'Can\u2019t make it')) + '</button>'));
        });
        rowEl.after(box);
      });
    }
    function rsvpTap(b) {
      var ev = b.dataset.ev, kid = b.dataset.kid, out = b.getAttribute('aria-pressed') !== 'true', note = '';
      if (out && !b.dataset.ask) {            /* Dec 19: first ask why (optional), then send */
        var bx = b.parentNode; if (!bx || $1('.sm-rsvp-why', bx)) return;
        var f = el('<div class="sm-rsvp-why"><input type="text" maxlength="60" placeholder="Other sport, personal\u2026" aria-label="Reason you can\u2019t make it"><button type="button" class="sm-rsvp-b out" data-zx="rsvp" data-ask="1" data-ev="' + E(ev) + '" data-day="' + E(b.dataset.day || '') + '" data-kid="' + E(kid) + '" aria-pressed="false">Tell Coach</button></div>');
        bx.append(f); safe(function () { $1('input', f).focus(); }); return;
      }
      if (out) note = safe(function () { return String($1('input', b.parentNode).value || '').trim().slice(0, 60); }, '');
      b.disabled = true;
      safe(function () {
        rpc('dz_rsvp_set', { p_tok: TOK, p_event: ev, p_kid: kid, p_out: out, p_day: b.dataset.day || null, p_note: note }).then(function () {
          RS.out = RS.out.filter(function (x) { return !(x.e === ev && String(x.p) === String(kid)); }); if (out) RS.out.push({ e: ev, p: kid, d: b.dataset.day, note: note });
          toast(out ? 'Coach will see you can\u2019t make it' : 'Okay, you\u2019re back in'); render();
        }).catch(function (e) { b.disabled = false; toast('That didn\u2019t save. Check your connection.'); });
      });
    }
    var LVA = 0;
    function liveAuto(r) {            /* opened by a link: look for Coach's game right away (the old screen waited for a tap) */
      if (r === 'coach' || Date.now() - LVA < 8000) return;
      if (safe(function () { return !!(NET && TOK) && !LV.pin && !(LV.found && LV.found.pin); }, false)) { LVA = Date.now(); safe(function () { lvFind(); }); }
    }
    function playerToday(m) {
      var hero = kid(m, '.zhero'), next = kid(m, '.nextev'), week = kid(m, '.wkc');
      var log = fold('log', 'Log other practice', [kid(m, '.xtc'), kid(m, '.qsport'), kid(m, '.osbtn')]);
      drop(m, '.zdd'); drop(m, 'h2.zh2'); drop(m, '.ztip'); drop(m, '.zsibinv'); drop(m, '[data-a="go:finder"]'); drop(m, '.reelc');
      var safeNote = kid(m, '.safe');
      /* Dec 18 design: the team's own header (logo, name, colors) in place of the ballpark painting */
      m.prepend(el('<div class="sm-teamtop"><img src="' + E(safe(function () { return LOGO; }, IMG + 'team-logo.png')) + '" alt=""><span><b>' + E(safe(function () { return S.team; }, 'Your team')) + '</b></span></div>')); liveNow(m);
      var at = hero; [next, week, log, safeNote].forEach(function (x) { if (x && at) { at.after(x); at = x; } });
      if (window.zPass && zPass.on() && hero) hero.after(el('<div class="sm-list sp-row">' + row({ ic: 'star', t: 'Season pass', s: zPass.line(), go: 'zcards' }) + '</div>'));
      var me0 = me(), none = me0 && !(me0.hw || []).some(function (h) { return !h.done; });
      if (none && hero) hero.after(el('<div class="sm-two" style="margin:12px 0"><a class="sm-big" href="' + ROOT + 'bullpen/"><img src="' + IMG + 'bats.png" alt="">Pick a drill</a><a class="sm-big alt" href="' + ROOT + 'play/"><img src="' + IMG + 'ball.png" alt="">Play a game</a></div>'));
    }
    function playerMe(m) {
      var q = kid(m, '.zquick'), tut = kid(m, '[data-a="ztreplay"]'); if (tut) tut.remove();
      var L = el('<div class="sm-list" style="margin:14px 0">' + [
        row({ ic: 'chat', t: 'Team chat', s: 'Talk with your team and coaches', href: ROOT + 'parents-chat/' }),
        row({ img: 'glove', t: 'Locker', s: 'Jersey and gear', go: 'locker' }),
        row({ img: 'coin', t: 'My XP', s: 'Level and how to earn more', go: 'xp' }),
        row({ img: 'trophy', t: 'My high scores', go: 'x:hsp' }),
        row({ img: 'scoreboard', t: 'Team schedule', go: 'sched' }),
        row({ ic: 'bell', t: 'Notifications', s: 'Homework, announcements and schedule', go: 'znotif' }), row({ ic: 'star', t: 'Team cards', s: (function () { var n = safe(function () { return zCardShop.badge(); }, 0); return n ? n + ' trade offer' + (n === 1 ? '' : 's') + ' waiting' : (window.zPass && zPass.on() ? 'Season pass and your cards' : 'Your cards, made from your photos'); })(), go: 'zcards' })].join('') + '</div>');
      var hs = $1('[data-sm="x:hsp"]', L); if (hs) { hs.removeAttribute('data-sm'); hs.dataset.a = 'hsp:me'; }
      if (q) q.replaceWith(L); else m.append(L);
      var b = $$(':scope > .zboard', m); if (b[1]) { var f = fold('skills', 'My skills', [b[1]]); if (b[0]) b[0].after(f); }
      m.append(row2Invite());
    }
    function row2Invite() { return el(row({ ic: 'team', t: 'Invite a brother or sister', s: 'They can play every game', a: 'zsib:inv' })); }

    function parentHome(m) {
      var kids = kid(m, '.seg.kids'), hero = kid(m, '.phero'), tiles = kid(m, '.tiles.four'), tabs = kid(m, '.ptabs');
      $$(':scope > a.zsp', m).forEach(function (x) { x.remove(); });
      var isToday = tabs && $1('button.on', tabs) && /Today/i.test($1('button.on', tabs).textContent);
      if (!isToday) return;                                  /* Week, Arm care and Screen time keep their own layout */
      var next = kid(m, '.nextev'), todo = kid(m, '.todo-box'), pid = safe(function () { return (kidsOf().filter(function (p) { return p.id === window._kid; })[0] || kidsOf()[0]).id; }, '');
      var nd = safe(function () { return planOf(pid) && planOf(pid).freq !== 'none' ? nextDue(pid) : null; }, null), pay = null;
      pay = el(row({ ic: 'pay', t: 'Dues and fundraising', s: 'What you owe, what you\u2019ve raised, and sponsors', href: ROOT + 'finance/' }));   /* Dec 18: Team Finance */
      var cheerH = $$(':scope > h3.sec', m).filter(function (h) { return /Cheer/i.test(h.textContent); })[0], cheer = fold('cheer', 'Cheer them on', [kid(m, '.shq')]);
      if (cheerH) cheerH.remove();
      var log = fold('plog', 'Log other practice', [kid(m, '.xtc'), kid(m, '.qsport'), kid(m, '[data-a^="zopar"]')]);
      if (tabs) tabs.remove();
      var rest = [kids, next, pay, todo, hero, tiles, log, cheer].filter(Boolean); rest.reverse().forEach(function (x) { m.prepend(x); });
      [next, pay].forEach(function (x) { if (x) x.style.margin = '0 0 10px'; });
    }
    function parentPay(m) {
      $$(':scope > a.zsp', m).forEach(function (x) { x.remove(); });
      var k = kid(m, '.seg.kids'), n = kid(m, '.nxt'), v = kid(m, '.venmo'), h = kid(m, '.mhero');
      [k, n, v, h].filter(Boolean).reverse().forEach(function (x) { m.prepend(x); });
      $$('.mhero div', m).forEach(function (d) { if (/^\s*TBD\s*DUE DATE\s*$/i.test(d.textContent) || (/TBD/.test(d.textContent) && d.children.length <= 2 && /due/i.test(d.textContent))) d.remove(); });
    }
    function parentAcct(m) {
      $$('.acc', m).forEach(function (a, i) {
        var inp = $1('input', a), un = $$('button', a).filter(function (b) { return /unlink/i.test(b.textContent); })[0];
        if (!inp) return; var line = inp.parentElement === a ? inp : inp.parentElement, bits = [line];
        if (line === inp) $$('button', a).forEach(function (b) { if (/reset/i.test(b.textContent)) bits.push(b); });
        if (un) { un.textContent = 'Remove this player from my account'; un.style.cssText = 'width:100%;min-height:44px'; bits.push(un); }
        var f = fold('acc' + i, 'Password and settings', bits); f.style.gridColumn = '1/-1'; f.style.width = '100%'; a.append(f);
      });
      $$('[data-a="ztreplay"]', m).forEach(function (x) { x.remove(); });
    }
    var CTN = { cal: 'Calendar', players: 'Players', hw: 'Players', act: 'Players', watch: 'Players', money: 'Money', master: 'Roster and logins', settings: 'Team settings', spon: 'Sponsors', meet: 'Parent meetings', book: 'Parent guide', families: 'Families' };
    function coachTeam(m) {
      var c = ct(), group = /^(players|hw|act|watch)$/.test(c);
      $$(':scope > .zsub', m).forEach(function (x) { if (!group) x.remove(); });
      var chips = group ? '<div class="sm-chips">' + [['players', 'Progress'], ['hw', 'Homework'], ['act', 'Activity']].map(function (x) { return '<button type="button" data-sm="ct:' + x[0] + '" class="' + (c === x[0] || (c === 'watch' && x[0] === 'act') ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' : '';
      var h = document.createElement('div'); h.innerHTML = title(CTN[c] || 'Team', c === 'cal' ? '' : group || c === 'master' || c === 'meet' ? 'zteam' : 'zmore') + chips; m.prepend(h);
      if (c === 'players') { drop(m, '.zcstats'); drop(m, '[data-a="bpvopen"]'); var sib = kid(m, '.zsib'); if (sib) { var f = fold('sib', 'Brothers and sisters', [sib]); m.append(f); } $$(':scope > h3.sec, :scope > .nudges', m).forEach(function (x) { if (x.className === 'nudges' || /nudge/i.test(x.textContent)) x.remove(); }); }
      if (c === 'cal') safe(function () { tournSec(m, true); });
      if (c === 'master') { safe(function () { sibRoster(m); }); safe(function () { linkRoster(m); }); safe(function () { linkLogins(m); }); safe(function () { famLogins(m); }); }
      if (c === 'settings') $$(':scope > h3.sec', m).forEach(function (s) {
        if (/Schedule/.test(s.textContent)) { var n = s.nextElementSibling; if (n && n.classList.contains('form')) n.replaceWith(el(row({ img: 'scoreboard', t: 'Edit the schedule', s: 'Games and practices are on the Calendar', go: 'ct:cal' }))); }
      });
    }
    /* ---- Dec 20: Sibling, right on each player in Roster and logins ----
       Uses the app's own sibling setting (zSetSib in siblings.js): a sibling plays the games and shows on the
       leaderboards, but isn't on the roster, homework, dues or family lists. */
    var SIBO = '';
    function sibRoster(m) {
      if (typeof window.zSetSib !== 'function') return;
      var roster = (S.players || []).filter(function (p) { return !p.tmp; }), sibs = (S.players || []).filter(function (p) { return p.sib; });
      $$('.mf', m).forEach(function (row) {
        var b = $1('[data-a^="xped:"]', row), box = $1('.mfb', row); if (!b || !box || $1('.sm-sibl', row)) return;
        var id = b.dataset.a.slice(5), p = roster.filter(function (x) { return String(x.id) === id; })[0]; if (!p) return;
        var others = roster.filter(function (x) { return x.id !== p.id; });
        box.insertAdjacentHTML('beforeend', '<div class="mfl sm-sibl"><span class="mft">Family</span>' + (SIBO === id ? '' : '<button type="button" class="lnk" data-zs="open:' + E(id) + '">Mark as a sibling</button>') + '</div>' +
          (SIBO === id ? '<div class="sm-sibpick"><label for="sm-sibof">Whose brother or sister is ' + E(String(p.n).split(' ')[0]) + '?</label><div class="sm-dd"><select id="sm-sibof"><option value="">Just a sibling (don\u2019t say whose)</option>' + others.map(function (x) { return '<option value="' + E(x.id) + '">' + E(x.n) + (x.num ? ' #' + E(x.num) : '') + '</option>'; }).join('') + '</select></div>' +
            '<p class="sm-fine">They keep their login and play every game, but come off the roster, homework, dues and family lists.</p><div class="sm-two"><button type="button" class="cta sm" data-zs="yes:' + E(id) + '">Make a sibling</button><button type="button" class="ghost sm" data-zs="no:">Cancel</button></div></div>' : ''));
      });
      var add = $$(':scope > h3.sec', m).filter(function (h) { return /Add a player/i.test(h.textContent); })[0];
      if (add && !$1('.sm-sibsec', m)) add.insertAdjacentHTML('beforebegin', '<h3 class="sec sm-sibsec">\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC66 Siblings <span>' + sibs.length + '</span></h3>' +
        (sibs.length ? sibs.map(function (p) { var of = (S.sibOf || {})[p.id] || p.sibOf, by = (S.players || []).filter(function (x) { return x.id === of; })[0];
          return '<div class="mf sm-sibrow"><span class="av" style="--c:' + E(p.col || '#888') + '"><b>' + E(p.num || '') + '</b></span><div class="mfb"><div class="mfh"><b>' + E(p.n) + '</b><small>' + (by ? E(String(by.n).split(' ')[0]) + '\u2019s sibling' : 'Sibling') + '</small><button type="button" class="lnk" data-zs="back:' + E(p.id) + '">Put back on roster</button></div></div></div>'; }).join('')
          : '<p class="sm-fine" style="margin:0 0 12px">No siblings yet. Tap \u201cMark as a sibling\u201d on a player above.</p>'));
    }
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-zs]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation();
      if (S.peek) { toast('This is a preview. Nothing is saved.'); return; }
      var a = b.dataset.zs.split(':'), k = a[0], id = a.slice(1).join(':');
      if (k === 'open') { SIBO = id; render(); var sel = document.getElementById('sm-sibof'); if (sel) sel.scrollIntoView({ block: 'center' }); }
      if (k === 'no') { SIBO = ''; render(); }
      if (k === 'yes') { var of = (document.getElementById('sm-sibof') || {}).value || ''; SIBO = ''; window.zSetSib(id, true, of); }
      if (k === 'back') { window.zSetSib(id, false); }
    }, true);
    /* ---- Dec 20: match parents and players right in Roster and logins ----
       Uses the coach's own link / unlink (dz_admin), the same thing Team requests' Approve does. */
    var KLO = '', PLO = '';
    function acctList() { return safe(accts, []) || []; }
    function linkList() { return safe(links, []) || []; }
    function rosterPl() { return (S.players || []).filter(function (p) { return !p.tmp; }); }
    function plName(id) { var p = (S.players || []).filter(function (x) { return String(x.id) === String(id); })[0]; return p ? String(p.n) : 'a player'; }
    function linkRoster(m) {
      var par = acctList().filter(function (a) { return a.role === 'parent'; }), L = linkList();
      $$('.mf:not(.sm-sibrow)', m).forEach(function (row) {
        var b = $1('[data-a^="xped:"]', row); if (!b || $1('.sm-kadd', row)) return; var kid = b.dataset.a.slice(5);
        var line = $$('.mfl', row).filter(function (l) { return /Parents/i.test(($1('.mft', l) || {}).textContent || ''); })[0]; if (!line) return;
        var have = L.filter(function (l) { return String(l.kid) === kid; }).map(function (l) { return String(l.parent); });
        var free = par.filter(function (a) { return have.indexOf(String(a.id)) < 0; });
        line.insertAdjacentHTML('beforeend', KLO === kid ? '' : '<button type="button" class="lnk sm-kadd" data-zpl="kopen:' + E(kid) + '">+ Add a parent</button>');
        if (KLO === kid) line.insertAdjacentHTML('afterend', '<div class="sm-sibpick sm-kadd">' + (free.length ? '<label for="sm-kp">Which parent is ' + E(plName(kid).split(' ')[0]) + '\u2019s?</label><div class="sm-dd"><select id="sm-kp"><option value="">Pick a parent\u2026</option>' + free.map(function (a) { return '<option value="' + E(a.id) + '">' + E(a.name) + (a.email ? ' \u00b7 ' + E(a.email) : '') + '</option>'; }).join('') + '</select></div>' +
          '<div class="sm-two"><button type="button" class="cta sm" data-zpl="kgo:' + E(kid) + '">Link them</button><button type="button" class="ghost sm" data-zpl="close:">Cancel</button></div>' : '<p class="sm-fine">Every parent on the team is already linked to this player. A parent shows here once they make an account and join the team.</p><button type="button" class="ghost sm" data-zpl="close:">Close</button>') + '</div>');
      });
    }
    function linkLogins(m) {
      var box = $1('#mfl', m); if (!box) return;
      var L = linkList(), R = rosterPl();
      $$('.acc', box).forEach(function (acc) {
        var sel = $1('select.mfrole', acc); if (!sel || sel.value !== 'parent' || $1('.sm-plink', acc)) return; var pid = sel.dataset.uid;
        var mine = L.filter(function (l) { return String(l.parent) === String(pid); }), free = R.filter(function (p) { return !mine.some(function (l) { return String(l.kid) === String(p.id); }); });
        var h = '<div class="sm-plink' + (mine.length ? '' : ' none') + '"><span class="mft">Their players</span>' +
          (mine.length ? mine.map(function (l) { return '<span class="pchip">' + E(plName(l.kid)) + (l.status === 'pending' ? ' (waiting)' : '') + '<button aria-label="Unlink ' + E(plName(l.kid)) + '" data-a="xunl:' + E(pid) + ':' + E(l.kid) + '">\u2715</button></span>'; }).join('') : '<span class="sm-nolink">Not linked to a player yet</span>') +
          (PLO === pid ? '' : '<button type="button" class="lnk" data-zpl="popen:' + E(pid) + '">' + (mine.length ? '+ Link another player' : '+ Link to a player') + '</button>') + '</div>';
        if (PLO === pid) h += '<div class="sm-sibpick">' + (free.length ? '<label for="sm-pp">Which player is theirs?</label><div class="sm-dd"><select id="sm-pp"><option value="">Pick a player\u2026</option>' + free.map(function (p) { return '<option value="' + E(p.id) + '">' + E(p.n) + (p.num ? ' #' + E(p.num) : '') + '</option>'; }).join('') + '</select></div>' +
          '<div class="sm-two"><button type="button" class="cta sm" data-zpl="pgo:' + E(pid) + '">Link them</button><button type="button" class="ghost sm" data-zpl="close:">Cancel</button></div>' : '<p class="sm-fine">They\u2019re linked to every player on the roster.</p><button type="button" class="ghost sm" data-zpl="close:">Close</button>') + '</div>';
        $1('.acch', acc).insertAdjacentHTML('afterend', h);
      });
    }
    /* Dec 20: each login's role menu also offers Family member (the team's 'fan' role: schedule only) and Sibling
       (a player login that comes off the roster). Family members get their own group in All logins. */
    function famLogins(m) {
      var box = $1('#mfl', m); if (!box) return;
      var q = (($1('#mq', m) || {}).value || '').toLowerCase();
      $$('select.mfrole', box).forEach(function (sel) {
        if (sel.dataset.zfam) return; sel.dataset.zfam = 1;
        var uid = sel.dataset.uid, mine = (S.players || []).filter(function (p) { return String(p.claimed) === String(uid); })[0];
        sel.insertAdjacentHTML('beforeend', '<option value="fan">Family member</option><option value="sib">Sibling</option>');
        if (sel.value === 'player' && mine && mine.sib) sel.value = 'sib';
      });
      if ($1('.sm-famg', box)) return;
      var F = (safe(accts, []) || []).filter(function (a) { return a.role === 'fan' && (!q || (a.name + ' ' + (a.email || '')).toLowerCase().indexOf(q) >= 0); });
      if (!F.length) return;
      var h = '<h4 class="mfg sm-famg">\uD83D\uDC6A Family members <span>' + F.length + '</span></h4><p class="sm-fine" style="margin:-2px 0 8px">Grandparents, aunts, uncles and other family. They see the team\u2019s schedule only.</p>' + F.map(function (u) {
        return '<div class="acc"><div class="acch"><span class="dtx"><b>' + E(u.name) + '</b><small>' + E(u.email || '') + (u.status === 'pending' ? ' \u00b7 waiting for approval' : '') + '</small><small class="mfk">Family member</small></span>' +
          '<select class="mfrole" aria-label="Role for ' + E(u.name) + '" data-uid="' + E(u.id) + '" data-zfam="1">' + [['player', 'Player'], ['parent', 'Parent'], ['coach', 'Coach'], ['fan', 'Family member'], ['sib', 'Sibling']].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === 'fan' ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>' +
          '<div class="accr"><button type="button" class="ghost sm ' + (window._rm === u.id ? 'warn' : '') + '" data-a="xrm:' + E(u.id) + '">' + (window._rm === u.id ? 'Tap again to remove' : 'Remove') + '</button></div></div>';
      }).join('');
      var empty = $1('.empty', box); if (empty && !$1('.acc', box)) empty.remove();
      box.insertAdjacentHTML('beforeend', h);
    }
    /* Sibling: a player login with their own player spot gets the "whose brother or sister" picker. Anyone else
       becomes a player login, gets a player spot in their name, and then the same picker. */
    document.addEventListener('change', function (e) {
      var t = e.target; if (!t || !t.classList || !t.classList.contains('mfrole') || t.value !== 'sib') return;
      e.stopImmediatePropagation();
      if (S.peek) { toast('This is a preview. Nothing is saved.'); render(); return; }
      var uid = t.dataset.uid, acc = (safe(accts, []) || []).filter(function (a) { return String(a.id) === String(uid); })[0];
      var mine = function () { return (S.players || []).filter(function (p) { return String(p.claimed) === String(uid); })[0]; };
      var pick = function (p) { SIBO = p.id; render(); var sel = document.getElementById('sm-sibof'); if (sel) sel.scrollIntoView({ block: 'center' }); toast('Now pick whose brother or sister ' + String(p.n).split(' ')[0] + ' is'); };
      if (!acc) { render(); return; }
      var p0 = acc.role === 'player' && mine(); if (p0) { if (p0.sib) { toast(String(p0.n).split(' ')[0] + ' is already a sibling'); render(); } else pick(p0); return; }
      (async function () {
        if (acc.role !== 'player' && !(await xcall('dz_admin', { p_action: 'role', p_uid: uid, p_val: 'player' }))) return;
        var p = mine();
        if (!p) {
          var ids = (S.players || []).map(function (x) { return x.id; });
          if (!(await xcall('dz_admin', { p_action: 'player_add', p_val: { name: String(acc.name || 'Sibling').slice(0, 40), num: '', pos: '' } }))) return;
          p = (S.players || []).filter(function (x) { return ids.indexOf(x.id) < 0 && !x.claimed; }).pop();
          if (!p) { toast('Added. Match their login to their player, then pick Sibling again.'); return; }
          if (!(await xcall('dz_admin', { p_action: 'claim', p_uid: p.id, p_val: uid }))) return;
          p = mine() || p;
        }
        pick(p);
      })();
    }, true);
    document.addEventListener('input', function (e) { if (e.target && e.target.id === 'mq') setTimeout(function () { var m = $1('#app > main'); if (m) safe(function () { linkLogins(m); famLogins(m); }); }, 80); });
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-zpl]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation();
      var a = b.dataset.zpl.split(':'), k = a[0], id = a.slice(1).join(':');
      if (k === 'kopen') { KLO = id; PLO = ''; render(); var s1 = document.getElementById('sm-kp'); if (s1) s1.scrollIntoView({ block: 'center' }); return; }
      if (k === 'popen') { PLO = id; KLO = ''; render(); var s2 = document.getElementById('sm-pp'); if (s2) s2.scrollIntoView({ block: 'center' }); return; }
      if (k === 'close') { KLO = ''; PLO = ''; render(); return; }
      var par = k === 'kgo' ? (document.getElementById('sm-kp') || {}).value : id, kid = k === 'kgo' ? id : (document.getElementById('sm-pp') || {}).value;
      if (!par || !kid) { toast(k === 'kgo' ? 'Pick a parent first' : 'Pick a player first'); return; }
      KLO = ''; PLO = '';
      xcall('dz_admin', { p_action: 'link', p_uid: par, p_val: kid }, 'Linked. They now see ' + plName(kid).split(' ')[0] + ' in the app.');
    }, true);
    /* ---- Dec 20: Tournaments on the calendar. Until the coach adds one: someone building a wall, "In progress" ---- */
    var TN = { open: false, del: '' };
    var WALL = '<svg class="sm-wall" viewBox="0 0 240 150" role="img" aria-label="Someone building a brick wall"><g fill="none" stroke-linejoin="round">' +
      '<path d="M18 132h204" stroke="#FFD35A" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>' +
      [[0, 0], [1, 0], [2, 0], [3, 0], [0.5, 1], [1.5, 1], [2.5, 1], [0, 2], [1, 2]].map(function (b) { var x = 28 + b[0] * 34, y = 112 - b[1] * 18; return '<rect x="' + x + '" y="' + y + '" width="32" height="16" rx="3" fill="#C8553D" stroke="#7A2E1F" stroke-width="2"/>'; }).join('') +
      '<rect class="sm-wall-b" x="62" y="76" width="32" height="16" rx="3" fill="#C8553D" stroke="#7A2E1F" stroke-width="2"/>' +
      '<g class="sm-wall-guy"><circle cx="178" cy="54" r="11" fill="#F2C9A0" stroke="#5A3A22" stroke-width="2"/>' +
      '<path d="M165 50a13 13 0 0 1 26 0z" fill="#FFD35A" stroke="#8A6A10" stroke-width="2"/><path d="M163 50h30" stroke="#8A6A10" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M178 66v34" stroke="#3B6FD4" stroke-width="12" stroke-linecap="round"/><path d="M174 100l-8 30M182 100l8 30" stroke="#2A3550" stroke-width="7" stroke-linecap="round"/>' +
      '<path class="sm-wall-arm" d="M176 74l-24 10" stroke="#3B6FD4" stroke-width="6" stroke-linecap="round"/><path class="sm-wall-arm" d="M152 84l-12-6" stroke="#9AA3B5" stroke-width="5" stroke-linecap="round"/></g></g></svg>';
    function tournSec(m, coach) {
      if ($1('.sm-tourn', m)) return;
      var T = (S.tourn || []).slice().sort(function (a, b) { return a.s.localeCompare(b.s); }), t = today();
      var up = T.filter(function (x) { return (x.e || x.s) >= t; }), past = T.filter(function (x) { return (x.e || x.s) < t; }).reverse();
      var when = function (x) { return nice(x.s) + (x.e && x.e !== x.s ? ' \u2013 ' + nice(x.e) : ''); };
      var card = function (x) { return '<div class="sm-tcard"><div><b>' + E(x.n) + '</b><small>' + when(x) + (x.at ? ' \u00b7 ' + E(x.at) : '') + '</small>' + (x.note ? '<p>' + E(x.note) + '</p>' : '') + '</div>' +
        (coach ? '<button type="button" class="lnk" data-ztn="del:' + E(x.id) + '">' + (TN.del === x.id ? 'Tap again to delete' : 'Delete') + '</button>' : '') + '</div>'; };
      var h = '<section class="sm-tourn" aria-label="Tournaments"><h2 class="sm-sec">\uD83C\uDFC6 Tournaments</h2>';
      if (!T.length) h += '<div class="sm-tempty">' + WALL + '<b>In progress</b><small>' + (coach ? 'Add your team\u2019s tournaments and every family sees them here.' : 'Your coach is building the tournament schedule.') + '</small></div>';
      else h += (up.length ? up.map(card).join('') : '<p class="sm-fine">No tournaments coming up.</p>') + (past.length ? '<details class="sm-det"><summary>Past tournaments (' + past.length + ')</summary>' + past.map(card).join('') + '</details>' : '');
      if (coach) h += TN.open ? '<div class="sm-card" style="margin-top:10px"><label class="sm-lbl" for="tn_n">Tournament</label><input id="tn_n" maxlength="60" placeholder="Summer Slam">' +
          '<div class="sm-two"><div><label class="sm-lbl" for="tn_s">Starts</label><input id="tn_s" type="date" value="' + t + '"></div><div><label class="sm-lbl" for="tn_e">Ends</label><input id="tn_e" type="date"></div></div>' +
          '<label class="sm-lbl" for="tn_a">Where</label><input id="tn_a" maxlength="80" placeholder="Park or complex"><label class="sm-lbl" for="tn_x">Note for families</label><input id="tn_x" maxlength="140" placeholder="Hotel block, check-in time\u2026">' +
          '<div class="sm-two" style="margin-top:12px"><button type="button" class="cta" data-ztn="save:">Add tournament</button><button type="button" class="ghost" data-ztn="cancel:">Cancel</button></div></div>'
        : '<button type="button" class="cta" style="margin-top:10px" data-ztn="open:">\uFF0B Add a tournament</button>';
      m.insertAdjacentHTML(coach ? 'beforeend' : 'beforeend', h + '</section>');
    }
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-ztn]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation();
      if (S.peek) { toast('This is a preview. Nothing is saved.'); return; }
      var a = b.dataset.ztn.split(':'), k = a[0], id = a.slice(1).join(':');
      if (k === 'open') { TN.open = true; render(); var i = document.getElementById('tn_n'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } return; }
      if (k === 'cancel') { TN.open = false; render(); return; }
      if (k === 'del') { if (TN.del !== id) { TN.del = id; render(); return; } S.tourn = (S.tourn || []).filter(function (x) { return x.id !== id; }); TN.del = ''; save(); toast('Tournament deleted'); render(); return; }
      if (k === 'save') {
        var v = function (x) { return ((document.getElementById(x) || {}).value || '').trim(); }, n = v('tn_n'), st = v('tn_s'), en = v('tn_e');
        if (!n) { toast('Give it a name'); return; } if (!st) { toast('Pick the start date'); return; } if (en && en < st) en = st;
        S.tourn = (S.tourn || []).concat([{ id: 't' + Date.now().toString(36), n: n.slice(0, 60), s: st, e: en || st, at: v('tn_a').slice(0, 80), note: v('tn_x').slice(0, 140) }]);
        TN.open = false; save(); toast('Added. Families see it on their Schedule.'); render();
      }
    }, true);
    var VR = 0;
    function oneVideo() {
      var m = $1('#app > main'), L = $$('.ibc', m); if (!m || !L.length) return;
      VR = Math.max(0, Math.min(VR, L.length - 1)); L.forEach(function (x, i) { x.style.display = i === VR ? '' : 'none'; });
      var b = $1('.sm-one', m); if (!b) { b = document.createElement('div'); b.className = 'sm-one'; L[0].before(b); }
      b.innerHTML = '<button type="button" data-zx="vp"' + (VR ? '' : ' disabled') + '>Previous</button><span>' + (VR + 1) + ' of ' + L.length + '</span><button type="button" data-zx="vn"' + (VR < L.length - 1 ? '' : ' disabled') + '>Next</button>';
    }
    if (view === 'team' && role() === 'coach' && !/go=/.test(window.ZHASH || '')) view = 'ztoday';
    var t0 = $1('#toast'); if (t0 && /Tutorial/.test(t0.textContent)) { t0.className = ''; t0.textContent = ''; }
    render();
    return;
  }

  /* ================= the other pages ================= */
  function ready(f) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f(); }
  /* pages that don't load the team's colors themselves (chat, sponsors, and every page for parents) */
  function colors(force) {
    if (!force && getComputedStyle(document.body).getPropertyValue('--tp').trim()) return;
    if (force && H.classList.contains('ztc')) return;   /* team-colors.js already repainted this page */
    var J = function (k) { return safe(function () { return JSON.parse(localStorage.getItem(k) || 'null'); }, null) || {}; };
    var hex = function (v) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : ''; }, last = J('bp-last').org, c = last ? J('bp-brand-' + last) : {}, b = c.b || {};
    var bd = b.preset === 'bigdawgz' || (!c.b && /big\s*dawgz/i.test(J('dugout12u-v3').team || ''));
    H.style.setProperty('--tp', bd ? '#6A3BD6' : hex(b.primary) || '#24406E'); H.style.setProperty('--ta', bd ? '#FFC93D' : hex(b.accent) || '#3D8BFF');
  }
  window.zSimpleColors = function () { colors(true); };
  ready(function () {
    var r = role(); if (!r) return; colors(); bar();
    if (/^(parents-chat|sponsor)\//.test(page)) H.classList.add('sm-tc');
    function heads() {
      $$('.ghead .gx').forEach(function (a) {
        if (a.tagName !== 'A') return; var h = a.getAttribute('href') || '';
        a.classList.toggle('sm-hide', rootView() && !/^#/.test(h) && !location.hash.replace('#', ''));
        if (/clubhouse\/?$/.test(h)) a.href = ROOT + 'play/';
        if (h === '../' && rootView() && location.hash.replace('#', '')) a.href = '#';
      });
      $$('.ghead > span:not(.coins)').forEach(function (s) { if (/^(Park|Clubhouse)$/.test(s.textContent.trim()) && rootView()) s.style.visibility = 'hidden'; });
    }
    heads();
    if (r !== 'player' && safe(function () { return sessionStorage.getItem('sm-from'); }, '') === page) {
      var bm = el('<a class="sm-backmore" href="' + A('zmore') + '">' + svg('back') + '<b>More</b></a>');
      document.body.insertBefore(bm, document.body.firstChild);
      H.classList.add('sm-frommore');
    }
    var LEARN = { 'bullpen/': 0, 'clubhouse/film.html': 1, 'museum/': 2 };
    function learn() {            /* Drills | Videos | History, at the top of all three pages */
      return '<div class="sm-chips" style="margin-top:8px">' + [['Drills', 'bullpen/'], ['Videos', 'clubhouse/film.html'], ['History', 'museum/']].map(function (x, i) { return '<a href="' + ROOT + x[1] + '"' + (LEARN[page] === i ? ' class="on" aria-current="page"' : '') + '>' + x[0] + '</a>'; }).join('') + '</div>';
    }
    if (page === 'bullpen/') {
      var app = $1('#app'), busy = false, openF = false, openW = false;
      var shape = function () {
        if (busy) return; busy = true; heads();
        var hd = $1('.ghead', app), q = $1('#q', app);
        if (q && !$1('.sm-chips', app)) {
          if (r === 'player') hd.after(el(learn()));
          $$('.hubtitle h1', app).forEach(function (h) { h.textContent = 'Drills'; }); $$('.tband b', app).forEach(function (h) { if (h.textContent === 'Bullpen') h.textContent = 'Drills'; });
          if (r !== 'player') hd.after(el('<div class="sm-chips" hidden></div>'));
          var w = $1('.wrow', app), fr = $1('.fr', app);
          if (w) { var f = el('<details class="sm-fold"><summary>Filters</summary><div></div></details>'); f.open = openF || !!$1('.fr .on', app) || !!$$('.wrow .on', app).filter(function (x) { return !/Anywhere/.test(x.textContent); }).length; w.before(f); f.lastChild.append(w); if (fr) f.lastChild.append(fr); f.addEventListener('toggle', function () { openF = f.open; }); }
          var bits = [$1('section.shelf', app)].filter(Boolean);
          if (bits.length) { var g = el('<details class="sm-fold"><summary>Skill paths</summary><div></div></details>'); g.open = openW; bits[0].before(g); bits.forEach(function (b) { g.lastChild.append(b); }); g.addEventListener('toggle', function () { openW = g.open; }); }
        }
        busy = false;
      };
      shape(); new MutationObserver(function () { if (!busy) shape(); }).observe(app, { childList: true });
      window.addEventListener('hashchange', function () { setTimeout(shape, 30); });
    }
    if (page === 'clubhouse/film.html') {
      var ap = $1('#app'), b2 = false;
      var film = function () {
        if (b2) return; b2 = true; heads();
        if (!$1('.sm-chips', ap) && r === 'player') $1('.ghead', ap).after(el(learn()));
        $$('.hubtitle h1', ap).forEach(function (h) { if (h.textContent !== 'Videos') h.textContent = 'Videos'; });
        var secs = $$('.fmsec', ap);
        if (secs.length > 2) secs.forEach(function (s) {   /* one pick per topic; the rest open with Show all */
          if (s.dataset.smok) return; s.dataset.smok = 1; var more = $1('.fmore:not(.fless)', s); if (!more) return;
          $$('article.film', s).slice(1).forEach(function (a) { a.style.display = 'none'; });
        });
        b2 = false;
      };
      film(); new MutationObserver(function () { if (!b2) film(); }).observe(ap, { childList: true, subtree: true });
    }
    if (page === 'museum/' && r === 'player') { var sh = $1('#shell .hd'); if (sh) { var L2 = el(learn()); L2.style.margin = '8px 12px 0'; sh.after(L2); } var zb = $1('#zBack'); if (zb) zb.addEventListener('click', function (e) { if (!$1('.modal.on') && location.hash.length < 2) { e.stopImmediatePropagation(); location.href = ROOT + 'bullpen/'; } }); }
    if (page === 'play/') {
      var hub = $1('#hub'), cards = $$('.gcard', hub), key = function (a) { return (a.getAttribute('href').match(/g=(\w+)/) || [])[1]; };
      cards.forEach(function (a) { a.href = a.getAttribute('href') + '&quick=1'; });
      var gold = $1('.goldcard', hub), goldn = $1('.goldnext', hub);   /* Dec 20: Golden Game of the Day stays on top, and Pickle! leads the picks */
      var pick = ['pickle', 'derby', 'play', 'trivia', 'glove', 'bases'].map(function (k) { return cards.filter(function (a) { return key(a) === k; })[0]; }).filter(Boolean);
      var all = el('<details class="sm-fold"><summary>All ' + cards.length + ' games</summary><div></div></details>');
      while (hub.firstChild) all.lastChild.appendChild(hub.firstChild);
      var feat = el('<div class="cards" style="margin-top:6px"></div>'); pick.forEach(function (a) { var c = a.cloneNode(true); c.classList.remove('big'); feat.append(c); });
      hub.append(feat, all);
      if (gold) { if (goldn) hub.prepend(goldn); hub.prepend(gold); }
      if (r !== 'parent') hub.prepend(el('<a class="sm-livecard" href="' + A('live') + '"><img src="' + IMG + 'scoreboard.png" alt=""><span><b>Basepaths Live</b><small>' + (r === 'coach' ? 'Host live team trivia on everyone\u2019s phone' : 'Coach\u2019s live team trivia. Tap to join the game.') + '</small></span><i>\u203A</i></a>'));
      if (r !== 'parent') {
        hub.append(el('<details class="sm-fold"><summary>Play a teammate</summary><div class="sm-list">' + row({ img: 'glove', t: 'Head-to-Head', s: 'Same game, same time', href: A('duel') }) + row({ img: 'bats', t: 'Challenges', s: 'Beat a teammate\u2019s score', href: A('chal') }) + row({ img: 'scoreboard', t: 'Basepaths Live', s: 'Join Coach\u2019s live game', href: A('live') }) + '</div></details>'));
        hub.append(el('<div class="sm-list">' + row({ img: 'trophy', t: 'Leaderboards', s: 'Team top scores', href: A('boards') }) + '</div>'));
      }
      $$('.hubtitle h1').forEach(function (h) { h.textContent = 'Play'; }); $$('.legend').forEach(function (x) { all.lastChild.prepend(x); });
    }
    if (/^play\//.test(page) && window.Sound) {             /* mute, on the Play page and in every game (it used to live on the Park) */
      var mutePaint = function (b) { b.classList.toggle('muted', Sound.muted); b.setAttribute('aria-pressed', String(Sound.muted)); b.setAttribute('aria-label', Sound.muted ? 'Turn sound on' : 'Mute sound'); };
      var muteAdd = function () {
        $$('.ghead').forEach(function (h) {
          if ($1('.sm-mute', h)) return;
          var b = el('<button type="button" class="gx sm-mute"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="on" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/><path class="off" d="M17 9l5 6M22 9l-5 6"/></svg></button>');
          b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); Sound.setMuted(!Sound.muted); mutePaint(b); if (!Sound.muted) Sound.pop(); });
          mutePaint(b); h.append(b);
        });
      };
      muteAdd(); new MutationObserver(muteAdd).observe(document.body, { childList: true, subtree: true });
    }
    if (/^play\/(game|fx)\.html$/.test(page)) {            /* start at the level they played last; the back arrow still opens the level list */
      var inGame = function () { document.body.classList.toggle('sm-nobar', !$1('[data-a^="lv:"]')); };   /* no bar in the middle of a game */
      inGame(); new MutationObserver(inGame).observe(document.body, { childList: true, subtree: true });
      var gk = new URLSearchParams(location.search).get('g') || '', LK = 'bp-lastlv';
      document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-a^="lv:"]'); if (b) { var o = safe(function () { return JSON.parse(localStorage.getItem(LK) || '{}'); }, {}); o[gk] = b.dataset.a.slice(3); safe(function () { localStorage.setItem(LK, JSON.stringify(o)); }); } }, true);
      var last = safe(function () { return JSON.parse(localStorage.getItem(LK) || '{}')[gk]; }, null);
      if (/[?&]quick=1/.test(location.search)) {
        history.replaceState(null, '', location.pathname + '?g=' + gk);
        var lb = last != null && !(window.zLimit && zLimit.blocked()) && $1('[data-a="lv:' + last + '"]');
        if (lb) lb.click();
      }
    }
    if (page === 'parents-chat/') { var st = document.createElement('style'); st.textContent = 'html.simple .bar{bottom:calc(env(safe-area-inset-bottom,0px) + 78px)!important;border-radius:18px 18px 0 0}html.simple body{padding-bottom:170px!important}html.simple .back{display:none!important}'; document.head.appendChild(st); }
    if (page === 'sponsor/ask/') {
      var list = $1('#list'), N = 10, b3 = false;
      var cut = function () {
        if (b3) return; b3 = true; var K = [].slice.call(list.children).filter(function (x) { return !x.classList.contains('sm-more'); }), old = $1('.sm-more', list); if (old) old.remove();
        K.forEach(function (x, i) { x.style.display = i < N ? '' : 'none'; });
        if (K.length > N) { var b = el('<button type="button" class="sm-more">Show 10 more of ' + K.length + '</button>'); b.onclick = function () { N += 10; cut(); }; list.append(b); }
        setTimeout(function () { b3 = false; }, 0);
      };
      cut(); new MutationObserver(function () { if (!b3) { N = Math.max(10, N); cut(); } }).observe(list, { childList: true });
      $$('#tabs,#cats,#sorts').forEach(function (x) { x.addEventListener('click', function () { N = 10; }, true); });
    }
    
  });
})();

/* Dec 19: "Report a bug or issue" at the bottom of every page; opens an email to the app's contact */
(function () {
  function bugLink() {
    try {
      if (/play\/(game|fx)\.html/.test(location.pathname)) return;
      var v = ''; try { v = typeof view === 'string' ? view : ''; } catch (e) {}
      if (v === 'game' || v === 'auth') return;
      var c = document.querySelector('#app main') || document.querySelector('main') || document.querySelector('#app') || document.body; if (!c || c.querySelector('.sm-bug')) return;
      var pg = (location.pathname.match(/(app|play|finance|parents-chat|bullpen|clubhouse|locker|cards|packs|museum|playbook|scoreboard|daily|more)\/[^/]*$/) || ['home'])[0];
      var body = 'What happened:\n\n\nWhat I expected:\n\n\n(Page: ' + pg + (v ? ' ' + v : '') + ')';
      var a = document.createElement('a'); a.className = 'sm-bug'; a.textContent = 'Report a bug or issue';
      a.href = 'mailto:keeganbeckstrom@gmail.com?subject=' + encodeURIComponent('Basepaths bug or issue') + '&body=' + encodeURIComponent(body);
      c.appendChild(a);
    } catch (e) {}
  }
  setInterval(bugLink, 1200); setTimeout(bugLink, 400);
})();
/* Escape closes an open pop-up the same way its own X does (keyboard users). */
document.addEventListener('keydown',function(e){if(e.key!=='Escape'||e.defaultPrevented)return;var x=document.querySelector('.sheet>.x[data-a="close"]');if(x&&x.offsetParent!==null){e.preventDefault();x.click()}});

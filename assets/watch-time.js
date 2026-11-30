/* Watch time: how long each player actually watches each video.
   Runs on every page that plays YouTube videos (team app, Bullpen, Film Room). When a player is
   signed in, every YouTube player on the page is hooked up to the YouTube player API and the
   seconds it is actually playing (with the page on screen) are added to that player's record:
     player.vw[youtubeId] = { n (opens, kept by the app), t: title, w: seconds watched, mx: furthest second,
                              d: video length, pl: times started, l: last day, dw: { day: seconds } (last 60 days) }
   Coach's View → Watch time shows it (team app only). */
(function () {
  var APP = typeof S !== 'undefined' && typeof teamHTML === 'function';
  function safe(f, d) { try { return f(); } catch (e) { return d; } }
  function ymd(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function yId(u) { var m = String(u || '').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : ''; }

  /* ---------- who is watching ---------- */
  function viewer() {
    if (APP) return safe(function () { return !isCoach() && !isParent() && !S.peek ? me() : null; }, null);
    var P = window.Profile; if (!P || !P.linked || !P.who || /^(coach|parent)$/.test(P.who)) return null;
    return P.data;
  }
  var dirty = false, saveT = null;
  function persist() {
    if (!dirty) return; dirty = false;
    if (APP) safe(function () { save(); }); else safe(function () { Profile.save(); });
  }
  function bump(y, sec, pos, dur, title) {
    var p = viewer(); if (!p || !y) return;
    p.vw = p.vw || {};
    var r = p.vw[y] || (p.vw[y] = { n: 0, f: ymd() }), t = ymd();
    r.w = Math.round(((r.w || 0) + sec) * 10) / 10; r.l = t;
    if (pos > (r.mx || 0)) r.mx = Math.round(pos);
    if (dur > 0) r.d = Math.round(dur);
    if (title && !r.t) r.t = String(title).slice(0, 80);
    r.dw = r.dw || {}; r.dw[t] = Math.round(((r.dw[t] || 0) + sec) * 10) / 10;
    var keys = Object.keys(r.dw).sort(); while (keys.length > 60) delete r.dw[keys.shift()];
    dirty = true; clearTimeout(saveT); saveT = setTimeout(persist, 8000);
  }
  function started(y, title) { var p = viewer(); if (!p || !y) return; p.vw = p.vw || {}; var r = p.vw[y] || (p.vw[y] = { n: 0, f: ymd() }); r.pl = (r.pl || 0) + 1; if (title && !r.t) r.t = String(title).slice(0, 80); dirty = true; }
  window.zWT = { bump: bump };

  /* ---------- hook every YouTube player on the page ---------- */
  var live = [], apiAsked = false, waiting = [];
  function api(cb) {
    if (window.YT && YT.Player) return cb();
    waiting.push(cb);
    if (apiAsked) return; apiAsked = true;
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () { if (prev) safe(prev); var w = waiting; waiting = []; w.forEach(function (f) { safe(f); }); };
    var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true; document.head.appendChild(s);
  }
  function hook(fr) {
    if (fr._zwt || !/youtube(-nocookie)?\.com\/embed\//.test(fr.src || '')) return;
    if (!viewer()) return;
    fr._zwt = 1;
    if (!/enablejsapi=1/.test(fr.src)) fr.src = fr.src + (fr.src.indexOf('?') < 0 ? '?' : '&') + 'enablejsapi=1&origin=' + encodeURIComponent(location.origin);
    var y = yId(fr.src), title = fr.getAttribute('title') || '';
    api(function () {
      if (!document.body.contains(fr)) return;
      var rec = { fr: fr, y: y, t: title, pl: null, play: false, began: false };
      rec.pl = new YT.Player(fr, { events: { onStateChange: function (ev) {
        rec.play = ev.data === 1;
        if (rec.play && !rec.began) { rec.began = true; started(y, title); }
        if (ev.data === 2 || ev.data === 0) persist();
      } } });
      live.push(rec);
    });
  }
  function scan(root) { (root.querySelectorAll ? root.querySelectorAll('iframe') : []).forEach(hook); if (root.tagName === 'IFRAME') hook(root); }
  new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scan(n); }); }); }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.body) scan(document.body); else document.addEventListener('DOMContentLoaded', function () { scan(document.body); });

  /* every second: add a second to each video that is playing while the page is on screen */
  setInterval(function () {
    live = live.filter(function (r) { return document.documentElement.contains(r.fr); });
    if (document.visibilityState !== 'visible') return;
    live.forEach(function (r) {
      if (!r.play) return;
      var pos = safe(function () { return r.pl.getCurrentTime(); }, 0), dur = safe(function () { return r.pl.getDuration(); }, 0);
      bump(r.y, 1, pos, dur, r.t);
    });
  }, 1000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState !== 'visible') persist(); });
  window.addEventListener('pagehide', persist);

  /* ================= Coach's View → Watch time (team app only) ================= */
  if (!APP) return;
  var I = '../assets/img/', W = { by: 'player', range: 'week', sort: 'most', open: '' };
  function E(s) { return safe(function () { return esc(String(s == null ? '' : s)); }, ''); }
  function fmt(s) { s = Math.round(s || 0); if (s < 60) return s + 's'; var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), ss = s % 60; return h ? h + 'h ' + m + 'm' : m + ':' + String(ss).padStart(2, '0'); }
  function weekStart() { var d = new Date(today() + 'T12:00:00'), g = (d.getDay() + 6) % 7; d.setDate(d.getDate() - g); return ymd(d); }
  function secs(r) {
    if (W.range === 'all') return r.w || 0;
    var ws = weekStart(); return Object.keys(r.dw || {}).reduce(function (a, d) { return d >= ws ? a + r.dw[d] : a; }, 0);
  }
  var TT = null;
  function titles() {
    if (TT) return TT; TT = {};
    safe(function () { Object.keys(DR).forEach(function (k) { var x = DR[k], u = safe(function () { return vid(x); }) || x.v, y = yId(u); if (y && !TT[y]) TT[y] = { n: x.n, film: !!x.film, k: k }; }); });
    safe(function () { films().forEach(function (f) { var y = yId(f[3]); if (y) TT[y] = { n: f[1], film: true, k: 'fm_' + f[0] }; }); });
    return TT;
  }
  function nameOf(y, r) { var t = titles()[y]; return (t && t.n) || (r && r.t) || 'Video'; }
  function pct(r) { return r.d ? Math.min(100, Math.round((r.mx || 0) / r.d * 100)) : null; }
  function players() { return (S.players || []).filter(function (p) { return !p.tmp && !p.sample; }); }
  /* homework videos a player checked off: did they really watch it? */
  function hwFlag(p, y) {
    var t = titles()[y]; if (!t) return '';
    var h = (p.hw || []).filter(function (x) { return x.id === t.k && x.done; })[0]; if (!h) return '';
    var r = (p.vw || {})[y] || {}, pc = pct(r);
    return pc != null && pc < 50 ? '<em class="zw-warn">Checked off as homework, but only saw ' + pc + '%</em>' : !r.w ? '<em class="zw-warn">Checked off as homework, no watch time recorded</em>' : '<em class="zw-ok">Homework ✓</em>';
  }
  function vrow(y, r, extra) {
    var pc = pct(r);
    return '<div class="zw-v"><span class="zw-vt"><b>' + E(extra || nameOf(y, r)) + '</b><small>' + fmt(secs(r)) + ' watched' + (W.range === 'week' && r.w > secs(r) ? ' this week (' + fmt(r.w) + ' all time)' : '') +
      (pc != null ? ' · got ' + pc + '% in (' + fmt(r.mx) + ' of ' + fmt(r.d) + ')' : '') + (r.pl ? ' · ' + r.pl + ' play' + (r.pl === 1 ? '' : 's') : '') + (r.l ? ' · last ' + E(nice(r.l)) : '') + '</small></span>' +
      (pc != null ? '<span class="zw-bar"><i style="width:' + pc + '%"></i></span>' : '') + '</div>';
  }

  window.zWatchHTML = function () {
    var P = players(), byVid = {}, rows;
    P.forEach(function (p) { Object.keys(p.vw || {}).forEach(function (y) { var r = p.vw[y]; if (!r.w) return; (byVid[y] = byVid[y] || []).push([p, r]); }); });
    var teamSec = P.reduce(function (a, p) { return a + Object.keys(p.vw || {}).reduce(function (b, y) { return b + secs(p.vw[y]); }, 0); }, 0);
    var watchers = P.filter(function (p) { return Object.keys(p.vw || {}).some(function (y) { return secs(p.vw[y]) > 0; }); }).length;
    var seg = function (k, v, t) { return '<button class="' + (W[k] === v ? 'on' : '') + '" data-zw="' + k + ':' + v + '">' + t + '</button>'; };
    var h = '<div class="tiles zcstats"><div><b>' + fmt(teamSec) + '</b><small>Team watch time</small></div><div><b>' + watchers + '/' + P.length + '</b><small>Players watching</small></div><div><b>' + Object.keys(byVid).filter(function (y) { return byVid[y].some(function (x) { return secs(x[1]) > 0; }); }).length + '</b><small>Videos watched</small></div></div>' +
      '<div class="zw-ctl"><div class="zw-seg">' + seg('range', 'week', 'This week') + seg('range', 'all', 'All time') + '</div><div class="zw-seg">' + seg('by', 'player', 'By player') + seg('by', 'video', 'By video') + '</div></div>';
    if (W.by === 'player') {
      rows = P.map(function (p) { var L = Object.keys(p.vw || {}).filter(function (y) { return p.vw[y].w; }); return { p: p, L: L, s: L.reduce(function (a, y) { return a + secs(p.vw[y]); }, 0) }; });
      rows.sort(W.sort === 'least' ? function (a, b) { return a.s - b.s; } : function (a, b) { return b.s - a.s; });
      var mx = Math.max.apply(null, rows.map(function (x) { return x.s; }).concat([1]));
      h += zBoard('Watch time', 'tap a player', '<div class="fr zsort">' + [['most', 'Most watched'], ['least', 'Least watched']].map(function (s) { return '<button class="fchip ' + (W.sort === s[0] ? 'on' : '') + '" data-zw="sort:' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>' +
        rows.map(function (x) {
          var p = x.p, op = W.open === p.id, L = x.L.filter(function (y) { return W.range === 'all' || secs(p.vw[y]) > 0; }).sort(function (a, b) { return secs(p.vw[b]) - secs(p.vw[a]); });
          var warn = x.L.some(function (y) { return /zw-warn/.test(hwFlag(p, y)); });
          return '<div class="zw-p' + (op ? ' open' : '') + '"><button class="zw-ph" data-zw="open:' + p.id + '" aria-expanded="' + op + '"><span class="zav" style="--c:' + p.col + '"><b>' + E(p.num) + '</b></span><span class="zw-pm"><b>' + E(p.n) + (warn ? ' <i class="zw-dot" title="Homework video not really watched">!</i>' : '') + '</b><small>' + (L.length ? L.length + ' video' + (L.length === 1 ? '' : 's') : 'No videos ' + (W.range === 'week' ? 'this week' : 'yet')) + '</small><span class="zbar"><i style="width:' + (x.s / mx * 100) + '%"></i></span></span><span class="zw-tot">' + fmt(x.s) + '</span></button>' +
            (op ? '<div class="zw-list">' + (L.length ? L.map(function (y) { return vrow(y, p.vw[y]) + hwFlag(p, y); }).join('') : '<p class="zw-none">Nothing watched ' + (W.range === 'week' ? 'this week' : 'yet') + '.</p>') + '</div>' : '') + '</div>';
        }).join(''));
    } else {
      rows = Object.keys(byVid).map(function (y) { var L = byVid[y].filter(function (x) { return secs(x[1]) > 0; }); return { y: y, L: L, s: L.reduce(function (a, x) { return a + secs(x[1]); }, 0) }; }).filter(function (x) { return x.L.length; }).sort(function (a, b) { return b.s - a.s; });
      h += zBoard('Videos', rows.length + ' watched', rows.length ? rows.map(function (x) {
        var op = W.open === x.y, any = x.L[0][1], t = titles()[x.y];
        return '<div class="zw-p' + (op ? ' open' : '') + '"><button class="zw-ph" data-zw="open:' + x.y + '" aria-expanded="' + op + '"><img class="zw-th" src="https://i.ytimg.com/vi/' + x.y + '/mqdefault.jpg" alt="" onerror="this.style.visibility=\'hidden\'"><span class="zw-pm"><b>' + E(nameOf(x.y, any)) + '</b><small>' + (t && t.film ? 'Film Room · ' : '') + x.L.length + ' player' + (x.L.length === 1 ? '' : 's') + (any.d ? ' · ' + fmt(any.d) + ' long' : '') + '</small></span><span class="zw-tot">' + fmt(x.s) + '</span></button>' +
          (op ? '<div class="zw-list">' + x.L.sort(function (a, b) { return secs(b[1]) - secs(a[1]); }).map(function (pr) { return vrow(x.y, pr[1], '#' + pr[0].num + ' ' + pr[0].n) + hwFlag(pr[0], x.y); }).join('') + '</div>' : '') + '</div>';
      }).join('') : '<p class="zw-none">No videos watched ' + (W.range === 'week' ? 'this week' : 'yet') + '.</p>');
    }
    return h + '<p class="fine zw-fine">Counts the time a video is actually playing on a player\'s screen, in the team app, the Bullpen and the Film Room. Watch time started counting on Nov 29, 2026.</p>';
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-zw]'); if (!b) return;
    var a = b.dataset.zw.split(':'), k = a[0], v = a.slice(1).join(':');
    if (k === 'open') W.open = W.open === v ? '' : v; else { W[k] = v; if (k === 'by') W.open = ''; }
    TT = null; render();
  });
})();

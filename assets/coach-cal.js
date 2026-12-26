/* Coach's season calendar (Coach's View → Calendar).
   Opens on the week. Tap a day for its Practice plan, Homework and Schedule (games and events).
   Season setup holds the development plan, saved places and history lesson dates.
   Only coaches ever see it (it lives in Coach's View), and only the coach who owns it can change it.
   Data lives in the team save as S.cal (and S.hist for the lessons), so it syncs with the team doc:
   S.cal = { owner, ownerName,
             places: [{ id, n, addr }],
             phases: [{ id, n, start, end, focus: [cat], goals, col }],
             weeks:  { mondayISO: { theme, focus: [cat], goal, notes } },
             days:   { dateISO: { time: 'HH:MM', where, note, blocks: [{ id, min, t, dr, note, rot, st: [{ id, n, coach, note, drs: [drillId] }] }] } } }
   Games and events go in the team schedule (S.sched), which players and parents see. */
try { window._zFresh = typeof S !== 'undefined' && S && !S.zSeed2; } catch (e) {}
(function () {
  if (typeof teamHTML !== 'function' || typeof S === 'undefined') return;
  var I = '../assets/img/';
  var COLS = ['#ffd35a', '#5CC8FF', '#3DDC84', '#FF8A3D', '#C792EA', '#FF6FAE'];
  var DN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var QUICK = [['Dynamic warm-up', 10], ['Arm care', 10], ['Throwing progression', 15], ['Stations', 30], ['Team defense', 20],
    ['Batting practice', 30], ['Bullpens', 20], ['Baserunning', 10], ['Live / scrimmage', 30], ['Water + team talk', 5]];
  /* event kinds for the schedule (the first five match the app's own) */
  var KINDS = [['practice', 'Baseball Practice', '⚾'], ['game', 'Game', '🏟️'], ['tourney', 'Tournament', '🏆'], ['bp', 'Batting Practice', '🏏'],
    ['pitch', 'Pitching Lessons', '🎯'], ['speed', 'Speed and Agility', '⚡'], ['class', 'Classroom Sessions', '🧠'], ['other', 'Other', '📅']];
  var CC = { view: 'week', m: '', wk: '', sh: null, back: null, tab: 'ev', hw: null, ev: null, bx: -1, add: false, more: {}, newp: null, del: '', q: { hw: '', pl: '', st: '' }, sx: null };

  /* ---------- helpers ---------- */
  function safe(f, d) { try { return f(); } catch (e) { return d === undefined ? '' : d; } }
  function D0(s) { return new Date(s + 'T12:00:00'); }
  function iso(d) { var z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 10); }
  function add(s, n) { var d = D0(s); d.setDate(d.getDate() + n); return iso(d); }
  function dow(s) { var g = D0(s).getDay(); return g === 0 ? 7 : g; }
  function mon(s) { return add(s, 1 - dow(s)); }
  function short(s) { return D0(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function long(s) { return D0(s).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }); }
  function E(s) { return safe(function () { return esc(s == null ? '' : String(s)); }, ''); }
  function cat(k) { return (typeof CAT !== 'undefined' && CAT[k]) || null; }
  function catName(k) { var c = cat(k); return c ? c.n : k; }
  function catCol(k) { var c = cat(k); return c ? c.c : '#ffd35a'; }
  function id() { return safe(function () { return nid(); }) || Date.now().toString(36) + Math.random().toString(36).slice(2); }
  function net() { return safe(function () { return !!NET; }, false); }
  function meU() { return safe(function () { return ME || null; }, null); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function focusChips(f) { return f.length ? '<span class="zc-chips sm">' + f.map(function (k) { return '<i style="--c:' + catCol(k) + '">' + E(catName(k)) + '</i>'; }).join('') + '</span>' : ''; }

  /* times: plans keep 'HH:MM', the team schedule keeps '6:00 PM' */
  function to24(t) {
    var m = String(t || '').match(/^(\d{1,2}):(\d\d)\s*(AM|PM)?/i); if (!m) return '';
    var h = +m[1]; if (m[3]) { h = h % 12; if (/pm/i.test(m[3])) h += 12; }
    return ('0' + h).slice(-2) + ':' + m[2];
  }
  function clock(t) {
    var m = String(t || '').match(/^(\d\d):(\d\d)$/); if (!m) return t || '';
    var h = +m[1], ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return h + ':' + m[2] + ' ' + ap;
  }
  function shift(t, min) {
    var m = String(t || '').match(/^(\d\d):(\d\d)$/); if (!m) return '';
    var x = ((+m[1] * 60 + +m[2] + min) % 1440 + 1440) % 1440;
    return ('0' + Math.floor(x / 60)).slice(-2) + ':' + ('0' + x % 60).slice(-2);
  }
  function mapUrl(a) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(a); }

  function C() {
    var c = S.cal || (S.cal = {});
    c.phases = c.phases || []; c.weeks = c.weeks || {}; c.days = c.days || {};
    if (!c.places) { /* start with the places already on the schedule */
      var seen = {}; c.places = [];
      safe(function () { schedList().forEach(function (e) { var n = (e.at || '').trim(); if (n && !seen[n.toLowerCase()]) { seen[n.toLowerCase()] = 1; c.places.push({ id: id(), n: n, addr: '' }); } }); });
    }
    return c;
  }
  /* Only coaches see this. When the team is online, the first coach to edit it owns it,
     and after that only that coach can make changes. Other coach logins see it read-only. */
  function canEdit() {
    if (!safe(function () { return isCoach(); }, false) || S.peek) return false;
    var c = S.cal || {}, u = meU();
    if (!net() || !c.owner) return true;
    return !!u && u.id === c.owner;
  }
  function commit() {
    if (!canEdit()) return false;
    var c = C(), u = meU();
    if (net() && !c.owner && u) { c.owner = u.id; c.ownerName = u.name || ''; }
    safe(function () { save(); });
    return true;
  }

  /* ---------- what's on each day ---------- */
  function phaseOf(d) { return null; }   /* Dec 17: Development plan removed (phases kept in the save, not shown) */
  function phaseOfWeek(m) { return phaseOf(m) || phaseOf(add(m, 6)); }
  function weekOf(m) { return C().weeks[m] || {}; }
  function focusOf(m) { var w = weekOf(m); if (w.focus && w.focus.length) return { f: w.focus, from: 'week' }; var p = phaseOfWeek(m); return { f: (p && p.focus) || [], from: p ? 'phase' : '' }; }
  function events() {
    var by = {};
    safe(function () { schedList().forEach(function (e) { (by[e.d] = by[e.d] || []).push(e); }); });
    Object.keys(by).forEach(function (d) { by[d].sort(function (a, b) { return to24(a.time) < to24(b.time) ? -1 : 1; }); });
    return by;
  }
  function lessons() {
    var by = {};
    safe(function () {
      if (!window.BPH || !BPH.on()) return;
      BPH.weeks().forEach(function (w) {
        w.lessons.forEach(function (L) { (by[L.date] = by[L.date] || []).push({ k: 'lesson', t: L.t, yr: L.yr, rev: L.review }); });
        (by[w.quiz] = by[w.quiz] || []).push({ k: 'quiz', t: 'Week ' + w.n + ' history quiz' });
      });
    });
    return by;
  }
  function hwByDay() {
    var by = {};
    (S.players || []).filter(function (p) { return !p.tmp; }).forEach(function (p) {
      (p.hw || []).forEach(function (h) {
        /* homework stretches from the day it starts to the day it's due */
        var st = h.on || h.at || h.due || '', en = h.due && h.due >= st ? h.due : st; if (!st) return;
        var k = h.id + '|' + (h.mode || 'do') + '|' + st + '|' + en;
        for (var d = st, n = 0; d <= en && n < 31; d = add(d, 1), n++) {
          var g = by[d] = by[d] || {};
          var x = g[k] = g[k] || { id: h.id, mode: h.mode || 'do', st: st, en: en, n: 0, done: 0, who: [] };
          x.n++; if (h.done) x.done++; else x.who.push([p.id, safe(function () { return hwKey(h); })]);
        }
      });
    });
    return by;
  }
  function drillName(x) { var d = typeof DR !== 'undefined' && DR[x]; return d ? d.n : x; }
  function practiceEv(d) { return (events()[d] || []).filter(function (e) { return /practice/i.test(e.t); })[0] || null; }
  /* a practice plan's start time and place, falling back to the practice on the schedule that day */
  function planTime(d) { var p = C().days[d] || {}, e = practiceEv(d); return p.time || (e ? to24(e.time) : ''); }
  function planWhere(d) { var p = C().days[d] || {}, e = practiceEv(d); return p.where || (e ? e.at || '' : ''); }
  function place(n) { n = String(n || '').toLowerCase(); return C().places.filter(function (p) { return p.n.toLowerCase() === n; })[0] || null; }

  /* ================= the Calendar tab ================= */
  function weekView() {
    var t = today(), w = CC.wk || mon(t), wk = weekOf(w), fo = focusOf(w), ph = phaseOfWeek(w);
    var ev = events(), ls = lessons(), hw = hwByDay(), c = C(), ed = canEdit();
    var head = '<div class="zc-wh" style="--pc:' + (ph ? ph.col : 'rgba(255,227,168,.3)') + '">' +
      '<div class="zc-wnav"><button class="zc-nav" data-zc="wk:-7" aria-label="Previous week">‹</button>' +
      '<span><small>' + short(w) + ' – ' + short(add(w, 6)) + (ph ? ' · ' + E(ph.n) : '') + '</small><b>' + (wk.theme ? E(wk.theme) : 'Week of ' + short(w)) + '</b></span>' +
      '<button class="zc-nav" data-zc="wk:7" aria-label="Next week">›</button></div>' +
      (fo.f.length || wk.goal ? '<div class="zc-wmeta">' + focusChips(fo.f) + (wk.goal ? '<p>Goal: ' + E(wk.goal) + '</p>' : '') + '</div>' : '') +
      '<div class="zc-wbtns">' + (w !== mon(t) ? '<button data-zc="wk:0">This week</button>' : '') + (ed ? '<button data-zc="week:' + w + '">' + (wk.theme ? 'Edit theme and focus' : '+ Theme this week') + '</button>' : '') + '</div></div>';
    var days = '';
    for (var i = 0; i < 7; i++) {
      var d = add(w, i), pl = c.days[d], n = hw[d] ? Object.keys(hw[d]).length : 0, lines = [];
      (ev[d] || []).forEach(function (e) { lines.push('<span class="zc-e"><i>' + E(e.e || '📅') + '</i>' + E(e.t) + '<em>' + E([e.time, e.at].filter(Boolean).join(' · ')) + '</em></span>'); });
      if (pl && (pl.blocks || []).length) lines.push('<span class="zc-p"><img src="' + I + 'binder.png" alt="">Practice plan<em>' + plural(pl.blocks.length, 'block') + ' · ' + pl.blocks.reduce(function (a, b) { return a + (+b.min || 0); }, 0) + ' min</em></span>');
      if (n) lines.push('<span class="zc-h"><img src="' + I + 'cat/goal.png" alt="">Homework<em>' + plural(n, 'drill') + '</em></span>');
      (ls[d] || []).forEach(function (L) { lines.push('<span class="zc-l"><img src="' + I + 'museum-icon.png" alt="">' + (L.k === 'quiz' ? 'History quiz' : E(L.t)) + '</span>'); });
      days += '<button class="zc-dc' + (d === t ? ' td' : '') + (d < t ? ' past' : '') + '" data-zc="day:' + d + '"><span class="zc-dd"><small>' + DN[i] + '</small><b>' + (+d.slice(8)) + '</b></span>' +
        '<span class="zc-dl">' + (lines.length ? lines.join('') : '<em class="none">' + (ed && d >= t ? 'Tap to plan' : 'Nothing planned') + '</em>') + '</span><span class="arr">›</span></button>';
    }
    return '<section class="zc-week">' + head + days + '</section>';
  }

  function monthView() {
    var t = today(), m = CC.m || t.slice(0, 7), first = m + '-01';
    var last = add(add(first, 32).slice(0, 7) + '-01', -1), st = mon(first), en = add(mon(last), 6);
    var ev = events(), ls = lessons(), hw = hwByDay(), c = C();
    var h = '<div class="zc-mhead"><button class="zc-nav" data-zc="mon:-1" aria-label="Previous month">‹</button><b>' + D0(first).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) + '</b><button class="zc-nav" data-zc="mon:1" aria-label="Next month">›</button></div>' +
      '<div class="zc-dn">' + DN.map(function (d) { return '<span>' + d.slice(0, 2) + '</span>'; }).join('') + '</div>';
    for (var w = st; w <= en; w = add(w, 7)) {
      var wk = weekOf(w), ph = phaseOfWeek(w);
      h += '<button class="zc-wk" data-zc="wsel:' + w + '" style="--pc:' + (ph ? ph.col : 'rgba(255,227,168,.25)') + '"><i></i><b>' + (wk.theme ? E(wk.theme) : '<em>Week of ' + short(w) + '</em>') + '</b><span>›</span></button><div class="zc-row">';
      for (var i = 0; i < 7; i++) {
        var d = add(w, i), pl = c.days[d], dots = '';
        if ((ev[d] || []).some(function (e) { return !/practice/i.test(e.t); })) dots += '<s class="g"></s>';
        if ((ev[d] || []).some(function (e) { return /practice/i.test(e.t); }) || (pl && (pl.blocks || []).length)) dots += '<s class="p"></s>';
        if (hw[d]) dots += '<s class="h"></s>';
        if (ls[d]) dots += '<s class="l"></s>';
        h += '<button class="zc-day' + (d.slice(0, 7) !== m ? ' out' : '') + (d === t ? ' td' : '') + (d < t ? ' past' : '') + '" data-zc="day:' + d + '" aria-label="' + long(d) + '"><b>' + (+d.slice(8)) + '</b><span>' + dots + '</span></button>';
      }
      h += '</div>';
    }
    h += '<div class="zc-key"><span><s class="g"></s>Game / event</span><span><s class="p"></s>Practice</span><span><s class="h"></s>Homework</span><span><s class="l"></s>History lesson</span></div>';
    return '<section class="zc-cal">' + h + '</section>';
  }

  function setupRows() {
    var c = C(), t = today(), now = c.phases.filter(function (p) { return p.start <= t && t <= p.end; })[0];
    var P = window.BPH && BPH.on() ? BPH.plan() : null;
    var row = function (act, img, b, s) { return '<button class="zc-set" data-zc="' + act + '"><img src="' + I + img + '" alt=""><span><b>' + b + '</b><small>' + s + '</small></span><span class="arr">›</span></button>'; };
    return '<h2 class="zh2">Season setup</h2>' +
      /* Dec 17: no Development plan */
      row('places', 'scoreboard.png', 'Saved places', c.places.length ? c.places.slice(0, 3).map(function (p) { return E(p.n); }).join(' · ') + (c.places.length > 3 ? ' +' + (c.places.length - 3) : '') : 'Fields and facilities you use for practices and games') +
      (P ? row('hist', 'museum-icon.png', 'History lessons', P.trip ? 'Lessons ' + P.days.map(function (d) { return DN[d - 1]; }).join(', ') + ' · Cooperstown ' + short(P.trip) : 'All open any time. Plan two a week if you like') : '');
  }

  /* open today's Homework tab with these already picked (used by the Film Room's Assign button) */
  window.zCalAssign = function (ids) {
    if (!safe(function () { return isCoach(); }, false)) return;
    window._ct = 'cal'; safe(function () { view = 'team'; }); var t = today(); CC.wk = mon(t); CC.tab = 'hw'; safe(function () { render(); });
    CC.sh = null; open({ k: 'day', d: t }); CC.hw.ids = (ids || []).filter(function (x) { return DR[x]; }); filmMode(); draw(true);
  };

  window.zCalHTML = function () {
    if (!CC.m) CC.m = today().slice(0, 7);
    var c = S.cal || {}, own = canEdit() ? '' : '<p class="zc-own"><img src="' + I + 'binder.png" alt="">View only · ' + (c.ownerName ? E(c.ownerName) + ' plans' : 'the head coach plans') + ' this calendar</p>';
    return own + '<div class="zc-vt" role="tablist"><button role="tab" class="' + (CC.view === 'week' ? 'on' : '') + '" data-zc="view:week" aria-selected="' + (CC.view === 'week') + '">Week</button><button role="tab" class="' + (CC.view === 'month' ? 'on' : '') + '" data-zc="view:month" aria-selected="' + (CC.view === 'month') + '">Month</button></div>' +
      (CC.view === 'month' ? monthView() : weekView()) + setupRows();
  };

  /* ================= sheets ================= */
  function box() {
    var b = document.getElementById('zcsheet');
    if (!b) { b = document.createElement('div'); b.id = 'zcsheet'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); document.body.appendChild(b); }
    return b;
  }
  function open(sh, back) {
    CC.back = back ? CC.sh : null; CC.sh = sh; CC.bx = -1; CC.newp = null; CC.del = '';
    if (sh.k === 'day') {
      if (!CC.hw || CC.hw.d !== sh.d) CC.hw = { d: sh.d, ids: [], who: 'all', sel: [], mode: 'do', reps: '', note: '', due: add(sh.d, 3) };
      if (!CC.ev || CC.ev.d !== sh.d) CC.ev = { d: sh.d, kind: 'practice', title: '', time: planTime(sh.d) || '', at: planWhere(sh.d) || '' };
      CC.add = !((C().days[sh.d] || {}).blocks || []).length;
    }
    draw(true);
  }
  function close() { CC.sh = null; CC.back = null; var b = document.getElementById('zcsheet'); if (b) { b.className = ''; b.innerHTML = ''; } document.documentElement.classList.remove('zc-lock'); }
  function draw(top) {
    var b = box(), sh = CC.sh; if (!sh) return close();
    var sc = b.querySelector('.zc-sb'), y = sc ? sc.scrollTop : 0;
    var h = sh.k === 'day' ? daySheet(sh.d) : sh.k === 'week' ? weekSheet(sh.m) : sh.k === 'phases' ? phasesSheet() : sh.k === 'phase' ? phaseSheet(sh.id) : sh.k === 'places' ? placesSheet() : sh.k === 'hist' ? histSheet() : '';
    b.className = 'on'; document.documentElement.classList.add('zc-lock');
    b.innerHTML = '<div class="zc-bg" data-zc="close"></div><div class="zc-sh">' + (CC.back ? '<button class="zc-bk" data-zc="back">‹ Back</button>' : '') + '<button class="zc-x" data-zc="close" aria-label="Close">✕</button><div class="zc-sb">' + h + '</div></div>';
    var s2 = b.querySelector('.zc-sb'); if (s2) s2.scrollTop = top ? 0 : y;
  }
  function refresh() { draw(); safe(function () { render(); }); }

  function fld(lbl, inner) { return '<label class="zc-f"><span>' + lbl + '</span>' + inner + '</label>'; }
  function catChips(sel, act) {
    return '<div class="zc-chips">' + (typeof CATS !== 'undefined' ? CATS : []).map(function (c) {
      var o = sel.indexOf(c.k) >= 0;
      return '<button class="' + (o ? 'on' : '') + '" style="--c:' + c.c + '" data-zc="' + act + ':' + c.k + '" aria-pressed="' + o + '">' + E(c.n) + '</button>';
    }).join('') + '</div>';
  }
  function drillSelect(attr, focus, ph) {
    if (typeof D === 'undefined') return '';
    var all = (typeof CATS !== 'undefined' ? CATS : []).map(function (c) { return c.k; });
    var groups = (focus || []).concat(all.filter(function (k) { return (focus || []).indexOf(k) < 0; }));
    return '<select ' + attr + '><option value="">' + ph + '</option>' +
      groups.map(function (k) {
        var L = D.filter(function (x) { return x.c === k; }); if (!L.length) return '';
        return '<optgroup label="' + ((focus || []).indexOf(k) >= 0 ? '★ This week: ' : '') + E(catName(k)) + '">' + L.map(function (x) { return '<option value="' + x.id + '">' + E(x.n) + (x.t ? ' (' + x.t + ' min)' : '') + '</option>'; }).join('') + '</optgroup>';
      }).join('') +
      (typeof GD !== 'undefined' && GD.length ? '<optgroup label="App games">' + GD.map(function (x) { return '<option value="' + x.id + '">' + E(x.n) + '</option>'; }).join('') + '</optgroup>' : '') + '</select>';
  }

  /* --- tap time picker: the times you use most, then any half hour, then ±15 --- */
  function usedTimes() {
    var n = {};
    safe(function () { schedList().forEach(function (e) { var t = to24(e.time); if (t) n[t] = (n[t] || 0) + 1; }); });
    Object.keys(C().days).forEach(function (d) { var t = C().days[d].time; if (t) n[t] = (n[t] || 0) + 2; });
    var L = Object.keys(n).sort(function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); }).slice(0, 6);
    return (L.length >= 3 ? L : L.concat(['09:00', '16:30', '17:00', '18:00', '18:30', '19:00'].filter(function (x) { return L.indexOf(x) < 0; })).slice(0, 6)).sort();
  }
  /* Dec 20: hour and minute dropdowns plus an AM/PM bar. The phone's time wheel over the box was too touchy
     (any touch opened it, and every spin saved and redrew the sheet). */
  function timePick(key, v) {
    var m = /^(\d{1,2}):(\d{2})/.exec(v || ''), h24 = m ? +m[1] : -1, mi = m ? +m[2] : 0, pm = h24 >= 12, h12 = h24 < 0 ? 0 : (h24 % 12 || 12);
    var mins = []; for (var i = 0; i < 60; i += 5) mins.push(i); if (m && mins.indexOf(mi) < 0) { mins.push(mi); mins.sort(function (a, b) { return a - b; }); }
    var o = function (val, txt, on) { return '<option value="' + val + '"' + (on ? ' selected' : '') + '>' + txt + '</option>'; };
    return '<div class="zc-tp2" data-tkey="' + key + '">' +
      '<div class="zc-tsel"><select data-tpart="h" aria-label="Hour">' + (h12 ? '' : o('', 'Hour', true)) + [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (h) { return o(h, h, h === h12); }).join('') + '</select></div>' +
      '<span class="zc-tcolon">:</span>' +
      '<div class="zc-tsel"><select data-tpart="m" aria-label="Minutes">' + mins.map(function (x) { return o(x, (x < 10 ? '0' : '') + x, x === mi); }).join('') + '</select></div>' +
      '<div class="zc-tap" role="group" aria-label="AM or PM"><button type="button" data-tap="am" class="' + (h12 && !pm ? 'on' : '') + '">AM</button><button type="button" data-tap="pm" class="' + (h12 && pm ? 'on' : '') + '">PM</button></div></div>';
  }
  function tpRead(box, ampm) {
    var h = +(box.querySelector('[data-tpart="h"]') || {}).value || 0, mi = +(box.querySelector('[data-tpart="m"]') || {}).value || 0;
    var pm = ampm ? ampm === 'pm' : (box.querySelector('[data-tap="pm"].on') ? true : box.querySelector('[data-tap="am"].on') ? false : h >= 1 && h <= 9);   /* no pick yet: 1-9 means afternoon (practice time) */
    if (!h) return null;
    var h24 = (h % 12) + (pm ? 12 : 0);
    return (h24 < 10 ? '0' : '') + h24 + ':' + (mi < 10 ? '0' : '') + mi;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.zc-tp2 [data-tap]'); if (!b) return; e.preventDefault();
    var box = b.closest('.zc-tp2'), t = tpRead(box, b.dataset.tap);
    if (!t) { box.querySelectorAll('[data-tap]').forEach(function (x) { x.classList.toggle('on', x === b); }); return; }
    if (canEdit()) setTime(box.dataset.tkey, t);
  });
  /* --- type to find any drill (and, for homework, any Film Room video) --- */
  function findItems(kind, q) {
    q = String(q || '').trim().toLowerCase(); if (!q) return [];
    var w = q.split(/\s+/), pool = (typeof D !== 'undefined' ? D : []).slice();
    if (kind === 'hw') { if (typeof GD !== 'undefined') pool = pool.concat(GD); if (window.zFilms) pool = pool.concat(zFilms()); }
    return pool.filter(function (x) {
      var t = (x.n + ' ' + (x.aka || '') + ' ' + (x.why || '') + ' ' + catName(x.c) + ' ' + (x.film ? 'film room video watch ' + (x.src || '') : '')).toLowerCase();
      return w.every(function (y) { return t.indexOf(y) >= 0; });
    }).slice(0, 10);
  }
  function stAdd(x) {
    var sh = CC.sh, sx = CC.sx; if (!sh || !sx || !DR[x]) return;
    var b = dayPlan(sh.d).blocks[sx.b], st = b && b.st && b.st[sx.s]; if (!st) return;
    if (st.drs.indexOf(x) < 0) st.drs.push(x); commit(); refresh(); say('Added ' + DR[x].n + ' to ' + st.n);
  }
  function findHits(kind) {
    var L = findItems(kind, CC.q[kind]); if (!CC.q[kind].trim()) return '';
    if (!L.length) return '<p class="zc-sub">Nothing matches “' + E(CC.q[kind]) + '”.</p>';
    return L.map(function (x) {
      return '<button class="zc-hit" data-zc="' + (kind === 'hw' ? 'hadd:' : kind === 'st' ? 'sdrill:' : 'bdrill:') + x.id + '" style="--c:' + catCol(x.c) + '"><img src="' + I + 'cat/' + (x.film ? 'film' : x.gk ? 'star' : (x.c === 'game' ? 'star' : x.c)) + '.png" alt=""><span><b>' + E(x.n) + '</b><small>' + (x.film ? 'Film Room' + (x.sec && window.ZFILM && ZFILM.sec(x.sec) ? ' · ' + E(ZFILM.sec(x.sec)[1]) : '') + (x.len ? ' · ' + x.len : '') : x.gk ? 'App game' : E(catName(x.c)) + (x.t ? ' · ' + x.t + ' min' : '')) + '</small></span><i>+</i></button>';
    }).join('');
  }
  function findBox(kind, ph) {
    return '<label class="zc-find"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="search" data-zs="' + kind + '" placeholder="' + ph + '" value="' + E(CC.q[kind]) + '" autocomplete="off" enterkeyhint="search" aria-label="' + ph + '"></label><div class="zc-hits" data-zsr="' + kind + '">' + findHits(kind) + '</div>';
  }

  /* videos-only homework is always "Watch" */
  function filmMode() { var L = CC.hw.ids; if (L.length && L.every(function (x) { return DR[x] && DR[x].film; })) CC.hw.mode = 'watch'; }
  function hwCount(L) { var v = L.filter(function (x) { return DR[x] && DR[x].film; }).length, n = L.length - v; return [n ? plural(n, 'drill') : '', v ? plural(v, 'video') : ''].filter(Boolean).join(' + '); }
  /* --- saved place picker --- */
  function placePick(key, v) {
    var c = C(), cur = place(v), np = CC.newp && CC.newp.key === key ? CC.newp : null;
    var h = '<div class="zc-pp">' + c.places.map(function (p) { var o = cur ? cur.id === p.id : false; return '<button class="' + (o ? 'on' : '') + '" data-zc="pset:' + key + ':' + p.id + '">' + E(p.n) + '</button>'; }).join('') +
      '<button class="new" data-zc="pnew:' + key + '">+ New place</button></div>';
    if (v && !cur) h += '<p class="zc-sub">' + E(v) + ' · <button class="zc-lnk" data-zc="psave:' + key + '">Save this place</button></p>';
    if (cur && cur.addr) h += '<p class="zc-sub">' + E(cur.addr) + ' · <a class="zc-lnk" href="' + mapUrl(cur.addr) + '" target="_blank" rel="noopener">Directions</a></p>';
    if (np) h += '<div class="zc-np">' + fld('Place name', '<input data-zn="n" placeholder="Legacy Center" value="' + E(np.n) + '">') + fld('Address (for directions)', '<input data-zn="addr" placeholder="Street, city" value="' + E(np.addr) + '">') +
      '<div class="zc-acts"><button class="zc-btn sm go" data-zc="padd:' + key + '">Save place</button><button class="zc-btn sm" data-zc="pcancel">Cancel</button></div></div>';
    return h;
  }

  /* ---------- a day: Practice · Homework · Schedule ---------- */
  function daySheet(d) {
    var ed = canEdit(), w = mon(d), wk = weekOf(w), fo = focusOf(w), ph = phaseOf(d);
    var pl = C().days[d] || {}, bl = pl.blocks || [], ev = events()[d] || [], ls = lessons()[d] || [], hw = hwByDay()[d] || {}, nh = Object.keys(hw).length;
    var h = '<header class="zc-hd"><small>' + (ph ? E(ph.n) + ' · ' : '') + (wk.theme ? E(wk.theme) : 'Week of ' + short(w)) + '</small><h2>' + long(d) + '</h2>' + focusChips(fo.f) +
      '<div class="zc-dnav"><button data-zc="dgo:-1">‹ ' + short(add(d, -1)) + '</button>' + (ed && (bl.length || ev.length || pl.time || pl.where || pl.note) ? '<button class="zc-clr" data-zc="dayclr">Clear day</button>' : '') + '<button data-zc="dgo:1">' + short(add(d, 1)) + ' ›</button></div></header>' +
      (ls.length ? '<div class="zc-lsn">' + ls.map(function (L) { return '<span><img src="' + I + 'museum-icon.png" alt="">' + (L.k === 'quiz' ? E(L.t) : 'History lesson: ' + E(L.t)) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="zc-tabs" role="tablist">' + [['ev', 'Schedule', ev.length || ''], ['hw', 'Homework', nh || '']].map(function (x) {
        return '<button role="tab" aria-selected="' + (CC.tab === x[0]) + '" class="' + (CC.tab === x[0] ? 'on' : '') + '" data-zc="tab:' + x[0] + '">' + x[1] + (x[2] ? '<i>' + x[2] + '</i>' : '') + '</button>';
      }).join('') + '</div>';
    if (CC.tab === 'hw') return h + hwTab(d, hw, fo, wk, ed);
    return h + evTab(d, ev, ed);   /* Dec 17: the Practice tab is gone; Schedule does it */
  }

  /* ---------- stations: a block split into groups that rotate ---------- */
  function isSt(b) { return !!(b && (b.st || /station/i.test(b.t || ''))); }
  function stList(b) { if (!b.st) b.st = [1, 2, 3].map(function (n) { return { id: id(), n: 'Station ' + n, coach: '', note: '', drs: [] }; }); return b.st; }
  function rotOf(b) { var n = (b.st || []).length || 1; return b.rot || Math.max(1, Math.floor((+b.min || 0) / n)); }
  function stSummary(b) {
    var L = b.st || []; if (!L.length) return '';
    return '<ol class="zc-stl">' + L.map(function (x, j) {
      return '<li><b>' + (j + 1) + '</b><span><em>' + E(x.n || 'Station ' + (j + 1)) + (x.coach ? ' · ' + E(x.coach) : '') + '</em>' + (x.drs.length ? x.drs.map(function (k) { return E(drillName(k)); }).join(', ') : '<i>No drills yet</i>') + '</span></li>';
    }).join('') + '</ol>';
  }
  function stEditor(b, i, fo) {
    var L = stList(b), r = rotOf(b);
    var h = '<div class="zc-st"><div class="zc-sth"><b>Stations</b><small>' + L.length + ' groups · each spends ' + r + ' min per station</small></div>' +
      '<small class="zc-lbl">Time at each station</small><div class="zc-step"><button data-zc="srot:' + i + ':-5">−5</button><button data-zc="srot:' + i + ':-1">−1</button><b>' + r + ' min</b><button data-zc="srot:' + i + ':1">+1</button><button data-zc="srot:' + i + ':5">+5</button></div>';
    h += L.map(function (x, j) {
      var adding = CC.sx && CC.sx.b === i && CC.sx.s === j;
      return '<div class="zc-stc"><div class="zc-stn"><i>' + (j + 1) + '</i><input data-zt="n:' + i + ':' + j + '" value="' + E(x.n) + '" aria-label="Station ' + (j + 1) + ' name">' +
        '<button class="zc-bdel" data-zc="sdel:' + i + ':' + j + '" aria-label="Remove ' + E(x.n) + '">✕</button></div>' +
        '<input class="zc-stco" data-zt="coach:' + i + ':' + j + '" placeholder="Coach or parent running it" value="' + E(x.coach || '') + '">' +
        (x.drs.length ? '<div class="zc-std">' + x.drs.map(function (k, q) {
          var dr = typeof DR !== 'undefined' && DR[k];
          return '<span style="--c:' + (dr ? catCol(dr.c) : '#ffd35a') + '"><button class="zc-lnk" data-a="drill:' + E(k) + '">' + E(drillName(k)) + '</button>' +
            (q ? '<button data-zc="sdup:' + i + ':' + j + ':' + q + '" aria-label="Move up">▲</button>' : '') + '<button data-zc="sdrm:' + i + ':' + j + ':' + q + '" aria-label="Remove ' + E(drillName(k)) + '">✕</button></span>';
        }).join('') + '</div>' : '<p class="zc-empty sm">No drills yet.</p>') +
        (adding ? '<div class="zc-sta">' + findBox('st', 'Search drills for ' + E(x.n)) + fld('Or browse', drillSelect('data-zf="sdr"', fo.f, 'Pick a drill…')) + '<button class="zc-btn sm" data-zc="sxo:-1">Done</button></div>'
          : '<button class="zc-btn sm" data-zc="sxo:' + i + ':' + j + '">+ Add drills</button>') +
        '</div>';
    }).join('');
    return h + '<div class="zc-acts"><button class="zc-btn sm" data-zc="sadd:' + i + '">+ Add a station</button></div></div>';
  }

  function planTab(d, pl, bl, fo, wk, ed) {
    var t0 = planTime(d), wh = planWhere(d), tot = bl.reduce(function (a, b) { return a + (+b.min || 0); }, 0), pe = practiceEv(d), h = '';
    if (ed) {
      h += '<div class="zc-card"><small class="zc-lbl">Starts</small>' + timePick('pt', t0) +
        '<small class="zc-lbl">Where</small>' + placePick('pw', wh) +
        fld('Today\'s focus', '<input data-zf="note" placeholder="' + (wk.theme ? E(wk.theme) : 'What this practice is about') + '" value="' + E(pl.note || '') + '">') +
        (!pe && t0 && d >= today() ? '<button class="zc-btn sm" data-zc="tosched">Put this practice on the team schedule</button>' : '') + '</div>';
    } else h += '<p class="zc-sub"><b>' + (E([clock(t0), wh].filter(Boolean).join(' · ')) || 'No time set') + '</b>' + (pl.note ? '<br>' + E(pl.note) : '') + '</p>';

    h += '<h3 class="zc-h3">Plan' + (bl.length ? ' <small>' + tot + ' min' + (t0 ? ' · ends ' + clock(shift(t0, tot)) : '') + '</small>' : '') + '</h3>';
    var run = 0;
    h += '<ol class="zc-blocks">' + bl.map(function (b, i) {
      var at = t0 ? clock(shift(t0, run)) : ''; run += +b.min || 0;
      var dr = b.dr && typeof DR !== 'undefined' ? DR[b.dr] : null, open = ed && CC.bx === i;
      var head = '<button class="zc-bh" ' + (ed ? 'data-zc="bx:' + i + '"' : 'tabindex="-1"') + ' aria-expanded="' + open + '"><span class="zc-bt">' + (at ? at.replace(' ', '<small>') + '</small>' : '') + '</span><span class="zc-bm"><b>' + E(b.t) + '</b>' + (b.note && !open ? '<small>' + E(b.note) + '</small>' : '') + '</span><span class="zc-bmin">' + (+b.min || 0) + '<small>min</small></span></button>';
      var body = open ? '<div class="zc-be">' + fld('Name', '<input data-zb="t:' + i + '" value="' + E(b.t) + '">') +
        '<small class="zc-lbl">Minutes</small><div class="zc-step"><button data-zc="bmin:' + i + ':-5">−5</button><button data-zc="bmin:' + i + ':-1">−1</button><b>' + (+b.min || 0) + ' min</b><button data-zc="bmin:' + i + ':1">+1</button><button data-zc="bmin:' + i + ':5">+5</button></div>' +
        (isSt(b) ? stEditor(b, i, fo) : '<button class="zc-btn sm" data-zc="smake:' + i + '">Split into stations</button>') +
        fld('Notes', '<input data-zb="note:' + i + '" placeholder="Groups, coaches, setup…" value="' + E(b.note || '') + '">') +
        (dr ? '<button class="zc-lnk" data-a="drill:' + dr.id + '">See the drill: ' + E(dr.n) + ' ›</button>' : '') +
        '<div class="zc-acts"><button class="zc-btn sm" data-zc="bup:' + i + '" ' + (i ? '' : 'disabled') + '>Move up</button><button class="zc-btn sm" data-zc="bdn:' + i + '" ' + (i < bl.length - 1 ? '' : 'disabled') + '>Move down</button></div></div>' : '';
      return '<li class="' + (open ? 'open' : '') + '" style="--c:' + (dr ? catCol(dr.c) : '#ffd35a') + '"><div class="zc-brow">' + head + (ed ? '<button class="zc-bdel" data-zc="bdel:' + i + '" aria-label="Remove ' + E(b.t) + '">✕</button>' : '') + '</div>' + (!open && b.st && b.st.length ? '<div class="zc-sts">' + (b.st.length > 1 ? '<small>Rotate every ' + rotOf(b) + ' min</small>' : '') + stSummary(b) + '</div>' : '') + body + '</li>';
    }).join('') + '</ol>';
    if (!bl.length) h += '<p class="zc-empty">' + (ed ? 'No plan yet. Tap blocks below and they line up with start times.' : 'No practice plan for this day.') + '</p>';
    if (!ed) return h;

    if (CC.add) {
      h += '<div class="zc-card zc-addp"><small class="zc-lbl">Tap to add</small><div class="zc-quick">' + QUICK.map(function (q, i) { return '<button data-zc="bq:' + i + '">' + E(q[0]) + ' <i>' + q[1] + '</i></button>'; }).join('') + '<button data-zc="bq:-1">Blank block</button></div>' +
        '<small class="zc-lbl">Or add a drill</small>' + findBox('pl', 'Search drills') + fld('Or browse', drillSelect('data-zf="bdr"', fo.f, 'Pick a drill (this week\'s focus first)…')) + (bl.length ? '<button class="zc-btn sm" data-zc="addx">Done adding</button>' : '') + '</div>';
    } else h += '<button class="zc-btn" data-zc="addo">+ Add to the plan</button>';
    var prev = Object.keys(C().days).filter(function (x) { return x < d && (C().days[x].blocks || []).length; }).sort().pop();
    h += '<div class="zc-acts">' + (prev && !bl.length ? '<button class="zc-btn sm" data-zc="pcopy:' + prev + '">Copy the ' + short(prev) + ' plan</button>' : '') +
      (bl.length ? '<label class="zc-btn sm zc-copy">Copy to another day<input type="date" data-zf="pto" min="' + today() + '"></label><button class="zc-btn sm warn" data-zc="pclear">' + 'Clear plan' + '</button>' : '') + '</div>';
    return h;
  }

  function hwTab(d, hw, fo, wk, ed) {
    var t = today(), ks = Object.keys(hw), h = '';
    var MO = { watch: 'Watch', do: 'Watch + do it', video: 'Do it + send a video' };
    h += ks.length ? '<div class="zc-card">' + ks.map(function (k) {
      var x = hw[k], dr = typeof DR !== 'undefined' && DR[x.id];
      return '<div class="zc-li zc-hwi" style="--c:' + (dr ? catCol(dr.c) : '#ffd35a') + '"><span><b>' + E(drillName(x.id)) + '</b><small>' + (dr && dr.film ? 'Film Room video' : MO[x.mode]) + ' · ' + (x.st === x.en ? 'due ' + short(x.en) : short(x.st) + ' → due ' + short(x.en) + ' · day ' + (Math.round((D0(d) - D0(x.st)) / 864e5) + 1) + ' of ' + (Math.round((D0(x.en) - D0(x.st)) / 864e5) + 1)) + ' · ' + x.done + ' of ' + x.n + ' finished</small></span>' +
        (ed && x.who.length ? '<button class="zc-mini" data-zc="hwx:' + k + '">Take back</button>' : '') + '</div>';
    }).join('') + '</div>' : '<p class="zc-empty">No homework on this day yet.</p>';
    if (!ed) return h;
    if (d < t) return h + '<p class="zc-sub">This day has passed. Pick today or a later day to send homework.</p>';
    var f = CC.hw, sug = (typeof D !== 'undefined' ? D : []).filter(function (x) { return fo.f.indexOf(x.c) >= 0 && f.ids.indexOf(x.id) < 0 && !ks.some(function (k) { return k.split('|')[0] === x.id; }); }).slice(0, 6);
    var ready = f.ids.length && (f.who === 'all' || f.sel.length);
    h += '<div class="zc-card zc-give"><b class="zc-gt">Send homework for ' + short(d) + '</b>' +
      (f.ids.length ? '<div class="zc-picked">' + f.ids.map(function (x) { return '<button data-zc="hrm:' + x + '" style="--c:' + catCol(DR[x] && DR[x].c) + '" aria-label="Remove ' + E(drillName(x)) + '">' + E(drillName(x)) + ' ✕</button>'; }).join('') + '</div>' : '') +
      findBox('hw', 'Search drills and videos') +
      (sug.length ? '<small class="zc-lbl">This week\'s focus</small><div class="zc-sug">' + sug.map(function (x) { return '<button data-zc="hadd:' + x.id + '" style="--c:' + catCol(x.c) + '">+ ' + E(x.n) + '</button>'; }).join('') + '</div>' : '') +
      fld('Or browse drills', drillSelect('data-zf="hdr"', fo.f, 'Add a drill…')) +
      (window.zFilms ? fld('Or browse Film Room videos', '<select data-zf="hdr"><option value="">Add a video to watch…</option>' + (window.zFilmOptions ? zFilmOptions('') : '') + '</select>') : '') +
      '<small class="zc-lbl">What they do</small><div class="zc-seg">' + [['watch', 'Watch'], ['do', 'Watch + do it'], ['video', 'Send a video']].map(function (m) { return '<button class="' + (f.mode === m[0] ? 'on' : '') + '" data-zc="hmode:' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div>' +
      '<small class="zc-lbl">Who</small><div class="zc-seg"><button class="' + (f.who === 'all' ? 'on' : '') + '" data-zc="hwho:all">Everyone</button><button class="' + (f.who === 'pick' ? 'on' : '') + '" data-zc="hwho:pick">Pick players</button></div>' +
      (f.who === 'pick' ? '<div class="zc-pl">' + (S.players || []).filter(function (p) { return !p.tmp; }).map(function (p) { return '<button class="' + (f.sel.indexOf(p.id) >= 0 ? 'on' : '') + '" data-zc="hsel:' + p.id + '" style="--c:' + p.col + '"><i>' + E(p.num) + '</i>' + E(p.n) + '</button>'; }).join('') + '</div>' : '') +
      '<small class="zc-lbl">Due ' + (f.due === d ? 'the same day' : '· they have from ' + short(d) + ' until ' + E(long(f.due))) + '</small><label class="zc-f zc-due1"><input type="date" data-zh="due" min="' + d + '" value="' + E(f.due) + '"></label>' +
      (CC.more.hw ? '<div class="zc-two">' + fld('Reps / time', '<input data-zh="reps" placeholder="3 x 10" value="' + E(f.reps) + '">') + fld('Note to players', '<input data-zh="note" placeholder="' + (wk.theme ? E(wk.theme) + ' week!' : 'Optional') + '" value="' + E(f.note) + '">') + '</div>'
        : '<button class="zc-lnk sp" data-zc="hmore">+ Reps or a note</button>') +
      '<button class="zc-btn go" data-zc="hsend" ' + (ready ? '' : 'disabled') + '>' + (f.ids.length ? 'Send ' + hwCount(f.ids) + ' to ' + (f.who === 'all' ? 'everyone' : plural(f.sel.length, 'player')) : 'Pick a drill to send') + '</button>' +
      '<p class="zc-sub c">On their Home screen ' + (d === t ? 'starting now' : 'starting ' + short(d)) + ', every day until it\'s finished (due ' + short(f.due) + ').</p></div>';
    return h;
  }

  function evTab(d, ev, ed) {
    var h = ev.length ? '<div class="zc-card">' + ev.map(function (e) {
      var p = place(e.at), ad = e.addr || (p && p.addr);
      return '<div class="zc-li"><i class="zc-em">' + E(e.e || '📅') + '</i><span><b>' + E(e.t) + '</b><small>' + E([e.time, e.at].filter(Boolean).join(' · ')) + (e.rg ? ' · 🔁 ' + E(e.rs || 'Repeats') : '') + (window.zRsvpNames && zRsvpNames(e.id) ? ' · <span class="zc-out">' + E(zRsvpNames(e.id)) + '</span>' : '') + (ad ? ' · <a class="zc-lnk" href="' + mapUrl(ad) + '" target="_blank" rel="noopener">Directions</a>' : '') + '</small></span>' +
        (ed ? '<button class="zc-mini zc-edit" data-zc="evedit:' + e.id + '">Edit</button><button class="zc-mini" data-zc="evdel:' + e.id + '">' + 'Delete' + '</button>' : '') + '</div>' +
        (ed && CC.delRep === e.id ? delRepHTML(e) : '') + (ed && CC.edit && CC.edit.id === e.id ? editEvHTML(e) : '');
    }).join('') + '</div>' : '<p class="zc-empty">Nothing on the team schedule this day.</p>';
    if (!ed) return h;
    var f = CC.ev, k = KINDS.filter(function (x) { return x[0] === f.kind; })[0] || KINDS[0], needT = f.kind === 'game' || f.kind === 'tourney' || f.kind === 'other';
    h += '<div class="zc-card zc-give"><b class="zc-gt">Add to the team schedule</b><p class="zc-sub">Players and parents see this on their schedule.</p>' +
      '<div class="zc-kinds">' + KINDS.map(function (x) { return '<button class="' + (f.kind === x[0] ? 'on' : '') + '" data-zc="ekind:' + x[0] + '"><i>' + x[2] + '</i>' + E(x[0] === 'practice' ? 'Practice' : x[1]) + '</button>'; }).join('') + '</div>' +
      (needT ? fld(f.kind === 'game' ? 'Opponent' : f.kind === 'tourney' ? 'Tournament name' : 'What is it?', '<input data-ze="title" maxlength="40" placeholder="' + (f.kind === 'game' ? 'Michigan Bulls' : f.kind === 'tourney' ? 'Fall Classic' : 'Team photo day') + '" value="' + E(f.title) + '">') +
        (f.kind === 'game' ? '<div class="zc-seg"><button class="' + (f.away ? '' : 'on') + '" data-zc="eaway:0">Home (vs)</button><button class="' + (f.away ? 'on' : '') + '" data-zc="eaway:1">Away (@)</button></div>' : '') : '') +
      '<small class="zc-lbl">Time</small>' + timePick('et', f.time) +
      '<small class="zc-lbl">Where</small>' + placePick('ew', f.at) +
      repPick(f) +
      '<button class="zc-btn go" data-zc="eadd">' + addLabel(f, k) + '</button></div>';
    return h;
  }
  function evTitle(f, k) {
    if (f.kind === 'game') return f.title.trim() ? (f.away ? 'Game @ ' : 'Game vs ') + f.title.trim() : 'Game';
    if (f.kind === 'tourney') return f.title.trim() || 'Tournament';
    if (f.kind === 'other') return f.title.trim() || 'event';
    return k[1];
  }

  /* ---------- a week: theme, focus, goal ---------- */
  function weekSheet(m) {
    var wk = weekOf(m), ph = phaseOfWeek(m), fo = focusOf(m);
    return '<header class="zc-hd"><small>' + (ph ? E(ph.n) : 'Week') + '</small><h2>Week of ' + short(m) + '</h2><div class="zc-dnav"><button data-zc="wgo:-7">‹ Last week</button><button data-zc="wgo:7">Next week ›</button></div></header>' +
      '<div class="zc-card">' + fld('Theme', '<input data-zw="theme" placeholder="Glove week, Get on top of the ball…" value="' + E(wk.theme || '') + '">') +
      '<small class="zc-lbl">Focus' + (fo.from === 'phase' ? ' <em>(using ' + E(ph.n || 'the phase') + ' until you pick)</em>' : '') + '</small>' + catChips(wk.focus || [], 'wf') +
      fld('Goal for the week', '<input data-zw="goal" placeholder="Every player fields 50 clean ground balls" value="' + E(wk.goal || '') + '">') +
      fld('Notes', '<textarea data-zw="notes" rows="3" placeholder="Talking points, equipment, who to watch…">' + E(wk.notes || '') + '</textarea>') + '</div>' +
      '<p class="zc-sub c">The focus puts its drills first when you plan practices and send homework.</p><div class="zc-acts"><button class="zc-btn go" data-zc="close">Done</button><button class="zc-btn sm warn" data-zc="wkclr">Clear week</button></div><p class="zc-sub c">Clear week removes the theme and this week\'s practice plans. Homework and games stay.</p>';
  }

  /* ---------- development plan ---------- */
  function phasesSheet() {
    var c = C(), t = today(), ed = canEdit(), list = c.phases.slice().sort(function (a, b) { return (a.start || '') < (b.start || '') ? -1 : 1; });
    return '<header class="zc-hd"><small>Season setup</small><h2>Development plan</h2></header>' +
      (list.length ? list.map(function (p) {
        var now = p.start <= t && t <= p.end, wks = p.start && p.end ? Math.round((D0(p.end) - D0(p.start) + 864e5) / 6048e5) : 0;
        return '<button class="zc-ph' + (now ? ' now' : '') + '" data-zc="phase:' + p.id + '" style="--pc:' + p.col + '"><i></i><span><small>' + (p.start ? short(p.start) + ' – ' + short(p.end) + ' · ' + plural(wks, 'week') : 'Set the dates') + (now ? ' · now' : '') + '</small><b>' + E(p.n || 'Untitled phase') + '</b>' +
          focusChips(p.focus || []) + (p.goals ? '<em>' + E(p.goals).replace(/\n/g, '<br>') + '</em>' : '') + '</span><span class="arr">›</span></button>';
      }).join('') : '<p class="zc-empty">Break the season into phases, like <b>Winter: arm strength and mechanics</b> or <b>Spring: game ready</b>. Each phase sets the focus for its weeks.</p>') +
      (ed ? '<button class="zc-btn go" data-zc="phase:new">+ Add a phase</button>' : '');
  }
  function phaseSheet(pid) {
    var p = C().phases.filter(function (x) { return x.id === pid; })[0]; if (!p) return '';
    if (!canEdit()) return '<header class="zc-hd"><small>Development plan</small><h2>' + E(p.n) + '</h2></header><div class="zc-card"><p class="zc-sub">' + (p.start ? short(p.start) + ' – ' + short(p.end) : '') + '</p>' + focusChips(p.focus || []) + (p.goals ? '<p class="zc-sub">' + E(p.goals).replace(/\n/g, '<br>') + '</p>' : '') + '</div>';
    return '<header class="zc-hd"><small>Development plan</small><h2>' + E(p.n || 'New phase') + '</h2></header><div class="zc-card">' + fld('Name', '<input data-zp="n" placeholder="Winter: arm strength and mechanics" value="' + E(p.n || '') + '">') +
      '<div class="zc-two">' + fld('Starts', '<input type="date" data-zp="start" value="' + E(p.start || '') + '">') + fld('Ends', '<input type="date" data-zp="end" min="' + E(p.start || '') + '" value="' + E(p.end || '') + '">') + '</div>' +
      '<small class="zc-lbl">Focus (each week uses this until you set its own)</small>' + catChips(p.focus || [], 'pf') +
      fld('Goals', '<textarea data-zp="goals" rows="4" placeholder="One per line: Throw 60 ft on a line…">' + E(p.goals || '') + '</textarea>') +
      '<small class="zc-lbl">Color</small><div class="zc-cols">' + COLS.map(function (c) { return '<button class="' + (p.col === c ? 'on' : '') + '" style="--c:' + c + '" data-zc="pcol:' + c + '" aria-label="Color"></button>'; }).join('') + '</div></div>' +
      '<div class="zc-acts"><button class="zc-btn go" data-zc="back">Done</button><button class="zc-btn sm warn" data-zc="pdel">' + 'Delete phase' + '</button></div>';
  }

  /* ---------- saved places ---------- */
  function placesSheet() {
    var c = C(), ed = canEdit();
    return '<header class="zc-hd"><small>Season setup</small><h2>Saved places</h2></header><p class="zc-sub">Pick these with one tap for practices and games. Add an address and the schedule gets a Directions link.</p>' +
      (c.places.length ? c.places.map(function (p) {
        return '<div class="zc-card zc-plc">' + (ed ? fld('Name', '<input data-zq="n:' + p.id + '" value="' + E(p.n) + '">') + fld('Address', '<input data-zq="addr:' + p.id + '" placeholder="Street, city" value="' + E(p.addr || '') + '">') : '<b class="zc-gt">' + E(p.n) + '</b><p class="zc-sub">' + E(p.addr || '') + '</p>') +
          '<div class="zc-acts">' + (p.addr ? '<a class="zc-btn sm" href="' + mapUrl(p.addr) + '" target="_blank" rel="noopener">Directions</a>' : '') + (ed ? '<button class="zc-btn sm warn" data-zc="qdel:' + p.id + '">' + 'Delete' + '</button>' : '') + '</div></div>';
      }).join('') : '<p class="zc-empty">No saved places yet.</p>') +
      (ed ? (CC.newp && CC.newp.key === 'list' ? '<div class="zc-card">' + fld('Place name', '<input data-zn="n" placeholder="Legacy Center" value="' + E(CC.newp.n) + '">') + fld('Address', '<input data-zn="addr" placeholder="Street, city" value="' + E(CC.newp.addr) + '">') + '<div class="zc-acts"><button class="zc-btn sm go" data-zc="padd:list">Save place</button><button class="zc-btn sm" data-zc="pcancel">Cancel</button></div></div>' : '<button class="zc-btn go" data-zc="pnew:list">+ Add a place</button>') : '');
  }

  /* ---------- history lessons ---------- */
  function histSheet() {
    var P = BPH.plan(), d = CC.hd || (CC.hd = { start: P.start, trip: P.trip, days: P.days.slice(), quiz: P.quiz });
    if (!canEdit()) return '<header class="zc-hd"><small>Baseball history</small><h2>History lessons</h2></header><p class="zc-sub">Lessons ' + P.days.map(function (x) { return DN[x - 1]; }).join(', ') + ' · quiz ' + DN[P.quiz - 1] + (P.trip ? ' · through ' + long(P.trip) : '') + '</p>';
    return '<header class="zc-hd"><small>Baseball history</small><h2>History lessons</h2></header><div class="zc-card">' +
      '<div class="zc-two">' + fld('Lessons start', '<input type="date" data-zl="start" value="' + E(d.start) + '">') + fld('Last day', '<input type="date" data-zl="trip" value="' + E(d.trip) + '">') + '</div>' +
      '<small class="zc-lbl">Lesson days (pick 2)</small><div class="zc-seg w7">' + DN.map(function (n, i) { return '<button class="' + (d.days.indexOf(i + 1) >= 0 ? 'on' : '') + '" data-zc="ld:' + (i + 1) + '">' + n + '</button>'; }).join('') + '</div>' +
      '<small class="zc-lbl">Quiz day</small><div class="zc-seg w7">' + DN.map(function (n, i) { return '<button class="' + (d.quiz === i + 1 ? 'on' : '') + '" data-zc="lq:' + (i + 1) + '">' + n + '</button>'; }).join('') + '</div>' +
      '<p class="zc-sub">Every lesson is already open to players. This is optional: it suggests 2 a week and a quiz. They show on the calendar and on players\' Home screens.</p>' +
      '<button class="zc-btn go" data-zc="lsave" ' + (d.days.length === 2 && d.trip ? '' : 'disabled') + '>Save lesson calendar</button></div>';
  }

  /* ================= actions ================= */
  function dayPlan(d, make) { var c = C(); if (!c.days[d] && make) c.days[d] = { blocks: [] }; var p = c.days[d]; if (p) p.blocks = p.blocks || []; return p; }
  function tidyDay(d) { var c = C(), p = c.days[d]; if (p && !(p.blocks || []).length && !p.time && !p.where && !p.note) delete c.days[d]; }
  function week(m) { var c = C(); return c.weeks[m] || (c.weeks[m] = {}); }
  function tidyWeek(m) { var c = C(), w = c.weeks[m]; if (w && !w.theme && !(w.focus || []).length && !w.goal && !w.notes) delete c.weeks[m]; }
  function phase(pid) { return C().phases.filter(function (x) { return x.id === pid; })[0]; }
  function tog(a, v) { var i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); return a; }
  function say(t) { safe(function () { toast(t); }); }

  /* ---------- delete in one tap, with Undo ---------- */
  var UNDO = null, undoT = null;
  function snap() {
    var hw = {}; (S.players || []).forEach(function (p) { hw[p.id] = JSON.stringify(p.hw || []); });
    return { cal: JSON.stringify(S.cal || null), sched: JSON.stringify(S.sched || null), hw: hw };
  }
  function zap(label, fn) {
    if (!canEdit()) return;
    var sn = snap(); fn(); commit(); refresh();
    UNDO = sn; clearTimeout(undoT);
    var b = document.getElementById('zcundo'); if (!b) { b = document.createElement('div'); b.id = 'zcundo'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
    b.innerHTML = '<span>' + E(label) + '</span><button data-zc="undo">Undo</button>'; b.className = 'on';
    undoT = setTimeout(function () { b.className = ''; UNDO = null; }, 7000);
  }
  function undo() {
    var sn = UNDO; if (!sn || !canEdit()) return; UNDO = null;
    S.cal = JSON.parse(sn.cal); S.sched = JSON.parse(sn.sched);
    (S.players || []).forEach(function (p) {
      if (!(p.id in sn.hw)) return;
      var now = {}; (p.hw || []).forEach(function (h) { now[safe(function () { return hwKey(h); })] = 1; });
      p.hw = JSON.parse(sn.hw[p.id]).map(function (h) { if (!now[safe(function () { return hwKey(h); })]) delete h.aid; return h; }); /* re-send what was taken back */
    });
    commit(); refresh(); var b = document.getElementById('zcundo'); if (b) b.className = ''; say('Put back');
  }
  function takeBack(list) { list.forEach(function (w2) { safe(function () { hwRemove(w2[0], [w2[1]]); }); }); }

  function setTime(key, v) {
    if (key === 'pt') { var p = dayPlan(CC.sh.d, true); p.time = v; tidyDay(CC.sh.d); commit(); refresh(); }
    else { CC.ev.time = v; draw(); }
  }
  function setPlace(key, name) {
    if (key === 'pw') { var p = dayPlan(CC.sh.d, true); p.where = name; tidyDay(CC.sh.d); commit(); refresh(); }
    else if (key === 'ew') { CC.ev.at = name; draw(); }
  }

  function sendHw() {
    var f = CC.hw, t = today(), d = f.d; if (!f || !f.ids.length || d < t) return;
    var ids = f.who === 'all' ? (S.players || []).filter(function (p) { return !p.tmp; }).map(function (p) { return p.id; }) : f.sel.slice();
    if (!ids.length) return;
    var due = f.due && f.due >= d ? f.due : add(d, 3), skip = 0;
    ids.forEach(function (pid) {
      var p = P(pid); if (!p) return; p.hw = p.hw || [];
      f.ids.forEach(function (x) {
        var dr = DR[x]; if (!dr) return;
        if (safe(function () { return isPhys(dr) && busyOn(p, d).length; }, false)) { skip++; return; }
        /* homework for today has no "on" date so it shows right away; later days wait until that day */
        p.hw.push({ id: x, reps: f.reps.trim() || (dr.film ? 'Film Room video' : ''), note: f.note.trim(), due: due, on: d > t ? d : '', at: t, done: '', mode: dr.film ? 'watch' : f.mode });
      });
    });
    commit();
    if (window.zPush) zPush.send('hw', { kids: ids, text: f.ids.map(function (x) { return (DR[x] || {}).n || ''; }).filter(Boolean).slice(0, 3).join(', ') + (f.ids.length > 3 ? ' +' + (f.ids.length - 3) + ' more' : '') + ' \u00b7 due ' + short(due) });
    say('Sent ' + plural(f.ids.length, 'drill') + ', due ' + short(due) + (skip ? ' · ' + skip + ' skipped (other sport that day)' : ''));
    CC.hw = { d: d, ids: [], who: f.who, sel: f.sel, mode: f.mode, reps: '', note: '', due: f.due };
    refresh();
  }
  /* ---------- Dec 18: repeating events, like Google Calendar ----------
     f.rep: '' (does not repeat) | 'day' | 'week' | 'wkday' | 'custom'
     custom: f.every (1-8) + f.unit ('w' weeks on f.days [1=Mon..7=Sun] | 'd' days)
     ends:   f.end 'on' + f.until (date) | 'after' + f.count (times). Every date becomes its own event on the
     schedule (so players and parents see them all), tied together with e.rg so the series can be deleted at once. */
  var DLONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  function repDefaults(f) {
    if (!f.until) f.until = add(f.d, 7 * 10 - 1); if (!f.count) f.count = 10; if (!f.end) f.end = 'on';
    if (!f.every) f.every = 1; if (!f.unit) f.unit = 'w'; if (!f.days || !f.days.length) f.days = [dow(f.d)];
  }
  function repDates(f) {
    if (!f.rep) return [f.d];
    repDefaults(f);
    var out = [], max = f.end === 'after' ? Math.max(1, Math.min(100, +f.count || 1)) : 100, last = f.end === 'on' ? (f.until < f.d ? f.d : f.until) : '9999-12-31';
    var ok = function (d) { if (d < f.d || d > last || out.length >= max) return false; out.push(d); return true; };
    if (f.rep === 'day' || (f.rep === 'custom' && f.unit === 'd')) {
      var st = f.rep === 'day' ? 1 : Math.max(1, +f.every || 1);
      for (var d = f.d; d <= last && out.length < max; d = add(d, st)) ok(d);
      return out;
    }
    var days = f.rep === 'week' ? [dow(f.d)] : f.rep === 'wkday' ? [1, 2, 3, 4, 5] : f.days.slice().sort(), step = f.rep === 'custom' ? Math.max(1, +f.every || 1) : 1;
    for (var m = mon(f.d), n = 0; m <= last && out.length < max && n < 600; m = add(m, 7 * step), n++) days.forEach(function (x) { ok(add(m, x - 1)); });
    return out;
  }
  function dayList(days) {
    var L = days.slice().sort().map(function (x) { return DLONG[x - 1]; });
    if (L.length === 7) return 'every day'; if (days.length === 5 && days.slice().sort().join() === '1,2,3,4,5') return 'weekdays';
    return L.length > 2 ? L.map(function (x) { return x.slice(0, 3); }).join(', ') : L.join(' and ');
  }
  function repText(f) {   /* "Every week on Tuesday and Thursday" */
    if (!f.rep) return '';
    repDefaults(f);
    if (f.rep === 'day') return 'Every day';
    if (f.rep === 'week') return 'Every week on ' + DLONG[dow(f.d) - 1];
    if (f.rep === 'wkday') return 'Every weekday';
    var n = Math.max(1, +f.every || 1);
    if (f.unit === 'd') return n === 1 ? 'Every day' : 'Every ' + n + ' days';
    return (n === 1 ? 'Every week' : 'Every ' + n + ' weeks') + ' on ' + dayList(f.days);
  }
  function repPick(f) {
    var wd = DLONG[dow(f.d) - 1], h = '<small class="zc-lbl">Repeat</small><label class="zc-f zc-rep"><select data-zr="rep" aria-label="Repeat">' +
      [['', 'Does not repeat'], ['day', 'Every day'], ['week', 'Every week on ' + wd], ['wkday', 'Every weekday (Monday to Friday)'], ['custom', 'Custom…']]
        .map(function (o) { return '<option value="' + o[0] + '"' + ((f.rep || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>';
    if (!f.rep) return h;
    repDefaults(f);
    if (f.rep === 'custom') {
      h += '<div class="zc-repc"><span>Every</span><input type="number" inputmode="numeric" min="1" max="8" data-zr="every" value="' + E(f.every) + '" aria-label="How often">' +
        '<div class="zc-seg zc-unit"><button class="' + (f.unit === 'w' ? 'on' : '') + '" data-zc="runit:w">' + (+f.every > 1 ? 'weeks' : 'week') + '</button><button class="' + (f.unit === 'd' ? 'on' : '') + '" data-zc="runit:d">' + (+f.every > 1 ? 'days' : 'day') + '</button></div></div>' +
        (f.unit === 'w' ? '<small class="zc-lbl">On</small><div class="zc-wd" role="group" aria-label="Days of the week">' + DLONG.map(function (n, i) { var on = f.days.indexOf(i + 1) >= 0; return '<button class="' + (on ? 'on' : '') + '" data-zc="rday:' + (i + 1) + '" aria-pressed="' + on + '" aria-label="' + n + '">' + n.slice(0, 1) + '</button>'; }).join('') + '</div>' : '');
    }
    var L = repDates(f);
    h += '<small class="zc-lbl">Ends</small><div class="zc-ends">' +
      '<label class="zc-end"><input type="radio" name="zcend" data-zr="end" value="on"' + (f.end === 'on' ? ' checked' : '') + '><span>On</span><input type="date" data-zr="until" min="' + f.d + '" value="' + E(f.until) + '"' + (f.end === 'on' ? '' : ' disabled') + ' aria-label="Last day"></label>' +
      '<label class="zc-end"><input type="radio" name="zcend" data-zr="end" value="after"' + (f.end === 'after' ? ' checked' : '') + '><span>After</span><input type="number" inputmode="numeric" min="1" max="100" data-zr="count" value="' + E(f.count) + '"' + (f.end === 'after' ? '' : ' disabled') + ' aria-label="How many times"><span>times</span></label></div>' +
      '<p class="zc-sub zc-repsum">🔁 ' + E(repText(f)) + (L.length ? ', ' + short(L[0]) + ' to ' + short(L[L.length - 1]) : '') + '. <b>' + plural(L.length, f.kind === 'practice' ? 'practice' : 'date') + '</b> on the schedule.' + (L.length >= 100 ? ' (100 is the most at once.)' : '') + '</p>';
    return h;
  }
  function addLabel(f, k) {
    var n = repDates(f).length, t = evTitle(f, k);
    if (n > 1) return 'Add ' + n + ' ' + (f.kind === 'practice' ? 'practices' : E(t) + ' dates') + (f.time ? ' at ' + clock(f.time) : '');
    return 'Add ' + E(t) + (f.time ? ' at ' + clock(f.time) : '');
  }
  function delRepHTML(e) {
    var all = schedList().filter(function (x) { return x.rg === e.rg; }), after = all.filter(function (x) { return x.d >= e.d; });
    return '<div class="zc-delrep" role="group" aria-label="Delete repeating event"><b>Delete a repeating event</b>' +
      '<button class="zc-btn" data-zc="rdel:one:' + e.id + '">Just this one</button>' +
      (after.length > 1 && after.length < all.length ? '<button class="zc-btn" data-zc="rdel:after:' + e.id + '">' + (after.length === 2 ? 'This one and the next one' : 'This one and the ' + (after.length - 1) + ' after it') + '</button>' : '') +
      '<button class="zc-btn" data-zc="rdel:all:' + e.id + '">All ' + all.length + ' in the series</button>' +
      '<button class="zc-lnk" data-zc="rdel:no:' + e.id + '">Cancel</button></div>';
  }
  /* Dec 19: edit an event that's already on the schedule (what it's called, the day, the time, the place).
     For one from a repeating series the coach picks: just this one, this one and the ones after it, or all of them. */
  function time24(t) {
    var m = String(t || '').match(/^(\d{1,2}):(\d\d)\s*([AP])M$/i); if (!m) return /^\d\d:\d\d$/.test(t || '') ? t : '';
    var h = +m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0); return (h < 10 ? '0' : '') + h + ':' + m[2];
  }
  function editEvHTML(e) {
    var f = CC.edit, all = e.rg ? schedList().filter(function (x) { return x.rg === e.rg; }) : [], after = all.filter(function (x) { return x.d >= e.d; });
    return '<div class="zc-delrep zc-edev" role="group" aria-label="Edit ' + E(e.t) + '"><b>Edit this event</b>' +
      fld('What it\u2019s called', '<input data-zed="t" maxlength="40" value="' + E(f.t) + '">') +
      fld('Day', '<input type="date" data-zed="d" value="' + E(f.d) + '">') +
      fld('Time', '<input type="time" data-zed="time" value="' + E(f.time) + '">') +
      fld('Where', '<input data-zed="at" maxlength="60" list="zc-edpl" value="' + E(f.at) + '"><datalist id="zc-edpl">' + C().places.map(function (p) { return '<option value="' + E(p.n) + '">'; }).join('') + '</datalist>') +
      (all.length > 1 ? '<small class="zc-lbl">This one repeats. Change:</small><div class="zc-seg zc-edsc">' +
        '<button class="' + (f.scope === 'one' ? 'on' : '') + '" data-zc="edscope:one">Just this one</button>' +
        (after.length > 1 && after.length < all.length ? '<button class="' + (f.scope === 'after' ? 'on' : '') + '" data-zc="edscope:after">This and ' + (after.length - 1) + ' after</button>' : '') +
        '<button class="' + (f.scope === 'all' ? 'on' : '') + '" data-zc="edscope:all">All ' + all.length + '</button></div>' : '') +
      '<button class="zc-btn go" data-zc="edsave">Save changes</button><button class="zc-lnk" data-zc="edno">Cancel</button></div>';
  }
  function saveEdit() {
    var f = CC.edit, e0 = f && schedList().filter(function (e) { return e.id === f.id; })[0]; if (!e0) { CC.edit = null; draw(); return; }
    var t = String(f.t || '').trim(); if (!t) { say('Give it a name first'); return; }
    if (!/^\d{4}-\d\d-\d\d$/.test(f.d || '')) { say('Pick a day first'); return; }
    var hit = function (e) { return f.scope === 'one' || !e0.rg ? e.id === e0.id : e.rg === e0.rg && (f.scope === 'all' || e.d >= e0.d); };
    var moved = Math.round((D0(f.d) - D0(e0.d)) / 864e5), tm = f.time ? clock(f.time) : '', at = String(f.at || '').trim(), p = place(at), n = schedList().filter(hit).length;
    CC.edit = null;
    zap(n > 1 ? 'Changed ' + n + ' ' + t + ' dates' : 'Changed ' + t, function () {
      S.sched = schedList().map(function (e) {
        if (!hit(e)) return e;
        var x = Object.assign({}, e, { t: t, time: tm, at: at }); if (moved) { x.d = add(e.d, moved); if (x.rg) x.rs = 'Repeats'; }
        if (p && p.addr) x.addr = p.addr; else if (at !== (e.at || '')) delete x.addr;
        return x;
      });
    });
    if (moved && CC.sh && CC.sh.d === e0.d) say('Moved to ' + short(f.d));
    offer(n > 1 ? 'Changed: ' + n + ' ' + t + ' dates' + (tm ? ' \u00b7 now ' + tm : '') + (at ? ' \u00b7 ' + at : '') : 'Changed: ' + evLine({ t: t, d: moved ? add(e0.d, moved) : e0.d, time: tm, at: at }));
  }
  /* Dec 20: after a schedule change the coach can send families a notification (only if they tap Send) */
  function evLine(e) { var w = D0(e.d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); return e.t + ' \u00b7 ' + w + (e.time ? ' \u00b7 ' + e.time : '') + (e.at ? ' \u00b7 ' + e.at : ''); }
  function offer(text) {
    if (!window.zPush || !text) return;
    var b = document.getElementById('zc-notify'); if (b) b.remove();
    b = document.createElement('div'); b.id = 'zc-notify'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Tell families');
    b.innerHTML = '<b>\uD83D\uDCE3 Let families know?</b><p></p><div><button type="button" class="zc-btn go" data-zn2="send">Send a notification</button><button type="button" class="zc-lnk" data-zn2="no">No thanks</button></div>';
    b.querySelector('p').textContent = text;
    document.body.appendChild(b);
    var t = setTimeout(function () { b.remove(); }, 30000);
    b.addEventListener('click', function (e) {
      var k = e.target.closest('[data-zn2]'); if (!k) return; clearTimeout(t); b.remove();
      if (k.dataset.zn2 !== 'send') return;
      var real = safe(function () { return !!(NET && TOK) && !S.peek; }, false);
      zPush.send('sched', { text: text }); say(real ? 'Sent to families' : 'Practice copy: nothing was sent');
    });
  }
  window.zCalOffer = offer;
  function addEvent() {
    var f = CC.ev, k = KINDS.filter(function (x) { return x[0] === f.kind; })[0] || KINDS[0];
    if (f.kind === 'other' && !f.title.trim()) { say('Say what it is first'); return; }
    var p = place(f.at), dates = repDates(f), rg = dates.length > 1 ? id() : '', rs = rg ? repText(f) : '', have = {}, list = [];
    if (f.rep === 'custom' && f.unit === 'w' && !(f.days || []).length) { say('Pick at least one day'); return; }
    schedList().forEach(function (x) { have[x.d + '|' + x.t + '|' + x.time] = 1; });
    var tm = f.time ? clock(f.time) : '', t = evTitle(f, k);
    dates.forEach(function (d) {
      if (have[d + '|' + t + '|' + tm]) return;   /* already on the schedule */
      var e = { id: id(), d: d, time: tm, t: t, e: k[2], at: f.at || '' };
      if (p && p.addr) e.addr = p.addr; if (rg) { e.rg = rg; e.rs = rs; }
      list.push(e);
    });
    if (!list.length) { say('Those are already on the schedule'); return; }
    S.sched = schedList().concat(list); commit();
    offer(list.length > 1 ? 'New: ' + list.length + ' ' + t + ' dates, ' + short(list[0].d) + ' to ' + short(list[list.length - 1].d) + (tm ? ' \u00b7 ' + tm : '') : 'New: ' + evLine(list[0]));
    say(list.length > 1 ? 'Added ' + list.length + ' ' + (f.kind === 'practice' ? 'practices' : 'dates') + ', ' + short(list[0].d) + ' to ' + short(list[list.length - 1].d) : 'Added ' + t + ' on ' + short(list[0].d));
    CC.ev = { d: f.d, kind: f.kind, title: '', time: f.time, at: f.at, away: f.away };
    refresh();
  }

  function act(k, v) {
    var sh = CC.sh, ed = canEdit(), a2 = v.split(':');
    if (k === 'close') { close(); safe(function () { render(); }); return; }
    if (k === 'back') { var b = CC.back; CC.sh = null; if (b) open(b); else close(); safe(function () { render(); }); return; }
    if (k === 'view') { CC.view = v; if (v === 'month' && CC.wk) CC.m = CC.wk.slice(0, 7); render(); return; }
    if (k === 'mon') { var dm = D0((CC.m || today().slice(0, 7)) + '-01'); dm.setMonth(dm.getMonth() + +v); CC.m = iso(dm).slice(0, 7); render(); return; }
    if (k === 'wk') { CC.wk = +v ? add(CC.wk || mon(today()), +v) : mon(today()); render(); return; }
    if (k === 'wsel') { CC.wk = v; CC.view = 'week'; render(); scrollTo(0, 0); return; }
    if (k === 'day') { CC.wk = mon(v); open({ k: 'day', d: v }); return; }
    if (k === 'dgo') { var nd = add(sh.d, +v); CC.wk = mon(nd); open({ k: 'day', d: nd }); safe(function () { render(); }); return; }
    if (k === 'tab') { CC.tab = v; CC.bx = -1; CC.newp = null; draw(true); return; }
    if (k === 'week') { open({ k: 'week', m: v }); return; }
    if (k === 'wgo') { var nw = add(sh.m, +v); CC.wk = nw; open({ k: 'week', m: nw }); safe(function () { render(); }); return; }
    if (k === 'phases') { open({ k: 'phases' }); return; }
    if (k === 'places') { open({ k: 'places' }); return; }
    if (k === 'hist') { CC.hd = null; open({ k: 'hist' }); return; }
    if (k === 'phase' && v !== 'new') { open({ k: 'phase', id: v }, true); return; }
    if (k === 'undo') { undo(); return; }
    if (k === 'tmore') { CC.more[v] = !CC.more[v]; draw(); return; }
    if (k === 'hmore') { CC.more.hw = 1; draw(); return; }
    if (k === 'pcancel') { CC.newp = null; draw(); return; }
    if (!ed) return;
    /* ----- everything below changes the plan: owner only ----- */
    if (k === 'phase') {
      var t = today(), last = C().phases.map(function (p) { return p.end; }).filter(Boolean).sort().pop(), s0 = last && last >= t ? add(last, 1) : mon(t);
      var np = { id: id(), n: '', start: s0, end: add(s0, 7 * 6 - 1), focus: [], goals: '', col: COLS[C().phases.length % COLS.length] };
      C().phases.push(np); commit(); open({ k: 'phase', id: np.id }, true); return;
    }
    if (k === 'tset') { CC.more[a2[0]] = false; setTime(a2[0], a2.slice(1).join(':')); return; }
    if (k === 'tstep') { var cur = a2[0] === 'pt' ? planTime(sh.d) : CC.ev.time; setTime(a2[0], cur ? shift(cur, +a2[1]) : '18:00'); return; }
    if (k === 'pset') { var pp = C().places.filter(function (x) { return x.id === a2[1]; })[0]; if (pp) setPlace(a2[0], pp.n); return; }
    if (k === 'pnew') { CC.newp = { key: v, n: '', addr: '' }; draw(); var f0 = document.querySelector('#zcsheet [data-zn="n"]'); if (f0) f0.focus(); return; }
    if (k === 'psave') { CC.newp = { key: v, n: v === 'pw' ? planWhere(sh.d) : CC.ev.at, addr: '' }; draw(); return; }
    if (k === 'padd') {
      var q = CC.newp; if (!q || !q.n.trim()) { say('Give the place a name'); return; }
      var ex = place(q.n.trim()); if (ex) { if (q.addr.trim()) ex.addr = q.addr.trim(); } else C().places.push({ id: id(), n: q.n.trim(), addr: q.addr.trim() });
      CC.newp = null; commit(); if (v !== 'list') setPlace(v, q.n.trim()); else refresh(); say('Place saved'); return;
    }
    if (k === 'qdel') { var qn = (C().places.filter(function (x) { return x.id === v; })[0] || {}).n; zap('Deleted ' + (qn || 'place'), function () { C().places = C().places.filter(function (x) { return x.id !== v; }); }); return; }
    if (k === 'wf') { var w = week(sh.m); w.focus = w.focus || []; tog(w.focus, v); tidyWeek(sh.m); commit(); refresh(); return; }
    if (k === 'pf') { var ph = phase(sh.id); ph.focus = ph.focus || []; tog(ph.focus, v); commit(); refresh(); return; }
    if (k === 'pcol') { phase(sh.id).col = v; commit(); refresh(); return; }
    if (k === 'pdel') { var pid = sh.id; CC.sh = null; open({ k: 'phases' }); zap('Deleted the phase', function () { C().phases = C().phases.filter(function (x) { return x.id !== pid; }); }); return; }
    if (k === 'addo') { CC.add = true; draw(); return; }
    if (k === 'addx') { CC.add = false; draw(); return; }
    if (k === 'bx') { CC.bx = CC.bx === +v ? -1 : +v; draw(); return; }
    if (k === 'bq') { var pl = dayPlan(sh.d, true), qq = +v >= 0 ? QUICK[+v] : ['New block', 10]; var nb = { id: id(), min: qq[1], t: qq[0], note: '' }; pl.blocks.push(nb); if (isSt(nb)) { stList(nb); nb.rot = Math.max(1, Math.floor(nb.min / 3)); nb.min = nb.rot * 3; CC.bx = pl.blocks.length - 1; } if (+v < 0) CC.bx = pl.blocks.length - 1; commit(); refresh(); return; }
    if (k === 'bmin') { var bb = dayPlan(sh.d).blocks[+a2[0]]; if (!bb) return; bb.min = Math.max(0, Math.min(240, (+bb.min || 0) + +a2[1])); if (bb.st && bb.st.length) bb.rot = Math.max(1, Math.floor(bb.min / bb.st.length)); commit(); refresh(); return; }
    if (k === 'srot') { var sb = dayPlan(sh.d).blocks[+a2[0]]; if (!sb || !sb.st) return; sb.rot = Math.max(1, Math.min(60, rotOf(sb) + +a2[1])); sb.min = sb.rot * sb.st.length; commit(); refresh(); return; }
    if (k === 'smake') { var mb = dayPlan(sh.d).blocks[+v]; if (!mb) return; stList(mb); if (mb.dr) mb.st[0].drs.push(mb.dr); mb.rot = Math.max(1, Math.floor((+mb.min || 15) / 3)); mb.min = mb.rot * 3; commit(); refresh(); return; }
    if (k === 'sadd') { var ab = dayPlan(sh.d).blocks[+v]; if (!ab) return; var L0 = stList(ab), r0 = rotOf(ab); L0.push({ id: id(), n: 'Station ' + (L0.length + 1), coach: '', note: '', drs: [] }); ab.rot = r0; ab.min = r0 * L0.length; commit(); refresh(); return; }
    if (k === 'sdel') { var db = dayPlan(sh.d).blocks[+a2[0]]; if (!db || !db.st) return; var r1 = rotOf(db), gone = db.st[+a2[1]]; CC.sx = null;
      zap('Removed ' + ((gone && gone.n) || 'station'), function () { db.st.splice(+a2[1], 1); if (!db.st.length) { delete db.st; delete db.rot; } else { db.rot = r1; db.min = r1 * db.st.length; } }); return; }
    if (k === 'sxo') { CC.sx = +v < 0 ? null : { b: +a2[0], s: +a2[1] }; CC.q.st = ''; draw(); if (CC.sx) { var fi = document.querySelector('#zcsheet [data-zs="st"]'); if (fi) fi.focus(); } return; }
    if (k === 'sdrill') { stAdd(v); CC.q.st = ''; return; }
    if (k === 'sdrm' || k === 'sdup') { var rb = dayPlan(sh.d).blocks[+a2[0]], rs = rb && rb.st && rb.st[+a2[1]]; if (!rs) return; var qi = +a2[2];
      if (k === 'sdrm') rs.drs.splice(qi, 1); else if (qi > 0) { var t1 = rs.drs[qi]; rs.drs[qi] = rs.drs[qi - 1]; rs.drs[qi - 1] = t1; } commit(); refresh(); return; }
    if (k === 'bup' || k === 'bdn') {
      var bl = dayPlan(sh.d).blocks, i = +v;
      { var j = k === 'bup' ? i - 1 : i + 1; if (j < 0 || j >= bl.length) return; var x = bl[i]; bl[i] = bl[j]; bl[j] = x; CC.bx = j; }
      tidyDay(sh.d); commit(); refresh(); return;
    }
    if (k === 'pcopy') { var src = C().days[v]; if (!src) return; var cp = JSON.parse(JSON.stringify(src)), own = C().days[sh.d] || {}; cp.blocks.forEach(function (b) { b.id = id(); }); if (own.time) cp.time = own.time; if (own.where) cp.where = own.where; C().days[sh.d] = cp; CC.add = false; commit(); refresh(); say('Copied the ' + short(v) + ' plan'); return; }
    if (k === 'pclear') { CC.add = true; zap('Cleared the practice plan', function () { delete C().days[sh.d]; }); return; }
    if (k === 'tosched') {
      var tt = planTime(sh.d); if (!tt) return; var pz = place(planWhere(sh.d)), ne = { id: id(), d: sh.d, time: clock(tt), t: 'Baseball Practice', e: '⚾', at: planWhere(sh.d) || '' };
      if (pz && pz.addr) ne.addr = pz.addr; S.sched = schedList().concat(ne); commit(); refresh(); say('On the team schedule'); return;
    }
    if (k === 'bdrill') { var xd = DR[v]; if (xd) { dayPlan(sh.d, true).blocks.push({ id: id(), min: xd.t || 10, t: xd.n, dr: xd.id, note: '' }); CC.q.pl = ''; commit(); refresh(); say('Added ' + xd.n); } return; }
    if (k === 'hadd') { if (CC.hw.ids.indexOf(v) < 0) CC.hw.ids.push(v); filmMode(); CC.q.hw = ''; draw(); return; }
    if (k === 'hrm') { CC.hw.ids = CC.hw.ids.filter(function (x) { return x !== v; }); draw(); return; }
    if (k === 'hdue') { CC.hw.due = v; draw(); return; }
    if (k === 'hmode') { CC.hw.mode = v; draw(); return; }
    if (k === 'hwho') { CC.hw.who = v; draw(); return; }
    if (k === 'hsel') { tog(CC.hw.sel, v); draw(); return; }
    if (k === 'hsend') { sendHw(); return; }
    if (k === 'hwx') {
      var g = (hwByDay()[sh.d] || {})[v]; if (!g) return;
      zap('Took back ' + drillName(g.id) + ' from ' + plural(g.who.length, 'player'), function () { takeBack(g.who); }); return;
    }
    if (k === 'bdel') { var bl0 = dayPlan(sh.d).blocks, bn = (bl0[+v] || {}).t; CC.bx = -1; zap('Removed ' + (bn || 'block'), function () { bl0.splice(+v, 1); tidyDay(sh.d); }); return; }
    if (k === 'dayclr') {
      var dd = sh.d, hwd = hwByDay()[dd] || {}, mine = [];
      Object.keys(hwd).forEach(function (k2) { if (hwd[k2].st === dd) mine = mine.concat(hwd[k2].who); });
      zap('Cleared ' + short(dd), function () { delete C().days[dd]; S.sched = schedList().filter(function (e) { return e.d !== dd; }); takeBack(mine); }); return;
    }
    if (k === 'wkclr') {
      var m0 = sh.m; zap('Cleared the week of ' + short(m0), function () { delete C().weeks[m0]; for (var i = 0; i < 7; i++) delete C().days[add(m0, i)]; }); return;
    }
    if (k === 'ekind') { CC.ev.kind = v; CC.ev.title = ''; draw(); return; }
    if (k === 'eaway') { CC.ev.away = v === '1'; draw(); return; }
    if (k === 'eadd') { addEvent(); return; }
    if (k === 'evedit') {
      var ee = schedList().filter(function (e) { return e.id === v; })[0]; CC.delRep = '';
      CC.edit = ee && !(CC.edit && CC.edit.id === v) ? { id: ee.id, t: ee.t || '', d: ee.d, time: time24(ee.time), at: ee.at || '', scope: 'one' } : null; draw(); return;
    }
    if (k === 'edscope' && CC.edit) { CC.edit.scope = v; draw(); return; }
    if (k === 'edno') { CC.edit = null; draw(); return; }
    if (k === 'edsave') { saveEdit(); return; }
    if (k === 'runit') { CC.ev.unit = v; draw(); return; }
    if (k === 'rday') { var dl = CC.ev.days = (CC.ev.days || []).slice(), x = +v, ix = dl.indexOf(x); if (ix >= 0) { if (dl.length > 1) dl.splice(ix, 1); } else dl.push(x); draw(); return; }
    if (k === 'rdel') {
      var how = a2[0], eid = a2[1], e0 = schedList().filter(function (e) { return e.id === eid; })[0]; CC.delRep = '';
      if (how === 'no' || !e0) { draw(); return; }
      var gone = function (e) { return how === 'one' ? e.id === eid : e.rg === e0.rg && (how === 'all' || e.d >= e0.d); }, cnt = schedList().filter(gone).length;
      zap('Deleted ' + (cnt > 1 ? cnt + ' ' + e0.t + ' dates' : e0.t), function () { S.sched = schedList().filter(function (e) { return !gone(e); }); });
      offer(cnt > 1 ? 'Canceled: ' + cnt + ' ' + e0.t + ' dates' + (how === 'after' ? ' from ' + short(e0.d) + ' on' : '') : 'Canceled: ' + evLine(e0)); return;
    }
    if (k === 'evdel' && (schedList().filter(function (e) { return e.id === v; })[0] || {}).rg) { CC.delRep = CC.delRep === v ? '' : v; draw(); return; }
    if (k === 'evdel') { var ev0 = schedList().filter(function (e) { return e.id === v; })[0], en = (ev0 || {}).t; zap('Deleted ' + (en || 'event'), function () { S.sched = schedList().filter(function (e) { return e.id !== v; }); }); if (ev0) offer('Canceled: ' + evLine(ev0)); return; }
    if (k === 'ld') { var hd = CC.hd; tog(hd.days, +v); if (hd.days.length > 2) hd.days.shift(); hd.days.sort(); draw(); return; }
    if (k === 'lq') { CC.hd.quiz = +v; draw(); return; }
    if (k === 'lsave') {
      var H = CC.hd; if (H.days.length !== 2 || !H.trip) return;
      BPH.setPlan({ start: H.start, trip: H.trip, days: H.days, quiz: H.quiz }); commit(); CC.hd = null; close(); render();
      say('Lesson calendar saved'); return;
    }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-zc]'); if (!b || b.disabled) return;
    if (!safe(function () { return isCoach(); }, false)) return;
    e.preventDefault();
    var a = b.dataset.zc.split(':'); act(a[0], a.slice(1).join(':'));
  });
  /* drill links inside the sheet open the drill page on top */
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#zcsheet [data-a^="drill:"]')) close(); }, true);

  /* typing never re-renders; fields save when they lose focus */
  document.addEventListener('input', function (e) {
    var el = e.target; if (!el.closest || !el.closest('#zcsheet')) return;
    if (el.dataset.zn && CC.newp) CC.newp[el.dataset.zn] = el.value;
    if (el.dataset.ze) CC.ev[el.dataset.ze] = el.value;
    if (el.dataset.zed && CC.edit) CC.edit[el.dataset.zed] = el.value;
    if (el.dataset.zh) CC.hw[el.dataset.zh] = el.value;
    if (el.dataset.zs) { CC.q[el.dataset.zs] = el.value; var r = document.querySelector('#zcsheet [data-zsr="' + el.dataset.zs + '"]'); if (r) r.innerHTML = findHits(el.dataset.zs); }
  });
  document.addEventListener('click', function (e) {   /* the time box opens the phone's time wheel (and the picker on a computer) */
    var t = e.target.closest && e.target.closest('.zc-tp'); if (!t) return; var i = t.querySelector('.zc-time'); if (i && i.showPicker && e.target !== i) try { i.showPicker(); } catch (x) {}
  });
  document.addEventListener('change', function (e) {
    var el = e.target, sh = CC.sh; if (!sh || !el.closest || !el.closest('#zcsheet')) return;
    var ds = el.dataset, v = el.value;
    if (ds.zh === 'due') { CC.hw.due = v < CC.hw.d ? CC.hw.d : v; draw(); return; }
    if (ds.zr) {
      var f = CC.ev;
      if (ds.zr === 'rep') { f.rep = v; if (v === 'custom') { f.days = [dow(f.d)]; f.every = 1; f.unit = 'w'; } }
      else if (ds.zr === 'every') f.every = Math.max(1, Math.min(8, parseInt(v, 10) || 1));
      else if (ds.zr === 'count') f.count = Math.max(1, Math.min(100, parseInt(v, 10) || 1));
      else if (ds.zr === 'until') f.until = v && v >= f.d ? v : f.d;
      else if (ds.zr === 'end') f.end = v;
      draw(); return;
    }
    if (ds.ztime) { if (canEdit()) setTime(ds.ztime, v); return; }
    if (ds.tpart) { var box = el.closest('.zc-tp2'), t = box && tpRead(box); if (t && canEdit()) setTime(box.dataset.tkey, t); return; }
    if (ds.zn || ds.zh || ds.zs) return;
    if (ds.ze) { draw(); return; }
    if (ds.zl) { CC.hd[ds.zl] = v; draw(); return; }
    if (!canEdit()) return;
    if (ds.zf === 'hdr') { if (v && CC.hw.ids.indexOf(v) < 0) CC.hw.ids.push(v); filmMode(); draw(); return; }
    if (ds.zf === 'sdr') { if (v) stAdd(v); return; }
    if (ds.zt) { var zt = ds.zt.split(':'), tb = dayPlan(sh.d).blocks[+zt[1]], ts = tb && tb.st && tb.st[+zt[2]]; if (!ts) return; ts[zt[0]] = v.trim() || (zt[0] === 'n' ? 'Station ' + (+zt[2] + 1) : ''); commit(); refresh(); return; }
    if (ds.zf === 'bdr') { var x = DR[v]; if (x) { dayPlan(sh.d, true).blocks.push({ id: id(), min: x.t || 10, t: x.n, dr: x.id, note: '' }); commit(); refresh(); } return; }
    if (ds.zf === 'pto') {
      if (!v || v === sh.d) return; var src = C().days[sh.d]; if (!src) return;
      C().days[v] = JSON.parse(JSON.stringify(src)); C().days[v].blocks.forEach(function (b) { b.id = id(); }); commit(); refresh();
      say('Copied to ' + short(v)); return;
    }
    if (ds.zf) { dayPlan(sh.d, true)[ds.zf] = v.trim(); tidyDay(sh.d); commit(); refresh(); return; }
    if (ds.zb) { var p = ds.zb.split(':'), bl = dayPlan(sh.d).blocks[+p[1]]; if (!bl) return; bl[p[0]] = v.trim(); commit(); refresh(); return; }
    if (ds.zw) { week(sh.m)[ds.zw] = v.trim(); tidyWeek(sh.m); commit(); refresh(); return; }
    if (ds.zq) {
      var q = ds.zq.split(':'), pl = C().places.filter(function (x) { return x.id === q[1]; })[0]; if (!pl) return;
      var old = pl.n; pl[q[0]] = v.trim(); if (q[0] === 'n' && !pl.n) pl.n = old;
      if (q[0] === 'n' && old !== pl.n) Object.keys(C().days).forEach(function (d) { if (C().days[d].where === old) C().days[d].where = pl.n; });
      commit(); refresh(); return;
    }
    if (ds.zp) { var ph = phase(sh.id); ph[ds.zp] = v.trim(); if (ph.start && ph.end && ph.end < ph.start) ph.end = ph.start; commit(); refresh(); return; }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && CC.sh) { close(); safe(function () { render(); }); }
    if (e.key === 'Enter' && e.target.dataset && e.target.dataset.zn && CC.newp) { e.preventDefault(); act('padd', CC.newp.key); }
  });

  /* Directions on the team schedule for any event at a saved place with an address */
  safe(function () {
    var er = evRow; evRow = function (e) {
      var h = er(e), a = e.addr || safe(function () { var q = ((S.cal && S.cal.places) || []).filter(function (x) { return x.n.toLowerCase() === String(e.at || '').toLowerCase(); })[0]; return q && q.addr; });
      return a ? h.replace(/(<span class="dtx">[\s\S]*?)(<\/small><\/span>)/, '$1 · <a class="zc-map" href="' + mapUrl(a) + '" target="_blank" rel="noopener">Directions</a>$2') : h;
    };
  });

  /* ---------- the calendar travels with the team save ---------- */
  safe(function () {
    var td = teamDoc; teamDoc = function () { var d = td(); d.cal = S.cal || null; d.hist = S.hist || null; return d; };
    var tdo = teamDocOf; teamDocOf = function (b) { var d = tdo(b); d.cal = (b && b.cal) || null; d.hist = (b && b.hist) || null; return d; };
    var ap = applyServer; applyServer = function (r) {
      var T = (r && r.team) || {}, x = ap(r);
      try {
        if (S && S.who === 'coach') { S.cal = T.cal || null; S.hist = T.hist || null; if (T.team) netLast = JSON.stringify(teamDocOf(S)); }
        else if (S) { S.hist = T.hist || null; } /* players need the lesson dates, never the coach's calendar */
      } catch (e) {}
      return x;
    };
  });
  /* leaving the Calendar closes any open sheet */
  safe(function () {
    var r0 = render; render = function () { r0(); if (CC.sh && !(isCoach() && view === 'team' && window._ct === 'cal')) close(); };
  });
})();

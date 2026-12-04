/* Coach's View → Homework: who is behind on homework and who is keeping up.
   Reads each player's homework list (player.hw = [{ id, due, on, at, done, ... }]) and sorts the team into
     Behind       – has homework past its due date that isn't done
     Catching up  – nothing overdue now, but finished some late in this range
     Keeping up   – everything done on time
     Nothing due  – no homework due in this range yet
   "By player" shows each player (tap for their overdue / due now / done list); "By homework" shows each
   assignment with who finished it and who hasn't. Nothing here changes any data. */
(function () {
  if (typeof teamHTML !== 'function' || typeof S === 'undefined') return;
  var H = { by: 'player', range: 'week', sort: 'behind', open: '' };
  function safe(f, d) { try { return f(); } catch (e) { return d; } }
  function E(s) { return safe(function () { return esc(String(s == null ? '' : s)); }, ''); }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function shift(day, n) { var d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
  function diff(a, b) { return Math.round((new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 864e5); }
  function weekStart() { var t = today(), d = new Date(t + 'T12:00:00'); return shift(t, -((d.getDay() + 6) % 7)); }
  function from() { return H.range === 'week' ? weekStart() : H.range === '2wk' ? shift(today(), -13) : ''; }
  function nm(h) { var x = safe(function () { return DR[h.id]; }); return (x && x.n) || 'Homework'; }
  function real(h) { return safe(function () { return !!DR[h.id]; }, false) || /^fm_/.test(h.id || ''); }
  function off(p, h) { return safe(function () { return hwOff(p, h); }, false); }
  function players() { return (S.players || []).filter(function (p) { return !p.tmp; }); }
  function pl(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  /* one player's numbers for the chosen range */
  function stats(p) {
    var t = today(), R = from(), L = (p.hw || []).filter(real);
    var over = [], now = [], soon = [], due = [], onTime = [], late = [], early = [];
    L.forEach(function (h) {
      if (!h.done) {
        if (off(p, h)) return;
        if (h.due && h.due < t) over.push(h);
        else if (!h.on || h.on <= t) now.push(h); else soon.push(h);
      }
      if (h.due && h.due >= R && h.due <= t && !(h.due === t && !h.done) && !(!h.done && off(p, h))) {
        due.push(h);
        if (h.done) (h.done <= h.due ? onTime : late).push(h);
      }
      if (h.done && h.due && h.due > t) early.push(h);
    });
    var rate = due.length ? onTime.length / due.length : null, doneR = due.length ? (onTime.length + late.length) / due.length : null;
    var st = over.length ? 'behind' : late.length ? 'catch' : (due.length || early.length) ? 'keep' : 'none';
    var lastDone = L.filter(function (h) { return h.done; }).map(function (h) { return h.done; }).sort().pop() || '';
    var worst = over.reduce(function (m, h) { return Math.max(m, diff(t, h.due)); }, 0);
    return { p: p, over: over, now: now, soon: soon, due: due, onTime: onTime, late: late, early: early, rate: rate, doneR: doneR, st: st, last: lastDone, worst: worst, all: L };
  }
  var LABEL = { behind: ['Behind', 'Homework past due and not done'], catch: ['Catching up', 'Nothing overdue now, but some finished late'], keep: ['Keeping up', 'Everything done on time'], none: ['Nothing due yet', 'No homework due in this range'] };
  var ORDER = { behind: 0, catch: 1, keep: 2, none: 3 };
  function pct(x) { return x == null ? '–' : Math.round(x * 100) + '%'; }
  function when(d) { var n = diff(today(), d); return n === 0 ? 'today' : n === 1 ? 'yesterday' : n > 1 && n < 7 ? n + ' days ago' : safe(function () { return nice(d); }, d); }

  function item(h, kind) {
    var t = today(), s;
    if (kind === 'over') { var n = diff(t, h.due); s = 'was due ' + E(nice(h.due)) + ' · <b class="zh-bad">' + pl(n, 'day') + ' late</b>'; }
    else if (kind === 'now') s = h.due === t ? '<b class="zh-amb">due today</b>' : 'due ' + E(nice(h.due)) + ' · ' + pl(diff(h.due, t), 'day') + ' left';
    else if (kind === 'soon') s = 'starts ' + E(nice(h.on)) + (h.due ? ' · due ' + E(nice(h.due)) : '');
    else {
      var d = h.due ? diff(h.done, h.due) : 0;
      s = 'done ' + E(when(h.done)) + ' · ' + (d > 0 ? '<b class="zh-amb">' + pl(d, 'day') + ' late</b>' : d < 0 ? '<b class="zh-ok">early</b>' : '<b class="zh-ok">on time</b>');
    }
    return '<div class="zw-v"><span class="zh-ic zh-' + kind + '">' + (kind === 'over' ? '!' : kind === 'done' ? '✓' : kind === 'soon' ? '…' : '•') + '</span><span class="zw-vt"><b>' + E(nm(h)) + (h.reps ? ' <small>· ' + E(h.reps) + '</small>' : '') + '</b><small>' + s + '</small></span></div>';
  }
  function grp(title, list, kind) { return list.length ? '<p class="zh-g">' + title + ' <span>' + list.length + '</span></p>' + list.map(function (h) { return item(h, kind); }).join('') : ''; }

  function playerRow(x) {
    var p = x.p, op = H.open === p.id, bits = [];
    if (x.over.length) bits.push('<b class="zh-bad">' + x.over.length + ' overdue</b>');
    if (x.due.length) bits.push(x.onTime.length + '/' + x.due.length + ' on time');
    if (x.late.length) bits.push(x.late.length + ' late');
    if (x.early.length) bits.push(x.early.length + ' early');
    if (x.now.length) bits.push(x.now.length + ' due now');
    if (!bits.length) bits.push('No homework due ' + (H.range === 'all' ? 'yet' : 'in this range'));
    var done = x.all.filter(function (h) { return h.done && (!from() || (h.done >= from())); }).sort(function (a, b) { return a.done < b.done ? 1 : -1; });
    var w = x.doneR == null ? 0 : Math.round(x.doneR * 100), on = x.rate == null ? 0 : Math.round(x.rate * 100);
    return '<div class="zw-p zh-p zh-' + x.st + (op ? ' open' : '') + '"><button class="zw-ph" data-zh="open:' + p.id + '" aria-expanded="' + op + '"><span class="zav" style="--c:' + p.col + '"><b>' + E(p.num) + '</b></span>' +
      '<span class="zw-pm"><b>' + E(p.n) + '</b><small>' + bits.join(' · ') + '</small>' +
      '<span class="zh-bar" title="Done on time ' + on + '%, done at all ' + w + '%"><i class="late" style="width:' + w + '%"></i><i style="width:' + on + '%"></i></span>' +
      '<small class="zh-last">Last finished ' + (x.last ? E(when(x.last)) : 'never') + (x.worst ? ' · oldest overdue ' + pl(x.worst, 'day') + ' late' : '') + '</small></span>' +
      '<span class="zh-pc"><b>' + pct(x.rate) + '</b><small>on time</small></span></button>' +
      (op ? '<div class="zw-list">' + grp('Overdue', x.over.sort(function (a, b) { return a.due < b.due ? -1 : 1; }), 'over') + grp('Due now', x.now, 'now') + grp('Coming up', x.soon, 'soon') +
        grp(H.range === 'all' ? 'Finished' : 'Finished in this range', done.slice(0, 12), 'done') +
        (!x.all.length ? '<p class="zw-none">No homework assigned yet.</p>' : '') +
        '<div class="zh-acts"><button class="ghost sm" data-a="player:' + p.id + '">Open ' + E(p.n) + '\'s page</button><button class="ghost sm" data-a="asgto:' + p.id + '">＋ Assign</button></div></div>' : '') + '</div>';
  }

  /* each assignment (same drill + same due date), who finished it and who hasn't */
  function byHomework(P) {
    var t = today(), R = from(), A = {};
    P.forEach(function (p) {
      (p.hw || []).filter(real).forEach(function (h) {
        if (!h.due) return;
        var inR = h.due >= R || (!h.done && h.due < t);
        if (!inR || (!h.done && off(p, h))) return;
        var k = h.id + '|' + h.due, a = A[k] || (A[k] = { h: h, due: h.due, on: [], late: [], open: [] });
        if (h.done) (h.done <= h.due ? a.on : a.late).push([p, h]); else a.open.push([p, h]);
      });
    });
    var L = Object.keys(A).map(function (k) { return A[k]; }).sort(function (a, b) {
      var ao = a.due < t && a.open.length, bo = b.due < t && b.open.length; if (ao !== bo) return ao ? -1 : 1; return a.due < b.due ? 1 : -1;
    });
    if (!L.length) return '<p class="zw-none">No homework due ' + (H.range === 'all' ? 'yet' : 'in this range') + '.</p>';
    return L.map(function (a) {
      var k = a.h.id + '|' + a.due, op = H.open === k, tot = a.on.length + a.late.length + a.open.length, past = a.due < t;
      var names = function (L2) { return L2.map(function (x) { return '#' + E(x[0].num) + ' ' + E(x[0].n); }).join(', '); };
      return '<div class="zw-p zh-p ' + (past && a.open.length ? 'zh-behind' : a.open.length ? '' : 'zh-keep') + (op ? ' open' : '') + '"><button class="zw-ph" data-zh="open:' + E(k) + '" aria-expanded="' + op + '">' +
        '<span class="zw-pm"><b>' + E(nm(a.h)) + '</b><small>' + (past ? 'was due ' : a.due === t ? 'due today, ' : 'due ') + E(nice(a.due)) + ' · ' + (a.on.length + a.late.length) + ' of ' + tot + ' done' + (a.late.length ? ' (' + a.late.length + ' late)' : '') + '</small>' +
        (a.open.length ? '<small class="' + (past ? 'zh-bad' : 'zh-amb') + '">' + (past ? 'Missing: ' : 'Not yet: ') + names(a.open) + '</small>' : '<small class="zh-ok">Everyone finished</small>') +
        '<span class="zh-bar"><i class="late" style="width:' + ((a.on.length + a.late.length) / tot * 100) + '%"></i><i style="width:' + (a.on.length / tot * 100) + '%"></i></span></span>' +
        '<span class="zh-pc"><b>' + (a.on.length + a.late.length) + '/' + tot + '</b><small>done</small></span></button>' +
        (op ? '<div class="zw-list">' +
          (a.open.length ? '<p class="zh-g">' + (past ? 'Missing' : 'Not done yet') + ' <span>' + a.open.length + '</span></p>' + a.open.map(function (x) { return '<div class="zw-v"><span class="zh-ic zh-' + (past ? 'over' : 'now') + '">' + (past ? '!' : '•') + '</span><span class="zw-vt"><b>#' + E(x[0].num) + ' ' + E(x[0].n) + '</b><small>' + (past ? pl(diff(t, a.due), 'day') + ' late' : 'still has time') + '</small></span><button class="ghost sm" data-a="player:' + x[0].id + '">Open</button></div>'; }).join('') : '') +
          (a.late.length ? '<p class="zh-g">Done late <span>' + a.late.length + '</span></p>' + a.late.map(function (x) { return '<div class="zw-v"><span class="zh-ic zh-now">✓</span><span class="zw-vt"><b>#' + E(x[0].num) + ' ' + E(x[0].n) + '</b><small>done ' + E(when(x[1].done)) + ' · ' + pl(diff(x[1].done, a.due), 'day') + ' late</small></span></div>'; }).join('') : '') +
          (a.on.length ? '<p class="zh-g">Done on time <span>' + a.on.length + '</span></p>' + a.on.map(function (x) { return '<div class="zw-v"><span class="zh-ic zh-done">✓</span><span class="zw-vt"><b>#' + E(x[0].num) + ' ' + E(x[0].n) + '</b><small>done ' + E(when(x[1].done)) + '</small></span></div>'; }).join('') : '') +
          '</div>' : '') + '</div>';
    }).join('');
  }

  window.zHwHTML = function () {
    var P = players(), X = P.map(stats);
    var dueAll = X.reduce(function (a, x) { return a + x.due.length; }, 0), onAll = X.reduce(function (a, x) { return a + x.onTime.length; }, 0);
    var overAll = X.reduce(function (a, x) { return a + x.over.length; }, 0), behind = X.filter(function (x) { return x.st === 'behind'; }).length;
    var seg = function (k, v, t) { return '<button class="' + (H[k] === v ? 'on' : '') + '" data-zh="' + k + ':' + v + '">' + t + '</button>'; };
    var h = '<div class="tiles zcstats"><div><b>' + (dueAll ? Math.round(onAll / dueAll * 100) + '%' : '–') + '</b><small>Done on time</small></div><div><b class="' + (overAll ? 'zh-bad' : '') + '">' + overAll + '</b><small>Overdue now</small></div><div><b>' + behind + '/' + P.length + '</b><small>Players behind</small></div></div>' +
      '<div class="zw-ctl"><div class="zw-seg zh-seg3">' + seg('range', 'week', 'This week') + seg('range', '2wk', 'Last 2 weeks') + seg('range', 'all', 'All season') + '</div><div class="zw-seg">' + seg('by', 'player', 'By player') + seg('by', 'hw', 'By homework') + '</div></div>';
    if (H.by === 'player') {
      var sorts = {
        behind: function (a, b) { return ORDER[a.st] - ORDER[b.st] || b.over.length - a.over.length || b.worst - a.worst || (a.rate == null ? 2 : a.rate) - (b.rate == null ? 2 : b.rate); },
        best: function (a, b) { return (b.rate == null ? -1 : b.rate) - (a.rate == null ? -1 : a.rate) || a.over.length - b.over.length || b.onTime.length - a.onTime.length; },
        name: function (a, b) { return String(a.p.n).localeCompare(String(b.p.n)); }
      };
      X.sort(sorts[H.sort] || sorts.behind);
      var chips = '<div class="fr zsort">' + [['behind', 'Most behind'], ['best', 'Most on time'], ['name', 'A–Z']].map(function (s) { return '<button class="fchip ' + (H.sort === s[0] ? 'on' : '') + '" data-zh="sort:' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>';
      var body;
      if (H.sort === 'behind') {
        body = ['behind', 'catch', 'keep', 'none'].map(function (k) {
          var L = X.filter(function (x) { return x.st === k; }); if (!L.length) return '';
          return '<p class="zh-hd zh-' + k + '"><b>' + LABEL[k][0] + ' <span>' + L.length + '</span></b><small>' + LABEL[k][1] + '</small></p>' + L.map(playerRow).join('');
        }).join('');
      } else body = X.map(playerRow).join('');
      h += zBoard('Homework', 'tap a player', chips + (P.length ? body : '<p class="zw-none">No players yet.</p>'));
    } else h += zBoard('Homework', 'tap one to see who', byHomework(P));
    return h + '<p class="fine zw-fine">On time = finished by its due date. Homework that\'s off for another sport or a practice day doesn\'t count against a player. Homework due today counts once it\'s done or the day is over.</p>';
  };

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-zh]'); if (!b) return;
    var a = b.dataset.zh.split(':'), k = a[0], v = a.slice(1).join(':');
    if (k === 'open') H.open = H.open === v ? '' : v; else { H[k] = v; if (k === 'by') H.open = ''; }
    render();
  });

  var css = document.createElement('style');
  css.textContent =
    '.zh-seg3{grid-template-columns:1fr 1fr 1fr!important}' +
    '.zh-hd{display:flex;flex-direction:column;margin:14px 2px 6px;font-family:Fredoka,sans-serif}.zh-hd:first-of-type{margin-top:6px}' +
    '.zh-hd b{font-weight:700;font-size:16px;color:#fff4dc}.zh-hd b span{display:inline-grid;place-items:center;min-width:22px;height:22px;padding:0 6px;margin-left:4px;border-radius:11px;font-size:13px;background:rgba(255,227,168,.18)}' +
    '.zh-hd small{font-weight:500;font-size:12.5px;color:#d9b98a}' +
    '.zh-hd.zh-behind b span{background:#e8553d;color:#fff}.zh-hd.zh-catch b span{background:#f0a531;color:#3a2008}.zh-hd.zh-keep b span{background:#2fbf6b;color:#06301a}' +
    '.zh-p{border-left:5px solid transparent}.zh-p.zh-behind{border-left-color:#e8553d}.zh-p.zh-catch{border-left-color:#f0a531}.zh-p.zh-keep{border-left-color:#2fbf6b}.zh-p.zh-none{border-left-color:rgba(255,227,168,.25)}' +
    '.zh-bar{position:relative;display:block;height:8px;margin:2px 0;border-radius:4px;background:rgba(255,227,168,.15);overflow:hidden}' +
    '.zh-bar i{position:absolute;left:0;top:0;bottom:0;background:#3DDC84}.zh-bar i.late{background:#f0a531}' +
    '.zh-last{font-size:11.5px!important;opacity:.85}' +
    '.zh-pc{flex:none;display:flex;flex-direction:column;align-items:flex-end;line-height:1.1;font-family:Fredoka,sans-serif}.zh-pc b{font-weight:700;font-size:19px;color:#ffe27a}.zh-pc small{font-size:11px;color:#f3d9ae}' +
    '.zh-bad{color:#ff8f78!important}.zh-amb{color:#ffc25a!important}.zh-ok{color:#7be3a6!important}' +
    '.zh-g{margin:10px 0 2px;font:700 13px Fredoka,sans-serif;color:#ffe27a}.zh-g span{opacity:.7;margin-left:4px}' +
    '.zh-ic{flex:none;display:grid;place-items:center;width:24px;height:24px;border-radius:50%;font:700 13px Fredoka,sans-serif;background:rgba(255,227,168,.15);color:#fff4dc}' +
    '.zh-ic.zh-over{background:#e8553d;color:#fff}.zh-ic.zh-now{background:#f0a531;color:#3a2008}.zh-ic.zh-done{background:#2fbf6b;color:#06301a}' +
    '.zh-acts{display:flex;gap:8px;margin-top:10px}.zh-acts button{flex:1}.zw-v .ghost.sm{flex:none}';
  document.head.appendChild(css);
})();

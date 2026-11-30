/* Bring what the coach made in the test copy (saved on this phone, before the team database was on)
   into the real team: practice plans, week themes, phases, saved places, schedule events, practice days
   and the history-lesson calendar. team-sync.js saved it as localStorage 'dz-test-backup'.
   Shows a card at the top of Coach's View until it's brought over or dismissed. Adds, never deletes. */
(function () {
  function B() { try { return JSON.parse(localStorage.getItem('dz-test-backup') || 'null'); } catch (e) { return null; } }
  function done() { try { return !!localStorage.getItem('dz-test-imported'); } catch (e) { return true; } }
  function counts(b) {
    var c = b.cal || {}, plans = Object.keys(c.days || {}).filter(function (d) { var x = c.days[d]; return x && ((x.blocks || []).length || x.time || x.note); }).length;
    var ev = 0; try { var have = {}; (typeof schedList === 'function' ? schedList() : []).forEach(function (e) { have[e.id] = 1; have[e.d + '|' + e.time + '|' + e.t] = 1; }); (b.sched || []).forEach(function (e) { if (!have[e.id] && !have[e.d + '|' + e.time + '|' + e.t]) ev++; }); } catch (e) {}
    return { plans: plans, weeks: Object.keys(c.weeks || {}).length, phases: (c.phases || []).length, ev: ev, hist: !!(b.hist && b.hist.trip) };
  }
  window.zImportCard = function () {
    try { if (!NET || !isCoach() || S.peek || done()) return ''; } catch (e) { return ''; }
    var b = B(); if (!b) return '';
    var n = counts(b), parts = [];
    if (n.plans) parts.push(n.plans + ' practice plan' + (n.plans === 1 ? '' : 's'));
    if (n.ev) parts.push(n.ev + ' schedule event' + (n.ev === 1 ? '' : 's'));
    if (n.weeks || n.phases) parts.push('week themes and phases');
    if (n.hist) parts.push('your history-lesson dates');
    if (!parts.length) return '';
    return '<section class="zimp"><b>Bring over what you made in the test copy?</b><p>This phone still has ' + parts.join(', ') + ' from the test copy. Add ' + (parts.length > 1 ? 'them' : 'it') + ' to ' + esc(S.team || 'your team') + '? Nothing already on the team gets changed.</p>' +
      '<div><button class="cta" data-a="zimp:go">Bring it over</button><button class="ghost" data-a="zimp:no">Not now</button></div></section>';
  };
  function run() {
    var b = B(); if (!b) return;
    var c = S.cal || (S.cal = {}), src = b.cal || {};
    c.days = c.days || {}; c.weeks = c.weeks || {}; c.phases = c.phases || []; c.places = c.places || [];
    Object.keys(src.days || {}).forEach(function (d) { if (!c.days[d] || !(c.days[d].blocks || []).length) c.days[d] = src.days[d]; });
    Object.keys(src.weeks || {}).forEach(function (w) { if (!c.weeks[w]) c.weeks[w] = src.weeks[w]; });
    var ph = {}; c.phases.forEach(function (x) { ph[x.id] = 1; }); (src.phases || []).forEach(function (x) { if (!ph[x.id]) c.phases.push(x); });
    var pl = {}; c.places.forEach(function (x) { pl[(x.n || '').toLowerCase()] = 1; }); (src.places || []).forEach(function (x) { if (!pl[(x.n || '').toLowerCase()]) c.places.push(x); });
    if (b.sched && b.sched.length) {
      var L = schedList().slice(), have = {}; L.forEach(function (e) { have[e.id] = 1; have[e.d + '|' + e.time + '|' + e.t] = 1; });
      b.sched.forEach(function (e) { if (!have[e.id] && !have[e.d + '|' + e.time + '|' + e.t]) L.push(e); });
      S.sched = L;
    }
    if (b.hist && b.hist.trip && !(S.hist && S.hist.trip)) S.hist = b.hist;
    if (b.tprac && !(S.tprac && ((S.tprac.days || []).length || (S.tprac.dates || []).length))) S.tprac = b.tprac;
    try { localStorage.setItem('dz-test-imported', new Date().toISOString()); } catch (e) {}
    save(); toast('Brought over. It\'s on the team calendar now.'); render();
  }
  window.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-a^="zimp:"]'); if (!t) return;
    e.stopImmediatePropagation();
    if (t.dataset.a === 'zimp:go') run();
    else { try { localStorage.setItem('dz-test-imported', 'skipped'); } catch (x) {} render(); }
  }, true);
  var st = document.createElement('style');
  st.textContent = '.zimp{margin:12px 0;padding:14px;border-radius:16px;background:linear-gradient(180deg,rgba(255,211,90,.22),rgba(40,20,8,.55));box-shadow:inset 0 0 0 2px #ffd35a;color:#fff4dc;font-family:Fredoka,sans-serif}.zimp b{font:700 17px Fredoka,sans-serif;color:#ffe27a}.zimp p{margin:6px 0 10px;font:500 14px Fredoka,sans-serif}.zimp div{display:flex;gap:8px;flex-wrap:wrap}.zimp button{flex:1;min-width:120px}';
  document.head.appendChild(st);
})();

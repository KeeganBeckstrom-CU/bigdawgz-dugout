/* Coach's View → Meetings (parent meetings, coach-only) and Playbook (the Kid Brain Playbook).
   Meetings are saved to the team database with dz_meet_get / dz_meet_save
   (supabase/basepaths-meetings.sql): only active coaches on the team can read or write them.
   Parents see the Playbook on their My Player screen. */
(function () {
  if (typeof teamHTML !== 'function') return;
  var I = '../assets/img/';
  function E(s) { try { return esc(String(s == null ? '' : s)); } catch (e) { return ''; } }

  /* ---------- styles ---------- */
  var css = document.createElement('style');
  css.textContent =
    '.zmt{margin-top:12px;display:flex;flex-direction:column;gap:12px;font-family:Fredoka,sans-serif;color:#fff4dc}' +
    '.zmt h2{margin:0;font:700 22px Fredoka,sans-serif;color:#ffe27a}.zmt h3{margin:0 0 6px;font:700 15px Fredoka,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#ffe27a}' +
    '.zmt p.zmt-s{margin:2px 0 0;font:500 13.5px Fredoka,sans-serif;color:#f3e2c0}' +
    '.zmt-box{padding:12px;border-radius:14px;background:rgba(40,20,8,.5);box-shadow:inset 0 0 0 1.5px rgba(255,227,168,.22)}' +
    '.zmt-roster{display:flex;flex-wrap:wrap;gap:6px}' +
    '.zmt-roster button{padding:7px 11px;border:0;border-radius:999px;background:rgba(40,20,8,.55);box-shadow:inset 0 0 0 1.5px rgba(255,227,168,.25);color:#fff4dc;font:600 14px Fredoka,sans-serif;cursor:pointer}' +
    '.zmt-roster button.on{background:#ffe27a;color:#3a1d06}.zmt-roster button i{font-style:normal;margin-left:4px}' +
    '.zmt-marks{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:6px}' +
    '.zmt-marks div{padding:8px 10px;border-radius:12px;background:rgba(20,10,4,.45)}.zmt-marks small{display:block;font:600 12px Fredoka,sans-serif;color:#f3e2c0}' +
    '.zmt-marks b{font:700 19px Fredoka,sans-serif}.zmt-marks em{font-style:normal;font:600 12px Fredoka,sans-serif;color:#f3e2c0;margin-left:4px}.zmt-marks .top em{color:#3a1d06;background:#ffe27a;border-radius:6px;padding:0 5px}' +
    '.zmt label{display:block;font:600 12.5px Fredoka,sans-serif;color:#f3e2c0;margin:8px 0 3px}' +
    '.zmt input,.zmt textarea{width:100%;box-sizing:border-box;padding:9px 10px;border:0;border-radius:10px;background:rgba(20,10,4,.55);box-shadow:inset 0 0 0 1.5px rgba(255,227,168,.2);color:#fff4dc;font:500 15px Fredoka,sans-serif;resize:vertical}' +
    '.zmt-li{display:grid;grid-template-columns:1fr 34px;gap:6px;margin-bottom:6px}.zmt-li button{border:0;border-radius:10px;background:rgba(20,10,4,.55);color:#fff4dc;font-size:18px;cursor:pointer}' +
    '.zmt-add{border:0;background:none;color:#ffe27a;font:600 14px Fredoka,sans-serif;cursor:pointer;padding:4px 0}' +
    '.zmt-acts{display:flex;gap:8px;flex-wrap:wrap}.zmt-acts button{padding:10px 14px;border:0;border-radius:12px;background:#ffe27a;color:#3a1d06;font:700 15px Fredoka,sans-serif;cursor:pointer}.zmt-acts button.g{background:rgba(40,20,8,.55);color:#fff4dc;box-shadow:inset 0 0 0 1.5px rgba(255,227,168,.25)}' +
    '.zmt-st{font:600 12.5px Fredoka,sans-serif;color:#f3e2c0}' +
    '.zbk{display:flex;align-items:center;gap:12px;width:100%;padding:14px;border:0;border-radius:14px;background:rgba(40,20,8,.55);box-shadow:inset 0 0 0 1.5px rgba(255,227,168,.25);color:#fff4dc;text-align:left;text-decoration:none;font-family:Fredoka,sans-serif;margin-top:12px}' +
    '.zbk img{width:44px;height:44px;object-fit:contain}.zbk b{display:block;font:700 17px Fredoka,sans-serif;color:#ffe27a}.zbk small{font:500 13.5px Fredoka,sans-serif;color:#f3e2c0}.zbk .arr{margin-left:auto;font-size:22px}';
  document.head.appendChild(css);

  /* ---------- Playbook ---------- */
  function bookBtn(sub) {
    return '<a class="zbk" href="../playbook/"><img src="' + I + 'museum-icon.png" alt=""><span><b>The Kid Brain Playbook</b><small>' + sub + '</small></span><span class="arr">›</span></a>';
  }
  window.zBookHTML = function () {
    return bookBtn('How kids 8–13 learn, what keeps them coming back, and the guardrails Basepaths follows. Parents see this too.');
  };
  /* parents: on My Player */
  try {
    if (typeof famHTML === 'function') {
      var _fam = famHTML;
      famHTML = function () { var h = _fam(); return h.indexOf('</main>') > 0 ? h.replace('</main>', bookBtn('How Basepaths is built for your kid: rewards, screen time, sleep and safety.') + '</main>') : h; };
    }
  } catch (e) {}

  /* ---------- Meetings ---------- */
  var EV = [['armBest', 'Arm velo', 'mph', 1, 0], ['pitchBest', 'Pitch velo', 'mph', 1, 0], ['popBest', 'Pop time', 's', 0, 2], ['h1Best', 'Home to 1st', 's', 0, 2], ['stealBest', 'Steal time', 's', 0, 2], ['shuttleBest', 'Shuttle', 's', 0, 2], ['dash60', '60 yd dash', 's', 0, 2]];
  var LISTS = [['comments', "Coach's comments", 'comment'], ['ways', 'Ways to get better', 'step'], ['strengths', 'Strengths', 'strength']];
  var M = { doc: null, cur: null, st: '', busy: false, t: null };
  function net() { try { return !!(NET && TOK); } catch (e) { return false; } }
  function load() {
    if (M.busy || !net()) return; M.busy = true; M.st = 'Loading…';
    rpc('dz_meet_get', { p_tok: TOK }).then(function (d) {
      M.doc = d && typeof d === 'object' ? d : {}; M.doc.players = M.doc.players || {}; M.doc.meetings = M.doc.meetings || {};
      M.st = 'Saved'; M.busy = false; if (window._ct === 'meet') render();
    }, function (e) { M.busy = false; M.st = 'Could not load: ' + (e && e.message || 'error'); if (window._ct === 'meet') render(); });
  }
  function save() {
    clearTimeout(M.t); M.st = 'Saving…'; status();
    M.t = setTimeout(function () {
      rpc('dz_meet_save', { p_tok: TOK, p_doc: M.doc }).then(function () { M.st = 'Saved'; status(); }, function () { M.st = 'Not saved. Check your connection and keep typing to retry.'; status(); });
    }, 800);
  }
  function status() { var s = document.getElementById('zmtSt'); if (s) s.textContent = M.st; }
  function roster() {
    var P = M.doc.players, ids = Object.keys(P);
    /* players on the app's roster who aren't in the meetings yet */
    try { S.players.filter(function (p) { return !p.tmp; }).forEach(function (p) { var f = String(p.n || '').split(' ')[0]; if (f && !ids.some(function (k) { return k.toLowerCase() === f.toLowerCase(); })) { P[f] = { first: f, full: p.n, order: 99 }; ids.push(f); } }); } catch (e) {}
    return ids.sort(function (a, b) { return ((P[a].order == null ? 99 : P[a].order) - (P[b].order == null ? 99 : P[b].order)) || a.localeCompare(b); });
  }
  function ranks(k, hi) {
    var P = M.doc.players, v = Object.keys(P).map(function (id) { return P[id][k]; }).filter(function (x) { return x != null && x !== ''; });
    return function (x) { return x == null || x === '' ? null : 1 + v.filter(function (y) { return hi ? y > x : y < x; }).length; };
  }
  function state(id) { var m = M.doc.meetings[id]; if (!m) return ''; if (m.done) return '✓'; return (m.comments || []).length || (m.strengths || []).length || m.weakness ? '…' : ''; }
  function listHTML(m, L) {
    var a = (m[L[0]] || []).slice(); if (!a.length) a = [''];
    return '<div class="zmt-box"><h3>' + L[1] + '</h3><div data-zml="' + L[0] + '">' + a.map(function (v, i) {
      return '<div class="zmt-li"><textarea rows="1" data-zmi="' + L[0] + ':' + i + '" aria-label="' + L[2] + ' ' + (i + 1) + '">' + E(v) + '</textarea><button type="button" data-zmx="' + L[0] + ':' + i + '" aria-label="Remove">×</button></div>';
    }).join('') + '</div><button type="button" class="zmt-add" data-zmadd="' + L[0] + '">+ Add ' + L[2] + '</button></div>';
  }
  window.zMeetHTML = function () {
    if (!net()) return '<section class="zmt"><div class="zmt-box"><h2>Parent Meetings</h2><p class="zmt-s">Sign in as a coach on the live team to open meeting notes. They\'re saved to the team account, and only coaches can see them.</p></div></section>';
    if (!M.doc) { load(); return '<section class="zmt"><div class="zmt-box"><h2>Parent Meetings</h2><p class="zmt-s">' + E(M.st || 'Loading…') + '</p></div></section>'; }
    var ids = roster(); if (!ids.length) return '<section class="zmt"><div class="zmt-box"><h2>Parent Meetings</h2><p class="zmt-s">No players yet.</p></div></section>';
    if (!M.cur || ids.indexOf(M.cur) < 0) M.cur = ids[0];
    var id = M.cur, p = M.doc.players[id] || {}, m = M.doc.meetings[id] || (M.doc.meetings[id] = { player: id });
    var done = ids.filter(function (k) { return (M.doc.meetings[k] || {}).done; }).length;
    var marks = EV.map(function (e) {
      var v = p[e[0]], r = ranks(e[0], e[3])(v);
      return '<div class="' + (r && r <= 3 ? 'top' : '') + '"><small>' + e[1] + '</small>' + (v == null || v === '' ? '<b>—</b>' : '<b>' + Number(v).toFixed(e[4]) + '</b> ' + e[2] + (r ? '<em>#' + r + '</em>' : '')) + '</div>';
    }).join('');
    var f = function (k, l, multi) { return '<label for="zmf-' + k + '">' + l + '</label>' + (multi ? '<textarea id="zmf-' + k + '" rows="2" data-zmf="' + k + '">' + E(m[k] != null ? m[k] : p[k]) + '</textarea>' : '<input id="zmf-' + k + '" data-zmf="' + k + '" value="' + E(m[k] != null ? m[k] : p[k]) + '">'); };
    return '<section class="zmt">' +
      '<div><h2>Parent Meetings</h2><p class="zmt-s">' + done + ' of ' + ids.length + ' done · coaches only · <span id="zmtSt" class="zmt-st">' + E(M.st) + '</span></p></div>' +
      '<div class="zmt-roster">' + ids.map(function (k) { return '<button type="button" class="' + (k === id ? 'on' : '') + '" data-zmp="' + E(k) + '">' + E(M.doc.players[k].first || k) + (state(k) ? '<i>' + state(k) + '</i>' : '') + '</button>'; }).join('') + '</div>' +
      '<div class="zmt-box"><h2>' + E(p.full || id) + '</h2><p class="zmt-s">' + [p.bats ? 'Bats ' + p.bats : '', p.throws ? 'Throws ' + p.throws : ''].filter(Boolean).join(' · ') + '</p>' +
      '<h3 style="margin-top:10px">Fall showcase</h3><div class="zmt-marks">' + marks + '</div><p class="zmt-s" style="margin-top:6px">Rank on the team next to each mark. Gold = top 3.</p></div>' +
      '<div class="zmt-box"><h3>Positions</h3>' + f('primary', 'Primary') + f('secondary', 'Secondary') + '</div>' +
      listHTML(m, LISTS[0]) +
      '<div class="zmt-box"><h3>Goals</h3>' + f('coachGoal', "Coach's goal", 1) + f('individualGoal', 'Individual goal', 1) + f('teamGoal', 'Team goal', 1) + '</div>' +
      listHTML(m, LISTS[1]) + listHTML(m, LISTS[2]) +
      '<div class="zmt-box"><h3>Weakness</h3>' + f('weakness', 'Weakness', 1) + '</div>' +
      '<div class="zmt-acts"><button type="button" data-zmdone="1">' + (m.done ? '✓ Meeting done' : 'Mark meeting done') + '</button><button type="button" class="g" data-zmcopy="1">Copy summary</button></div>' +
      '</section>';
  };
  function render() { try { window.render(); } catch (e) {} }
  function rerender() { var y = window.scrollY; render(); window.scrollTo(0, y); }
  function curM() { return M.doc.meetings[M.cur] || (M.doc.meetings[M.cur] = { player: M.cur }); }
  document.addEventListener('input', function (e) {
    var t = e.target; if (!M.doc) return;
    if (t.dataset.zmf) { curM()[t.dataset.zmf] = t.value; curM().updatedAt = new Date().toISOString(); save(); }
    else if (t.dataset.zmi) { var a = t.dataset.zmi.split(':'), m = curM(); m[a[0]] = m[a[0]] || []; m[a[0]][+a[1]] = t.value; m[a[0]] = m[a[0]].map(function (x) { return x || ''; }); save(); }
  });
  document.addEventListener('focusout', function (e) {
    var t = e.target; if (!M.doc || !t.dataset || !t.dataset.zmi) return;
    var m = curM(), k = t.dataset.zmi.split(':')[0]; m[k] = (m[k] || []).filter(Boolean);
  });
  document.addEventListener('click', function (e) {
    if (!M.doc) return;
    var b = e.target.closest('[data-zmp],[data-zmadd],[data-zmx],[data-zmdone],[data-zmcopy]'); if (!b) return;
    var m = curM();
    if (b.dataset.zmp) { M.cur = b.dataset.zmp; rerender(); return; }
    if (b.dataset.zmadd) { var k = b.dataset.zmadd; m[k] = (m[k] || []).filter(Boolean); m[k].push(''); rerender(); var L = document.querySelectorAll('[data-zml="' + k + '"] textarea'); if (L.length) L[L.length - 1].focus(); return; }
    if (b.dataset.zmx) { var a = b.dataset.zmx.split(':'); m[a[0]] = (m[a[0]] || []).filter(function (x, i) { return i !== +a[1]; }); save(); rerender(); return; }
    if (b.dataset.zmdone) { m.done = !m.done; save(); rerender(); return; }
    if (b.dataset.zmcopy) {
      var p = M.doc.players[M.cur] || {}, g = function (k) { return m[k] != null ? m[k] : p[k]; }, ls = function (k) { return (m[k] || []).filter(Boolean); };
      var txt = [(p.full || M.cur) + ' · BigDawgz 12U', 'Positions: ' + [g('primary'), g('secondary')].filter(Boolean).join(' / '),
        ls('comments').length ? "Coach's comments:\n- " + ls('comments').join('\n- ') : '',
        g('coachGoal') ? "Coach's goal: " + g('coachGoal') : '', m.individualGoal ? 'Individual goal: ' + m.individualGoal : '', m.teamGoal ? 'Team goal: ' + m.teamGoal : '',
        ls('ways').length ? 'Ways to get better:\n- ' + ls('ways').join('\n- ') : '', ls('strengths').length ? 'Strengths: ' + ls('strengths').join(', ') : '', m.weakness ? 'Weakness: ' + m.weakness : ''].filter(Boolean).join('\n\n');
      try { navigator.clipboard.writeText(txt).then(function () { toast('Summary copied'); }, function () { toast('Could not copy'); }); } catch (x) { toast('Could not copy'); }
    }
  });
})();

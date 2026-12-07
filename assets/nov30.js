/* Team app changes, Nov 30, 2026 (loads last, after app-paint.js):
   1. Bottom bar uses the new names: Bullpen (was Library / Drills), Homework (was Home).
   2. Coach's View: the Program tab is gone.
   3. Coach's View → Money: the Venmo tracker, with "Update from Venmo" (reads a Venmo statement file) and "Add a Venmo payment by hand".
   4. Player view stays on across every page until the coach taps "Back to Coach" (see assets/peek.js). */
(function () {
  if (typeof render !== 'function' || typeof S === 'undefined') return;
  var I = '../assets/img/';
  function safe(f, d) { try { return f(); } catch (e) { return d; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function net() { return safe(function () { return !!NET; }, false); }
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ---------- 1. bottom bar names ---------- */
  var _nav = nav;
  nav = function () {
    var h = _nav.apply(this, arguments);
    h = h.replace(/<small>Library<\/small>/g, '<small>Bullpen</small>').replace(/<small>Drills<\/small>/g, '<small>Bullpen</small>');
    if (!isCoach() && !isParent()) h = h.replace(/(data-a="go:home"[^>]*>)<span>[^<]*<\/span><small>Home<\/small>/, '$1<span><img class="pi" src="' + I + 'chest.png" alt=""></span><small>Homework</small>');
    return h;
  };

  /* ---------- 2. no Program tab ---------- */
  var _r0 = render;
  render = function () {
    if (window._ct === 'program') window._ct = 'players';
    _r0.apply(this, arguments);
  };

  /* ---------- 3. Venmo tracker ---------- */
  var VK = 'bp-venmo';   /* this phone: {seen:{txId:1}, map:{payer:playerId|'x'}, at:'2026-11-30'} */
  function vs() { var v = lsGet(VK, {}); v.seen = v.seen || {}; v.map = v.map || {}; return v; }
  function players() { return (S.players || []).filter(function (p) { return !p.tmp; }); }
  function allPays() {
    var m = safe(function () { return money(); }, { pay: [] }), L = (m.pay || []).map(function (x) { return Object.assign({ kind: 'dues' }, x); });
    safe(function () { (MONEY.fund || []).forEach(function (x) { L.push(Object.assign({ kind: 'fund' }, x)); }); });
    return L;
  }
  /* who each Venmo name belongs to: what was matched before + payments already recorded "From <name>" */
  function payerMap() {
    var M = {}, v = vs();
    allPays().forEach(function (x) { var m = /^From (.+)$/.exec(x.note || ''); if (m && x.player) M[norm(m[1])] = x.player; });
    Object.keys(v.map).forEach(function (k) { M[k] = v.map[k]; });
    return M;
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim(); }
  function guessPlayer(payer, note) {
    var M = payerMap(), k = norm(payer); if (M[k]) return M[k];
    var PL = players(), n = norm(note), last = k.split(' ').pop();
    var full = PL.filter(function (p) { var f = norm(p.n); return f && (' ' + n + ' ').indexOf(' ' + f + ' ') >= 0; });
    if (full.length === 1) return full[0].id;
    var byNote = PL.filter(function (p) { var f = norm(p.n).split(' ')[0]; return f && f.length > 2 && (' ' + n + ' ').indexOf(' ' + f + ' ') >= 0; });
    if (byNote.length === 1) return byNote[0].id;
    var byLast = PL.filter(function (p) { var l = norm(p.n).split(' ').pop(); return l && l.length > 2 && l === last && norm(p.n).split(' ').length > 1; });
    if (byLast.length === 1) return byLast[0].id;
    var fams = safe(function () { return bwFams(); }, []);
    for (var i = 0; i < fams.length; i++) if (fams[i].parents.some(function (u) { return norm(u.name) === k; }) && fams[i].players.length === 1) return fams[i].players[0].id;
    return '';
  }
  function guessKind(note) { return /fund|raffle|cooperstown|donat|sponsor|candy|fundrais|cards? sale|calendar/i.test(note || '') ? 'fund' : 'dues'; }

  /* Venmo statement CSV (venmo.com → Statements → Download CSV) */
  function csvRows(t) {
    var rows = [], row = [], f = '', q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  function parseVenmo(text) {
    var rows = csvRows(text), hi = -1;
    for (var i = 0; i < rows.length; i++) { var low = rows[i].map(function (x) { return x.trim().toLowerCase(); }); if (low.indexOf('from') >= 0 && low.some(function (x) { return /^amount/.test(x); })) { hi = i; break; } }
    if (hi < 0) return null;
    var H = rows[hi].map(function (x) { return x.trim().toLowerCase(); });
    function col(re) { for (var j = 0; j < H.length; j++) if (re.test(H[j])) return j; return -1; }
    var cId = col(/^id$/), cDt = col(/^date/), cTy = col(/^type$/), cSt = col(/^status$/), cNo = col(/^note$/), cFr = col(/^from$/), cTo = col(/^to$/), cAm = col(/^amount \(total\)$/);
    if (cAm < 0) cAm = col(/^amount/);
    var out = [];
    rows.slice(hi + 1).forEach(function (r) {
      if (!r || r.length < H.length - 2) return;
      var amt = String(r[cAm] || '').replace(/[$,\s]/g, ''); if (!/^\+/.test(amt)) return;   /* money coming in only */
      var n = Math.round(parseFloat(amt.replace('+', '')) * 100) / 100; if (!(n > 0)) return;
      var st = cSt >= 0 ? String(r[cSt] || '') : 'Complete'; if (st && !/complete|issued/i.test(st)) return;
      var ty = cTy >= 0 ? String(r[cTy] || '') : ''; if (/transfer|standard|instant/i.test(ty) && !/payment|charge/i.test(ty)) return;
      var d = String(r[cDt] || '').slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { var dt = new Date(r[cDt]); d = isNaN(dt) ? today() : dt.toISOString().slice(0, 10); }
      var from = String(r[cFr] || '').trim(), note = String(r[cNo] || '').trim();
      out.push({ id: String(r[cId] || (from + '|' + d + '|' + n)).replace(/^"+|"+$/g, ''), d: d, from: from, note: note, amt: n });
    });
    return out;
  }
  /* already recorded? (same player, same amount, same day) */
  function dup(x, pid) { return allPays().some(function (p) { return p.player === pid && Math.abs(+p.amt - x.amt) < .005 && p.d === x.d; }); }

  var VT = { list: null, busy: false, mk: 'dues', manOpen: false };
  function trackerCard() {
    var v = vs(), L = allPays().filter(function (x) { return /venmo/i.test(x.method || ''); }), un = safe(function () { return (BW.un || []).length; }, 0);
    var dues = L.filter(function (x) { return x.kind !== 'fund'; }).reduce(function (s, x) { return s + (+x.amt || 0); }, 0), fund = L.filter(function (x) { return x.kind === 'fund'; }).reduce(function (s, x) { return s + (+x.amt || 0); }, 0);
    return '<section class="zvt"><div class="zvth"><span class="zvl">V</span><div><small>Venmo tracker</small><b>@' + E(safe(function () { return VENMO; }, '')) + '</b><small>' + (v.at ? 'Last updated ' + E(nice(v.at)) : 'Not updated from Venmo yet') + '</small></div></div>' +
      '<div class="zvts"><div><b>' + L.length + '</b><small>Venmo payments</small></div><div><b>' + fmtK(dues) + '</b><small>Dues</small></div><div><b>' + fmtK(fund) + '</b><small>Fundraising</small></div>' + (net() ? '<div><b>' + un + '</b><small>Not matched</small></div>' : '') + '</div>' +
      '<button class="cta" data-a="zvup">⟳ Update from Venmo</button>' +
      '<details class="zvman"' + (VT.manOpen ? ' open' : '') + '><summary>＋ Add a Venmo payment by hand</summary><div class="form">' +
        '<label>Player<select id="zvmP"><option value="">Who is it for?</option>' + players().map(function (p) { return '<option value="' + p.id + '">' + E(p.n) + (p.num ? ' · #' + p.num : '') + '</option>'; }).join('') + '</select></label>' +
        '<div class="two"><label>Amount<input id="zvmA" inputmode="decimal" placeholder="150"></label><label>Date<input id="zvmD" type="date" value="' + today() + '"></label></div>' +
        '<div class="seg two"><button class="' + (VT.mk === 'fund' ? '' : 'on') + '" data-a="zvmk:dues">Dues</button><button class="' + (VT.mk === 'fund' ? 'on' : '') + '" data-a="zvmk:fund">Fundraising</button></div>' +
        '<label>Who paid (Venmo name)<input id="zvmF" maxlength="60" placeholder="Jane Smith" autocapitalize="words"></label>' +
        '<label>Note<input id="zvmN" maxlength="80" placeholder="Optional"></label>' +
        '<button class="cta" data-a="zvmadd"' + (VT.busy ? ' disabled' : '') + '>Add payment</button></div></details>' +
      '<p class="pgs">On a computer or phone browser: <a href="https://account.venmo.com/statement" target="_blank" rel="noopener">venmo.com → Statements</a> → pick the months → <b>Download CSV</b>. Then tap Update and choose that file. Only money coming in is read; you check each payment before it\'s added.</p>' +
      (net() && un ? '<button class="ghost" data-a="ct:families">Match ' + un + ' Venmo name' + (un === 1 ? '' : 's') + ' to families ›</button>' : '') + '</section>';
  }
  var _mp = moneyPanel;
  moneyPanel = function () { var h = _mp.apply(this, arguments); return isCoach() && !S.peek ? trackerCard() + h : h; };

  function pickFile() {
    var i = document.createElement('input'); i.type = 'file'; i.accept = '.csv,text/csv,text/comma-separated-values';
    i.onchange = function () {
      var f = i.files && i.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var L = parseVenmo(String(rd.result || ''));
        if (!L) { toast("That isn't a Venmo statement file. Download the CSV from venmo.com → Statements."); return; }
        var v = vs();
        L = L.filter(function (x) { return !v.seen[x.id]; }).map(function (x) {
          var pid = v.map[norm(x.from)] === 'x' ? 'x' : guessPlayer(x.from, x.note);
          return Object.assign(x, { pid: pid, kind: guessKind(x.note), dup: pid && pid !== 'x' && dup(x, pid) });
        }).filter(function (x) { return !x.dup; });
        v.at = today(); lsSet(VK, v);
        VT.list = L; drawReview();
      };
      rd.readAsText(f);
    };
    document.body.appendChild(i); i.click(); setTimeout(function () { i.remove(); }, 60000);
  }
  function drawReview() {
    var L = VT.list || [], PL = players();
    var o = document.getElementById('zvov'); if (!o) { o = document.createElement('div'); o.id = 'zvov'; document.body.appendChild(o); }
    var opts = function (sel) { return '<option value="">Who is this for?</option>' + PL.map(function (p) { return '<option value="' + p.id + '"' + (sel === p.id ? ' selected' : '') + '>' + E(p.n) + (p.num ? ' · #' + p.num : '') + '</option>'; }).join('') + '<option value="x"' + (sel === 'x' ? ' selected' : '') + '>Not team money (skip)</option>'; };
    var n = L.filter(function (x) { return x.pid && x.pid !== 'x'; }).length;
    o.innerHTML = '<div class="sheet zvsh" role="dialog" aria-modal="true" aria-label="New Venmo payments"><button class="x" data-a="zvx" aria-label="Close">✕</button><h2 class="pvh">New Venmo payments</h2>' +
      (L.length ? '<p class="pgs">Check each one. Names you match are remembered for next time.</p>' + L.map(function (x, i) {
        return '<div class="zvr' + (x.pid === 'x' ? ' skip' : '') + '"><div class="zvrh"><b>' + E(x.from) + '</b><span>' + fmt(x.amt) + '</span></div><small>' + E(nice(x.d)) + (x.note ? ' · “' + E(x.note) + '”' : '') + '</small>' +
          '<div class="zvrc"><select data-zv="p:' + i + '" aria-label="Player for ' + E(x.from) + '">' + opts(x.pid) + '</select><div class="seg two"><button class="' + (x.kind === 'dues' ? 'on' : '') + '" data-a="zvk:' + i + ':dues">Dues</button><button class="' + (x.kind === 'fund' ? 'on' : '') + '" data-a="zvk:' + i + ':fund">Fundraising</button></div></div></div>';
      }).join('') + '<button class="cta" data-a="zvsave" ' + (n && !VT.busy ? '' : 'disabled') + '>' + (VT.busy ? 'Adding…' : 'Add ' + n + ' payment' + (n === 1 ? '' : 's')) + '</button>'
        : '<p class="pgs">Nothing new in that file. Every payment in it is already in the tracker.</p><button class="cta" data-a="zvx">Done</button>') + '</div>';
    o.className = 'on'; document.body.classList.add('lock');
  }
  function closeReview() { var o = document.getElementById('zvov'); if (o) { o.className = ''; o.innerHTML = ''; } document.body.classList.remove('lock'); VT.list = null; }
  /* one payment into the team books (Venmo) */
  async function addPay(x) {
    var note = ('From ' + (x.from || 'Venmo') + (x.note ? ' · ' + x.note : '')).slice(0, 120);
    if (net()) await rpc('dz_money_add', { p_tok: TOK, p_player: x.pid, p_kind: x.kind, p_amt: x.amt, p_d: x.d, p_method: 'Venmo', p_note: note });
    else if (x.kind === 'dues') demoApply('dz_admin', { p_action: 'pay_add', p_uid: x.pid, p_val: { amt: x.amt, d: x.d, method: 'Venmo', note: note } });
  }
  function fundUp(n) { if (!n) return; var F = FUND(), o = { raised: Math.round(((+F.raised || 0) + n) * 100) / 100 }; if (typeof bwFundSet === 'function' && net()) bwFundSet(o); else S.fund = Object.assign({}, F, o); }
  async function manualAdd() {
    var g = function (id) { var e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; };
    var pid = g('zvmP'), amt = Math.round(parseFloat(g('zvmA').replace(/[$,\s]/g, '')) * 100) / 100, d = g('zvmD') || today(), from = g('zvmF'), note = g('zvmN'), kind = VT.mk === 'fund' ? 'fund' : 'dues';
    if (!pid) { toast('Pick the player first.'); return; }
    if (!(amt > 0)) { toast('Type the amount.'); return; }
    var x = { pid: pid, amt: amt, d: d, from: from || 'Venmo', note: note, kind: kind };
    if (dup(x, pid) && VT.dupOk !== pid + amt + d) { VT.dupOk = pid + amt + d; toast('There\'s already ' + fmt(amt) + ' on ' + nice(d) + ' for ' + (P(pid) || {}).n + '. Tap Add again to add it anyway.'); return; }
    VT.busy = true; render();
    try {
      await addPay(x); if (kind === 'fund') fundUp(amt);
      if (from) { var v = vs(); v.map[norm(from)] = pid; lsSet(VK, v); }
      save(); VT.dupOk = ''; VT.manOpen = true;
      toast('Added ' + fmt(amt) + (kind === 'fund' ? ' of fundraising' : ' in dues') + ' for ' + (P(pid) || {}).n);
      if (net()) { try { if (typeof netFlush === 'function') await netFlush(); await netPull(false); } catch (e) {} }
    } catch (e) { toast(safe(function () { return nmsg(e); }, "Couldn't add it. Try again.")); }
    VT.busy = false; render();
  }
  async function saveReview() {
    var L = VT.list || [], v = vs(), ok = 0, bad = 0, fundAdd = 0; VT.busy = true; drawReview();
    for (var i = 0; i < L.length; i++) {
      var x = L[i]; if (!x.pid) continue;
      v.map[norm(x.from)] = x.pid;
      if (x.pid === 'x') { v.seen[x.id] = 1; continue; }
      try {
        await addPay(x);
        if (x.kind === 'fund') fundAdd += x.amt;
        v.seen[x.id] = 1; ok++;
      } catch (e) { bad++; }
    }
    lsSet(VK, v);
    fundUp(fundAdd);
    save(); VT.busy = false; closeReview();
    toast(ok ? 'Added ' + ok + ' Venmo payment' + (ok === 1 ? '' : 's') + (bad ? '. ' + bad + " didn't go through, try again." : '') : bad ? "Couldn't add those. Try again." : 'Saved');
    if (net()) { try { if (typeof netFlush === 'function') await netFlush(); await netPull(false); } catch (e) {} }
    render();
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-a]'); if (!t) return;
    var a = t.dataset.a.split(':'), k = a[0];
    if (k === 'zvup') { e.stopImmediatePropagation(); e.preventDefault(); pickFile(); }
    else if (k === 'zvx') { e.stopImmediatePropagation(); closeReview(); }
    else if (k === 'zvk') { e.stopImmediatePropagation(); var x = (VT.list || [])[+a[1]]; if (x) { x.kind = a[2]; drawReview(); } }
    else if (k === 'zvsave') { e.stopImmediatePropagation(); if (!VT.busy) saveReview(); }
    else if (k === 'zvmk') { e.stopImmediatePropagation(); e.preventDefault(); VT.mk = a[1]; t.parentNode.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === t); }); }
    else if (k === 'zvmadd') { e.stopImmediatePropagation(); e.preventDefault(); if (!VT.busy) manualAdd(); }
  }, true);
  document.addEventListener('change', function (e) {
    var s = e.target; if (!s.dataset || !s.dataset.zv) return;
    var i = +s.dataset.zv.split(':')[1], x = (VT.list || [])[i]; if (!x) return;
    x.pid = s.value; if (x.pid && x.pid !== 'x' && dup(x, x.pid)) toast('Looks like that one is already recorded for ' + (P(x.pid) || {}).n + '.');
    drawReview();
  }, true);
  /* ---------- 4. Player view on every page ---------- */
  var SS = window.sessionStorage, ready = !net(), lastAct = '';
  function ssGet(k) { try { return JSON.parse(SS.getItem(k) || 'null'); } catch (e) { return null; } }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-a]'); if (!t) return;
    var a = t.dataset.a;
    if (/^(pv:|peek:)/.test(a) || a === 'pvpar') lastAct = a;
  }, true);
  function keep() {
    try {
      if (S.peek && S.who && S.who !== 'coach') {
        var cur = ssGet('bp-peek') || {};
        SS.setItem('bp-peek', JSON.stringify({ act: lastAct || cur.act || (S.who === 'parent' ? 'pvpar' : 'pv:' + S.who), who: S.who }));
        SS.setItem('bp-peek-doc', JSON.stringify(S));
      } else if (ready && SS.getItem('bp-peek') && (!S.who || S.who === 'coach')) {
        SS.removeItem('bp-peek'); SS.removeItem('bp-peek-doc');
        Object.keys(SS).forEach(function (k) { if (/^bp-peek:/.test(k)) SS.removeItem(k); });
        lastAct = '';
      }
    } catch (e) {}
  }
  var _r1 = render; render = function () { _r1.apply(this, arguments); keep(); };
  var _sv = save; save = function () { var r = _sv.apply(this, arguments); keep(); return r; };
  /* the coach's team just opened (a park link reloads the app): put Player view back on */
  function restore() {
    var pk = ssGet('bp-peek'); ready = true;
    if (!pk || !pk.act || !isCoach()) return;
    lastAct = pk.act;
    var b = document.createElement('button'); b.dataset.a = pk.act; b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove();
    if (!S.peek) { SS.removeItem('bp-peek'); SS.removeItem('bp-peek-doc'); }
  }
  if (net() && typeof bpEnter === 'function') {
    var _be = bpEnter;
    bpEnter = async function () { ready = false; var r = await _be.apply(this, arguments); try { if (!BP.out && ME) restore(); else ready = true; } catch (e) { ready = true; } return r; };
  }

  /* ---------- 5. parents: their own app, never a kids-only screen ---------- */
  /* these screens are built for players; a parent landing on one (Clubhouse, Museum, an old link) goes to My Player */
  var KIDS = { home: 1, me: 1, xp: 1, locker: 1, cards: 1, cguide: 1, team: 1, more: 1, club: 1, chal: 1, trade: 1, duel: 1, game: 1, play: 1, path: 1, reels: 1, osp: 1, arm: 1, assign: 1, plans: 1, newdrill: 1 };
  var _r5 = render;
  render = function () {
    var par = safe(function () { return !!(S && S.who) && isParent(); }, false);
    if (par && KIDS[view]) { view = 'fam'; G = null; sheet = null; }
    /* parents get the clean parent design, not the kids' painted wood */
    document.documentElement.classList.toggle('paint', !par);
    _r5.apply(this, arguments);
    if (par) safe(teamLook);
    else document.body.classList.remove('zteam');
    safe(teamName);
  };
  /* the top bar names the team you're in (it used to say BIGDAWGZ for every team) */
  function teamName() {
    if (!net() || !BP.org || !BP.org.name) return;
    var bd = (BP.brand || {}).preset === 'bigdawgz', full = BP.org.name + (BP.org.age ? ' ' + BP.org.age : '');
    document.querySelectorAll('#app .top .tl').forEach(function (tl) {
      var br = tl.querySelector('.brand'), tm = tl.querySelector('.team'), lg = tl.querySelector('img.lg');
      if (br) br.textContent = BP.org.name.toUpperCase();
      if (tm && !bd && /big\s*dawgz/i.test(tm.textContent)) tm.textContent = full;
      if (lg) lg.alt = BP.org.name + ' logo';
    });
  }
  /* parents: the team's colors through the app, and a team banner (logo + name) on each page header */
  function teamLook() {
    var b = BP.brand || {}, hex = function (v) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : ''; }, bd = b.preset === 'bigdawgz';
    var B = document.body; B.classList.add('zteam');
    /* BigDawgz purple + gold only for BigDawgz; other teams get their own colors, or plain Basepaths blue */
    B.style.setProperty('--tp', bd ? '#6A3BD6' : hex(b.primary) || '#24406E');
    B.style.setProperty('--ta', bd ? '#FFC93D' : hex(b.accent) || '#3D8BFF');
    var ph = document.querySelector('#app .ph'); if (!ph || ph.classList.contains('tband')) return;
    var name = safe(function () { return BP.org ? BP.org.name + (BP.org.age ? ' ' + BP.org.age : '') : S.team; }, '') || 'Your team';
    ph.classList.add('tband');
    var h = ph.querySelector('h1'); if (h) h.insertAdjacentHTML('beforebegin', '<small class="tbteam">' + E(name) + '</small>');
    var kids = [].slice.call(ph.children).filter(function (c) { return !/^(IMG)$/.test(c.tagName); });
    if (!ph.querySelector('.tbtx')) { var w = document.createElement('div'); w.className = 'tbtx'; kids.forEach(function (c) { w.appendChild(c); }); ph.appendChild(w); }
    /* Dec 7, 2026: the team chat (parents + coaches) sits where the big team logo was */
    ph.insertAdjacentHTML('beforeend', '<a class="tbchat" href="../parents-chat/" aria-label="Team chat"><span class="ic">💬</span><b>Team<br>chat</b><i class="dot" hidden></i></a>');
    pchatPeek();
  }

  /* unread messages in the parents chat (checked at most once a minute) */
  var pcAt = 0, pcN = 0;
  function pchatPeek() {
    var dot = function () { var d = document.querySelector('#app .tbchat .dot'); if (d) { d.hidden = !pcN; d.textContent = pcN > 9 ? '9+' : pcN || ''; } };
    dot();
    if (Date.now() - pcAt < 60000) return; pcAt = Date.now();
    safe(function () {
      if (typeof NET === 'undefined' || !NET || !TOK || !isParent()) return;
      var seen = +(localStorage.getItem('bd_pchat_seen') || 0);
      rpc('dz_pchat_get', { p_tok: TOK, p_after: seen }).then(function (r) {
        pcN = (r.msgs || []).filter(function (m) { return !m.mine; }).length; dot();
      }).catch(function () {});
    });
  }

  var st = document.createElement('style');
  st.textContent =
    'body.pv.zteam .tbchat{position:relative;z-index:1;margin-left:auto;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:74px;min-height:64px;padding:8px 10px;border-radius:16px;text-decoration:none;color:#fff;background:rgba(0,0,0,.22);box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--ta) 55%,transparent)}' +
    'body.pv.zteam .tbchat .ic{font-size:22px;line-height:1}body.pv.zteam .tbchat b{font-size:12px;font-weight:700;line-height:1.1;text-align:center}' +
    'body.pv.zteam .tbchat .dot{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:#ff4d4f;color:#fff;font:700 12px/20px system-ui,sans-serif;font-style:normal;text-align:center}body.pv.zteam .tbchat .dot[hidden]{display:none}' +
    /* team look for parents (Dec 1) */
    'body.pv.zteam{--pvbg:color-mix(in srgb,var(--tp) 14%,#07060b);--pvs:color-mix(in srgb,var(--tp) 18%,#100e17);--pvs2:color-mix(in srgb,var(--tp) 26%,#14111d);--pvl:color-mix(in srgb,var(--tp) 38%,#24202e);--pvm:color-mix(in srgb,var(--tp) 22%,#a7a3b4);--pva:var(--ta);background:radial-gradient(120% 40% at 50% -6%,color-mix(in srgb,var(--tp) 45%,transparent),transparent 70%),var(--pvbg)!important;background-attachment:fixed!important}' +
    'body.pv.zteam .top{background:color-mix(in srgb,var(--tp) 16%,rgba(8,7,12,.92))!important;border-bottom-color:var(--pvl)!important}' +
    'body.pv.zteam .ph.tband{position:relative;display:flex!important;align-items:center;gap:14px;margin:12px 16px 4px;padding:16px;border-radius:18px;overflow:hidden;background:linear-gradient(135deg,var(--tp),color-mix(in srgb,var(--tp) 55%,#000));border:1px solid color-mix(in srgb,var(--ta) 45%,transparent);box-shadow:0 10px 28px color-mix(in srgb,var(--tp) 35%,transparent)}' +
    'body.pv.zteam .ph.tband::after{content:"";position:absolute;right:-30px;top:-30px;width:150px;height:150px;border-radius:50%;border:18px solid color-mix(in srgb,var(--ta) 16%,transparent);pointer-events:none}' +
    'body.pv.zteam .tblogo{position:relative;z-index:1;flex:none;width:64px;height:64px;object-fit:contain;filter:drop-shadow(0 4px 10px rgba(0,0,0,.45))}' +
    'body.pv.zteam .tbtx{position:relative;z-index:1;display:flex;flex-direction:column;min-width:0}' +
    'body.pv.zteam .tbteam{font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--ta)}' +
    'body.pv.zteam .tband h1{margin:0;font-size:28px;font-weight:800;letter-spacing:-.02em;line-height:1.05;color:#fff}' +
    'body.pv.zteam .tband p,body.pv.zteam .tband small:not(.tbteam){margin:4px 0 0;color:rgba(255,255,255,.82)!important}' +
    'body.pv.zteam h3.sec{display:flex;align-items:center;justify-content:flex-start!important;gap:8px}body.pv.zteam h3.sec>span{margin-left:auto}body.pv.zteam h3.sec::before{content:"";flex:none;width:4px;height:16px;border-radius:2px;background:var(--ta)}' +
    'body.pv.zteam nav.nav{background:color-mix(in srgb,var(--tp) 22%,rgba(14,12,20,.94))!important;border-color:var(--pvl)!important}' +
    'body.pv.zteam nav.nav button.on{color:var(--ta)!important;background:color-mix(in srgb,var(--ta) 12%,transparent)!important}' +
    'body.pv .navpark,body.pv .parkb,body.pv .phi{display:none!important}body.pv img.pi{width:22px;height:22px;object-fit:contain}' +
    '.zvt{margin:0 0 14px;padding:14px;border-radius:18px;background:linear-gradient(180deg,rgba(0,140,255,.16),rgba(0,90,200,.08));box-shadow:inset 0 0 0 2px rgba(61,149,206,.55)}' +
    '.zvth{display:flex;align-items:center;gap:12px;margin-bottom:10px}.zvth>div{display:flex;flex-direction:column;min-width:0}.zvth small{font-size:12.5px;opacity:.85}.zvth small:first-child{text-transform:uppercase;letter-spacing:.08em;font-weight:700;color:#8FCBF2}.zvth b{font-size:18px}' +
    '.zvl{flex:none;width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:#3D95CE;color:#fff;font:800 26px system-ui,sans-serif}' +
    '.zvts{display:grid;grid-template-columns:repeat(auto-fit,minmax(70px,1fr));gap:8px;margin-bottom:10px}.zvts div{padding:8px 6px;border-radius:12px;background:rgba(0,0,0,.22);text-align:center;display:flex;flex-direction:column}.zvts b{font-size:17px}.zvts small{font-size:11.5px;opacity:.85}' +
    '.zvt .cta{width:100%}.zvt .ghost{width:100%;margin-top:8px}.zvt .pgs a{color:#8FCBF2;font-weight:700}' +
    '#zvov{position:fixed;inset:0;z-index:60;display:none;align-items:flex-end;justify-content:center;background:rgba(10,6,2,.6)}#zvov.on{display:flex}' +
    '#zvov .zvsh{position:relative;width:100%;max-width:560px;max-height:88vh;overflow:auto;border-radius:22px 22px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom))}' +
    '.zvr{padding:10px 12px;margin:8px 0;border-radius:14px;background:rgba(0,0,0,.22)}.zvr.skip{opacity:.55}.zvrh{display:flex;justify-content:space-between;gap:8px}.zvrh span{font-weight:800;color:#7ee08f}.zvr small{display:block;opacity:.85;margin:2px 0 8px;overflow-wrap:anywhere}' +
    '.zvman{margin-top:10px;border-radius:14px;background:rgba(0,0,0,.18);padding:4px 12px}.zvman summary{cursor:pointer;padding:10px 0;font-weight:700;color:#8FCBF2;list-style:none}.zvman summary::-webkit-details-marker{display:none}.zvman .form{margin:0 0 10px;display:grid;gap:8px}.zvman .seg{margin:0}' +
    '.zvrc{display:grid;gap:8px}.zvrc select{width:100%;padding:10px;border-radius:10px;font:inherit}';
  document.head.appendChild(st);
  render();
})();

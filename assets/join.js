/* Joining in one step (Dec 31, 2026). Before: ask to join the team, wait for a coach, pick your player, wait for a coach again.
   Now a parent or family member types whose family they are when they ask to join. The coach sees it in the alert and in
   Team requests, with that player already picked, and one Approve lets them in and connects them (dz_admin approve + link).
   What they typed is kept by dz_join_note / dz_join_notes (supabase/basepaths-chat-joining.sql). Until that's been run the
   coach picks the player by hand; it's still one Approve. Nobody sees the roster before a coach lets them in.
   Loads before push.js, so the note is saved before the coach's alert goes out. */
(function () {
  if (typeof render !== 'function' || typeof rpc !== 'function') return;
  function safe(f, d) { try { var v = f(); return v == null ? d : v; } catch (e) { return d; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function net() { return safe(function () { return !!(NET && TOK); }, false); }
  var N = {}, at = 0, tok = '', team = '', PICK = {}, work = '';
  var FAM = { parent: 1, fan: 1 };
  if (typeof NERR === 'object') NERR.need_player = 'Type your player\u2019s name so the coach knows who you are.';

  /* ---- asking to join ---- */
  var _rpc = rpc;
  rpc = async function (fn, a) {
    if (fn !== 'dz_org_join' || !a || !FAM[a.p_role]) return _rpc.apply(this, arguments);
    var i = document.getElementById('zj-' + a.p_org), kids = i ? i.value.trim() : '';
    if (i && !kids) { setTimeout(function () { i.focus(); }, 50); throw new Error('need_player'); }
    var r = await _rpc.apply(this, arguments);
    if (kids && !(r && r.status === 'active')) try { await _rpc('dz_join_note', { p_tok: a.p_tok, p_org: a.p_org, p_kids: kids }); } catch (e) {}   /* not switched on yet: the coach picks the player */
    return r;
  };
  function askBox() {
    [].forEach.call(document.querySelectorAll('select[id^="bpr-"]'), function (s) {
      var id = s.id.slice(4), w = document.getElementById('zjw-' + id), fam = !!FAM[s.value];
      if (!w && fam) { w = document.createElement('label'); w.id = 'zjw-' + id; w.className = 'zj-ask'; w.innerHTML = 'Your player\u2019s name<input id="zj-' + E(id) + '" maxlength="80" autocapitalize="words" autocomplete="off" placeholder="First and last name">'; (s.closest('label') || s).after(w); }
      if (w) w.hidden = !fam;
    });
  }
  document.addEventListener('change', function (e) { if (e.target && /^bpr-/.test(e.target.id || '')) askBox(); });

  /* ---- the coach's side ---- */
  function load() {
    var t = safe(function () { return TOK; }, ''), o = safe(function () { return BP.org.id; }, '');
    if (t !== tok || o !== team) { tok = t; team = o; N = {}; at = 0; PICK = {}; }
    if (!net() || S.peek || !safe(function () { return isCoach(); }, false) || Date.now() - at < 30000 || !waiting().length) return;
    at = Date.now(); _rpc('dz_join_notes', { p_tok: TOK }).then(function (r) { if (t !== TOK) return; N = r.notes || {}; if (view === 'zreq') render(); safe(function () { zBellRefresh(); }); }, function () { at = Date.now() + 6e5; });
  }
  function note(id) { if (net()) return N[id] || ''; var u = safe(function () { return accts(); }, []).filter(function (x) { return x.id === id; })[0]; return (u && u.kids) || ''; }
  function waiting() { return safe(function () { return accts(); }, []).filter(function (u) { return u.status === 'pending' && FAM[u.role]; }); }
  function roster() { return safe(function () { return S.players; }, []).filter(function (p) { return !p.tmp; }); }
  /* "Mia Reyes and Leo Reyes" -> the players it names. Only a clear match is picked; the coach can change it. */
  function guess(txt) {
    var out = [], R = roster(); String(txt || '').split(/\s*(?:,|&|\+|\/|\band\b)\s*/i).filter(Boolean).forEach(function (n) {
      var p = safe(function () { return zSpotFor(n, R); }, null);
      if (!p) { var h = R.filter(function (x) { return String(x.n).toLowerCase().split(' ')[0] === n.toLowerCase(); }); p = h.length === 1 ? h[0] : null; }
      if (p && out.indexOf(p.id) < 0) out.push(p.id);
    }); return out;
  }
  function picks(u) { return PICK[u.id] || guess(note(u.id)); }
  window.zJoin = { note: note, guess: guess };
  function dress() {
    askBox(); load(); if (safe(function () { return view; }, '') !== 'zreq') return;
    waiting().forEach(function (u) {
      var b = document.querySelector('#app [data-a="xapr:' + u.id + '"], #app [data-zq="ok:' + u.id + '"]'), row = b && b.closest('.sm-req'); if (!row) return;
      var said = note(u.id), P = picks(u), par = u.role === 'parent', f = String(u.name).split(' ')[0];
      row.classList.add('zj');
      row.innerHTML = '<span><b>' + E(u.name) + ' wants to join as a ' + (par ? 'parent' : 'family member') + '</b><small>' + E(u.email || '') + '</small></span>' + (said ? '<span class="zj-l">They said their player is <b>' + E(said) + '</b>.</span>' : '') +
        (par ? '<span class="zj-l">' + (P.length ? 'Approving connects ' + E(f) + ' to:' : 'Tap their player:') + '</span><div class="zj-k">' + roster().filter(function (p) { return !p.sib; }).map(function (p) { return '<button type="button" data-zj="pick:' + E(u.id) + ':' + E(p.id) + '" aria-pressed="' + (P.indexOf(p.id) >= 0) + '">' + E(p.n) + (p.num ? ' #' + E(p.num) : '') + '</button>'; }).join('') + '</div>' : '<span class="zj-l">Family members see the schedule only.</span>') +
        '<div class="zj-b"><button type="button" class="sm-ok" data-zj="ok:' + E(u.id) + '"' + (work ? ' disabled' : '') + '>' + (work === u.id ? 'Approving\u2026' : par && !P.length ? 'Approve without a player' : 'Approve') + '</button><button type="button" class="sm-no" data-a="xrm:' + E(u.id) + '">' + (window._rm === u.id ? 'Tap again' : 'Deny') + '</button></div>';
    });
  }
  async function approve(u) {
    var P = u.role === 'parent' ? picks(u) : [], f = String(u.name).split(' ')[0], names = roster().filter(function (p) { return P.indexOf(p.id) >= 0; }).map(function (p) { return String(p.n).split(' ')[0] === 'Player' ? p.n : String(p.n).split(' ')[0]; }), miss = 0;
    if (S.peek) { toast('This is a preview. Nothing is saved.'); return; }
    if (work) return; work = u.id; render();
    try {
      if (net()) {
        await rpc('dz_admin', { p_tok: TOK, p_action: 'approve', p_uid: u.id });
        for (var i = 0; i < P.length; i++) try { await rpc('dz_admin', { p_tok: TOK, p_action: 'link', p_uid: u.id, p_val: P[i] }); } catch (e) { miss++; }
        await netPull(false);
      } else { demoApply('dz_admin', { p_action: 'approve', p_uid: u.id }); P.forEach(function (k) { demoApply('dz_admin', { p_action: 'link', p_uid: u.id, p_val: k }); }); save(); }
      delete PICK[u.id];
      toast(miss ? f + ' is in, but didn\u2019t get connected to their player. Do that in Roster and logins.' : f + ' is in' + (names.length ? ' and connected to ' + names.join(' and ') : ''));
    } catch (e) { toast(safe(function () { return nmsg(e); }, 'That didn\u2019t work. Try again.')); }
    work = ''; render();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-zj]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation();
    var a = b.dataset.zj.split(':'), u = waiting().filter(function (x) { return String(x.id) === a[1]; })[0]; if (!u) return;
    if (a[0] === 'pick') { var P = picks(u).slice(), i = P.indexOf(a[2]); if (i < 0) P.push(a[2]); else P.splice(i, 1); PICK[u.id] = P; dress(); var n = document.querySelector('[data-zj="' + b.dataset.zj + '"]'); if (n) n.focus({ preventScroll: true }); return; }
    if (a[0] === 'ok') approve(u);
  }, true);
  /* sample data: someone waiting, so the coach can try it */
  if (window.BP_TEST && typeof dAccts === 'function') { var _d = dAccts; dAccts = function () { var A = _d(); if (!S.zjSeed) { S.zjSeed = 1; if (!A.some(function (x) { return x.id === 'm9'; })) A.push({ id: 'm9', name: 'Lee Wong', email: 'lee.w@example.com', role: 'parent', status: 'pending', kids: 'Player 5' }); } return A; }; }
  /* wrap render last, after every other script has: some of them draw their own pages without calling the ones before */
  document.addEventListener('DOMContentLoaded', function () { var _r = render; render = function () { var x = _r.apply(this, arguments); safe(dress); return x; }; safe(dress); });
})();

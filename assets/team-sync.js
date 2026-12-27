/* Team sync: lets the add-on pages (Park, Bullpen, Arcade, Clubhouse, Museum, Locker, Packs, Cards…)
   use the signed-in account's real data when the team database is on.

   How it works
   - The team app (app/) keeps a copy of its data on the phone: localStorage 'dugout12u-v3' (the "mirror")
     plus 'dz-base', the same copy as it was when the app wrote it.
   - The pages read the mirror (assets/profile.js, history-plan.js, …) and write their changes into it.
   - Whatever a page changed (mirror vs base) is sent to the server: the page fetches the account's
     latest saved record, applies just those changes on top (XP adds, new lessons join, etc.), and saves it.
   - When the team app opens again it loads fresh from the server, and picks up anything a page
     couldn't send yet (offline) the same way.

   Players: their own record. Coach: the team's history-lesson calendar (S.hist). Parents: read only. */
(function () {
  try { sessionStorage.setItem('bp-in', '1'); } catch (e) {}   /* this session already went through the app: the park won't send you back */
  /* the live team database (same as app/index.html) */
  var CFG = { url: 'https://xyteghqsegpbywmylmdz.supabase.co', key: 'sb_publishable_pEL9sXmNbJ1fOln4-3qnRA_5gGxcnFV' };
  var TEAM = 'dugout12u-v3', BASE = 'dz-base', WHO = 'dz-mirror-who', STALE = 'dz-stale', TOK = 'dz-token';
  var isApp = /\/app\/(index\.html)?$/.test(location.pathname);
  var LS = window.localStorage, setItem = Storage.prototype.setItem;
  function get(k) { try { return LS.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { setItem.call(LS, k, v); } catch (e) {} }
  function del(k) { try { LS.removeItem(k); } catch (e) {} }
  function J(s) { try { return JSON.parse(s); } catch (e) { return null; } }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }

  /* three-way merge: apply what changed from base -> loc onto dst */
  function merge(dst, base, loc) {
    if (same(loc, base)) return dst === undefined ? loc : dst;
    if (typeof loc === 'number' && typeof dst === 'number') return typeof base === 'number' ? dst + (loc - base) : Math.max(dst, loc);
    if (Array.isArray(loc) && Array.isArray(dst)) {
      var B = Array.isArray(base) ? base : [], out = dst.slice();
      var byId = loc.length && loc.every(function (x) { return isObj(x) && x.id != null; });
      if (byId) {
        loc.forEach(function (x) {
          var b = B.filter(function (y) { return y && y.id === x.id; })[0], i = out.findIndex(function (y) { return y && y.id === x.id; });
          if (i >= 0) out[i] = merge(out[i], b, x); else if (!b) out.push(x);
        });
        return out;
      }
      if (!loc.some(function (x) { return x && typeof x === 'object'; })) return loc; /* a plain list (days, favorites): the new choice wins */
      var seen = {}; B.concat(dst).forEach(function (x) { seen[JSON.stringify(x)] = 1; });
      loc.forEach(function (x) { var k = JSON.stringify(x); if (!seen[k]) { out.push(x); seen[k] = 1; } });
      return out;
    }
    if (isObj(loc) && isObj(dst)) {
      var r = Object.assign({}, dst);
      Object.keys(loc).forEach(function (k) { r[k] = merge(dst[k], isObj(base) ? base[k] : undefined, loc[k]); });
      return r;
    }
    return loc;
  }
  /* Dec 27: a player's record, combined when two devices changed it. dst = what the database has, base = what this
     device last had in common with it, loc = this device now. XP and counts from both sides add up, high scores and
     streaks keep the best, new items from both are kept, and what one side deleted stays deleted.
     items = the player's inbox: XP that both devices picked up from the same note is counted once. */
  function canon(x) { return Array.isArray(x) ? '[' + x.map(canon).join() + ']' : isObj(x) ? '{' + Object.keys(x).sort().filter(function (k) { return x[k] !== undefined; }).map(function (k) { return JSON.stringify(k) + ':' + canon(x[k]); }).join() + '}' : JSON.stringify(x === undefined ? null : x); }
  function eq(a, b) { return a === b || canon(a) === canon(b); }
  function copy(x) { return x === undefined ? x : JSON.parse(JSON.stringify(x)); }
  var COUNT = /^(xp|bank|freePacks|cats|done|act|scr|scrf|gp|earn|xtxp|opened)$/, BEST = /^(streak|best|hs|q)$/, DAY = /^\d{4}-\d\d-\d\d/;
  function m3(dst, base, loc, path) {
    if (eq(loc, base)) return dst;
    if (eq(loc, dst) && !path.some(function (k) { return COUNT.test(k) || k === 'log' || k === 'tri'; }) && (path.length || !isObj(loc))) return dst;
    if (eq(dst, base)) return loc;
    if (loc === undefined || dst === undefined || loc === null || dst === null) return loc === undefined || loc === null ? dst : base === undefined ? loc : dst;
    var top = path[path.length - 1] || '';
    if (typeof loc === 'number' && typeof dst === 'number') {
      if (path.some(function (k) { return BEST.test(k); }) || Math.max(loc, dst) > 1e11) return Math.max(loc, dst);
      if (typeof base === 'number') return dst + (loc - base);
      return path.some(function (k) { return COUNT.test(k); }) ? dst + loc : Math.max(dst, loc);
    }
    if (Array.isArray(loc) && Array.isArray(dst)) return arr(dst, Array.isArray(base) ? base : [], loc, path);
    if (isObj(loc) && isObj(dst)) {
      if (top === 'earn') { if (dst.d !== loc.d) return (dst.d || '') > (loc.d || '') ? dst : loc; if (!base || base.d !== loc.d) base = { d: loc.d }; }   /* today's tally: starts over each day */
      var r = {}, b = isObj(base) ? base : {};
      Object.keys(Object.assign({}, dst, loc)).forEach(function (k) { var v = m3(dst[k], b[k], loc[k], path.concat(k)); if (v !== undefined) r[k] = v; });
      return r;
    }
    if (typeof loc === 'string' && typeof dst === 'string' && DAY.test(loc) && DAY.test(dst)) return loc > dst ? loc : dst;
    return loc;
  }
  function arr(dst, base, loc, path) {
    var all = [dst, base, loc], num = function (A) { return A.length && A.every(function (x) { return typeof x === 'number'; }); };
    if (path[path.length - 1] === 'tri' && num(dst) && num(loc)) return dst.map(function (n, i) { return n + (loc[i] || 0) - (base[i] || 0); });
    var uniq = function (f) { return all.every(function (A) { var s = {}; return A.every(function (x) { var k = isObj(x) && f(x); if (!k || s[k]) return false; return (s[k] = 1); }); }); };
    var kf = [function (x) { return x.aid; }, function (x) { return x.u; }, function (x) { return x.id; }].filter(uniq)[0];
    var key = kf ? function (x) { return String(kf(x)); } : function (x) { return isObj(x) && x.aid ? 'a:' + x.aid : canon(x); };
    var idx = function (A) { var o = {}; A.forEach(function (x) { var k = key(x); (o[k] = o[k] || { n: 0, x: x }).n++; }); return o; }, sum = path[path.length - 1] === 'log';
    var B = idx(base), L = idx(loc), D = idx(dst), left = {}, add = [], used = {};
    /* how many of each line are new here. The drill log adds up (a set on each device is two sets); other lists hold a thing once. */
    loc.forEach(function (x) { var k = key(x); used[k] = (used[k] || 0) + 1; if (used[k] > (B[k] ? B[k].n : 0) && (sum || !D[k])) add.push(x); });
    Object.keys(B).forEach(function (k) { left[k] = B[k].n - (L[k] ? L[k].n : 0); });   /* taken out here */
    var keep = dst.filter(function (x) { var k = key(x); if (left[k] > 0) { left[k]--; return false; } return true; }).map(function (x) { var k = key(x); return L[k] && isObj(x) ? m3(x, B[k] && B[k].x, L[k].x, path.concat('[]')) : x; });
    return add.length && loc[0] === add[0] && loc.length > add.length ? add.concat(keep) : keep.concat(add);
  }
  function merge3(dst, base, loc, items) {
    dst = dst || {}; base = base || {}; var out = copy(m3(copy(dst), copy(base), copy(loc), [])) || {}, both = function (f, a) { return (dst[f] || {})[a] && (loc[f] || {})[a] && !(base[f] || {})[a]; };
    (items || []).forEach(function (it) {
      if (!it || !it.aid) return; var n = 0, x = 0;
      if (it.kind === 'tcx' && both('tcg', it.aid)) n = Math.round(+it.n || 0);
      else if (it.kind === 'coins' && both('got', it.aid)) n = x = Math.max(0, Math.min(5000, +it.n || 0));
      else if (it.kind === 'subfb' && both('got', it.aid)) x = 25;
      if (n) out.bank = (out.bank || 0) - n; if (x) out.xp = (out.xp || 0) - x;
    });
    if (typeof out.bank === 'number') out.bank = Math.max(0, out.bank); if (typeof out.xp === 'number') out.xp = Math.max(0, out.xp);
    if (dst._r === undefined) delete out._r; else out._r = dst._r; if (dst._s) out._s = dst._s; else delete out._s; return out;
  }
  /* Every save also carries a short id (_s, the last 8). If a save went through but the answer got lost, its id is already
     in the database's copy, so the same XP isn't added a second time. */
  function sid(t) { var h = 5381, g = 52711; for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); h = (h * 33 ^ c) >>> 0; g = (g * 31 + c) >>> 0; } return h.toString(36) + g.toString(36); }
  function mark(doc, id) { doc._s = (doc._s || []).filter(function (x) { return x !== id; }).concat(id).slice(-8); return doc; }
  function has(doc, id) { return !!(doc && Array.isArray(doc._s) && doc._s.indexOf(id) >= 0); }
  var SENT = 'dz-sent';
  /* the copy to compare with: what a page last sent, if that did arrive */
  function sentBase(doc, B) { var t = get(SENT); return t && has(doc, sid(t)) ? J(t) || B : B; }
  function meOf(S) { return S && S.players && S.who ? S.players.filter(function (p) { return p.id === S.who; })[0] || null : null; }
  function role(S) { return !S || !S.who ? '' : S.who === 'coach' ? 'coach' : S.who === 'parent' ? 'parent' : 'player'; }

  var TS = window.zTeamSync = { merge: merge, merge3: merge3, copy: copy, eq: eq, mark: mark, has: has, cfg: CFG };
  /* keep what was made in the on-device test copy (no account) before the real team's copy replaces it */
  (function () {
    var raw = get(TEAM); if (!raw || get(WHO) || get('dz-test-backup')) return;
    var T = J(raw); if (!T || !T.players) return;
    var c = T.cal || {}, has = Object.keys(c.days || {}).length || Object.keys(c.weeks || {}).length || (c.phases || []).length || (T.sched && T.sched.length) || (T.hist && !T.hist.sample);
    if (has) put('dz-test-backup', JSON.stringify({ at: new Date().toISOString(), cal: T.cal || null, sched: T.sched || null, hist: T.hist && !T.hist.sample ? T.hist : null, tprac: T.tprac || null }));
  })();


  /* ---- activity log for Coach's View → Activity: what changed between two copies of a player ---- */
  function day(t) { var d = t ? new Date(t) : new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function feedDiff(a, b) {
    if (!a || !b) return [];
    var ev = [], hk = function (h) { return h.aid || (h.id + '|' + (h.at || '')); };
    var was = {}; (a.hw || []).forEach(function (h) { if (h.done) was[hk(h)] = 1; });
    var hwIds = {};
    (b.hw || []).forEach(function (h) { if (h.done && !was[hk(h)]) { ev.push({ k: 'hw', id: h.id, m: h.mode || '' }); hwIds[h.id] = 1; } });
    var cnt = {}; (a.log || []).forEach(function (l) { var k = l.id + '|' + l.d; cnt[k] = (cnt[k] || 0) + 1; });
    (b.log || []).forEach(function (l) { var k = l.id + '|' + l.d; if (cnt[k]) cnt[k]--; else if (l.d === day() && !hwIds[l.id]) ev.push({ k: 'drill', id: l.id }); });
    var ga = a.gp || {}, gb = b.gp || {};
    Object.keys(gb).forEach(function (k) { var n = (gb[k] || 0) - (ga[k] || 0); if (n > 0) ev.push({ k: 'game', id: k, n: n, hi: JSON.stringify((a.hs || {})[k]) !== JSON.stringify((b.hs || {})[k]) ? 1 : 0 }); });
    var la = (a.hist || {}).l || {}, lb = (b.hist || {}).l || {};
    Object.keys(lb).forEach(function (k) { if (!la[k]) ev.push({ k: 'lesson', id: k.replace(/^r:/, '').split(':')[0] }); });
    var qa = (a.hist || {}).q || {}, qb = (b.hist || {}).q || {};
    Object.keys(qb).forEach(function (k) { if (qb[k] !== qa[k]) ev.push({ k: 'quiz', id: k, s: qb[k] }); });
    var sa = a.seen || {}; Object.keys(b.seen || {}).forEach(function (k) { if (!sa[k]) ev.push({ k: 'film', id: k }); });
    var xa = {}; (a.xtra || []).forEach(function (x) { xa[JSON.stringify(x)] = 1; });
    (b.xtra || []).forEach(function (x) { if (!xa[JSON.stringify(x)]) ev.push({ k: 'xtra', n: x.n || x.t || x.id || 'Extra practice' }); });
    var dx = (b.xp || 0) - (a.xp || 0);
    if (!ev.length && dx > 0) ev.push({ k: 'xp' });
    if (!ev.length) return [];
    var t = new Date().toISOString();
    ev.forEach(function (e, i) { e.t = t; e.id0 = e.id; e.id = t + '-' + i; });
    if (dx > 0) ev[0].x = dx;
    return ev;
  }
  /* add what this player just did to their activity log */
  function stamp(p, prev) {
    var ev = feedDiff(prev, p); if (!ev.length) return false;
    p.feed = (p.feed || []).concat(ev).slice(-150); p.at = ev[0].t; return true;
  }
  TS.feedDiff = feedDiff; TS.stamp = stamp;

  async function rpc(fn, args, keep) {
    var r = await fetch(CFG.url + '/rest/v1/rpc/' + fn, { method: 'POST', keepalive: !!keep, headers: { apikey: CFG.key, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
    var t = await r.text(), j = t ? J(t) : null;
    if (!r.ok) throw new Error((j && j.message) || 'error');
    return j;
  }

  /* ================= team app side ================= */
  if (isApp) {
    /* write the mirror (and its base) for the pages */
    TS.mirror = function () {
      if (typeof NET === 'undefined' || !NET) return;
      if (!ME || !S || S.peek || S.who === 'pending') return;
      if (TS.recording && role(S) === 'player' && get(WHO) === ME.id) { var B0 = J(get(BASE)); if (B0) stamp(meOf(S), meOf(B0)); }
      var s = JSON.stringify(S); put(TEAM, s); put(BASE, s); put(WHO, ME.id); var tk = TS.tok && TS.tok(); if (tk) put('dz-mirror-tok', tk); del(STALE);
    };
    /* bring in anything the pages changed but couldn't send yet */
    TS.adopt = function () {
      if (typeof NET === 'undefined' || !NET || !ME || !S) return false;
      if (get(WHO) !== ME.id) return false;
      var L = J(get(TEAM)), B = J(get(BASE)); if (!L || !B || same(L, B)) return false;
      if (role(S) === 'player') { B = sentBase(meOf(S), B); if (same(L, B)) return false; }
      var ch = false, r = role(S);
      if (r === 'player') {
        var me = meOf(S), lp = meOf(L), bp = meOf(B);
        if (me && lp && bp && !same(lp, bp)) {
          var lp2 = JSON.parse(JSON.stringify(lp)); stamp(lp2, bp); var m = merge3(me, bp, lp2); S.players[S.players.indexOf(me)] = m; ch = true;
        }
      } else if (r === 'coach' && !same(L.hist, B.hist)) { S.hist = merge(S.hist || null, B.hist, L.hist); ch = true; }
      return ch;
    };
    TS.forget = function () { del(TEAM); del(BASE); del(WHO); del(STALE); del(SENT); del('dz-mirror-tok'); };
    return;
  }

  /* ================= add-on page side ================= */
  var tok = get(TOK), L0 = J(get(TEAM)), mirWho = get(WHO);
  if (!tok) return;                                     /* nobody signed in to the team database on this phone */

  /* first visit after signing in (or after the swap): build a starter mirror from the server, then reload once */
  if (!L0 || !mirWho) {
    if (sessionStorage.getItem('dz-boot')) return;
    sessionStorage.setItem('dz-boot', '1');
    rpc('dz_sync', { p_tok: tok }).then(function (r) {
      if (!r || !r.user || r.user.status === 'pending') return;
      var u = r.user, T = r.team || {}, S;
      if (u.role === 'player' && r.player) {
        var p = Object.assign({ hw: [], badges: [], fav: [], best: {}, done: {}, cats: {}, log: [], act: {}, hs: {}, gp: {} }, r.doc || {});
        p.id = r.player.id; p.n = r.player.name; p.num = r.player.num || 0; p.pos = r.player.pos || '';
        S = { who: p.id, players: [p], hist: T.hist || null, team: T.team || '' };
      } else if (u.role === 'coach') S = { who: 'coach', players: [], hist: T.hist || null, team: T.team || '' };
      else S = { who: 'parent', players: [], hist: T.hist || null, team: T.team || '' };
      var s = JSON.stringify(S); put(TEAM, s); put(BASE, s); put(WHO, u.id);
      location.reload();
    }).catch(function () {});
    return;
  }

  var mt = get('dz-mirror-tok'); if (mt && mt !== TOK) tok = mt;   /* the account the team app actually had open (a kid's profile on a parent's phone) */
  var R = role(L0); if (R !== 'player' && R !== 'coach') return;
  var timer = 0, busy = false, again = false;

  async function push(keep) {
    var ls = get(TEAM), bs = get(BASE), L = J(ls), B = J(bs); if (!L || !B || ls === bs) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      if (R === 'player') {
        var lp = meOf(L), bp = meOf(B); if (!lp || !bp || same(lp, bp)) { put(BASE, ls); return; } var lp0 = copy(lp); stamp(lp, bp);
        var r = await rpc('dz_sync', { p_tok: tok });
        var bq = meOf(sentBase(r && r.doc, B)) || bp; if (same(lp0, bq)) { put(BASE, ls); put(STALE, '1'); return; }   /* it did arrive last time */
        put(SENT, ls);
        for (var i = 0; i < 5; i++) {   /* somebody else saved in between: take theirs, add ours, try again */
          var doc = merge3(r && r.doc ? r.doc : bq, bq, lp, r && r.inbox); if (doc._r == null) doc._r = 0; mark(doc, sid(ls));
          r = await rpc('dz_sync', { p_tok: tok, p_doc: doc }, keep); if (!r || !r.stale) break;
        }
        if (r && r.stale) throw new Error('busy');
      } else {
        if (same(L.hist, B.hist)) { put(BASE, ls); return; }
        var c = await rpc('dz_sync', { p_tok: tok }), T = (c && c.team) || {};
        T = Object.assign({}, T, { hist: merge(T.hist || null, B.hist, L.hist) });
        await rpc('dz_team_save', { p_tok: tok, p_team: T }, keep);
      }
      put(BASE, ls); put(STALE, '1');   /* the team app reloads fresh next time it's opened */
    } catch (e) {
      if (/signed_out/.test(e.message)) { if (get(TOK) === tok) del(TOK); return; }
      /* offline etc.: the change stays in the mirror and the team app sends it next time */
    } finally { busy = false; if (again) { again = false; later(); } }
  }
  function later() { clearTimeout(timer); timer = setTimeout(push, 1200); }

  /* any page writing the team save schedules a send */
  Storage.prototype.setItem = function (k, v) { setItem.call(this, k, v); if (this === LS && k === TEAM) later(); };
  addEventListener('pagehide', function () { if (get(TEAM) !== get(BASE)) push(true); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && get(TEAM) !== get(BASE)) push(true); });
  TS.push = push;
})();

/* team app: hook the engine (this file loads after it) */
(function () {
  var TS = window.zTeamSync; if (!TS || !TS.mirror || typeof save !== 'function') return;
  TS.tok = function () { return typeof TOK !== 'undefined' ? TOK : null; };   /* the real sign-in. Inside the part above, TOK is only the name it's stored under (that mix-up kept pages from saving until Dec 27) */
  var sv = save; save = function () { try { TS.recording = true; TS.mirror(); } catch (e) {} TS.recording = false; sv.apply(this, arguments); };
  var as = applyServer; applyServer = function (r) { var d = as.apply(this, arguments); try { if (TS.adopt()) d = true; TS.mirror(); } catch (e) {} return d; };
  var no = netOut; netOut = async function () { var x = await no.apply(this, arguments); try { TS.forget(); } catch (e) {} return x; };
  /* a page already saved newer data to the server: never send this (older) copy over it, just reload */
  function stale() { try { return !!localStorage.getItem('dz-stale'); } catch (e) { return false; } }
  var nf = netFlush; netFlush = async function () { if (NET && stale()) { location.reload(); return; } return nf.apply(this, arguments); };
  addEventListener('pageshow', function (e) { if (e.persisted && NET && stale()) location.reload(); });
})();

/* team app (Dec 27): two devices on one player.
   Every saved record has a number (_r) that goes up by one with each save. A device that sends an older number gets the
   newer record back instead of overwriting it; it adds its own changes to that and saves again. */
(function () {
  var TS = window.zTeamSync; if (!TS || !TS.mirror || typeof rpc !== 'function' || typeof applyServer !== 'function') return;
  var base = null, sent = [], raw = rpc, line = Promise.resolve();
  function cur() { try { return NET && ME && ME.role === 'player' && S && !S.peek && S.players && S.players[0] && S.players[0].id === S.who ? S.players[0] : null; } catch (e) { return null; } }
  function fill(p, m) { Object.keys(p).forEach(function (k) { if (!(k in m)) delete p[k]; }); Object.assign(p, m); }
  async function put(a) {
    var r, mixed = false, tok = a.p_tok;
    for (var i = 0; i < 6; i++) {
      var p = cur(); if (!p) return raw('dz_sync', a);
      var id = p.id, snap = TS.copy(p); if (snap._r == null) snap._r = 0; var no = Math.random().toString(36).slice(2, 10); TS.mark(snap, no); sent = sent.concat({ no: no, id: id, doc: snap }).slice(-8);
      r = await raw('dz_sync', { p_tok: tok, p_doc: snap }); p = cur();
      if (!r || !r.player || !p || p.id !== id || r.player.id !== id) return r;
      if (!r.stale) { base = { id: id, doc: TS.copy(r.doc || snap) }; p._r = base.doc._r; p._s = base.doc._s; sent = []; if (mixed) setTimeout(show, 0); return r; }
      var b = base && base.id === id ? base.doc : snap; sent.forEach(function (x) { if (x.id === id && TS.has(r.doc, x.no)) b = x.doc; });
      fill(p, TS.merge3(r.doc, b, p, r.inbox)); p._r = (r.doc || {})._r || 0; base = { id: id, doc: TS.copy(r.doc || {}) }; mixed = true;
    }
    throw new Error('busy');
  }
  function show() { try { if (!sheet && !G && !document.querySelector('input:focus,textarea:focus,select:focus,[role=dialog]')) render(); } catch (e) {} }
  rpc = function (fn, a) {
    if (fn !== 'dz_sync' || !a || !a.p_doc || !cur()) return raw.apply(this, arguments);
    var go = line.then(function () { return put(a); }); line = go.catch(function () {}); return go;   /* one at a time */
  };
  var as = applyServer; applyServer = function (r) {
    var me_ = cur(), srv = r && r.player && r.user && r.user.role === 'player' ? r : null, ch = false;
    if (srv && me_ && me_.id === r.player.id && base && base.id === me_.id) {   /* keep what was tapped while the save was on its way */
      var m = TS.merge3(r.doc, base.doc, me_, r.inbox); ch = !TS.eq(m, r.doc || {}); var full = TS.copy(r.doc || {}); r = Object.assign({}, r, { doc: m });
      base = { id: me_.id, doc: full };
    } else if (srv) base = { id: r.player.id, doc: TS.copy(r.doc || {}) }; else base = null;
    return as.call(this, r) || ch;
  };
})();

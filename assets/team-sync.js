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
  function meOf(S) { return S && S.players && S.who ? S.players.filter(function (p) { return p.id === S.who; })[0] || null : null; }
  function role(S) { return !S || !S.who ? '' : S.who === 'coach' ? 'coach' : S.who === 'parent' ? 'parent' : 'player'; }

  var TS = window.zTeamSync = { merge: merge, cfg: CFG };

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
      var s = JSON.stringify(S); put(TEAM, s); put(BASE, s); put(WHO, ME.id); if (typeof TOK !== 'undefined' && TOK) put('dz-mirror-tok', TOK); del(STALE);
    };
    /* bring in anything the pages changed but couldn't send yet */
    TS.adopt = function () {
      if (typeof NET === 'undefined' || !NET || !ME || !S) return false;
      if (get(WHO) !== ME.id) return false;
      var L = J(get(TEAM)), B = J(get(BASE)); if (!L || !B || same(L, B)) return false;
      var ch = false, r = role(S);
      if (r === 'player') {
        var me = meOf(S), lp = meOf(L), bp = meOf(B);
        if (me && lp && bp && !same(lp, bp)) {
          var m = merge(me, bp, lp); S.players[S.players.indexOf(me)] = m; ch = true;
        }
      } else if (r === 'coach' && !same(L.hist, B.hist)) { S.hist = merge(S.hist || null, B.hist, L.hist); ch = true; }
      return ch;
    };
    TS.forget = function () { del(TEAM); del(BASE); del(WHO); del(STALE); del('dz-mirror-tok'); };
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

  tok = get('dz-mirror-tok') || tok;   /* the account the team app actually had open (a kid's profile on a parent's phone) */
  var R = role(L0); if (R !== 'player' && R !== 'coach') return;
  var timer = 0, busy = false, again = false;

  async function push(keep) {
    var ls = get(TEAM), bs = get(BASE), L = J(ls), B = J(bs); if (!L || !B || ls === bs) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      if (R === 'player') {
        var lp = meOf(L), bp = meOf(B); if (!lp || !bp || same(lp, bp)) { put(BASE, ls); return; }
        var r = await rpc('dz_sync', { p_tok: tok });
        var doc = merge(r && r.doc ? r.doc : bp, bp, lp);
        await rpc('dz_sync', { p_tok: tok, p_doc: doc }, keep);
      } else {
        if (same(L.hist, B.hist)) { put(BASE, ls); return; }
        var c = await rpc('dz_sync', { p_tok: tok }), T = (c && c.team) || {};
        T = Object.assign({}, T, { hist: merge(T.hist || null, B.hist, L.hist) });
        await rpc('dz_team_save', { p_tok: tok, p_team: T }, keep);
      }
      put(BASE, ls); put(STALE, '1');   /* the team app reloads fresh next time it's opened */
    } catch (e) {
      if (/signed_out/.test(e.message)) { del(TOK); return; }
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
  var sv = save; save = function () { sv.apply(this, arguments); try { TS.mirror(); } catch (e) {} };
  var as = applyServer; applyServer = function (r) { var d = as.apply(this, arguments); try { if (TS.adopt()) d = true; TS.mirror(); } catch (e) {} return d; };
  var no = netOut; netOut = async function () { var x = await no.apply(this, arguments); try { TS.forget(); } catch (e) {} return x; };
  /* a page already saved newer data to the server: never send this (older) copy over it, just reload */
  function stale() { try { return !!localStorage.getItem('dz-stale'); } catch (e) { return false; } }
  var nf = netFlush; netFlush = async function () { if (NET && stale()) { location.reload(); return; } return nf.apply(this, arguments); };
  addEventListener('pageshow', function (e) { if (e.persisted && NET && stale()) location.reload(); });
})();

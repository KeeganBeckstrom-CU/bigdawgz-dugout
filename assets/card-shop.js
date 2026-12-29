/* The card game around the team cards (Dec 22, 2026): packs, binder, marketplace, trades.
   - Everything costs XP players earn from homework and drills. There is no real money in it.
   - With real sign-in the database decides everything (supabase/basepaths-team-cards.sql, dz_tc_*): what comes out of
     a pack, who owns a card, who can afford it. With sample data the same rules run on this phone (SIM below).
   - XP moves as an inbox note of kind 'tcx' (like homework), counted once per phone in player.tcg.
   - Players get Packs, Binder, Market and Trades. A coach gets the switches and can take down any listing or offer.
     Parents only see the team's set (team-cards.js).
   Loads after team-cards.js, which calls zCardShop.html(tab) and keeps the pictures. */
(function () {
  if (!window.zTeamCards || !window.zUI) return;
  var K = zTeamCards, U = zUI, E = U.E, COST = 300, HIT = 10;
  /* Dec 26: five packs, and four ways to get one without buying it (first one, homework, five doubles, a coach's gift).
     Same list as dg_tc_pack in the SQL. o = odds for base, insert, rare, case hit; c = colors purple to black. */
  var PK = [
    { k: 'starter', n: 'Starter Pack', cost: 150, q: 2, t: 'A quick pack for less XP.', o: [40, 50, 9, 1] },
    { k: 'team', n: 'Team Pack', cost: 300, q: 4, t: 'Cards from the whole team.', o: [15, 47, 28, 10] },
    { k: 'mate', n: 'Pick a Player Pack', cost: 400, q: 3, t: 'All three cards are the person you pick.', o: [16, 46, 28, 10] },
    { k: 'color', n: 'Color Pack', cost: 500, q: 3, t: 'Every card is colored and numbered.', o: [16, 46, 28, 10], c: [60, 25, 10, 4, 1] },
    { k: 'hit', n: 'Case Hit Pack', cost: 750, q: 4, t: 'One case hit for sure.', o: [0, 0, 0, 0] }
  ], SRC = { '': 1, hw: 1, swap: 1, gift: 1 };
  function pk(k) { return PK.filter(function (x) { return x.k === k; })[0]; }
  function safe(f, d) { try { var v = f(); return v == null ? d : v; } catch (e) { return d; } }
  function $(s, r) { return (r || document).querySelector(s); }
  function passOn() { return !!(window.zPass && zPass.on()); }
  function meP() { return safe(function () { return U.role() === 'player' ? me() : null; }, null); }
  function xp(n) { return Number(n || 0).toLocaleString('en-US') + ' XP'; }
  var RUN = { purple: 299, gold: 50, orange: 25, red: 5, black: 1 }, MULT = { base: 1, purple: 2, gold: 4, orange: 6, red: 12, black: 30 }, WORTH = { C: 10, R: 20, S: 45, L: 120 }, PORD = ['base', 'purple', 'gold', 'orange', 'red', 'black'];
  function worth(c) { var b = K.get(c.id); return b ? WORTH[b.r] * (MULT[c.par] || 1) : 0; }
  function parOf(p) { var x = safe(function () { return PAR[p]; }, null) || ['', 0, 0, '#fff']; return [x[0].replace(/ 1\/1$/, ''), x[3]]; }
  function named(c) { var b = K.get(c.id); return b ? b.dn + ', ' + b.n : 'Card'; }
  function tag(c) { if (!c.par || c.par === 'base') return ''; var p = parOf(c.par); return '<i class="ts-par" style="--pc:' + p[1] + '">' + E(p[0]) + (c.sn ? ' ' + E(c.sn) : '') + '</i>'; }

  /* the last day this player finished all his homework, if it's recent enough to still have a pack waiting */
  function hwDay(p) { return !!(p && p.dayPack && p.dayPack >= safe(function () { return addDays(today(), -7); }, '')); }

  /* ---- what the screens show ---- */
  var ST = null, okey = '', busy = false, at = 0, off = false;
  var V = { f: 'all', who: '', sort: 'new', mf: 'all', sure: '', to: '', give: [], want: [], theirs: null, price: {}, err: '', mate: '', gv: '', try_: 'team' };
  var ERR = { not_enough: 'You don\u2019t have enough XP for that yet. Homework and drills earn it.', packs_off: 'Your coach has packs turned off right now.', market_off: 'Your coach has the market turned off right now.', no_cards: 'No cards are in packs yet. Add yours first.', no_hits: 'No case hits are in packs yet.', pick_who: 'Pick a player first.', need_five: 'You need five doubles.', not_double: 'One of those isn\u2019t a double anymore.', had_it: 'You already opened that one. It\u2019s in your binder.', bad_player: 'No players have joined the team yet.', slow_down: 'That\u2019s a lot of packs for one day. Come back tomorrow.', gone: 'Someone got to that one first.', price_changed: 'The price just changed. Take another look.', own_card: 'That\u2019s your own card.', not_yours: 'That card isn\u2019t in your binder anymore.', not_theirs: 'They don\u2019t have that card anymore.', bad_price: 'Pick a price inside the range.', too_many: 'You can have 12 cards for sale at once. Take one down first.', too_many_trades: 'You have 5 offers waiting. Cancel one first.', cards_moved: 'One of those cards already changed hands, so the trade is off.', offline: 'You\u2019re offline. Try again when you have a signal.', players_only: 'Only players can do that.', not_claimed: 'Your coach needs to match you to the roster first.' };
  function msg(e) { var m = String((e && e.message) || e); return ERR[m] || 'Something went wrong. Try again.'; }
  function draw() { K.draw(); }
  function load(force) {
    var o = K.okey() + ':' + safe(function () { return meP().id; }, U.role()); if (o !== okey) { okey = o; ST = null; at = 0; off = false; }
    if (busy || off || (!force && ST && Date.now() - at < 45000)) return Promise.resolve(); busy = true; at = Date.now();
    return (K.net() && U.role() === 'player' && typeof netFlush === 'function' ? netFlush() : Promise.resolve()).then(function () { return api('state'); }).then(function (r) { if (!K.live() || !S.peek || !meP()) return r; var p = meP(); return api('cards', { p_player: p.id }).then(function (c) { return Object.assign(r, { me: p.id, own: c.own || [], bank: p.bank || 0, since: 0, free: false }); }, function () { return Object.assign(r, { me: p.id, own: [], bank: p.bank || 0, since: 0, free: true }); }); }).then(function (r) { var w0 = waiting().length; ST = r; V.err = ''; busy = false; draw(); if (waiting().length !== w0 && !sh && safe(function () { return view; }, '') === 'home' && U.role() === 'player') safe(function () { render(); }); known((r.own || []).concat(r.sale)); }, function (e) {
      busy = false; if (/dz_tc_state|PGRST202|schema cache|Could not find/i.test(String(e && e.message))) off = true; else V.err = msg(e); draw(); });
  }

  /* ---- XP: counted once, however many times the phone hears about it ---- */
  function pay(p, it) {
    if (!p || !it || !it.aid) return false; p.tcg = p.tcg || {}; if (p.tcg[it.aid]) return false; p.tcg[it.aid] = safe(function () { return today(); }, '1'); var n = Math.max(-100000, Math.min(100000, Math.round(+it.n || 0)));
    if (!p.tmp) p.bank = Math.max(0, (p.bank || 0) + n); if (it.t) (p.shouts = p.shouts || []).push({ t: '\uD83C\uDCCF ' + it.t + (n > 0 ? ' \u00b7 +' + n + ' XP' : ''), at: it.at || safe(function () { return today(); }, ''), aid: it.aid }); return true;
  }
  if (typeof mergeInbox === 'function') { var _mi = mergeInbox; mergeInbox = function (p, items) {
    var ch = false, live = {}; safe(function () { econ(p); }); (items || []).forEach(function (it) { if (!it) return; live[it.aid] = 1; if (it.kind === 'tcx' && pay(p, it)) ch = true; });
    if (p.tcg) { var old = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10); Object.keys(p.tcg).forEach(function (k) { if (!live[k] && p.tcg[k] < old) delete p.tcg[k]; }); }
    return _mi(p, items) || ch; }; }

  /* ---- the rules, for sample data ---- */
  function err(k) { throw new Error(k); }
  var uid = function () { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }, any = function (L) { return L[Math.floor(Math.random() * L.length)]; };
  var SIM = {
    s: function () { var s = S.tcs = S.tcs || { own: {}, sale: [], log: [], offers: [], opens: {} }, ok = function (c) { return !!K.get(c.id); }; Object.keys(s.own).forEach(function (k) { for (var i = s.own[k].length - 1; i >= 0; i--) if (!ok(s.own[k][i])) s.own[k].splice(i, 1); });   /* in place: callers hold these lists */ var all = {}; Object.keys(s.own).forEach(function (k) { s.own[k].forEach(function (c) { all[c.u] = k; }); }); s.sale = s.sale.filter(function (x) { return all[x.u] === x.by; }); return s; },
    nm: function (id) { var p = (S.players || []).filter(function (x) { return x.id === id; })[0]; return p ? p.n : 'A teammate'; },
    mine: function (id) { var s = this.s(); return s.own[id] = s.own[id] || []; },
    card: function (kind, seen, o) { o = o || {}; var P = K.pool(o.who), L = P.filter(function (c) { return c.r === kind && !seen[c.id]; }); if (!L.length) L = P.filter(function (c) { return !seen[c.id]; }); if (!L.length) L = P; var c = any(L), r = Math.random() * 100, par = o.color ? (r < 60 ? 'purple' : r < 85 ? 'gold' : r < 95 ? 'orange' : r < 99 ? 'red' : 'black') : r < 78 ? 'base' : r < 90 ? 'purple' : r < 96 ? 'gold' : r < 98.5 ? 'orange' : r < 99.7 ? 'red' : 'black', sn = ''; seen[c.id] = 1;
      if (par !== 'base') { var used = {}, s = this.s(), free = []; Object.keys(s.own).forEach(function (k) { s.own[k].forEach(function (x) { if (x.id === c.id && x.par === par) used[x.sn] = 1; }); }); for (var i = 1; i <= RUN[par]; i++) if (!used[i + '/' + RUN[par]]) free.push(i); if (free.length) sn = any(free) + '/' + RUN[par]; else par = 'base'; }
      return { u: uid(), id: c.id, par: par, sn: sn, at: today() }; },
    demo: function () { /* sample teammates own a few cards, sell some and offer a trade, so every screen has something in it */
      var s = this.s(), me_ = meP(), self = this; if (s.demo || !me_ || K.pool().length < 26) return; s.demo = 1; var L = (S.players || []).filter(function (p) { return p.id !== me_.id && !p.tmp && !/^(preview|coach-play)$/.test(p.id); }).slice(0, 4);
      L.forEach(function (p, i) { var seen = {}, m = self.mine(p.id); ['R', 'S', 'R', 'C', 'L', 'S'].forEach(function (k) { m.push(self.card(k, seen)); }); m.slice(0, 2).forEach(function (c, j) { s.sale.push({ u: c.u, by: p.id, price: worth(c) * (3 + i + j), on: Date.now() - i * 36e5 }); }); }); },
    ask: function () { var s = this.s(), me_ = meP(); if (s.asked || !me_ || !s.demo) return; var m = this.mine(me_.id), o = Object.keys(s.own).filter(function (k) { return k !== me_.id && s.own[k].length > 3; })[0]; if (!o || !m.length) return; s.asked = 1; s.offers.unshift({ id: uid(), from: o, to: me_.id, give: [s.own[o][3].u], want: [m[0].u], status: 'open', at: Date.now() }); },
    state: function () { var p = meP(), s, self = this; if (p) { safe(function () { econ(p); }); this.demo(); } s = this.s(); var find = function (u) { for (var k in s.own) for (var i = 0; i < s.own[k].length; i++) if (s.own[k][i].u === u) return s.own[k][i]; }, t = K.tc();
      var out = { me: p && p.id, pub: !!t.pub, mkt: (!!t.pub || passOn()) && t.mkt !== false, sp: passOn() && self.spTeam ? self.spTeam() : null, sale: s.sale.map(function (x) { return Object.assign({}, find(x.u), { price: x.price, by: x.by, bn: self.nm(x.by), on: x.on }); }).sort(function (a, b) { return b.on - a.on; }), log: s.log.slice(0, 60),
        offers: s.offers.filter(function (o) { return !p || o.from === p.id || o.to === p.id; }).map(function (o) { return { id: o.id, from: o.from, to: o.to, fn: self.nm(o.from), tn: self.nm(o.to), status: o.status, at: o.at, give: o.give.map(find).filter(Boolean), want: o.want.map(find).filter(Boolean) }; }),
        team: K.roster().map(function (x) { return { id: x.id, n: x.n, num: x.num, c: (s.own[x.id] || []).length }; }) };
      if (p) { var op = s.opens[p.id] || { n: 0, since: 0 }; out.bank = p.bank || 0; out.since = op.since; out.free = !op.f; out.hw = hwDay(p) && !(op.hw || {})[p.dayPack] ? p.dayPack : null; out.gifts = (s.gifts || {})[p.id] || []; out.own = this.mine(p.id).slice().reverse(); } return out; },
    pay: function (id, n, t) { var p = (S.players || []).filter(function (x) { return x.id === id; })[0], it = { aid: 'tcx-' + uid(), kind: 'tcx', n: n, t: t || '', at: today() }; if (p) { safe(function () { econ(p); }); pay(p, it); } return it; },
    free: function (us) { var s = this.s(); s.sale = s.sale.filter(function (x) { return us.indexOf(x.u) < 0; }); s.offers.forEach(function (o) { if (o.status === 'open' && o.give.concat(o.want).some(function (u) { return us.indexOf(u) >= 0; })) o.status = 'cancelled'; }); },
    open: function (a) { var p = meP(), s = this.s(), k = pk((a && a.p_kind) || 'team'), who = a && a.p_who; if (!K.tc().pub) err('packs_off'); if (k.k === 'mate' && !who) err('pick_who'); var L = K.pool(k.k === 'mate' ? who : ''); if (!L.length) err('no_cards'); if (k.k === 'hit' && !L.some(function (c) { return c.r === 'L'; })) err('no_hits'); var fr = k.k === 'team' && !(s.opens[p.id] || {}).f; if (!fr && (p.bank || 0) < k.cost) err('not_enough'); return { cards: this.roll(p, k.k, who, ''), pay: fr ? null : this.pay(p.id, -k.cost) }; },
    roll: function (p, kind, who, src) { kind = kind || 'team'; src = src == null ? 'pass' : src; var s = this.s(), op = s.opens[p.id] = s.opens[p.id] || { n: 0, since: 0 }, seen = {}, got = [], base = 0, hit = 0, N = pk(kind).q, cnt = kind === 'team' && SRC[src];
      if (op.n && op.f == null) op.f = 1;
      for (var i = 0; i < N; i++) { var r = Math.random() * 100, k = kind === 'starter' ? (r < 40 ? 'C' : r < 90 ? 'R' : r < 99 ? 'S' : 'L') : r < 18 ? 'C' : r < 62 ? 'R' : r < 90 ? 'S' : 'L'; if (k === 'C' && base && kind !== 'starter') k = 'R'; if (i === N - 1 && !hit && (kind === 'hit' || cnt && op.since >= HIT - 1)) k = 'L'; var c = this.card(k, seen, { who: kind === 'mate' ? who : '', color: kind === 'color' }); k = (K.get(c.id) || {}).r; if (k === 'C') base = 1; if (k === 'L') hit = 1; got.push(c); this.mine(p.id).push(c); }
      op.n++; if (kind === 'team' && src === '') op.f = 1; if (cnt) op.since = hit ? 0 : op.since + 1; return got; },
    hw: function () { var p = meP(), s = this.s(); if (!K.tc().pub) err('packs_off'); var op = s.opens[p.id] = s.opens[p.id] || { n: 0, since: 0 }; op.hw = op.hw || {}; if (!hwDay(p) || op.hw[p.dayPack]) err('had_it'); if (!K.pool().length) err('no_cards'); op.hw[p.dayPack] = 1; return { cards: this.roll(p, 'team', '', 'hw') }; },
    swap: function (a) { var p = meP(), m = this.mine(p.id), us = a.p_u, out = m.filter(function (c) { return us.indexOf(c.u) >= 0; }); if (!K.tc().pub) err('packs_off'); if (us.length !== 5) err('need_five'); if (out.length !== 5) err('not_yours'); if (out.some(function (c) { return c.par !== 'base' || !m.some(function (x) { return x.id === c.id && us.indexOf(x.u) < 0; }); })) err('not_double'); if (!K.pool().length) err('no_cards'); this.free(us); S.tcs.own[p.id] = m.filter(function (c) { return us.indexOf(c.u) < 0; }); return { cards: this.roll(p, 'team', '', 'swap') }; },
    give: function (a) { var s = this.s(), L = K.roster().filter(function (p) { return !a.p_player || p.id === a.p_player; }); if (!K.tc().pub) err('packs_off'); s.gifts = s.gifts || {}; L.forEach(function (p) { (s.gifts[p.id] = s.gifts[p.id] || []).push({ id: 'tcg-' + uid(), t: 'From your coach' }); }); return { ok: true, n: L.length }; },
    gift: function (a) { var p = meP(), s = this.s(), G = (s.gifts || {})[p.id] || [], i = G.findIndex(function (g) { return g.id === a.p_aid; }); if (i < 0 && !(p.gifts || []).some(function (g) { return g.id === a.p_aid; })) err('bad_gift'); if (!K.pool().length) err('no_cards'); if (i >= 0) G.splice(i, 1); return { cards: this.roll(p, 'team', '', 'gift') }; },
    back: function (a) { var p = meP(), m = this.mine(p.id), w = 0, self = this; a.p_u.forEach(function (u) { var i = m.findIndex(function (c) { return c.u === u; }); if (i < 0) err('not_yours'); w += worth(m[i]); }); this.free(a.p_u); S.tcs.own[p.id] = m.filter(function (c) { return a.p_u.indexOf(c.u) < 0; }); return { n: a.p_u.length, xp: w, pay: self.pay(p.id, w) }; },
    list: function (a) { var p = meP(), c = this.mine(p.id).filter(function (x) { return x.u === a.p_u; })[0], s = this.s(), w; if (!this.state().mkt) err('market_off'); if (!c) err('not_yours'); w = worth(c); if (!(a.p_price >= w && a.p_price <= w * 25)) err('bad_price'); if (s.sale.filter(function (x) { return x.by === p.id && x.u !== a.p_u; }).length >= 12) err('too_many'); this.free([a.p_u]); S.tcs.sale.push({ u: a.p_u, by: p.id, price: a.p_price, on: Date.now() }); return { ok: true }; },
    unlist: function (a) { var s = this.s(); s.sale = s.sale.filter(function (x) { return x.u !== a.p_u; }); return { ok: true }; },
    buy: function (a) { var p = meP(), s = this.s(), x = s.sale.filter(function (q) { return q.u === a.p_u; })[0]; if (!this.state().mkt) err('market_off'); if (!x) err('gone'); if (x.by === p.id) err('own_card'); if (x.price !== a.p_price) err('price_changed'); if ((p.bank || 0) < x.price) err('not_enough'); var c = s.own[x.by].filter(function (q) { return q.u === a.p_u; })[0]; this.free([a.p_u]); s = S.tcs; s.own[x.by] = s.own[x.by].filter(function (q) { return q.u !== a.p_u; }); this.mine(p.id).push(c); this.pay(x.by, x.price, p.n + ' bought your card on the market'); s.log.unshift({ k: 'sale', card: c.id, par: c.par, sn: parseInt(c.sn, 10) || 0, xp: x.price, who: p.n, from: this.nm(x.by), at: Date.now() }); return { card: c, pay: this.pay(p.id, -x.price) }; },
    cards: function (a) { return { own: this.mine(a.p_player).slice().reverse() }; },
    offer: function (a) { var p = meP(), s = this.s(), has = function (id, L) { return L.every(function (u) { return s.own[id].some(function (c) { return c.u === u; }); }); }; if (!this.state().mkt) err('market_off'); this.mine(p.id); this.mine(a.p_to); if (!has(p.id, a.p_give)) err('not_yours'); if (!has(a.p_to, a.p_want)) err('not_theirs'); if (s.offers.filter(function (o) { return o.from === p.id && o.status === 'open'; }).length >= 5) err('too_many_trades'); s.offers.unshift({ id: uid(), from: p.id, to: a.p_to, give: a.p_give, want: a.p_want, status: 'open', at: Date.now() }); return { ok: true }; },
    answer: function (a) { var s = this.s(), o = s.offers.filter(function (x) { return x.id === a.p_id; })[0]; if (!o || o.status !== 'open') err('gone'); if (a.p_act !== 'accept') { o.status = a.p_act === 'cancel' ? 'cancelled' : 'declined'; return { ok: true }; } var A = this.mine(o.from), B = this.mine(o.to), g = A.filter(function (c) { return o.give.indexOf(c.u) >= 0; }), w = B.filter(function (c) { return o.want.indexOf(c.u) >= 0; }); if (g.length !== o.give.length || w.length !== o.want.length) { o.status = 'cancelled'; return { ok: false, why: 'cards_moved' }; } o.status = 'done'; this.free(o.give.concat(o.want)); s = S.tcs; s.own[o.from] = A.filter(function (c) { return g.indexOf(c) < 0; }).concat(w); s.own[o.to] = B.filter(function (c) { return w.indexOf(c) < 0; }).concat(g); s.log.unshift({ k: 'trade', card: '', par: '', sn: 0, xp: g.length + w.length, who: this.nm(o.from), from: this.nm(o.to), at: Date.now() }); return { ok: true }; }
  };
  function api(fn, a) {
    if (K.live()) return rpc('dz_tc_' + fn, Object.assign({ p_tok: TOK }, a || {}));
    return new Promise(function (res) { var r = SIM[fn](a || {}); if (fn !== 'state' && fn !== 'cards') safe(function () { save(); }); res(r); });
  }
  /* do something, then show what changed */
  var acting = false;
  function act(fn, a, then) {
    if (S.peek) { toast('This is a preview. Nothing is saved.'); return Promise.resolve(); } if (acting) return Promise.resolve(); acting = true; document.documentElement.classList.add('ts-busy');
    var fin = function () { acting = false; document.documentElement.classList.remove('ts-busy'); };
    return (K.net() && typeof netFlush === 'function' ? netFlush() : Promise.resolve()).then(function () { return api(fn, a); }).then(function (r) {
      if (r && r.pay && meP() && pay(meP(), r.pay)) safe(function () { save(); }); if (r && r.ok === false) throw new Error(r.why); return api('state').then(function (s) { ST = s; at = Date.now(); fin(); if (then) then(r); draw(); }, function () { fin(); if (then) then(r); at = 0; draw(); });
    }).catch(function (e) { fin(); toast(msg(e)); load(true); });
  }

  /* ---- pieces ---- */
  function own() { return (ST && ST.own) || []; }
  function forSale(u) { return ((ST && ST.sale) || []).filter(function (x) { return x.u === u; })[0]; }
  function best(L) { return L.slice().sort(function (a, b) { return PORD.indexOf(b.par) - PORD.indexOf(a.par); })[0]; }
  function groups() { var m = {}; own().forEach(function (c) { if (K.get(c.id)) (m[c.id] = m[c.id] || []).push(c); }); return m; }
  function doubles() { var out = [], g = groups(); Object.keys(g).forEach(function (id) { var pl = g[id].filter(function (c) { return c.par === 'base' && !forSale(c.u); }), keep = g[id].length > pl.length ? 0 : 1; out = out.concat(pl.slice(keep)); }); return out; }
  function dd(id, cur, L, label) { return '<label class="ts-dd"><span class="sm-lbl">' + label + '</span><span class="sm-dd"><select id="' + id + '">' + L.map(function (x) { return '<option value="' + E(x[0]) + '"' + (x[0] === cur ? ' selected' : '') + '>' + E(x[1]) + '</option>'; }).join('') + '</select></span></label>'; }
  function face(c) { var b = K.get(c.id); return b ? K.html(b, { par: c.par, sn: c.sn }) : ''; }
  function wait() { return off ? '<div class="tc-empty"><b>Not switched on yet</b><small>Packs and the market need one more step in the team database.</small></div>' : V.err ? '<div class="tc-empty"><b>Couldn\u2019t load this</b><small>' + E(V.err) + '</small><button type="button" class="ts-b" data-ts="reload">Try again</button></div>' : '<div class="tc-empty"><b>Loading\u2026</b></div>'; }
  function bankBar() { return '<div class="ts-bank"><span>You have</span><b>' + xp(ST.bank) + '</b></div>'; }
  function ago(t) { var d = (Date.now() - new Date(t)) / 864e5; return d < .04 ? 'just now' : d < 1 ? Math.max(1, Math.round(d * 24)) + 'h ago' : d < 2 ? 'yesterday' : Math.round(d) + ' days ago'; }

  function odds(k) {
    k = pk(k || 'team'); var row = function (a, b) { return '<tr><td>' + a + '</td><td>' + b + '</td></tr>'; }, crow = function (a, b, c) { return '<tr><td>' + a + '</td><td>' + b + '</td><td>' + c + '</td></tr>'; }, C = k.c || [12, 6, 2.5, 1.2, .3];
    return '<details class="ts-odds"><summary>What\u2019s in a ' + k.n + '</summary><table><tr><th>Card</th><th>Chance per card</th></tr>' + (k.k === 'hit' ? row('Case hit', 'one for sure') + row('The other three', 'same as a Team Pack') : row('Base (Flagship)', 'about ' + k.o[0] + '%' + (k.k === 'starter' ? '' : ', one at most')) + row('Insert', 'about ' + k.o[1] + '%') + row('Rare', k.o[2] + '%') + row('Case hit', k.o[3] + '%')) + '</table><table><tr><th>Color</th><th>Made</th><th>Chance</th></tr>' + [['Purple', 299], ['Gold', 50], ['Orange', 25], ['Red', 5], ['Black', 1]].map(function (x, i) { return crow(x[0], x[1], C[i] + '%'); }).join('') + '</table><p class="sm-fine">Colored cards are numbered. When every copy of one is pulled, it\u2019s gone until someone sells or trades it.' + (k.k === 'mate' ? ' If your player has only a few cards in packs, you can get the same one twice.' : '') + '</p></details>'; }
  /* ---- Packs ---- */
  /* packs waiting to be opened: they cost nothing */
  function waiting() {
    if (!ST || !ST.pub || U.role() !== 'player') return []; var L = [];
    if (ST.free) L.push({ do: 'buy1:team', t: 'Your first Team Pack', s: 'Free, for joining in' });
    if (ST.hw) L.push({ do: 'hw', t: 'Homework pack', s: 'You finished your homework' });
    (ST.gifts || []).forEach(function (g) { L.push({ do: 'gift:' + g.id, t: 'A Team Pack', s: g.t || 'From your coach' }); });
    ((meP() || {}).gifts || []).forEach(function (g) { L.push({ do: 'gift:' + g.id, t: 'Prize pack', s: String(g.t || 'Basepaths Live').replace(/^Dugout Live/, 'Basepaths Live') }); });
    return L;
  }
  function people() { var m = {}; K.pool().forEach(function (c) { (m[c.ph.who] = m[c.ph.who] || { w: c.ph.who, n: c.n, q: 0 }).q++; }); return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return a.n.localeCompare(b.n); }); }
  function five() { return doubles().sort(function (a, b) { return worth(a) - worth(b); }).slice(0, 5); }
  function packs() {
    var C = K.pool(), W_ = waiting(), D = doubles().length, left = HIT - ST.since;
    if (!ST.pub) return '<div class="tc-empty"><b>Packs aren\u2019t open yet</b><small>Your coach turns them on. You can still make your own cards now.</small></div>';
    if (!C.length) return '<div class="tc-empty"><b>No cards in packs yet</b><small>Add a photo of yourself, then tap \u201cAdd to packs\u201d. You\u2019ll be in the first pack.</small><button type="button" class="ts-b" data-tc="tab:make">My cards</button></div>';
    return (W_.length ? '<div class="ts-wait">' + W_.map(function (w) { return '<div><img alt="" data-x="pack"><span><b>' + E(w.t) + '</b><small>' + E(w.s) + '</small></span><button type="button" class="cta" data-ts="' + E(w.do) + '">Open</button></div>'; }).join('') + '</div>' : '') +
      bankBar() + '<div class="ts-shelf">' + PK.map(function (k) { var ok = ST.bank >= k.cost; return '<button type="button" class="ts-pk" data-ts="pack:' + k.k + '"><img alt="" data-x="pack' + (k.k === 'team' ? '' : ':' + k.k) + '"><b>' + k.n + '</b><small>' + k.q + ' cards</small><em class="' + (ok ? '' : 'no') + '">' + xp(k.cost) + '</em></button>'; }).join('') +
      '<button type="button" class="ts-pk ts-five" data-ts="swap"' + (D >= 5 ? '' : ' aria-disabled="true"') + '><span class="ts-fan" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><b>Trade in doubles</b><small>5 doubles for a Team Pack</small><em class="' + (D >= 5 ? '' : 'no') + '">' + (V.sure === 'swap' ? 'Tap again' : D >= 5 ? 'Trade 5 of ' + D : D + ' of 5') + '</em></button></div>' +
      '<div class="sm-card ts-ways"><div class="sm-card-h"><b>Ways to get a pack</b></div><ul><li><b>Finish your homework.</b> Every day you finish it, a free Team Pack.</li><li><b>Earn XP.</b> Drills, homework and games all count.</li><li><b>Trade in five doubles.</b> You keep one of each.</li><li><b>Win one.</b> Coach can hand them out, and Basepaths Live has prizes.</li></ul><p class="sm-fine">' + (left <= 1 ? 'Your next Team Pack has a case hit in it for sure.' : 'There\u2019s a case hit in your next ' + left + ' Team Packs or sooner.') + '</p></div>';
  }
  /* one pack up close, before you spend anything */
  function packSheet(kind) {
    var k = pk(kind), P = people(), ok = ST.bank >= k.cost, none = k.k === 'hit' && !K.pool().some(function (c) { return c.r === 'L'; }); if (!P.some(function (p) { return p.w === V.mate; })) V.mate = (P[0] || {}).w || ''; open_ = 'pack:' + kind;
    sheet('<div class="ts-bigpk"><img alt="" data-x="pack' + (kind === 'team' ? '' : ':' + kind) + '"></div><h2>' + k.n + '</h2><p class="ts-c">' + k.q + ' cards. ' + k.t + '</p>' + (kind === 'mate' ? '<label class="sm-lbl" for="ts-mate">Who do you want?</label><div class="sm-dd"><select id="ts-mate">' + P.map(function (p) { return '<option value="' + E(p.w) + '"' + (p.w === V.mate ? ' selected' : '') + '>' + E(p.n) + ' (' + p.q + ' card' + (p.q === 1 ? '' : 's') + ')</option>'; }).join('') + '</select></div>' : '') +
      '<div class="sm-card ts-log"><p><span>Price</span><em>' + xp(k.cost) + '</em></p><p><span>' + (ok ? 'Your XP after' : 'You have') + '</span><em>' + xp(ok ? ST.bank - k.cost : ST.bank) + '</em></p></div><button type="button" class="cta ts-wide" data-ts="buy1:' + kind + '"' + (ok && !none ? '' : ' aria-disabled="true"') + '>' + (none ? 'No case hits in packs yet' : ok ? 'Buy and open' : 'Earn ' + xp(k.cost - ST.bank) + ' more') + '</button>' + odds(kind), k.n);
  }
  /* a card from a photo this phone hasn't heard about yet: get the team's list first */
  function known(L) { return L.every(function (c) { return K.get(c.id); }) ? Promise.resolve() : Promise.resolve(K.refresh()).catch(function () {}); }
  function runPack(r, before, kind) {
    var P = window.CardPack; if (!P) return; known(r.cards).then(K.look).then(function (T) {
      var o = { cards: r.cards.map(function (c) { return { id: c.id, par: c.par, sn: c.sn, isNew: !before[c.id] }; }), pic: function (c, big) { return K.pic(c.id, big); }, info: function (c) { var b = K.get(c.id) || {}; return { n: b.n, dn: b.dn, kn: b.kn, r: b.r || 'C' }; }, par: parOf, pack: K.extra('pack' + (kind && kind !== 'team' ? ':' + kind : '')), back: K.extra('back'), stage: '../assets/img/pack/stage.jpg', colors: [T.a, '#ffffff', T.s], title: kind && kind !== 'team' ? pk(kind).n : (T.full || 'Team').replace(/\w\S*/g, function (w) { return w[0] + w.slice(1).toLowerCase(); }) + ' pack', done: draw, doneLabel: r.try_ ? 'Done' : 'Go to my binder' };
      if (!r.try_) { o.done = function () { K.V.tab = 'binder'; draw(); scrollTo(0, 0); }; var W_ = waiting(), kk = pk(kind || 'team'); if (W_.length) o.again = { label: 'Open the next one', go: function () { doIt(W_[0].do); } }; else if (ST && ST.pub && ST.bank >= kk.cost) o.again = { label: 'Another for ' + xp(kk.cost), go: function () { openPack(kk.k); } }; }
      P.open(o);
    });
  }
  function haveNow() { var m = {}; own().forEach(function (c) { m[c.id] = 1; }); return m; }
  function opened(before, kind) { return function (r) { shut(); if (!K.net()) { SIM.ask(); safe(function () { save(); }); ST = SIM.state(); } runPack(r, before, kind); }; }
  function openPack(kind) { var k = pk(kind || 'team'), free = k.k === 'team' && ST && ST.free; if (ST && !free && ST.bank < k.cost) return toast('Homework and drills earn XP for packs'); act('open', { p_kind: k.k, p_who: k.k === 'mate' ? V.mate : null }, opened(haveNow(), k.k)); }
  /* the ones that cost no XP */
  function doIt(d) {
    var i = d.indexOf(':'), k = i < 0 ? d : d.slice(0, i), v = i < 0 ? '' : d.slice(i + 1), p = meP();
    if (k === 'buy1') return openPack(v); if (k === 'hw') return act('hw', {}, opened(haveNow()));
    if (k === 'gift') { var f = opened(haveNow()), off_ = function () { if (p) p.gifts = (p.gifts || []).filter(function (g) { return g.id !== v; }); safe(function () { save(); }); }; return act('gift', { p_aid: v }, function (r) { off_(); f(r); }); }
  }
  function tryPack() { var k = pk(V.try_), P = people(), seen = {}, L = { starter: ['C', 'R'], team: ['R', 'S', 'R', 'L'], mate: ['R', 'S', 'R'], color: ['R', 'S', 'R'], hit: ['R', 'S', 'R', 'L'] }[k.k].map(function (x) { return SIM.card(x, seen, { who: k.k === 'mate' && P.length ? P[0].w : '', color: k.k === 'color' }); }); runPack({ cards: L, try_: 1 }, seen, k.k); }

  /* ---- Binder ---- */
  function binder() {
    var g = groups(), C = K.cards().filter(function (c) { return c.no || g[c.id]; }), have = Object.keys(g).length, D = doubles(), dx = D.reduce(function (a, c) { return a + worth(c); }, 0), ppl = {}; C.forEach(function (c) { ppl[c.n] = 1; });
    var L = C.filter(function (c) { var o = g[c.id]; return (!V.who || c.n === V.who) && (V.f === 'have' ? o : V.f === 'need' ? !o : V.f === 'dup' ? o && o.length > 1 : V.f === 'num' ? o && o.some(function (x) { return x.par !== 'base'; }) : true); });
    if (!C.length) return '<div class="tc-empty"><b>No cards in packs yet</b></div>';
    return '<div class="ts-prog"><b>' + have + ' of ' + C.length + '</b><span>' + own().length + ' card' + (own().length === 1 ? '' : 's') + ' in all</span><i style="--v:' + (have / C.length * 100) + '%"></i></div>' +
      '<div class="sm-two">' + dd('ts-f', V.f, [['all', 'Every card'], ['have', 'Cards I have'], ['need', 'Cards I need'], ['dup', 'Doubles'], ['num', 'Numbered']], 'Show') + dd('ts-who', V.who, [['', 'Everyone']].concat(Object.keys(ppl).sort().map(function (n) { return [n, n]; })), 'Player') + '</div>' +
      (D.length ? '<button type="button" class="ts-b ts-wide" data-ts="dups">' + (V.sure === 'dups' ? 'Tap again to sell ' + D.length + ' for ' + xp(dx) : 'Sell back ' + D.length + ' double' + (D.length === 1 ? '' : 's') + ' for ' + xp(dx)) + '</button>' : '') +
      (L.length ? '<div class="tc-grid three ts-grid">' + L.map(function (c) { var o = g[c.id]; if (!o) return '<div class="tc-cell">' + K.lock(c) + '</div>'; var b = best(o), s = o.some(function (x) { return forSale(x.u); }); return '<div class="tc-cell"><button type="button" class="tc-tap" data-ts="card:' + E(c.id) + '">' + face(b) + '</button>' + (o.length > 1 ? '<small class="tc-x">x' + o.length + '</small>' : '') + (s ? '<small class="ts-sale">For sale</small>' : '') + '</div>'; }).join('') + '</div>' : '<div class="tc-empty"><b>Nothing here</b><small>Try a different filter.</small></div>');
  }

  /* ---- Market ---- */
  function market() {
    if (!ST.mkt) return '<div class="tc-empty"><b>The market is closed</b><small>Your coach turns it on.</small></div>';
    var g = groups(), all = ST.sale.filter(function (x) { return K.get(x.id); }), mine = all.filter(function (x) { return x.by === ST.me; }), L = all.filter(function (x) { return x.by !== ST.me; }), n = L.length, b = function (x) { return K.get(x.id); };
    L = L.filter(function (x) { return V.mf === 'need' ? !g[x.id] : V.mf === 'num' ? x.par !== 'base' : V.mf === 'can' ? x.price <= ST.bank : /^[CRSL]$/.test(V.mf) ? b(x).r === V.mf : true; });
    L.sort(function (a, c) { return V.sort === 'low' ? a.price - c.price : V.sort === 'high' ? c.price - a.price : V.sort === 'rare' ? worth(c) - worth(a) : new Date(c.on) - new Date(a.on); });
    return bankBar() + (mine.length ? '<h2 class="sm-sec">Your cards for sale <span class="tc-n">' + mine.length + '</span></h2><div class="tc-strip ts-mine">' + mine.map(function (x) { return '<div class="tc-cell"><button type="button" class="tc-tap" data-ts="card:' + E(x.id) + '">' + face(x) + '</button><b class="ts-price">' + xp(x.price) + '</b></div>'; }).join('') + '</div>' : '') +
      '<h2 class="sm-sec">For sale <span class="tc-n">' + n + '</span></h2>' + (n ? '<div class="sm-two">' + dd('ts-mf', V.mf, [['all', 'Everything'], ['need', 'Cards I need'], ['can', 'Cards I can afford'], ['L', 'Case hits'], ['S', 'Rares'], ['R', 'Inserts'], ['num', 'Numbered']], 'Show') + dd('ts-sort', V.sort, [['new', 'Newest'], ['low', 'Lowest price'], ['high', 'Highest price'], ['rare', 'Rarest']], 'Sort') + '</div>' : '') +
      (L.length ? '<div class="tc-grid ts-shop">' + L.map(function (x) { return '<div class="tc-cell"><button type="button" class="tc-tap" data-ts="buy:' + E(x.u) + '">' + face(x) + '<span class="ts-by">' + E(b(x).dn) + (g[x.id] ? '' : ' <u>Need it</u>') + '</span><span class="ts-from">from ' + E(x.bn) + '</span><span class="ts-buy' + (x.price > ST.bank ? ' no' : '') + '">' + xp(x.price) + '</span></button></div>'; }).join('') + '</div>'
        : '<div class="tc-empty"><b>' + (n ? 'Nothing matches' : 'Nothing for sale right now') + '</b><small>' + (n ? 'Try a different filter.' : 'Open a card in your binder and tap Sell to be the first.') + '</small></div>') + logHTML();
  }
  function logHTML() { var L = ST.log.filter(function (x) { return x.k === 'sale' && K.get(x.card); }).slice(0, 8); return L.length ? '<h2 class="sm-sec">Recent sales</h2><div class="sm-card ts-log">' + L.map(function (x) { return '<p><span><b>' + E(named({ id: x.card })) + '</b>' + (x.par !== 'base' ? ' ' + tag({ par: x.par, sn: x.sn ? x.sn + '/' + RUN[x.par] : '' }) : '') + '<small>' + E(x.who) + ' bought it from ' + E(x.from) + ', ' + ago(x.at) + '</small></span><em>' + xp(x.xp) + '</em></p>'; }).join('') + '</div>' : ''; }
  function lastSale(c) { return ST.log.filter(function (x) { return x.k === 'sale' && x.card === c.id && x.par === c.par; })[0]; }

  /* ---- Trades ---- */
  function side(L, t) { return '<div class="ts-side"><small>' + t + '</small><div>' + (L.length ? L.map(function (c) { return '<span>' + face(c) + '</span>'; }).join('') : '<em>Card already moved</em>') + '</div></div>'; }
  function trades() {
    if (!ST.mkt) return '<div class="tc-empty"><b>Trades are closed</b><small>Your coach turns them on.</small></div>';
    if (V.to) return builder(); var inn = ST.offers.filter(function (o) { return o.status === 'open' && o.to === ST.me; }), out = ST.offers.filter(function (o) { return o.status === 'open' && o.from === ST.me; }), old = ST.offers.filter(function (o) { return o.status !== 'open'; }).slice(0, 6), h = '';
    if (inn.length) h += '<h2 class="sm-sec">Offers for you <span class="tc-n">' + inn.length + '</span></h2>' + inn.map(function (o) { return '<div class="sm-card ts-offer"><div class="sm-card-h"><b>' + E(o.fn) + ' wants to trade</b></div><div class="ts-swap">' + side(o.give, 'You get') + side(o.want, 'You give') + '</div><div class="sm-two"><button type="button" class="ts-b" data-ts="no:' + o.id + '">No thanks</button><button type="button" class="cta" data-ts="yes:' + o.id + '">' + (V.sure === o.id ? 'Tap again to trade' : 'Accept') + '</button></div></div>'; }).join('');
    if (out.length) h += '<h2 class="sm-sec">Offers you sent</h2>' + out.map(function (o) { return '<div class="sm-card ts-offer"><div class="sm-card-h"><b>Waiting on ' + E(o.tn) + '</b></div><div class="ts-swap">' + side(o.want, 'You get') + side(o.give, 'You give') + '</div><button type="button" class="ts-b ts-wide" data-ts="cancel:' + o.id + '">Cancel offer</button></div>'; }).join('');
    var T = ST.team.filter(function (p) { return p.id !== ST.me; });
    h += '<h2 class="sm-sec">Start a trade</h2>' + (!own().length ? '<div class="tc-empty"><b>You need a card first</b><small>Open a pack, then trade.</small></div>' : '<div class="ts-team">' + T.map(function (p) { return '<button type="button" data-ts="with:' + E(p.id) + '"' + (p.c ? '' : ' disabled') + '><b>' + E(p.n) + (p.num ? ' #' + E(p.num) : '') + '</b><small>' + (p.c ? p.c + ' card' + (p.c === 1 ? '' : 's') : 'No cards yet') + '</small></button>'; }).join('') + '</div>');
    if (old.length) h += '<h2 class="sm-sec">Last 7 days</h2><div class="sm-card ts-log">' + old.map(function (o) { return '<p><span><b>' + E(o.from === ST.me ? 'You asked ' + o.tn : o.fn + ' asked you') + '</b><small>' + ago(o.at) + '</small></span><em>' + { done: 'Traded', declined: 'Said no', cancelled: 'Called off' }[o.status] + '</em></p>'; }).join('') + '</div>';
    return h;
  }
  function builder() {
    var p = ST.team.filter(function (x) { return x.id === V.to; })[0] || { n: 'Teammate' }, pick = function (L, sel, k) { return L.length ? '<div class="tc-grid three ts-pick">' + L.map(function (c) { var on = sel.indexOf(c.u) >= 0; return '<div class="tc-cell"><button type="button" class="tc-tap' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-ts="' + k + ':' + E(c.u) + '">' + face(c) + '</button></div>'; }).join('') + '</div>' : '<p class="sm-fine">No cards to pick from.</p>'; }, g = groups(), mine = own().filter(function (c) { return K.get(c.id) && !forSale(c.u); }), ready = V.give.length && V.want.length;
    return '<div class="sm-card-h ts-h"><b>Trade with ' + E(p.n) + '</b><button type="button" class="lnk" data-ts="with:">Back</button></div><h2 class="sm-sec">You want <span class="tc-n">' + V.want.length + ' of 3</span></h2>' + (V.theirs ? pick(V.theirs.filter(function (c) { return K.get(c.id); }), V.want, 'want') : '<p class="sm-fine">Loading\u2026</p>') + '<h2 class="sm-sec">You give <span class="tc-n">' + V.give.length + ' of 3</span></h2>' + pick(mine, V.give, 'give') + '<div class="ts-stick"><button type="button" class="cta ts-wide" data-ts="send"' + (ready ? '' : ' aria-disabled="true"') + '>' + (ready ? 'Send the offer' : 'Pick at least one card on each side') + '</button></div>';
  }

  /* ---- Coach ---- */
  function coach(tab) {
    var t = K.tc(), sw = function (k, on, a, b) { return '<div class="sm-seg ts-sw" role="group"><button type="button" data-ts="' + k + ':1" class="' + (on ? 'on' : '') + '" aria-pressed="' + !!on + '">' + a + '</button><button type="button" data-ts="' + k + ':0" class="' + (on ? '' : 'on') + '" aria-pressed="' + !on + '">' + b + '</button></div>'; }, C = K.pool(), S_ = ST.sale.filter(function (x) { return K.get(x.id); });
    if (tab === 'packs') { var all = K.cards().length, R_ = K.roster(), sel = pk(V.try_);
      return '<div class="sm-card"><div class="sm-card-h"><b>Packs</b><em>' + (t.pub ? 'On' : 'Off') + '</em></div><small class="tc-sub">Players open packs with XP, finished homework or doubles. No real money is involved.</small>' + sw('pub', t.pub, 'On', 'Off') + '<p class="sm-fine">' + (C.length ? C.length + ' of the team\u2019s ' + all + ' cards are in packs.' : all ? 'None of the team\u2019s ' + all + ' cards are in packs yet. Players, parents and you add them with \u201cAdd to packs\u201d.' : 'No cards yet. They start with a photo.') + '</p></div>' +
        (t.pub ? '<div class="sm-card"><div class="sm-card-h"><b>Give a Team Pack</b></div><label class="sm-lbl" for="ts-gv">Who gets it?</label><div class="sm-dd"><select id="ts-gv"><option value="">The whole team</option>' + R_.map(function (p) { return '<option value="' + E(p.id) + '"' + (p.id === V.gv ? ' selected' : '') + '>' + E(p.n) + '</option>'; }).join('') + '</select></div><button type="button" class="cta ts-wide" data-ts="hand">' + (V.sure === 'hand' ? 'Tap again to give ' + (V.gv ? 'it' : 'everyone one') : 'Give a pack') + '</button></div>' : '') +
        (C.length ? '<div class="sm-card"><div class="sm-card-h"><b>Try a pack</b></div><small class="tc-sub">See what the kids see. These cards aren\u2019t kept.</small><label class="sm-lbl" for="ts-try">Which pack?</label><div class="sm-dd"><select id="ts-try">' + PK.map(function (k) { return '<option value="' + k.k + '"' + (k === sel ? ' selected' : '') + '>' + k.n + ', ' + xp(k.cost) + '</option>'; }).join('') + '</select></div><button type="button" class="ts-pack ts-sm" data-ts="try" aria-label="Try a pack"><img alt="" data-x="pack' + (sel.k === 'team' ? '' : ':' + sel.k) + '"></button><button type="button" class="cta ts-wide" data-ts="try">Try it</button></div>' : ''); }
    return '<div class="sm-card"><div class="sm-card-h"><b>Market and trades</b><em>' + ((t.pub || passOn()) && t.mkt !== false ? 'On' : 'Off') + '</em></div><small class="tc-sub">' + (t.pub || passOn() ? 'Players sell and trade cards with each other for XP. Every price has a low and a high limit.' : (window.zPass ? 'Turn on the season pass or packs first.' : 'Turn on packs first.')) + '</small>' + (t.pub || passOn() ? sw('mkt', t.mkt !== false, 'On', 'Off') : '') + '</div>' +
      '<h2 class="sm-sec">For sale <span class="tc-n">' + S_.length + '</span></h2>' + (S_.length ? '<div class="tc-grid ts-shop">' + S_.map(function (x) { return '<div class="tc-cell">' + K.tap(K.get(x.id), face(x), x) + '<span class="ts-by">' + E(x.bn) + '</span><b class="ts-price">' + xp(x.price) + '</b><button type="button" class="ts-b" data-ts="down:' + E(x.u) + '">' + (V.sure === x.u ? 'Tap again' : 'Take down') + '</button></div>'; }).join('') + '</div>' : '<p class="sm-fine">Nothing for sale right now.</p>') +
      (ST.offers.some(function (o) { return o.status === 'open'; }) ? '<h2 class="sm-sec">Trades waiting</h2>' + ST.offers.filter(function (o) { return o.status === 'open'; }).map(function (o) { return '<div class="sm-card ts-offer"><div class="sm-card-h"><b>' + E(o.fn) + ' and ' + E(o.tn) + '</b></div><div class="ts-swap">' + side(o.give, E(o.fn) + ' gives') + side(o.want, E(o.tn) + ' gives') + '</div><button type="button" class="ts-b ts-wide" data-ts="cancel:' + o.id + '">Call it off</button></div>'; }).join('') : '') + logHTML();
  }

  /* ---- one card, up close: sell it, or buy it ---- */
  var sh = null, from = null;
  function sheet(h, label) { var fresh = !sh; if (fresh) { from = document.activeElement; sh = document.createElement('div'); sh.id = 'ts-sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); document.body.appendChild(sh); document.body.classList.add('lock'); sh.addEventListener('click', function (e) { if (e.target === sh) shut(); }); document.addEventListener('keydown', esc, true); addEventListener('hashchange', shut); } sh.setAttribute('aria-label', label); var y = safe(function () { return $('.ts-in', sh).scrollTop; }, 0); sh.innerHTML = '<div class="ts-in"><button type="button" class="ts-close" data-ts="close">Close</button>' + h + '</div>'; $('.ts-in', sh).scrollTop = y; if (fresh) $('.ts-close', sh).focus({ preventScroll: true }); }
  function esc(e) { if (e.key === 'Escape') { e.stopPropagation(); shut(); } if (e.key === 'Tab') { var L = [].slice.call(sh.querySelectorAll('button:not([disabled]),input,select,summary')), i = L.indexOf(document.activeElement); e.preventDefault(); if (L.length) L[(i + (e.shiftKey ? L.length - 1 : 1)) % L.length].focus(); } }
  function shut() { if (!sh) return; sh.remove(); sh = null; open_ = ''; V.sure = ''; document.body.classList.remove('lock'); document.removeEventListener('keydown', esc, true); removeEventListener('hashchange', shut); if (from && from.isConnected) from.focus({ preventScroll: true }); }
  var open_ = '', selling = '';
  function cardSheet(id) {
    var b = K.get(id), L = groups()[id] || []; if (!b || !L.length) return shut(); open_ = 'card:' + id; L.sort(function (a, c) { return PORD.indexOf(c.par) - PORD.indexOf(a.par); });
    sheet('<div class="ts-big">' + K.html(b, { big: 1, par: L[0].par, sn: L[0].sn }) + '</div><h2>' + E(b.dn) + '</h2><p class="ts-c">' + E(b.n) + ' \u00b7 ' + b.kn + (b.no ? ' \u00b7 No. ' + b.no : '') + '</p>' + L.map(function (c) {
      var s = forSale(c.u), w = worth(c), l = lastSale(c), v = V.price[c.u] || (s ? s.price : l ? l.xp : w * 4);
      return '<div class="sm-card ts-copy"><div class="sm-card-h"><b>' + (c.par === 'base' ? 'Regular copy' : tag(c)) + '</b><em>' + (s ? 'For sale, ' + xp(s.price) : '') + '</em></div>' + (selling === c.u ? '<label class="sm-lbl" for="ts-price">Your price in XP</label><input id="ts-price" type="number" inputmode="numeric" min="' + w + '" max="' + w * 25 + '" step="5" value="' + v + '" data-u="' + E(c.u) + '"><small>Between ' + w.toLocaleString('en-US') + ' and ' + xp(w * 25) + '.' + (l ? ' Last one sold for ' + xp(l.xp) + '.' : '') + '</small><div class="sm-two"><button type="button" class="ts-b" data-ts="sell:">Back</button><button type="button" class="cta" data-ts="list:' + E(c.u) + '">Put it up for sale</button></div>'
        : '<div class="sm-two">' + (s ? '<button type="button" class="ts-b" data-ts="down:' + E(c.u) + '">Take it down</button><button type="button" class="ts-b" data-ts="sell:' + E(c.u) + '">Change price</button>' : (ST.mkt ? '<button type="button" class="ts-b" data-ts="back:' + E(c.u) + '">' + (V.sure === 'b' + c.u ? 'Tap again: ' + xp(w) : 'Sell back, ' + xp(w)) + '</button><button type="button" class="cta" data-ts="sell:' + E(c.u) + '">Sell to a teammate</button>' : '<button type="button" class="ts-b" data-ts="back:' + E(c.u) + '">' + (V.sure === 'b' + c.u ? 'Tap again: ' + xp(w) : 'Sell back, ' + xp(w)) + '</button>')) + '</div>') + '</div>'; }).join(''), b.dn + ' card');
  }
  function buySheet(u) {
    var x = forSale(u), b = x && K.get(x.id); if (!x || !b) { shut(); return toast(ERR.gone); } open_ = 'buy:' + u; var l = lastSale(x), have = (groups()[x.id] || []).length, ok = ST.bank >= x.price;
    sheet('<div class="ts-big">' + K.html(b, { big: 1, par: x.par, sn: x.sn }) + '</div><h2>' + E(b.dn) + '</h2><p class="ts-c">' + E(b.n) + ' \u00b7 ' + b.kn + '</p><div class="sm-card ts-log"><p><span>Seller</span><em>' + E(x.bn) + '</em></p><p><span>Price</span><em>' + xp(x.price) + '</em></p>' + (l ? '<p><span>Last one sold for</span><em>' + xp(l.xp) + '</em></p>' : '') + '<p><span>You have now</span><em>' + (have ? have + ' of this card' : 'None of this card') + '</em></p><p><span>' + (ok ? 'Your XP after' : 'Your XP') + '</span><em>' + xp(ok ? ST.bank - x.price : ST.bank) + '</em></p></div><button type="button" class="cta ts-wide" data-ts="pay:' + E(u) + ':' + x.price + '"' + (ok ? '' : ' aria-disabled="true"') + '>' + (ok ? 'Buy for ' + xp(x.price) : 'You need ' + xp(x.price - ST.bank) + ' more') + '</button>', b.dn + ' card for sale');
  }
  function refresh() { if (!sh || !open_) return; var i = open_.indexOf(':'), k = open_.slice(0, i), v = open_.slice(i + 1); k === 'card' ? cardSheet(v) : k === 'pack' ? packSheet(v) : buySheet(v); }

  /* ---- taps ---- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ts]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); var s = b.dataset.ts, i = s.indexOf(':'), k = i < 0 ? s : s.slice(0, i), v = i < 0 ? '' : s.slice(i + 1), sure = V.sure; V.sure = '';
    var twice = function (key) { if (sure === key) return true; V.sure = key; if (sh) refresh(); else draw(); return false; };
    if (k === 'noteadd') { shut(); K.V.tab = 'make'; go('zcards'); return scrollTo(0, 0); }
    if (k === 'shelf') { K.V.tab = 'packs'; go('zcards'); return scrollTo(0, 0); }
    if (k === 'reload') { V.err = ''; at = 0; load(true); return draw(); } if (k === 'close') return shut();
    if (k === 'try') return tryPack(); if (k === 'pack') return packSheet(v);
    if (k === 'buy1' || k === 'hw' || k === 'gift') { if (b.getAttribute('aria-disabled') === 'true') return toast(ERR.not_enough); return doIt(s); }
    if (k === 'swap') { var F = five(); if (F.length < 5) return toast('You need five doubles. You have ' + F.length + '.'); if (!twice('swap')) return; return act('swap', { p_u: F.map(function (c) { return c.u; }) }, opened(haveNow())); }
    if (k === 'hand') { if (!twice('hand')) return; return act('give', { p_player: V.gv || null }, function (r) { toast(r.n === 1 ? 'Pack sent' : r.n + ' packs sent'); }); }
    if (k === 'card') { selling = ''; return cardSheet(v); } if (k === 'buy') return buySheet(v);
    if (k === 'sell') { selling = v; cardSheet(open_.slice(5)); var inp = $('#ts-price'); if (inp) { inp.scrollIntoView({ block: 'center' }); inp.focus({ preventScroll: true }); inp.select(); } return; }
    if (k === 'list') { var p = Math.round(+($('#ts-price') || {}).value || 0); return act('list', { p_u: v, p_price: p }, function () { selling = ''; toast('It\u2019s on the market'); refresh(); }); }
    if (k === 'down') { if (U.role() === 'coach' && !twice(v)) return; return act('unlist', { p_u: v }, function () { toast(U.role() === 'coach' ? 'Taken down. The player still has it.' : 'Back in your binder'); refresh(); }); }
    if (k === 'back') { if (!twice('b' + v)) return; return act('back', { p_u: [v] }, function (r) { toast('Sold back for ' + xp(r.xp)); refresh(); }); }
    if (k === 'dups') { if (!twice('dups')) return; return act('back', { p_u: doubles().slice(0, 200).map(function (c) { return c.u; }) }, function (r) { toast(r.n + ' sold back for ' + xp(r.xp)); }); }
    if (k === 'pay') { if (b.getAttribute('aria-disabled') === 'true') return toast(ERR.not_enough); var q = v.lastIndexOf(':'), had = {}; own().forEach(function (c) { had[c.id] = 1; }); return act('buy', { p_u: v.slice(0, q), p_price: +v.slice(q + 1) }, function (r) { shut(); solo(r.card, !had[r.card.id]); }); }
    if (k === 'with') { V.to = v; V.give = []; V.want = []; V.theirs = null; draw(); scrollTo(0, 0); if (v) api('cards', { p_player: v }).then(function (r) { if (V.to === v) { V.theirs = r.own || []; draw(); } }, function (x) { toast(msg(x)); V.to = ''; draw(); }); return; }
    if (k === 'give' || k === 'want') { var L = V[k], j = L.indexOf(v); if (j >= 0) L.splice(j, 1); else if (L.length >= 3) return toast('Three cards at most on each side'); else L.push(v); return draw(); }
    if (k === 'send') { if (!V.give.length || !V.want.length) return toast('Pick at least one card on each side'); return act('offer', { p_to: V.to, p_give: V.give, p_want: V.want }, function () { V.to = ''; toast('Offer sent'); scrollTo(0, 0); }); }
    if (k === 'yes') { if (!twice(v)) return; return act('answer', { p_id: v, p_act: 'accept' }, function () { toast('Trade done. Your new cards are in your binder.'); }); }
    if (k === 'no' || k === 'cancel') return act('answer', { p_id: v, p_act: k === 'no' ? 'decline' : 'cancel' }, function () { toast(k === 'no' ? 'Said no thanks' : 'Offer called off'); });
    if (k === 'pub' || k === 'mkt') { if (S.peek) return toast('This is a preview. Nothing is saved.'); K.tc()[k] = v === '1'; if (k === 'pub' && v === '1') K.tc().mkt = false; safe(function () { save(); }); if (ST) { ST.pub = !!K.tc().pub; ST.mkt = (ST.pub || passOn()) && K.tc().mkt !== false; } toast((k === 'pub' ? 'Packs are ' : 'The market is ') + (v === '1' ? 'on' + (k === 'pub' ? '. The market stays closed until you open it.' : '') : 'off')); return draw(); }
  }, true);
  function solo(c, isNew) { K.look().then(function (T) { CardPack.open({ solo: 1, cards: [{ id: c.id, par: c.par, sn: c.sn, isNew: isNew }], pic: function (x, big) { return K.pic(x.id, big); }, info: function (x) { var b = K.get(x.id) || {}; return { n: b.n, dn: b.dn, kn: b.kn, r: b.r || 'C' }; }, par: parOf, back: K.extra('back'), stage: '../assets/img/pack/stage.jpg', colors: [T.a, '#ffffff', T.s], title: 'You bought it', done: draw }); }); }
  document.addEventListener('change', function (e) { var t = e.target, m = { 'ts-f': 'f', 'ts-who': 'who', 'ts-mf': 'mf', 'ts-sort': 'sort', 'ts-gv': 'gv', 'ts-try': 'try_' }[t && t.id]; if (m) { V[m] = t.value; V.sure = ''; draw(); } if (t && t.id === 'ts-mate') V.mate = t.value; });
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'ts-price') V.price[e.target.dataset.u] = e.target.value; });

  /* ---- Today: a button when a pack is waiting. Basepaths Live prizes open here too; with packs off they stay saved for later ---- */
  function giftsOpen() { return !!(K.tc().pub || passOn()); }
  if (typeof giftHTML === 'function') { var _gh = giftHTML; giftHTML = function (p) {
    if (!giftsOpen() || !K.pool().length) return _gh.apply(this, arguments); if (U.role() !== 'player') return '';
    var row = function (d, t, s) { return '<button type="button" class="lvgift" data-ts="' + E(d) + '"><span>\uD83C\uDF81</span><span class="dtx"><b>' + t + '</b><small>' + E(s) + '</small></span><span class="arr">\u203a</span></button>'; }, L = waiting();
    if (!ST || !ST.pub) return ((p && p.gifts) || []).map(function (g) { return row('gift:' + g.id, 'Open your prize pack', String(g.t || 'Basepaths Live').replace(/^Dugout Live/, 'Basepaths Live') + '. 4 team cards.'); }).join('');
    return !L.length ? '' : L.length === 1 ? row(L[0].do, L[0].do === 'hw' ? 'Open your homework pack' : /^gift:/.test(L[0].do) && L[0].t === 'Prize pack' ? 'Open your prize pack' : 'Open your free pack', L[0].s + '. 4 team cards.') : row('shelf', 'You have ' + L.length + ' packs to open', 'Free, 4 team cards in each'); }; }
  if (typeof mergeInbox === 'function') { var _mg = mergeInbox; mergeInbox = function (p, items) { var nw = (items || []).filter(function (it) { return it && it.kind === 'tcgift' && !((p.got || {})[it.aid]); }), r = _mg.apply(this, arguments); nw.forEach(function (it) { (p.shouts = p.shouts || []).push({ t: '\uD83C\uDF81 Your coach gave you a Team Pack. Open it on Team cards.', at: it.at || today(), aid: it.aid + '-s' }); }); if (nw.length) { at = 0; setTimeout(function () { load(true); }, 400); } return r || !!nw.length; }; }
  /* finishing the day's homework: get the pack ready right away */
  if (typeof award === 'function') { var _aw = award; award = function (p) { var d = p && p.dayPack, r = _aw.apply(this, arguments); if (p && p.dayPack !== d && K.tc().pub && K.pool().length) { at = 0; setTimeout(function () { load(true); }, 900); } return r; }; }

  /* ---- once, the next time someone opens the app: upload pictures, see new cards (Dec 26) ----
     Players, parents and coaches, once per login on each phone. Waits for their first screen, and for anything
     already open to be closed. Family members only have the schedule, so they don't get it. */
  var NOTE = 'bp-cardnote-1';
  function noteKey() { return NOTE + ':' + K.okey() + ':' + U.role() + ':' + safe(function () { return K.net() ? ME.id : S.who; }, ''); }
  function noteDue() {
    if (document.hidden || S.peek || sh || !S.who || S.who === 'pending' || !/^(player|parent|coach)$/.test(U.role() || '')) return false;
    if (K.live() && safe(function () { return ME.status; }, '') !== 'active') return false;
    if (safe(function () { return view !== homeView() || K.inUse(); }, true)) return false;
    if (document.body.classList.contains('lock') || document.querySelector('[role=dialog],input:focus,textarea:focus')) return false;
    if (U.role() === 'parent' && !safe(function () { return kidsOf().length; }, 0)) return false;   /* no linked player yet: nothing they could add */
    if (document.querySelector('.sm-pask')) return false;   /* Dec 28: turning on notifications comes first; this waits until that card is answered */
    try { return !localStorage.getItem(NOTE + '-off') && !localStorage.getItem(noteKey()); } catch (e) { return false; }   /* no storage: never, rather than every time */
  }
  function note() {
    var r = U.role(); try { localStorage.setItem(noteKey(), '1'); } catch (e) { return; } open_ = '';
    sheet('<div class="ts-note" aria-hidden="true"><img alt="" data-x="back"><img alt="" data-x="back"><img alt="" data-x="pack"></div><h2>Upload pictures and see new cards</h2><p class="ts-c">' + (r === 'parent' ? 'Add a picture of your player and get a set of 13 team cards of them.' : r === 'coach' ? 'Add a picture of yourself or a player and get a set of 13 team cards.' : 'Add a picture of yourself and get your own set of 13 team cards.') + '</p><button type="button" class="cta ts-wide" data-ts="noteadd">Upload a picture</button><button type="button" class="ts-b ts-wide ts-later" data-ts="close">Not now</button>', 'Upload pictures and see new cards');
  }
  var noteN = 0; setInterval(function () { noteN = noteDue() ? noteN + 1 : 0; if (noteN === 2) note(); }, 1000);   /* the first screen has been up, with nothing over it, for a second */

  /* ---- for team-cards.js and the menus ---- */
  function badge() { return !(ST && ST.mkt) ? 0 : ST && ST.offers ? ST.offers.filter(function (o) { return o.status === 'open' && o.to === ST.me && ST.me; }).length : 0; }
  window.zCardShop = {
    html: function (tab) { load(false); if (!ST || off) return wait(); return tab === 'pass' && window.zPass ? zPass.html() : U.role() === 'coach' ? coach(tab) : ({ packs: packs, binder: binder, market: market, trades: trades }[tab] || packs)(); },
    badge: badge, load: load, state: function () { return ST; }, worth: worth, sim: SIM, api: api, V: V, busy: function () { return acting; }, fresh: function () { at = 0; }, run: runPack, odds: odds, packs: PK, waiting: waiting
  };
  /* hear about trade offers without opening the page */
  setTimeout(function () { if (meP() && (K.tc().pub || passOn())) load(false); }, 6000);
})();

/* Team cards (Dec 20, 2026; new designs Dec 22): anyone on the team uploads a photo of themselves and gets their
   own set of cards. A parent makes them for their player, not themselves (Dec 29); a coach can do it for anyone.
   - The phone cuts the person out of the photo (assets/seg: MediaPipe image segmenter, runs on the phone, the
     original photo never leaves it). card-art.js then draws the cut-out onto every design Keegan picked.
   - One photo = one card of each design in CardArt.list: 1 base, then inserts, rares and case hits. KIND turns the
     kind into the app's own rarity letters, and RW is how often each one shows up in a pack.
   - Cards are drawn on the phone only when they are about to be on screen, one at a time, and kept as pictures (ART).
   - Photos: {id, who, by, n, k, num, pos, x, y, z}. who is 'p:<player id>' or 'u:<account id>' (a coach or parent,
     k says which). With real sign-in they live in the team database (supabase/basepaths-team-cards.sql:
     dz_tcard_list/put/get/del, which check who may add for whom); with sample data in S.tc.ph on the phone.
     Cut-outs are cached on the phone in IndexedDB.
   - The coach turns Team packs on (S.tc.pub, in the team save). Players spend XP on a Team pack; pulls are saved
     on their player as p.tc. Parallels, serial numbers and the pack screen are the app's own (PAR, pkStart).
   - A player's photo needs a parent (Jan 2, 2027, supabase/basepaths-protect.sql): a parent says yes before the first
     one, then OKs each new one. Until then it's "waiting": only the player, their parents and whoever added it see it.
     If you change the wording in yesCard, change dg_photo_ok.ver too. Until that SQL is run, photos work as before.
   Loads after simple.js (needs window.zUI) and card-art.js. */
(function () {
  if (!window.zUI || !window.CardArt || typeof render !== 'function') return;
  var U = zUI, E = U.E, SEG = new URL('../assets/seg/', location.href).href;
  function safe(f, d) { try { var v = f(); return v == null ? d : v; } catch (e) { return d; } }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function net() { return safe(function () { return !!(NET && TOK && ME) && !S.peek; }, false); }
  function real() { return safe(function () { return !!(NET && TOK && ME); }, false); }   /* real sign-in, also while a coach looks through a player's eyes (S.peek: look, don't save) */
  function role() { return U.role(); }
  function tc() { if (!S.tc) S.tc = { pub: false }; if (!S.tc.yr) S.tc.yr = String(new Date().getFullYear() + (new Date().getMonth() > 7 ? 1 : 0)); return S.tc; }
  function rid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function roster() { return (S.players || []).filter(function (p) { return !p.tmp && p.id !== 'preview' && p.id !== 'coach-play'; }); }
  function okey() { return safe(function () { return real() && BP.org && BP.org.id ? BP.org.id : 'sample'; }, 'sample'); }
  function myId() { return net() ? String(ME.id) : role(); }
  function myName() { return safe(function () { return net() ? ME.name : role() === 'coach' ? 'Coach Keegan' : 'Jen R.'; }, 'Me'); }

  /* ---- the team save carries S.tc (packs on/off, the year, and with sample data the photos) ---- */
  if (typeof teamDoc === 'function') { var _td = teamDoc; teamDoc = function () { var d = _td.apply(this, arguments); d.tc = S.tc ? (net() ? { pub: !!S.tc.pub, mkt: S.tc.mkt !== false, yr: S.tc.yr, sp: S.tc.sp || null } : S.tc) : null; return d; }; }
  if (typeof teamDocOf === 'function') { var _to = teamDocOf; teamDocOf = function (b) { var d = _to.apply(this, arguments); d.tc = (b && b.tc) || null; return d; }; }
  if (typeof applyServer === 'function') { var _as = applyServer; applyServer = function (r) { var x = _as.apply(this, arguments); try { S.tc = ((r && r.team) || {}).tc || null; load(false); } catch (e) {} return x; }; }

  /* ---- the photos ---- */
  var LST = null, loadAt = 0, off = false;
  function phs() { if (!real()) { var t = tc(); return t.ph || (t.ph = []); } if (!LST) LST = safe(function () { return JSON.parse(localStorage.getItem('bp-tcl-' + okey()) || '[]'); }, []); return LST; }
  function keepList() { if (real()) { try { localStorage.setItem('bp-tcl-' + okey(), JSON.stringify(LST || [])); } catch (e) {} } else safe(function () { save(); }); reg(); setTimeout(function () { document.dispatchEvent(new Event('bp-photos')); }, 0); }
  function load(force) {
    if (!real() || off || (!force && Date.now() - loadAt < 60000)) return Promise.resolve(); loadAt = Date.now();
    return rpc('dz_tcard_list', { p_tok: TOK }).then(function (r) { LST = (r && r.ph) || []; GATE = { k: okey(), ask: !!(r && r.ask), yes: (r && r.yes) || [], mine: (r && r.mine) || [] }; keepList(); draw(); },
      function (e) { if (/dz_tcard_list|PGRST202|schema cache|Could not find/i.test(String(e && e.message))) off = true; draw(); });
  }
  /* ---- a parent's OK ---- */
  var GATE = null, TOLD = {};
  function gate() { return GATE && GATE.k === okey() ? GATE : null; }
  function pidOf(who) { return /^p:/.test(who || '') ? who.slice(2) : ''; }
  function guards(pid) { if (!pid) return false; if (!real()) return role() === 'parent' && !!mineWho()['p:' + pid]; var g = gate(); return !!g && g.mine.indexOf(pid) >= 0; }
  function asks() { if (!real()) return true; var g = gate(); return !!g && g.ask; }
  function saidYes(pid) { if (!real()) { var y = tc().yes || {}; return y[pid] === 1 || (y[pid] !== 0 && phs().some(function (p) { return p.who === 'p:' + pid; })); } var g = gate(); return !!g && g.yes.indexOf(pid) >= 0; }
  function needYes(who) { var pid = pidOf(who); return !!pid && asks() && !guards(pid) && !saidYes(pid); }
  function fn1(who) { var x = people().filter(function (y) { return y.who === who; })[0], n = x ? x.n : (person({ who: who }) || {}).n; return String(n || 'this player').split(' ')[0]; }
  function setYes(pid, on) {
    if (!real()) { var t = tc(); (t.yes = t.yes || {})[pid] = on ? 1 : 0; if (!on) t.ph = phs().filter(function (p) { return !(p.wait && p.who === 'p:' + pid); }); keepList(); draw(); return; }
    rpc('dz_photo_ok', { p_tok: TOK, p_player: pid, p_yes: !!on }).then(function () { toast(on ? 'Saved. You\u2019ll OK each photo' : 'Saved. No new photos'); return load(true); }, function () { toast('Couldn\u2019t save that. Try again.'); });
  }
  function okPhoto(id, yes) {
    var L = phs(), i = L.findIndex(function (p) { return p.id === id; }); if (i < 0) return;
    if (!real()) { if (yes) delete L[i].wait; else { L.splice(i, 1); delete MEM[id]; idbPut(id, ''); } keepList(); toast(yes ? 'Photo OK\u2019d' : 'Photo deleted'); draw(); return; }
    rpc('dz_tcard_ok', { p_tok: TOK, p_id: id, p_yes: !!yes }).then(function () { if (!yes) { delete MEM[id]; idbPut(id, ''); } toast(yes ? 'Photo OK\u2019d' : 'Photo deleted'); return load(true); }, function () { toast('Couldn\u2019t save that. Try again.'); });
  }
  function askParent(pid) {
    var done = function (n) { TOLD[pid] = n ? 1 : 2; draw(); };
    if (!real()) return done(1);
    rpc('dz_photo_ask', { p_tok: TOK, p_player: pid }).then(function (r) { done(r && r.told); }, function () { toast('Couldn\u2019t send that. Try again.'); });
  }
  /* what a parent sees on top: photos to look at, then yes or no to photos at all */
  function parentHTML(P) {
    if (!asks()) return '';
    return P.filter(function (x) { return guards(pidOf(x.who)); }).map(function (x) {
      var pid = pidOf(x.who), f = E(fn1(x.who)), W_ = phs().filter(function (p) { return p.who === x.who && p.wait; }), yes = saidYes(pid);
      return W_.map(function (ph) {
        var c = cardsOf(ph)[0]; if (!c) return ''; c.no = '';
        return '<div class="sm-card tc-okc"><div class="sm-card-h"><b>Use this photo of ' + f + '?</b></div><div class="tc-okr">' + tap(c, cardHTML(c)) + '<p>Nobody else on the team can see it yet. If you say yes, the coaches can see it, and ' + f + ' can put the cards in packs the whole team opens.</p></div>' +
          '<div class="sm-two"><button type="button" class="ts-b" data-tc="okno:' + E(ph.id) + '">' + (V.no === ph.id ? 'Tap again to delete' : 'No, delete it') + '</button><button type="button" class="cta" data-tc="okyes:' + E(ph.id) + '">Yes, use it</button></div></div>';
      }).join('') + (yes ? '<div class="sm-note tc-yes"><span>' + f + ' can add photos. You OK each one.</span><button type="button" class="lnk" data-tc="yes0:' + E(pid) + '">' + (V.stop === pid ? 'Tap again to stop' : 'Stop') + '</button></div>'
        : '<div class="sm-card tc-okc"><div class="sm-card-h"><b>Can ' + f + ' have photos in the app?</b></div><p>They\u2019re for team cards. ' + f + ' or a coach can add one, and you OK each one before the team sees it. Only the cut-out of ' + f + ' is saved, not the whole picture. You can delete it any time.</p><button type="button" class="cta" data-tc="yes1:' + E(pid) + '">Yes, ' + f + ' can</button><small>If you\u2019d rather not, do nothing. Nobody can add one without your yes.</small></div>');
    }).join('');
  }
  /* instead of "Add a photo", until a parent has said yes */
  function askHTML(who) {
    var pid = pidOf(who), f = E(fn1(who)), kid = role() === 'player', t = TOLD[pid];
    return '<div class="tc-askb"><b>' + (kid ? 'Ask a parent first' : 'A parent says yes first') + '</b><p>' + (t === 2 ? (kid ? 'No parent is linked to you yet. Ask your coach to link one.' : 'No parent is linked to ' + f + ' yet. Link one in Roster and logins, then ask.') : t ? 'Asked. It\u2019s in their notifications. You can add a photo once they say yes.' : (kid ? 'Your' : f + '\u2019s') + ' parent needs to say yes before the first photo.') + '</p>' + (t ? '' : '<button type="button" class="cta" data-tc="ask:' + E(pid) + '">' + (kid ? 'Ask my parent' : 'Ask ' + f + '\u2019s parent') + '</button>') + '</div>';
  }
  function meta(ph) { var m = {}; ['n', 'k', 'num', 'pos', 'x', 'y', 'z', 'q', 'b', 'h', 'pk'].forEach(function (k) { if (ph[k] != null && ph[k] !== '') m[k] = ph[k]; }); return m; }
  function push(ph, img) { return net() ? rpc('dz_tcard_put', { p_tok: TOK, p_id: ph.id, p_who: ph.who, p_meta: meta(ph), p_img: img || null }) : Promise.resolve(); }
  /* the big picture on Today (player) and Home (parent): the newest photo, unless they picked another one or the team logo.
     The pick is kept with the newest photo ('h'), so it follows the player to every phone, and a new upload shows by itself. */
  function heroOf(pid) {
    var L = phs().filter(function (p) { return p.who === 'p:' + pid; }), n = L[L.length - 1]; if (!n) return { list: [], id: '' };
    return { list: L, id: n.h === 'logo' ? '' : L.some(function (p) { return p.id === n.h; }) ? n.h : n.id, can: canEdit(n) };
  }
  function heroSet(pid, v) {
    var L = heroOf(pid).list, n = L[L.length - 1]; if (!n || !canEdit(n)) return Promise.resolve(false);
    if (S.peek) { toast('This is a preview. Nothing is saved.'); return Promise.resolve(false); }
    var old = n.h; n.h = v === n.id ? '' : v; keepList();
    return push(n).then(function () { return true; }, function () { n.h = old; keepList(); toast('Couldn\u2019t save that to the team. Try again.'); return false; });
  }
  function person(ph) {
    if (/^p:/.test(ph.who || '')) { var p = (S.players || []).filter(function (x) { return String(x.id) === ph.who.slice(2); })[0]; return p ? { n: p.n, num: p.num ? String(p.num) : '', pos: p.pos || '' } : ph.w && ph.w.n ? { n: ph.w.n, num: ph.w.num ? String(ph.w.num) : '', pos: ph.w.pos || '' } : ph.n ? { n: ph.n, num: '', pos: '' } : null; }
    if (/^u:/.test(ph.who || '')) return { n: ph.n || 'Team', num: '', pos: ph.k === 'coach' ? 'COACH' : 'FAN' };
    return null;
  }
  /* who I can make cards for */
  function people() {
    var r = role(), me1 = { who: 'u:' + myId(), label: 'Me (' + myName() + ')', n: myName(), k: r };
    if (r === 'player') { var p = safe(function () { return me(); }, null); return p ? [{ who: 'p:' + p.id, label: p.n, n: p.n }] : []; }
    var kids = (r === 'parent' ? safe(function () { return kidsOf(); }, []) || [] : roster()).map(function (p) { return { who: 'p:' + p.id, label: p.n + (p.num ? ' #' + p.num : ''), n: p.n }; });
    return r === 'parent' ? kids : [me1].concat(kids);   /* Dec 29: parents make cards for their kids only */
  }
  function mineWho() { var m = {}; people().forEach(function (x) { m[x.who] = 1; }); return m; }
  function canEdit(ph) { return role() === 'coach' || String(ph.by) === myId() || !!mineWho()[ph.who]; }

  /* ---- the set: every photo becomes one card of each design ---- */
  var KIND = { base: ['Base', 'C', 80], insert: ['Insert', 'R', 86], rare: ['Rare', 'S', 93], 'case': ['Case hit', 'L', 97] };
  var DES = CardArt.list.map(function (d) { var k = KIND[d.kind]; return [d.key, d.name, k[1], k[2], k[0], d.die]; }), NC = DES.length;
  function cardsOf(ph) {
    var who = person(ph); if (!who) return [];
    return DES.map(function (d, i) { return { id: 'tc:' + d[0] + '-' + ph.id, d: d[0], dn: d[1], r: d[2], ovr: d[3], kn: d[4], die: d[5], di: i, ph: ph, n: ph.n || who.n, num: ph.num != null ? ph.num : who.num, pos: ph.pos != null ? ph.pos : who.pos }; });
  }
  function cards() {
    var out = []; phs().forEach(function (ph) { out = out.concat(cardsOf(ph)); });
    out.sort(function (a, b) { return a.di - b.di || (+a.num || 999) - (+b.num || 999) || a.n.localeCompare(b.n) || (a.ph.id < b.ph.id ? -1 : 1); });
    var no = 0; out.forEach(function (c) { c.no = inPk(c.ph).indexOf(c.d) >= 0 ? ++no : ''; }); return out;
  }
  /* Dec 26: a card can come out of a pack only after someone taps "Add to packs". ph.pk = the designs that are in. */
  function inPk(ph) { return Array.isArray(ph.pk) ? ph.pk.filter(function (k) { return DES.some(function (d) { return d[0] === k; }); }) : []; }
  function pool(who) { return cards().filter(function (c) { return (!who || c.ph.who === who) && inPk(c.ph).indexOf(c.d) >= 0; }); }
  function setPk(ph, L) {
    var old = ph.pk, had = inPk(ph).length; ph.pk = L; keepList();
    return push(ph).then(function () { toast(L.length ? L.length + ' card' + (L.length === 1 ? ' is' : 's are') + ' in packs now' : had ? 'Taken out of packs' : 'Nothing added'); }, function () { ph.pk = old; keepList(); toast('Couldn\u2019t save that to the team. Try again.'); draw(); });
  }
  var BY = {};
  /* the app's pack screen looks cards up in CARD: put ours there too (not in CARDS, so other packs never draw them) */
  function reg() { safe(look); BY = {}; cards().forEach(function (c) { BY[c.id] = c; safe(function () { CARD[c.id] = { id: c.id, n: c.n, pos: c.pos || '', tm: '', ovr: c.ovr, r: c.r, no: c.no, yr: +tc().yr || 2027, tcard: 1 }; }); }); }

  /* ---- cut-out pictures: memory -> this phone (IndexedDB) -> the team database ---- */
  var MEM = {}, dbp = null, want = {}, wantT = 0;
  function idb() { return dbp || (dbp = new Promise(function (res) { try { var q = indexedDB.open('bp-tc', 1); q.onupgradeneeded = function () { q.result.createObjectStore('img'); }; q.onsuccess = function () { res(q.result); }; q.onerror = function () { res(null); }; } catch (e) { res(null); } })); }
  function idbGet(id) { return idb().then(function (d) { return d ? new Promise(function (res) { var r = d.transaction('img').objectStore('img').get(okey() + ':' + id); r.onsuccess = function () { res(r.result || ''); }; r.onerror = function () { res(''); }; }) : ''; }); }
  function idbPut(id, v) { return idb().then(function (d) { if (!d) return; try { var s = d.transaction('img', 'readwrite').objectStore('img'); if (v) s.put(v, okey() + ':' + id); else s.delete(okey() + ':' + id); } catch (e) {} }); }
  function pull() {
    var ids = Object.keys(want); want = {}; if (!ids.length) return;
    Promise.all(ids.map(function (id) { return idbGet(id).then(function (v) { if (v) MEM[id] = v; return v ? '' : id; }); })).then(function (miss) {
      miss = miss.filter(Boolean); paint(); if (!miss.length || !real()) return;
      (function next() { var b = miss.splice(0, 12); if (!b.length) return;
        rpc('dz_tcard_get', { p_tok: TOK, p_ids: b }).then(function (r) { var m = (r && r.imgs) || {}; Object.keys(m).forEach(function (id) { MEM[id] = m[id]; idbPut(id, m[id]); }); paint(); next(); }, function () {}); })();
    });
  }

  /* ---- drawing the cards ---- */
  var ART = {}, artN = 0, IM = {}, queue = [], busy = false, LOOK = null, lookKey = '', lookP = null;
  function image(u) { return new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = u; }); }
  /* the team's colors, name and logo (parents have their own look in the app, but their cards are team cards) */
  function look() {
    var cs = getComputedStyle(document.documentElement), hx = function (v, d) { v = String(v || '').trim(); return /^#[0-9a-f]{6}$/i.test(v) ? v : d; }, js = function (k) { return safe(function () { return JSON.parse(localStorage.getItem(k) || 'null'); }, null); };
    var last = js('bp-last') || {}, c = last.org ? js('bp-brand-' + last.org) : null, b = (c && c.b) || {}, name = String(S.team || 'Team'), purple = /^#([4-9a-c].)([0-6].)([8-f].)$/i.test(b.primary || ''), bd = b.preset === 'bigdawgz' || (/big\s*dawgz/i.test(name) && (!b.primary || purple)), pic = function (v) { return /^data:image\//.test(v || '') ? v : ''; };
    var o = { tp: hx(b.primary, hx(cs.getPropertyValue('--tp'), '#2F6FD6')), ta: hx(b.accent, hx(cs.getPropertyValue('--ta'), '#FF8A3D')), name: name, bd: bd }, lg = pic(b.logo2) || pic(b.logo) || (bd ? pic(safe(function () { return LOGO; }, '')) : '');
    var k = [o.tp, o.ta, name, bd, lg.length].join('|'); if (k === lookKey && lookP) return lookP; lookKey = k; LOOK = null;
    return lookP = (lg ? image(lg) : Promise.resolve(null)).then(function (i) { o.logo = i; LOOK = CardArt.team(o); return LOOK; });
  }
  function artKey(c, big) { var p = c.ph; return [p.id, c.d, c.n, c.num, c.pos, tc().yr, p.x || 0, p.y || 0, p.z || 1, c.d === 'cover' ? line(p.q) : '', big ? 'b' : ''].join('|') + '|' + lookKey; }
  function info(c) { return { n: c.n, num: c.num, pos: c.pos, yr: tc().yr, x: c.ph.x, y: c.ph.y, z: c.ph.z, q: line(c.ph.q) }; }
  /* the line on Cover Star: the player picks one from this list, so nobody can type something unkind onto a card */
  var LINES = ['One more rep', 'First one here, last to leave', 'Next pitch', 'I love this game', 'Dirt on my jersey', 'Call my number', 'We pick each other up', 'Practice is the fun part', 'Ask my glove', 'Every day counts'];
  function line(q) { return LINES.indexOf(q) >= 0 ? q : ''; }
  function person_(id) { return IM[id] ? Promise.resolve(IM[id]) : image(MEM[id]).then(function (i) { if (i) { var k = Object.keys(IM); if (k.length > 12) delete IM[k[0]]; IM[id] = i; } return i; }); }
  function keepArt(k, url) { ART[k] = url; if (++artN > 260) { var used = {}; $$('img[data-tca]').forEach(function (i) { used[i.src] = 1; }); Object.keys(ART).slice(0, 80).forEach(function (q) { if (!used[ART[q]]) { URL.revokeObjectURL(ART[q]); delete ART[q]; artN--; } }); } }
  /* one card as a picture address. Cards are drawn one after another so a phone never does two at once */
  var chain = Promise.resolve();
  function pic(id, big) {
    var c = BY[id]; if (!c) return Promise.resolve(''); if (ART[artKey(c, big)]) return Promise.resolve(ART[artKey(c, big)]);
    return chain = chain.then(function () { return have(c.ph.id); }).then(function (ok) { return ok ? Promise.all([CardArt.ready(), look(), person_(c.ph.id)]) : null; }).then(function (r) {
      if (!r || !r[2]) return ''; var k = artKey(c, big); if (ART[k]) return ART[k];
      var cv = CardArt.render(c.d, CardArt.photo(c.ph.id, r[2], c.ph.b), info(c), r[1], big ? 1.6 : 1);
      return new Promise(function (res) { cv.toBlob(function (bl) { if (bl) keepArt(k, URL.createObjectURL(bl)); cv.width = cv.height = 1; setTimeout(function () { res(ART[k] || ''); }, 0); }, 'image/webp', 0.92); });
    }).catch(function () { return ''; });
  }
  function have(id) { if (MEM[id]) return Promise.resolve(true); asked[id] = 0; ask(id); return new Promise(function (res) { var n = 0, t = setInterval(function () { if (MEM[id] || ++n > 50) { clearInterval(t); res(!!MEM[id]); } }, 120); }); }
  function step() {
    if (busy) return; var im = queue.shift(); if (!im) return; if (!im.isConnected || im.dataset.ok) return step(); var c = BY[im.dataset.tca]; if (!c) return step(); if (!MEM[c.ph.id]) { ask(c.ph.id); return step(); }
    busy = true; pic(c.id, im.dataset.big === '1').then(function (u) { if (u) show(im, u); busy = false; step(); });
  }
  /* the foil pack and the card back, in the team's look */
  var XT = {};
  function extra(k) { var id = k + lookKey + tc().yr; if (XT[id]) return XT[id]; if (!LOOK) return ''; var cv = CardArt.extra(k, LOOK, tc().yr, 1.4); return XT[id] = cv.toDataURL('image/webp', 0.9); }
  function drawExtras() { var L = $$('img[data-x]:not([src])'); if (L.length) Promise.all([CardArt.ready(), look()]).then(function () { L.forEach(function (i) { i.src = extra(i.dataset.x); }); }); }
  function show(im, u) { im.src = u; im.dataset.ok = '1'; }
  var asked = {};
  function ask(id) { if (want[id] || Date.now() - (asked[id] || 0) < 20000) return; asked[id] = Date.now(); want[id] = 1; clearTimeout(wantT); wantT = setTimeout(pull, 60); }
  var IO = 'IntersectionObserver' in window ? new IntersectionObserver(function (L) { L.forEach(function (e) { if (e.isIntersecting) { IO.unobserve(e.target); add(e.target); } }); }, { rootMargin: '500px 400px' }) : null;
  function add(im) { if (queue.indexOf(im) < 0) queue.push(im); step(); }
  function paint(root) { $$('img[data-tca]:not([data-ok])', root).forEach(function (im) { if (im.dataset.seen && !IO) return; im.dataset.seen = '1'; IO ? (IO.unobserve(im), IO.observe(im)) : add(im); }); }
  new MutationObserver(function () { if (document.querySelector('img[data-tca]:not([data-seen])')) paint(); if (document.querySelector('img[data-x]:not([src])')) drawExtras(); }).observe(document.body, { childList: true, subtree: true });

  /* ---- cutting the person out, on the phone ---- */
  var segP = null;
  function seg() {
    return segP || (segP = import(SEG + 'vision_bundle.mjs').then(function (m) {
      return m.FilesetResolver.forVisionTasks(SEG + 'wasm').then(function (fs) {
        return m.ImageSegmenter.createFromOptions(fs, { baseOptions: { modelAssetPath: SEG + 'person.tflite', delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true });
      });
    }).catch(function (e) { segP = null; throw e; }));
  }
  function loadImg(file) { return new Promise(function (res, rej) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('bad')); }; im.src = u; }); }
  /* drop loose blobs that aren't attached to the person (a second glove, a sign): keeps the biggest shape and anything over 8% of its size */
  function onlyPerson(a, w, h) {
    var id = new Int32Array(a.length), n = 0, size = [0], st = [];
    for (var i = 0; i < a.length; i++) { if (id[i] || 1 - a[i] < 0.35) continue; id[i] = ++n; size[n] = 0; st.push(i);
      while (st.length) { var q = st.pop(), x = q % w; size[n]++; [x ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w].forEach(function (k) { if (k >= 0 && k < a.length && !id[k] && 1 - a[k] >= 0.35) { id[k] = n; st.push(k); } }); } }
    var m = Math.max.apply(null, size), o = new Float32Array(a); for (i = 0; i < a.length; i++) if (id[i] && size[id[i]] < m * 0.08) o[i] = 1; return o;
  }
  /* how sure the model is that each spot is background, for one piece of the photo, drawn back at w x h */
  function look1(sg, src, x, y, ww, hh) {
    var c = document.createElement('canvas'), k = Math.min(1, 768 / Math.max(ww, hh)); c.width = Math.max(1, Math.round(ww * k)); c.height = Math.max(1, Math.round(hh * k)); var g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, x, y, ww, hh, 0, 0, c.width, c.height);
    var r = sg.segment(c), m = r.confidenceMasks[0], o = { w: m.width, h: m.height, a: new Float32Array(m.getAsFloat32Array()), x: x, y: y, ww: ww, hh: hh }; var f = r.confidenceMasks[3]; if (f) { var F = f.getAsFloat32Array(), n = 0, fx = 0, fy = 0, i; for (i = 0; i < F.length; i++) if (F[i] > .5) { n++; fx += i % f.width; fy += (i / f.width) | 0; } if (n > 12) o.face = { x: x + (fx / n + .5) / f.width * ww, y: y + (fy / n + .5) / f.height * hh, s: Math.sqrt(n / F.length * ww * hh) }; }
    safe(function () { r.close(); }); return o;
  }
  function at1(m, x, y) { var u = Math.max(0, Math.min(m.w - 1.001, (x - m.x) / m.ww * m.w - .5)), v = Math.max(0, Math.min(m.h - 1.001, (y - m.y) / m.hh * m.h - .5)), i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * m.w + i, d = i + 1 < m.w ? 1 : 0, e = j + 1 < m.h ? m.w : 0; return (m.a[q] * (1 - f) + m.a[q + d] * f) * (1 - g) + (m.a[q + e] * (1 - f) + m.a[q + e + d] * f) * g; }
  function around(m, w, h) { var x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0; for (var j = 0; j < m.h; j++) for (var i = 0; i < m.w; i++) if (m.a[j * m.w + i] < .5) { n++; var x = m.x + (i + .5) / m.w * m.ww, y = m.y + (j + .5) / m.h * m.hh; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, n: n / (m.w * m.h) }; }
  /* average over a (2r+1) square, in one pass each way */
  function blur1(a, w, h, r) { var t = new Float32Array(a.length), o = new Float32Array(a.length), i, j, s, n; for (j = 0; j < h; j++) { s = 0; n = 0; for (i = 0; i < Math.min(r, w); i++) { s += a[j * w + i]; n++; } for (i = 0; i < w; i++) { if (i + r < w) { s += a[j * w + i + r]; n++; } if (i - r - 1 >= 0) { s -= a[j * w + i - r - 1]; n--; } t[j * w + i] = s / n; } } for (i = 0; i < w; i++) { s = 0; n = 0; for (j = 0; j < Math.min(r, h); j++) { s += t[j * w + i]; n++; } for (j = 0; j < h; j++) { if (j + r < h) { s += t[(j + r) * w + i]; n++; } if (j - r - 1 >= 0) { s -= t[(j - r - 1) * w + i]; n--; } o[j * w + i] = s / n; } } return o; }
  /* pull the soft edge onto the real edge in the picture (a guided filter), so fence and grass around the outline drop away */
  function snap(al, src, w, h) {
    var px = src.getContext('2d').getImageData(0, 0, w, h).data, N = w * h, r = Math.max(3, Math.round(Math.max(w, h) / 170)), out = new Float32Array(N), ma = blur1(al, w, h, r), I = [0, 1, 2].map(function (k) { var v = new Float32Array(N); for (var i = 0; i < N; i++) v[i] = px[i * 4 + k] / 255; return v; }), best = new Float32Array(N), cnt = new Float32Array(N);
    I.forEach(function (g) { var gg = new Float32Array(N), ga = new Float32Array(N), i; for (i = 0; i < N; i++) { gg[i] = g[i] * g[i]; ga[i] = g[i] * al[i]; } var mg = blur1(g, w, h, r), mgg = blur1(gg, w, h, r), mga = blur1(ga, w, h, r), A = new Float32Array(N), B = new Float32Array(N), W_ = new Float32Array(N); for (i = 0; i < N; i++) { var v = mgg[i] - mg[i] * mg[i], c = mga[i] - mg[i] * ma[i]; A[i] = c / (v + .0015); B[i] = ma[i] - A[i] * mg[i]; W_[i] = Math.abs(c) + 1e-5; } A = blur1(A, w, h, r); B = blur1(B, w, h, r); W_ = blur1(W_, w, h, r); for (i = 0; i < N; i++) { best[i] += (A[i] * g[i] + B[i]) * W_[i]; cnt[i] += W_[i]; } });
    for (var i = 0; i < N; i++) { var q = best[i] / cnt[i], c = al[i]; out[i] = c > .93 ? 1 : c < .07 ? 0 : Math.max(0, Math.min(1, q * .6 + c * .4)); } return out;
  }
  /* the ballpark behind him, for the cards' out-of-focus backgrounds: 20 x 28 average colors with the person left out.
     That is far too little to show a face or a place, so nobody else in the photo is saved. */
  var B6 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function around1(src, al, w, h, cx) {
    var d = src.getContext('2d').getImageData(0, 0, w, h).data, cw = Math.min(w, h * 5 / 7), ch = Math.min(h, cw * 7 / 5), X0 = Math.max(0, Math.min(w - cw, cx - cw / 2)), Y0 = (h - ch) / 2, near = blur1(al, w, h, Math.max(4, Math.round(w / 60))), G = [], i, j;
    for (j = 0; j < 28; j++) for (i = 0; i < 20; i++) { var q = [0, 0, 0, 0]; for (var y = Y0 + j * ch / 28 | 0; y < Y0 + (j + 1) * ch / 28 && y < h; y += 2) for (var x = X0 + i * cw / 20 | 0; x < X0 + (i + 1) * cw / 20 && x < w; x += 2) { var k = y * w + x, wt = Math.max(0, 1 - near[k] * 4); if (!wt) continue; for (var c = 0; c < 3; c++) q[c] += d[k * 4 + c] * wt; q[3] += wt; } G.push(q[3] > 2 ? [q[0] / q[3], q[1] / q[3], q[2] / q[3]] : null); }
    if (!G.some(Boolean)) return ''; for (var n = 0; n < 48 && G.some(function (g) { return !g; }); n++) G = G.map(function (g, m) { if (g) return g; var s = [0, 0, 0, 0]; [[-1, 0, 2], [1, 0, 2], [0, -1, 1], [0, 1, 1]].forEach(function (o) { var a = m % 20 + o[0], b = (m / 20 | 0) + o[1], z = a >= 0 && a < 20 && b >= 0 && b < 28 && G[b * 20 + a]; if (z) { for (var c = 0; c < 3; c++) s[c] += z[c] * o[2]; s[3] += o[2]; } }); return s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : null; });
    return G.map(function (g) { return g.map(function (v) { return B6[Math.max(0, Math.min(63, Math.round(v / 255 * 63)))]; }).join(''); }).join('');
  }
  async function cutout(file) {
    var im = await loadImg(file), k = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k);
    var src = document.createElement('canvas'); src.width = w; src.height = h; src.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0, w, h); URL.revokeObjectURL(im.src);
    var s = await seg(), all = look1(s, src, 0, 0, w, h); all.a = onlyPerson(all.a, all.w, all.h); var b = around(all, w, h);
    if (b.n < .012) throw new Error('noperson');
    /* look again, closer: the whole person, then the head and shoulders. The model sees every picture at the same small size, so closer means cleaner edges. */
    var box = function (x, y, ww, hh) { var q = Math.max(ww, hh) * 1.24, cx = x + ww / 2, cy = y + hh / 2, W = Math.min(w, q), H = Math.min(h, q); return [Math.max(0, Math.min(w - W, cx - W / 2)), Math.max(0, Math.min(h - H, cy - H / 2)), W, H]; }, near = [], q1 = box(b.x, b.y, b.w, b.h);
    if (q1[2] * q1[3] < w * h * .8) near.push(q1);
    var fc = all.face; 
    var al = new Float32Array(w * h), M = near.filter(Boolean).map(function (z) { return look1(s, src, z[0], z[1], z[2], z[3]); }); fc = (M[0] && M[0].face) || fc; var HD = []; if (fc) [2, 2.9, 3.8].forEach(function (z) { var q = box(fc.x - fc.s * z, fc.y - fc.s * z, fc.s * z * 2, fc.s * z * 2); HD.push(look1(s, src, q[0], q[1], q[2], q[3])); });
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var v = at1(all, x, y), keep = v; for (var z = 0; z < M.length; z++) { var m = M[z], e = Math.min(m.x > 1 ? x - m.x : 1e9, m.y > 1 ? y - m.y : 1e9, m.x + m.ww < w - 1 ? m.x + m.ww - x : 1e9, m.y + m.hh < h - 1 ? m.y + m.hh - y : 1e9), t = Math.max(0, Math.min(1, e / (m.ww * .08))); if (t > 0) v = v * (1 - t) + at1(m, x, y) * t; } var hd = fc ? Math.hypot(x - fc.x, (y - fc.y) * .9) / fc.s : 9; if (hd < 2.4) { var hv = HD.map(function (m) { return at1(m, x, y); }).sort(function (a, b) { return a - b; }), ht = Math.min(1, (2.4 - hd) / .4); v = v * (1 - ht) + (hv[1] * .4 + hv[2] * .6) * ht; } if (keep > .97) v = Math.max(v, .9); if (keep < .3 && hd > 2.1) v = Math.min(v, v * (keep / .3) + keep * (1 - keep / .3)); al[y * w + x] = 1 - v; }
    al = snap(al, src, w, h);
    /* wisps by the head (a bit of net under a cap brim): anything thinner than the brim itself goes */
    if (fc) { var av = blur1(al, w, h, Math.max(2, Math.round(fc.s * .2))); for (y = Math.max(0, fc.y - fc.s * 2.4 | 0); y < Math.min(h, fc.y + fc.s * 1.6); y++) for (x = Math.max(0, fc.x - fc.s * 2.6 | 0); x < Math.min(w, fc.x + fc.s * 2.6); x++) { var ai = y * w + x; if (al[ai] < .999 || av[ai] < .52) al[ai] *= Math.max(0, Math.min(1, (av[ai] - .4) / .12)); } }
    var i, iv = new Float32Array(w * h); for (i = 0; i < iv.length; i++) iv[i] = 1 - Math.max(0, Math.min(1, (al[i] - .3) / .5)); iv = onlyPerson(iv, w, h); for (i = 0; i < iv.length; i++) if (iv[i] === 1) al[i] = 0;
    var full = document.createElement('canvas'); full.width = w; full.height = h; var fx = full.getContext('2d'), id = src.getContext('2d').getImageData(0, 0, w, h), x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (i = 0; i < iv.length; i++) { v = Math.max(0, Math.min(1, (al[i] - .5) / .34)); id.data[i * 4 + 3] = v * 255; if (v > .5) { x = i % w; y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 <= x0) throw new Error('noperson'); fx.putImageData(id, 0, 0); cutout.bg = around1(src, al, w, h, (x0 + x1) / 2);
    var pad = Math.round(w * .008), bx = Math.max(0, x0 - pad), by = Math.max(0, y0 - pad), bw = Math.min(w, x1 + 1 + pad) - bx, bh = Math.min(h, y1 + 1 + (y1 >= h - 3 ? 0 : pad)) - by;
    for (var max = 960; max >= 320; max -= 80) {
      var q = Math.min(1, max / Math.max(bw, bh)), o = document.createElement('canvas'); o.width = Math.max(1, Math.round(bw * q)); o.height = Math.max(1, Math.round(bh * q));
      var ox = o.getContext('2d'); ox.imageSmoothingQuality = 'high'; ox.drawImage(full, bx, by, bw, bh, 0, 0, o.width, o.height);
      var out = o.toDataURL('image/webp', 0.9); if (!/^data:image\/webp/.test(out)) out = o.toDataURL('image/png');
      if (out.length < 900000) return out;
    }
    throw new Error('big');
  }
  var V = { pk: '', sel: [], edit: '', busy: '', rm: '', note: '', who: '', ed: 0 };
  function addCut(who, img, by, bg, pk, mineToo) {
    var P = people().filter(function (x) { return x.who === who; })[0] || { who: who, n: '' }, id = rid(), ph = { id: id, who: who, by: by || myId(), x: 0, y: 0, z: 1 };
    if (/^u:/.test(who)) { ph.n = P.n || myName(); ph.k = P.k || role(); }
    if (mineToo && !real() && pidOf(who) && !guards(pidOf(who))) ph.wait = true;
    if (bg) ph.b = bg; if (pk) ph.pk = DES.map(function (d) { return d[0]; }); MEM[id] = img; idbPut(id, img); phs().push(ph); keepList();
    return push(ph, img).then(function (r) { if (r && r.wait) { ph.wait = true; keepList(); } return ph; }).catch(function (e) {
      var m = String(e && e.message);
      if (/dz_tcard_put|PGRST202|schema cache|Could not find/i.test(m)) V.note = 'Team cards aren\u2019t switched on in the team database yet, so this photo is only on this phone for now.';
      else { var L = phs(), i = L.indexOf(ph); if (i >= 0) L.splice(i, 1); keepList(); if (/need_parent_ok/.test(m)) load(true); V.note = /need_parent_ok/.test(m) ? 'A parent needs to say yes before the first photo.' : /too_many_for_one/.test(m) ? 'That\u2019s the most photos one person can have (4). Remove one first.' : /not_yours/.test(m) ? 'You can only make cards for yourself or your own player.' : 'Couldn\u2019t save that photo to the team. Try again.'; }
      return null;
    });
  }
  async function addFiles(files) {
    var who = V.who || (people()[0] || {}).who; if (!who) return toast(role() === 'parent' ? 'Ask your coach to link you to your player first' : 'Join the team first');
    if (needYes(who)) { V.note = ''; draw(); return toast('A parent needs to say yes first'); }
    V.note = ''; var ok = 0, wt = 0;
    for (var i = 0; i < files.length; i++) {
      if (phs().filter(function (p) { return p.who === who; }).length >= 4) { V.note = 'That\u2019s the most photos one person can have (4). Remove one first.'; break; }
      V.busy = (files.length > 1 ? 'Photo ' + (i + 1) + ' of ' + files.length + ': c' : 'C') + 'utting you out of the photo\u2026' + (segP ? '' : ' The first one takes a little longer.'); draw();
      try { var img = await cutout(files[i]); var got = await addCut(who, img, '', cutout.bg, 0, 1); if (got) ok++; if (got && got.wait) wt++; else if (!got && !/switched on/.test(V.note)) break; }
      catch (e) { V.note = e && e.message === 'noperson' ? 'Couldn\u2019t find a person in that photo. Try one where you\u2019re closer and easy to see.' : e && e.message === 'bad' ? 'Couldn\u2019t open that photo.' : 'The cut-out tool didn\u2019t load. Check your connection and try again.'; }
    }
    V.busy = ''; if (wt) toast('Saved. Waiting for ' + (role() === 'player' ? 'your' : 'a') + ' parent\u2019s OK'); else if (ok) toast((ok === 1 ? 'Your ' : '') + ok * NC + ' cards are ready. Tap \u201cAdd to packs\u201d when you like them.'); draw();
  }
  function dropPhoto(id) {
    var L = phs(), i = L.findIndex(function (p) { return p.id === id; }); if (i < 0) return; L.splice(i, 1); delete MEM[id]; idbPut(id, ''); keepList();
    if (net()) rpc('dz_tcard_del', { p_tok: TOK, p_id: id }).catch(function () { toast('Couldn\u2019t remove it from the team. Try again.'); load(true); });
  }

  /* ---- the card ---- */
  function cardHTML(c, o) {
    o = o || {}; var par = o.par && o.par !== 'base' && safe(function () { return PAR[o.par]; }, null), u = !o.big && ART[artKey(c)];
    var say = c.n + (c.num ? ' #' + c.num : '') + (c.pos ? ', ' + c.pos : '') + ', ' + c.dn + ' card' + (par ? ', ' + par[0] : '');
    return '<div class="tcd k-' + c.r + ' d-' + c.d + (c.die ? ' die' : '') + (par ? ' par' : '') + (o.cls ? ' ' + o.cls : '') + '"' + (par ? ' style="--pc:' + par[3] + '"' : '') + '><div class="t-cf"><img class="t-art" alt="' + E(say) + '" draggable="false" data-tca="' + E(c.id) + '"' + (o.big ? ' data-big="1"' : '') + (u ? ' src="' + u + '" data-ok="1" data-seen="1"' : '') + '>' +
      (c.die ? '' : '<i class="t-foil"></i>') + '</div>' + (par ? '<span class="t-chip">' + E(par[0]) + (o.sn ? ' \u00b7 ' + E(o.sn) : '') + '</span>' : '') + '</div>';
  }
  function lockHTML(c) { return '<div class="tcd lock"><div class="t-cf"><b>?</b><span>' + E(c.dn) + '</span><small>' + E(c.n) + '<br>No. ' + c.no + '</small></div></div>'; }
  if (typeof tcard === 'function') { var _tc = tcard; tcard = function (c, big) { var b = c && BY[c.id]; if (!b) return /^tc:/.test((c && c.id) || '') ? '' : _tc.apply(this, arguments); return '<div class="tc tcx' + (big ? ' big' : '') + '">' + cardHTML(b, { par: c.par, sn: c.sn, big: big }) + '</div>'; }; }

  /* ---- screens ---- */
  function draw() { if (safe(function () { return view; }, '') === 'zcards') render(); }
  function grid(L, fn, cls) { return '<div class="tc-grid' + (cls ? ' ' + cls : '') + '">' + L.map(fn).join('') + '</div>'; }
  function page() {
    var r = role(), t = tc(), P = people(), mw = mineWho(), all = phs();
    if (V.edit) { var ep = all.filter(function (p) { return p.id === V.edit; })[0]; if (ep && canEdit(ep)) return editPage(ep); V.edit = ''; }
    if (V.pk) { var pp = all.filter(function (p) { return p.id === V.pk; })[0]; if (pp && canEdit(pp)) return packPage(pp); V.pk = ''; }
    if (!V.who || !P.some(function (x) { return x.who === V.who; })) V.who = (P[0] || {}).who || '';
    reg(); load(false);
    var SP = !!(window.zPass && zPass.on()), mk = (t.pub || SP) && t.mkt !== false, TB = window.zCardShop ? { player: [SP && ['pass', 'Season pass'], ['make', 'My cards'], t.pub && ['packs', 'Packs'], (t.pub || SP) && ['binder', 'Binder'], mk && ['market', 'Market'], mk && ['trades', 'Trades']].filter(Boolean), coach: [window.zPass && ['pass', 'Season pass'], ['make', 'Photos'], ['packs', 'Packs'], ['market', 'Market']].filter(Boolean), parent: SP ? [['make', 'Cards'], ['pass', 'Season pass']] : null }[r] : null, bd = TB && r === 'player' ? zCardShop.badge() : 0; if (TB && TB.length < 2) TB = null;
    if (TB && !TB.some(function (x) { return x[0] === V.tab; })) V.tab = r === 'player' && SP ? 'pass' : r === 'player' && t.pub && all.length ? 'packs' : 'make';
    var h = U.title('Team cards', r === 'coach' ? 'zteam' : r === 'parent' ? 'zpm' : 'me', E(S.team) + ' \u00b7 ' + E(t.yr) + ' set');
    if (TB) { h += '<div class="sm-seg tc-tabs" role="group" aria-label="Team cards">' + TB.map(function (x) { var on = V.tab === x[0]; return '<button type="button" data-tc="tab:' + x[0] + '" class="' + (on ? 'on' : '') + '" aria-pressed="' + on + '">' + x[1] + (x[0] === 'trades' && bd ? '<em>' + bd + '</em>' : '') + '</button>'; }).join('') + '</div>'; if (V.tab !== 'make') return h + (r === 'parent' ? zPass.parent() : zCardShop.html(V.tab)); }
    h += parentHTML(P);
    var kid1 = r === 'parent' && P.length === 1 ? E(String(P[0].n).split(' ')[0]) : 'your player';
    if (r === 'parent' && !P.length) h += '<div class="sm-note">Cards are for the players. Once your coach links you to your player, you can add their photo here.</div>';
    else h += '<div class="sm-card tc-make"><div class="sm-card-h"><b>' + (r === 'parent' ? 'Make cards for ' + kid1 : 'Make your own cards') + '</b></div><small class="tc-sub">Add a photo of ' + (r === 'parent' ? kid1 : r === 'coach' ? 'yourself or any player' : 'yourself') + '. The app cuts ' + (r === 'parent' ? 'them' : 'you') + ' out of it and builds ' + NC + ' cards. They go into packs only when you tap \u201cAdd to packs\u201d.</small>' +
      (P.length > 1 ? '<label class="sm-lbl" for="tc-who">' + (r === 'parent' ? 'Which player is in the photo?' : 'Who is in the photo?') + '</label><div class="sm-dd"><select id="tc-who">' + P.map(function (x) { return '<option value="' + E(x.who) + '"' + (x.who === V.who ? ' selected' : '') + '>' + E(x.label) + '</option>'; }).join('') + '</select></div>' : '') +
      (needYes(V.who) ? askHTML(V.who) : '<label class="cta tc-add' + (V.busy ? ' busy' : '') + '">\uD83D\uDCF7 ' + (V.busy ? 'Working\u2026' : 'Add a photo') + '<input type="file" id="tc-files" accept="image/*" multiple hidden' + (V.busy ? ' disabled' : '') + '></label>') +
      (V.busy ? '<p class="sm-fine" role="status">' + E(V.busy) + '</p>' : '') + (V.note ? '<p class="sm-fine tc-warn" role="alert">' + E(V.note) + '</p>' : '') +
      '<div class="tc-who"><b>Who can see it?</b><p>' + (asks() && r === 'player' ? 'Your parent OKs each photo first. ' : asks() && r === 'coach' ? 'A player\u2019s photo waits for a parent\u2019s OK first. ' : '') + 'Only ' + (r === 'coach' ? 'that person, their family and coaches' : r === 'parent' ? 'your family and the coaches' : 'you, your family and your coaches') + ', until someone taps \u201cAdd to packs\u201d. Then the whole team can. \u201cRemove\u201d deletes the photo and every card made from it.</p></div></div>';
    var mineP = r === 'coach' ? all.filter(function (p) { return p.who === 'u:' + myId(); }) : all.filter(function (p) { return mw[p.who] || p.who === 'u:' + myId(); });   /* a parent's own from before Dec 29 stay, so they can remove them */
    if (mineP.length) h += '<h2 class="sm-sec">' + (r === 'parent' ? 'Your player\u2019s cards' : 'Your cards') + ' <span class="tc-n">' + mineP.length * NC + '</span></h2>' + mineP.map(setHTML).join('');
    else if (P.length) h += '<div class="tc-empty"><div class="tc-sil"></div><b>No cards yet</b><small>Add a photo and your set shows up here.</small></div>';
    var C = cards();
    if (r === 'coach') {
      var oth = all.filter(function (p) { return p.who !== 'u:' + myId(); });
      if (oth.length) h += '<h2 class="sm-sec">Everyone\u2019s cards <span class="tc-n">' + oth.length * NC + '</span></h2>' + oth.map(setHTML).join('');
      var none = roster().filter(function (p) { return !all.some(function (x) { return x.who === 'p:' + p.id; }); });
      if (none.length && all.length) h += '<p class="sm-fine">No cards yet: ' + E(none.map(function (p) { return p.n; }).join(', ')) + '.</p>';
      return h;
    }
    if (r === 'parent' && (t.pub || SP)) { var rest = all.filter(function (p) { return !mw[p.who] && inPk(p).length; }); h += rest.length ? '<h2 class="sm-sec">The team\u2019s set <span class="tc-n">' + rest.reduce(function (n, p) { return n + inPk(p).length; }, 0) + ' cards</span></h2>' + grid(rest, function (p) { var c = cardsOf(p)[0]; c.no = (BY[c.id] || {}).no || ''; return '<div class="tc-cell">' + tap(c, cardHTML(c)) + '</div>'; }) : ''; }
    if (r === 'parent' && (t.pub || SP)) h += '<p class="sm-fine">Players earn packs by finishing homework and drills. No real money is used.</p>';
    return h;
  }
  /* one photo's cards in a row you swipe through */
  function tap(c, h, o) { return '<button type="button" class="tc-tap" data-tc="big:' + E(c.id) + ':' + E((o && o.par) || '') + ':' + E((o && o.sn) || '') + '">' + h + '</button>'; }
  /* tap a card to see it big */
  function bigCard(v) {
    var m = v.match(/^(tc:[^:]+):([^:]*):(.*)$/), c = m && BY[m[1]]; if (!c) return; var from = document.activeElement, d = document.createElement('div'); d.id = 'tc-view'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', c.dn + ' card');
    var lv = !m[2] && window.zPass ? zPass.lvl(c) : 0, bk = window.zPass ? zPass.back(c) : '';
    d.innerHTML = '<div class="tc-vw"><div class="tc-fl"><div class="tc-fr">' + cardHTML(c, { big: 1, par: m[2], sn: m[3], cls: lv ? 'up' + lv : '' }) + '</div>' + (bk ? '<div class="tc-bk" aria-hidden="true">' + bk + '</div>' : '') + '</div></div><p><b>' + E(c.dn) + '</b> ' + c.kn + (c.no ? ' \u00b7 No. ' + c.no : '') + '</p><div class="tc-vb">' + (bk ? '<button type="button" class="ts-b tc-flip" aria-pressed="false">See the back</button>' : '') + '<button type="button" class="cta">Close</button></div>';
    var flip = function () { var on = d.querySelector('.tc-fl').classList.toggle('on'), fb = $('.tc-flip', d); fb.textContent = on ? 'See the front' : 'See the back'; fb.setAttribute('aria-pressed', on); $('.tc-bk', d).setAttribute('aria-hidden', !on); };
    var shut = function () { d.remove(); document.removeEventListener('keydown', key, true); if (from && from.isConnected) from.focus(); }, key = function (e) { if (e.key === 'Escape') { e.stopPropagation(); shut(); } if (e.key === 'Tab') { e.preventDefault(); var fb = $('.tc-flip', d); if (fb) (document.activeElement === fb ? $('.cta', d) : fb).focus(); } };
    d.addEventListener('click', function (e) { e.stopPropagation(); if (bk && e.target.closest('.tc-vw,.tc-flip')) return flip(); if (!e.target.closest('.tc-vw')) shut(); }); document.addEventListener('keydown', key, true); addEventListener('hashchange', shut, { once: true }); document.body.appendChild(d); $('.cta', d).focus();
  }
  function setHTML(ph) {
    var C = cardsOf(ph); if (!C.length) return ''; C.forEach(function (c) { c.no = (BY[c.id] || {}).no || ''; });
    return '<div class="tc-set"><div class="tc-seth"><b>' + E(C[0].n) + '</b>' + (canEdit(ph) ? '<span><button type="button" class="lnk" data-tc="edit:' + E(ph.id) + '">Adjust</button><button type="button" class="lnk" data-tc="rm:' + E(ph.id) + '">' + (V.rm === ph.id ? 'Tap again. Its cards leave every binder' : 'Remove') + '</button></span>' : '') + '</div>' +
      '<div class="tc-strip">' + C.map(function (c) { var lv = window.zPass ? zPass.lvl(c) : 0; return '<div class="tc-cell">' + tap(c, cardHTML(c, { cls: lv ? 'up' + lv : '' })) + '<small class="tc-kn">' + (lv ? ['', 'Color', 'Gold', 'Diamond'][lv] : c.kn) + '</small></div>'; }).join('') + '</div>' + packRow(ph) + '</div>';
  }
  function packRow(ph) {
    var n = inPk(ph).length; if (!canEdit(ph)) return '';
    if (ph.wait) return '<div class="tc-pk"><span><b>' + (guards(pidOf(ph.who)) ? 'Waiting for your OK' : 'Waiting for a parent\u2019s OK') + '</b><small>' + (guards(pidOf(ph.who)) ? 'Say yes or no at the top of this page.' : 'It can go in packs after they say yes.') + '</small></span></div>';
    return '<div class="tc-pk' + (n ? ' in' : '') + '"><span><b>' + (n ? n + ' of ' + NC + ' in packs' : 'Not in packs yet') + '</b><small>' + (n ? 'Teammates can pull ' + (n === 1 ? 'it' : 'them') + (tc().pub ? '.' : ' once Coach turns packs on.') : 'Only you, family and coaches see these.') + '</small></span><button type="button" class="' + (n ? 'ts-b' : 'cta') + '" data-tc="pk:' + E(ph.id) + '">' + (n ? 'Change' : 'Add to packs') + '</button></div>';
  }
  /* pick which of the cards go into packs: all of them unless you say otherwise */
  function packPage(ph) {
    var C = cardsOf(ph), was = inPk(ph).length, n = V.sel.length;
    return U.title('Add to packs', '', E(C[0].n) + '. Tap a card to leave it out.') + '<div class="tc-grid three ts-pick tc-pick">' + C.map(function (c) { var on = V.sel.indexOf(c.d) >= 0; return '<div class="tc-cell"><button type="button" class="tc-tap' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-tc="pks:' + c.d + '">' + cardHTML(c) + '</button><small class="tc-kn">' + E(c.dn) + '</small></div>'; }).join('') + '</div>' +
      '<p class="sm-fine">Everyone on the team can see and pull the cards you add. If you take one out later, players keep the copies they already have.</p>' +
      '<div class="ts-stick tc-pkgo"><button type="button" class="cta ts-wide" data-tc="pkgo"' + (n || was ? '' : ' aria-disabled="true"') + '>' + (n ? (was ? 'Save: ' + n + ' card' + (n === 1 ? '' : 's') + ' in packs' : 'Add ' + n + ' card' + (n === 1 ? '' : 's') + ' to packs') : was ? 'Take them all out of packs' : 'Pick at least one card') + '</button><div class="sm-two"><button type="button" class="ts-b" data-tc="pkall">' + (n === NC ? 'Pick none' : 'Pick all ' + NC) + '</button><button type="button" class="ts-b" data-tc="pkx">Cancel</button></div></div>';
  }
  function editPage(ph) {
    setTimeout(live, 0);
    var C = cardsOf(ph), c = C[V.ed || 0] || C[0]; c.no = (BY[c.id] || {}).no || '';
    return U.title('Adjust your cards', '', 'Drag the picture to move it. It changes all ' + NC + ' cards.') + '<div class="tc-edit"><div class="tc-big" id="tc-drag">' + '<div class="tcd drag"><div class="t-cf"><canvas id="tc-cv" role="img" aria-label="Your card"></canvas></div></div></div>' +
      '<label class="sm-lbl" for="tc-ed">Design to look at</label><div class="sm-dd"><select id="tc-ed">' + C.map(function (x, i) { return '<option value="' + i + '"' + (x.id === c.id ? ' selected' : '') + '>' + x.dn + '</option>'; }).join('') + '</select></div>' +
      '<label class="sm-lbl" for="tc-z">Size</label><input type="range" id="tc-z" min="0.6" max="1.8" step="0.01" value="' + (+ph.z || 1) + '">' +
      '<label class="sm-lbl" for="tc-n">Name on the card</label><input id="tc-n" maxlength="30" value="' + E(c.n) + '">' +
      '<div class="sm-two"><div><label class="sm-lbl" for="tc-p">Position</label><input id="tc-p" maxlength="6" value="' + E(c.pos || '') + '"></div><div><label class="sm-lbl" for="tc-u">Number</label><input id="tc-u" maxlength="3" inputmode="numeric" value="' + E(c.num || '') + '"></div></div>' +
      '<label class="sm-lbl" for="tc-q">Cover Star line</label><div class="sm-dd"><select id="tc-q"><option value="">None: \u201cReady for ' + E(tc().yr) + '\u201d</option>' + LINES.map(function (x) { return '<option' + (x === ph.q ? ' selected' : '') + '>' + E(x) + '</option>'; }).join('') + '</select></div>' +
      '<button type="button" class="cta" style="margin-top:14px;width:100%" data-tc="ok">\u2713 Looks good</button></div>';
  }
  if (typeof go === 'function') { var _go = go; go = function () { V.pk = ''; return _go.apply(this, arguments); }; }
  addEventListener('hashchange', function () { V.pk = ''; });
  U.view('zcards', 'coach parent player', { coach: 'team', parent: 'pay', player: 'me' }, page);

  /* ---- taps ---- */
  function cur() { return phs().filter(function (p) { return p.id === V.edit; })[0]; }
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t) return;
    if (t.id === 'tc-files') { var f = [].slice.call(t.files || []); t.value = ''; if (f.length) { if (S.peek) return toast('This is a preview. Nothing is saved.'); addFiles(f); } return; }
    if (t.id === 'tc-who') { V.who = t.value; draw(); return; }
    if (t.id === 'tc-ed') { V.ed = +t.value; draw(); }
    if (t.id === 'tc-q' && cur()) { cur().q = t.value; var ci = DES.findIndex(function (d) { return d[0] === 'cover'; }); V.ed = ci; draw(); }
  });
  var liveT = 0;
  function live() { if (liveT) return; liveT = requestAnimationFrame(function () { liveT = 0; var ph = V.edit && cur(), cv = $('#tc-cv'); if (!ph || !cv) return; var c = cardsOf(ph)[V.ed || 0];
    if (!MEM[ph.id]) { ask(ph.id); setTimeout(live, 400); return; }
    Promise.all([CardArt.ready(), look(), person_(ph.id)]).then(function (r) { if (!r[2] || !cv.isConnected) return; var k = CardArt.render(c.d, CardArt.photo(ph.id, r[2], ph.b), info(c), r[1], 1); cv.width = k.width; cv.height = k.height; cv.getContext('2d').drawImage(k, 0, 0); cv.dataset.ok = '1'; }); }); }
  document.addEventListener('input', function (e) {
    var t = e.target, ph = V.edit && cur(); if (!ph || !t) return;
    if (t.id === 'tc-z') ph.z = +t.value; else if (t.id === 'tc-n') ph.n = t.value; else if (t.id === 'tc-p') ph.pos = t.value; else if (t.id === 'tc-u') ph.num = t.value.replace(/\D/g, ''); else return;
    live();
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-tc]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation();
    var a = b.dataset.tc.split(':'), k = a[0], v = a.slice(1).join(':');
    if (k === 'big') return bigCard(v);
    if (k === 'tab') { V.tab = v; draw(); scrollTo(0, 0); return; }
    if (S.peek) return toast('This is a preview. Nothing is saved.');
    if (k === 'yes1') return setYes(v, true);
    if (k === 'yes0') { if (V.stop !== v) { V.stop = v; return draw(); } V.stop = ''; return setYes(v, false); }
    if (k === 'okyes') return okPhoto(v, true);
    if (k === 'okno') { if (V.no !== v) { V.no = v; return draw(); } V.no = ''; return okPhoto(v, false); }
    if (k === 'ask') return askParent(v);
    if (k === 'rm') { if (V.rm !== v) { V.rm = v; draw(); return; } V.rm = ''; dropPhoto(v); toast('Removed'); draw(); }
    if (k === 'pk') { var pq = phs().filter(function (p) { return p.id === v; })[0]; if (!pq) return; V.pk = v; V.y = scrollY; V.sel = inPk(pq).length ? inPk(pq) : DES.map(function (d) { return d[0]; }); draw(); return scrollTo(0, 0); }
    if (k === 'pks') { var si = V.sel.indexOf(v); if (si >= 0) V.sel.splice(si, 1); else V.sel.push(v); return draw(); }
    if (k === 'pkall') { V.sel = V.sel.length === NC ? [] : DES.map(function (d) { return d[0]; }); return draw(); }
    if (k === 'pkx' || k === 'pkgo') { var pg = phs().filter(function (p) { return p.id === V.pk; })[0]; if (k === 'pkgo') { if (!pg || (!V.sel.length && !inPk(pg).length)) return toast('Pick at least one card'); setPk(pg, V.sel.slice()); if (window.zCardShop) zCardShop.fresh(); } V.pk = ''; draw(); return scrollTo(0, V.y || 0); }
    if (k === 'edit') { V.edit = v; V.ed = 0; V.rm = ''; draw(); scrollTo(0, 0); }
    if (k === 'ok') { var ph = cur(); V.edit = ''; if (ph) { keepList(); push(ph).catch(function () { toast('Couldn\u2019t save that to the team. Try again.'); }); } toast('Saved'); draw(); }
  }, true);
  var D = null;
  document.addEventListener('pointerdown', function (e) { var el = e.target.closest && e.target.closest('#tc-drag .tcd'), ph = el && cur(); if (!ph) return; D = { x: e.clientX, y: e.clientY, ox: +ph.x || 0, oy: +ph.y || 0, w: el.clientWidth, h: el.clientHeight, ph: ph }; e.preventDefault(); });
  document.addEventListener('pointermove', function (e) { if (!D) return; D.ph.x = Math.round(Math.max(-60, Math.min(60, D.ox + (e.clientX - D.x) / D.w * 100))); D.ph.y = Math.round(Math.max(-60, Math.min(60, D.oy + (e.clientY - D.y) / D.h * 100))); live(); });
  document.addEventListener('pointerup', function () { D = null; });
  document.addEventListener('pointercancel', function () { D = null; });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-a="xpdone"]') && safe(function () { return view; }, '') === 'zcards') setTimeout(draw, 30); }, true);

  window.zTeamCards = { inUse: function () { return !!sheet || !!G; }, pool: pool, inPk: inPk, setPk: setPk, hero: heroOf, heroSet: heroSet, cards: cards, get: function (id) { return BY[id]; }, html: cardHTML, lock: lockHTML, tap: tap, pic: pic, extra: extra, look: function () { return Promise.all([CardArt.ready(), look()]).then(function (r) { return r[1]; }); }, draw: draw, net: net, live: real, okey: okey, roster: roster, tc: tc,
    person: function (id) { return have(id).then(function (ok) { return ok ? person_(id) : null; }); }, art: ART, add: addFiles, addCut: addCut, cutout: cutout, mem: MEM, reg: reg, refresh: function () { return load(true); }, photos: phs, V: V };
  reg();
})();

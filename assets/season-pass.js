/* The season pass (Dec 24, 2026): "Around the Bases". 72 stops, 18 to each base, for any team, any time of year.
   Built on the youth research in parent-guide.js (SCI):
   - A stop is a day's practice, not game time: finish the homework due that day, or do two drills or practices (todayState). One a day, five a week, so there's room to rest. Arcade games never move it.
   - One mission a week, picked from three, is worth a bonus stop.
   - Nothing expires, nobody is ranked, nothing is for sale, and there are no "falling behind" messages.
   - Prizes mostly make the player's OWN cards better. Packs are a few stops along the way. Two mystery stops a base.
   - Checkpoints ask baseball questions, and the ones he missed come back at the next one.
   - The team runs the bases together: everyone's stops add up, and each base is a pack for every player.
   Saved on the player as p.sp = {y: season start, n, d: [days that earned a stop], m: {monday: mission}, o: {stop: 1 opened},
   up: {design: level}, q: [questions to bring back], qd: {day: questions answered}, aw: [coach's awards], mo: {month: drills}}.
   Team: S.tc.sp = {on, start, goal (team stops to each base)}. Packs come from the database (dz_tc_pass), once each.
   Loads after card-shop.js. */
(function () {
  if (!window.zCardShop || !window.zUI) return;
  var K = zTeamCards, C = zCardShop, U = zUI, E = U.E, N = 72, LEG = 18, WEEK = 5, BASE = ['1st base', '2nd base', '3rd base', 'Home plate'];
  var AT = { 0: 'pack', 2: 'up', 4: 'ck', 5: 'pack', 8: 'up', 11: 'pack', 12: 'ck', 14: 'up', 17: 'base' }, STEPS = [1, 3, 6, 7, 9, 10, 13, 15, 16];
  var UP = ['', 'Color', 'Gold', 'Diamond'], WHY = ['Hustle', 'Great teammate', 'Never quit', 'Big improvement', 'First to help', 'Brave try', 'Great question', 'Leader'];
  function safe(f, d) { try { var v = f(); return v == null ? d : v; } catch (e) { return d; } }
  function $(s, r) { return (r || document).querySelector(s); }
  function sp() { var x = S.tc && S.tc.sp; return x && x.on && /^\d{4}-\d\d-\d\d$/.test(x.start || '') ? x : null; }
  function monday(d) { var x = new Date((d || today()) + 'T12:00:00'); return addDays(d || today(), -((x.getDay() + 6) % 7)); }
  function pl(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function kid() { var r = U.role(); if (r === 'player') return safe(function () { return me(); }, null); if (r === 'parent') { var L = safe(function () { return kidsOf(); }, []) || []; return L.filter(function (p) { return p.id === V.kid; })[0] || L[0] || null; } return null; }
  function mine(p) { return !!p && U.role() === 'player' && !S.peek; }
  function rnd(s) { return hash(String(s)) % 9973 / 9973; }

  /* ---- a player's pass ---- */
  function st(p) {
    var x = p.sp = p.sp || {}, s = sp(); ['d', 'q', 'aw'].forEach(function (k) { if (!Array.isArray(x[k])) x[k] = []; }); ['m', 'o', 'up', 'qd', 'mo'].forEach(function (k) { if (!x[k] || typeof x[k] !== 'object') x[k] = {}; });
    if (s && x.y !== s.start) { x.y = s.start; x.d = []; x.m = {}; x.o = {}; x.qd = {}; x.n = 0; }   /* a new season: stops start over; card upgrades and awards stay */
    x.n = Math.min(N, x.d.length + Object.keys(x.m).filter(function (k) { return x.m[k].done; }).length); return x;
  }
  function kind(p, n) { var i = (n - 1) % LEG; if (AT[i]) return AT[i]; return myst(p, n) ? 'myst' : 'step'; }
  function myst(p, n) { var leg = Math.floor((n - 1) / LEG), i = (n - 1) % LEG, a = Math.floor(rnd(p.id + sp().start + leg) * STEPS.length), b = (a + 1 + Math.floor(rnd(leg + p.id + 'b') * (STEPS.length - 1))) % STEPS.length; return i === STEPS[a] || i === STEPS[b]; }
  function surprise(p, n) { var r = rnd(n + ':' + p.id + sp().start); return r < .45 ? 'pack' : r < .75 ? 'up' : 'xp'; }
  function weekDays(x) { var w = monday(); return x.d.filter(function (d) { return d >= w; }).length; }
  function reps(p, from, cat) { return (p.log || []).filter(function (l) { return l.d >= from && (!cat || (DR[l.id] || {}).c === cat); }).length; }
  function logged(p, from) { return (p.xtra || []).filter(function (l) { return l.d >= from; }).length; }
  /* has today been earned? Homework due today has to be done. Past that it's two drills (homework, extra or logged), or
     one if that was all the homework he had. Overdue homework never blocks a stop. must = due today, open = any left. */
  function todayState(p) {
    var t = today(), H = (p.hw || []).filter(function (h) { return !h.on || h.on <= t || h.done === t; }), left = H.filter(function (h) { return !h.done; }), must = left.filter(function (h) { return (h.due || h.on || h.at) === t; }).length, hd = H.filter(function (h) { return h.done === t; }), lg = (p.log || []).filter(function (l) { return l.d === t; }), ids = {};
    lg.forEach(function (l) { ids[l.id] = 1; }); var did = lg.length + hd.filter(function (h) { return !ids[h.id]; }).length + logged(p, t), need = hd.length && !left.length ? 1 : 2;
    return { must: must, open: left.length, did: did, more: Math.max(0, need - did), ok: !must && did >= need };
  }

  /* ---- missions: pick one of three each week ---- */
  function least(p) { var L = CATS.filter(function (c) { return ['fun', 'throw', 'pitch', 'arm', 'iq'].indexOf(c.k) < 0; }), w = monday(); return L.slice().sort(function (a, b) { return ((p.cats || {})[a.k] || 0) - reps(p, w, a.k) - ((p.cats || {})[b.k] || 0) + reps(p, w, b.k) || rnd(w + a.k) - rnd(w + b.k); })[0]; }
  function missions(p) { var c = least(p); return [{ k: 'arm', t: 'Take care of your arm', s: '3 arm care drills', n: 3 }, { k: 'new', c: c.k, t: 'Try something new', s: '2 ' + c.n.toLowerCase() + ' drills', n: 2 }, { k: 'iq', t: 'Baseball brain', s: 'Answer 10 questions', n: 10 }]; }
  function mdone(p, m) { var w = monday(); if (m.k === 'iq') { var q = st(p).qd; return Object.keys(q).reduce(function (a, d) { return a + (d >= w ? q[d] : 0); }, 0); } return reps(p, w, m.k === 'new' ? m.c : 'arm'); }

  /* ---- counting ---- */
  function credit(p) {
    var s = sp(); if (!p || p.tmp || !s || S.peek || today() < s.start) return false; var x = st(p), t = today(), was = x.n, w = monday(), m = x.m[w];
    if (was < N && x.d.indexOf(t) < 0 && weekDays(x) < WEEK && todayState(p).ok) x.d.push(t);
    if (m && !m.done && mdone(p, m) >= m.n) m.done = t;
    st(p); return x.n > was ? x.n : 0;
  }
  function check(p, quiet) { var n = credit(p); if (n) { safe(function () { save(); }); C.fresh(); if (!quiet) setTimeout(function () { toast(n >= N ? 'Home run! You made it all the way around.' : 'New stop on your season pass: ' + n + ' of ' + N); }, 1900); } return n; }
  if (typeof award === 'function') { var _aw = award; award = function (p) { var r = _aw.apply(this, arguments); safe(function () { if (U.role() === 'player') check(p); }); return r; }; }
  if (typeof doDrill === 'function') { var _dd = doDrill; doDrill = function (p) { safe(function () { if (!p.tmp) { var m = today().slice(0, 7), x = st(p); x.mo[m] = (x.mo[m] || 0) + 1; } }); return _dd.apply(this, arguments); }; }
  /* a coach's award arrives as an inbox note */
  if (typeof mergeInbox === 'function') { var _mi = mergeInbox; mergeInbox = function (p, items) {
    var ch = false; (items || []).forEach(function (it) { if (it && it.kind === 'spa' && WHY.indexOf(it.why) >= 0 && !(p.got || {})[it.aid]) { var x = st(p); if (x.aw.some(function (a) { return a.id === it.aid; })) return; x.aw.unshift({ id: it.aid, w: it.why, d: String(it.at || today()).slice(0, 10) }); x.aw = x.aw.slice(0, 40); (p.shouts = p.shouts || []).push({ t: '\uD83C\uDFC5 Coach gave you an award: ' + it.why, at: it.at || today(), aid: it.aid }); ch = true; } });
    return _mi(p, items) || ch; }; }

  /* ---- drawing ---- */
  var V = { leg: -1, kid: '', sure: '', who: '', why: WHY[0] };
  var IC = {
    pack: '<path d="M6 3h12l1 3v15H5V6z"/><path d="M5 7h14M12 11l1.2 2.5 2.8.3-2.1 1.9.6 2.7-2.5-1.4-2.5 1.4.6-2.7L8 13.8l2.8-.3z"/>', up: '<path d="M12 20V6M6 12l6-6 6 6"/>', ck: '<path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 17.5v.2"/>',
    step: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', base: '<path d="M12 3l9 9-9 9-9-9z"/>', myst: '<path d="M4 10h16v10H4zM3 6h18v4H3zM12 6v14M12 6c-5 0-5-4-2.5-4S12 6 12 6zm0 0c5 0 5-4 2.5-4S12 6 12 6z"/>', lock: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>'
  };
  function ic(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[k] || '') + '</svg>'; }
  /* the diamond: home at the bottom, first on the right; v = 0 to 1 around it */
  function pt(v) { var P = [[150, 232], [262, 128], [150, 24], [38, 128], [150, 232]], s = Math.min(3.9999, Math.max(0, v * 4)), i = s | 0, f = s - i; return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; }
  function diamond(v, label, mini) {
    var a = pt(v), d = 'M150 232 262 128 150 24 38 128Z', L = 4 * 152.8, B = [[262, 128], [150, 24], [38, 128]].map(function (p, i) { return '<rect class="b' + (v >= (i + 1) / 4 ? ' on' : '') + '" x="' + (p[0] - 13) + '" y="' + (p[1] - 13) + '" width="26" height="26" rx="4" transform="rotate(45 ' + p + ')"/>'; }).join('');
    return '<svg class="sp-dia" viewBox="0 0 300 262" role="img" aria-label="' + E(label) + '"><path class="g" d="' + d + '"/><path class="l" d="' + d + '"/><path class="p" d="' + d + '" stroke-dasharray="' + (L * v).toFixed(1) + ' ' + L * 2 + '"/>' + B + '<path class="b h' + (v >= 1 ? ' on' : '') + '" d="M133 220h34v14l-17 14-17-14z"/><circle class="r" cx="' + a[0] + '" cy="' + a[1] + '" r="' + (mini ? 11 : 13) + '"/></svg>';
  }
  function say(n) { return n >= N ? 'All the way home' : n % LEG === 0 && n ? 'Safe at ' + BASE[n / LEG - 1] : pl(LEG - n % LEG, 'stop') + ' to ' + BASE[Math.floor(n / LEG)]; }
  function ready(p, x) { for (var i = 1; i <= x.n; i++) if (!x.o[i]) return i; return 0; }
  var WORDS = { pack: 'A pack', up: 'Upgrade one of your cards', ck: 'Checkpoint: 3 questions', step: 'Stop', base: 'A pack and your base patch', myst: 'Stop' };
  function legHTML(p, x, leg) {
    var h = '<ol class="sp-path">', nx = ready(p, x); for (var i = 0; i < LEG; i++) { var n = leg * LEG + i + 1, k = kind(p, n), op = !!x.o[n], got = n <= x.n, face = k === 'myst' ? (op ? 'myst' : 'step') : k, row = i / 3 | 0, col = row % 2 ? 2 - i % 3 : i % 3;
      h += '<li class="k-' + face + (op ? ' op' : got ? ' got' : '') + (n === nx ? ' nx' : '') + '" style="grid-row:' + (row + 1) + ';grid-column:' + (col + 1) + '"><button type="button" data-sp="stop:' + n + '" aria-label="Stop ' + n + ', ' + (k === 'myst' && op ? 'mystery stop' : WORDS[k]) + (op ? ', opened' : got ? ', ready to open' : ', not reached yet') + '"><i>' + ic(op && (face === 'step' || face === 'ck') ? 'step' : face === 'step' && !got ? '' : face) + '</i><b>' + (k === 'base' ? BASE[leg].replace(' base', '').replace(' plate', '') : n) + '</b></button></li>'; }
    return h + '</ol>';
  }
  function missHTML(p, x, can) {
    var w = monday(), m = x.m[w], h = '<h2 class="sm-sec">This week\u2019s mission</h2>';
    if (m) { var d = Math.min(m.n, mdone(p, m)); return h + '<div class="sm-card sp-mis"><div class="sm-card-h"><b>' + E(m.t) + '</b><em>' + (m.done ? 'Done: +1 stop' : d + ' of ' + m.n) + '</em></div><small class="tc-sub">' + E(m.s) + ' by Sunday for a bonus stop.' + (m.done ? ' Nice work sticking with it. New missions on Monday.' : '') + '</small><i class="sp-bar" style="--v:' + d / m.n * 100 + '%"></i>' + (!m.done && can ? (m.k === 'iq' ? '<button type="button" class="ts-b ts-wide" data-sp="quiz">Answer some questions</button>' : '<button type="button" class="ts-b ts-wide" data-sp="drills:' + (m.k === 'new' ? m.c : 'arm') + '">Find a drill</button>') : '') + '</div>'; }
    if (!can) return h + '<p class="sm-fine">Not picked yet. ' + E(p.n.split(' ')[0]) + ' chooses one of three.</p>';
    return h + '<p class="sm-fine sp-t">Pick the one you want. It\u2019s worth a bonus stop.</p><div class="sp-pick">' + missions(p).map(function (m) { return '<button type="button" data-sp="pick:' + m.k + '"><b>' + E(m.t) + '</b><small>' + E(m.s) + '</small></button>'; }).join('') + '</div>';
  }
  function teamHTML(o) {
    var T = C.state() && C.state().sp; if (!T) return ''; var g = T.goal, b = Math.min(4, Math.floor(T.team / g)), to = b < 4 ? g * (b + 1) - T.team : 0, h = '<h2 class="sm-sec">The team\u2019s run</h2><div class="sm-card sp-team"><div>' + diamond(Math.min(1, T.team / (g * 4)), 'The team has ' + T.team + ' stops', 1) + '</div><div><b>' + pl(T.team, 'stop') + ' together</b><small>' + (b >= 4 ? 'The whole team made it home.' : pl(to, 'more stop') + ' and the team is at ' + BASE[b] + '. Everyone gets a pack.') + '</small></div></div>';
    if (o) for (var i = 1; i <= b; i++) if ((T.had || []).indexOf('t' + i) < 0) h += '<button type="button" class="cta ts-wide sp-tb" data-sp="team:' + i + '">Open your team pack for ' + BASE[i - 1] + '</button>';
    return h;
  }
  function awPics(p) { return K.photos().filter(function (f) { return f.who === 'p:' + p.id; })[0]; }
  function mineHTML(p, x) {
    var ph = awPics(p), up = Object.keys(x.up).filter(function (d) { return x.up[d]; }), h = '';
    if (up.length && ph) h += '<h2 class="sm-sec">Cards you\u2019ve upgraded</h2><div class="tc-strip sp-ups">' + up.map(function (d) { var c = K.get('tc:' + d + '-' + ph.id); return c ? '<div class="tc-cell">' + K.tap(c, K.html(c, { cls: 'up' + x.up[d] })) + '<small class="tc-kn">' + E(c.dn) + ' \u00b7 ' + UP[x.up[d]] + '</small></div>' : ''; }).join('') + '</div>';
    if (x.aw.length) h += '<h2 class="sm-sec">Coach\u2019s Awards <span class="tc-n">' + x.aw.length + '</span></h2><div class="tc-strip sp-aws">' + x.aw.map(function (a, i) { return '<div class="tc-cell">' + (ph ? '<button type="button" class="tc-tap" data-sp="aw:' + i + '"><img class="sp-aw" alt="Coach\u2019s Award: ' + E(a.w) + '" data-aw="' + E(p.id + '|' + i) + '"></button>' : '<div class="sm-card sp-awt"><b>' + E(a.w) + '</b><small>' + E(nice(a.d)) + '</small></div>') + '</div>'; }).join('') + '</div>' + (ph ? '' : '<p class="sm-fine">Add a photo and these become cards.</p>');
    return h;
  }
  function howHTML() { return '<details class="ts-odds"><summary>How the pass works</summary><ul class="sp-how"><li><b>Do your homework</b> to move up a stop: whatever is due today, or two drills if nothing is. No homework? Two drills or practices count.</li><li>One stop a day, up to 5 a week. Rest days are part of getting better.</li><li>Your weekly mission is a bonus stop.</li><li>Stops never expire, so a week off is fine.</li><li>Arcade games are for fun. They don\u2019t move the pass.</li><li>Each base has 4 packs, 3 card upgrades, 2 checkpoints and 2 mystery stops hidden along the way.</li><li>It\u2019s free for everyone. Nothing here is ever sold for money.</li></ul></details>' + (C.odds ? C.odds() : ''); }
  function heroHTML(p, x) {
    var t = todayState(p), nx = ready(p, x), wk = weekDays(x), can = mine(p), earned = x.d.indexOf(today()) >= 0, line = x.n >= N ? 'You went all the way around the bases.' : earned ? 'Today\u2019s stop is yours. See you tomorrow.' : wk >= WEEK ? 'That\u2019s 5 stops this week. Rest up. New ones start Monday.' : t.must ? 'Finish the homework due today (' + t.must + ' left) to move up.' : t.open ? (t.did ? 'One more homework drill moves you up.' : 'Do ' + (t.open === 1 ? 'your homework drill' : '2 of your homework drills') + ' today to move up.') : t.did ? 'One more drill or practice today moves you up.' : 'No homework right now. Two drills or practices move you up.';
    return '<section class="sp-hero"><div class="sp-dw">' + diamond(x.n / N, 'Stop ' + x.n + ' of ' + N) + '<div class="sp-mid"><b>' + x.n + '</b><small>of ' + N + ' stops</small></div></div><h2>' + say(x.n) + '</h2><p>' + (can ? line : pl(wk, 'stop') + ' this week. ' + (x.n < N ? 'A day of homework moves ' + E(p.n.split(' ')[0]) + ' up one.' : '')) + '</p>' + (can && nx ? '<button type="button" class="cta ts-wide" data-sp="stop:' + nx + '">Open stop ' + nx + '</button>' : can && !earned && wk < WEEK && x.n < N ? '<button type="button" class="cta ts-wide" data-sp="' + (t.open ? 'today' : 'drills') + '">' + (t.open ? 'Go to my homework' : 'Find a drill') + '</button>' : '') + '</section>';
  }
  function passHTML(p, full) {
    var x = st(p), cur = Math.min(3, Math.floor((ready(p, x) || x.n + (x.n % LEG || !x.n ? 0 : 1)) / LEG - (ready(p, x) && ready(p, x) % LEG === 0 ? 1 : 0))); cur = Math.max(0, cur); if (V.leg < 0) V.leg = cur;
    return heroHTML(p, x) + missHTML(p, x, mine(p)) + '<h2 class="sm-sec">The path to ' + BASE[V.leg] + '</h2><div class="sm-seg sp-legs" role="group" aria-label="Base">' + BASE.map(function (b, i) { return '<button type="button" data-sp="leg:' + i + '" class="' + (V.leg === i ? 'on' : '') + '" aria-pressed="' + (V.leg === i) + '">' + b.split(' ')[0] + '</button>'; }).join('') + '</div>' + legHTML(p, x, V.leg) + teamHTML(mine(p)) + mineHTML(p, x) + howHTML();
  }

  /* ---- coach ---- */
  function coachHTML() {
    var s = sp(), R = K.roster(), T = C.state() && C.state().sp, sw = '<div class="sm-seg ts-sw" role="group"><button type="button" data-sp="on:1" class="' + (s ? 'on' : '') + '" aria-pressed="' + !!s + '">On</button><button type="button" data-sp="on:0" class="' + (s ? '' : 'on') + '" aria-pressed="' + !s + '">Off</button></div>';
    var h = '<div class="sm-card"><div class="sm-card-h"><b>Season pass</b><em>' + (s ? 'On' : 'Off') + '</em></div><small class="tc-sub">Players go around the bases by finishing their homework, one stop a day. Prizes are upgrades to their own cards and a few packs. Free for everyone, and nothing expires.</small>' + sw + (s ? '<p class="sm-fine">Season started ' + E(nice(s.start)) + '. About 3 stops a week gets a player home in 24 weeks.</p>' : '') + '</div>'; if (!s) return h + howHTML();
    var per = Math.round((s.goal || 120) / Math.max(1, R.length)), w = monday(); h += teamHTML(false) + '<label class="sm-lbl" for="sp-goal">Team goal for each base</label><div class="sm-dd"><select id="sp-goal">' + [[7, 'Easier'], [10, 'Normal'], [13, 'Harder']].map(function (g) { var n = g[0] * Math.max(1, R.length); return '<option value="' + n + '"' + (n === s.goal ? ' selected' : '') + '>' + g[1] + ': ' + n + ' stops (' + g[0] + ' each)</option>'; }).join('') + ([7, 10, 13].some(function (g) { return g * Math.max(1, R.length) === s.goal; }) ? '' : '<option selected value="' + s.goal + '">' + s.goal + ' stops (about ' + per + ' each)</option>') + '</select></div>';
    if (!V.who || !R.some(function (p) { return p.id === V.who; })) V.who = (R[0] || {}).id || '';
    h += '<h2 class="sm-sec">Give a Coach\u2019s Award</h2><div class="sm-card"><small class="tc-sub">Saw something good? The player gets a card with their own photo on it, and it can\u2019t be bought.</small><div class="sm-two"><div><label class="sm-lbl" for="sp-who">Player</label><div class="sm-dd"><select id="sp-who">' + R.map(function (p) { return '<option value="' + E(p.id) + '"' + (p.id === V.who ? ' selected' : '') + '>' + E(p.n) + '</option>'; }).join('') + '</select></div></div><div><label class="sm-lbl" for="sp-why">For</label><div class="sm-dd"><select id="sp-why">' + WHY.map(function (y) { return '<option' + (y === V.why ? ' selected' : '') + '>' + E(y) + '</option>'; }).join('') + '</select></div></div></div><button type="button" class="cta ts-wide sp-tb" data-sp="give">' + (V.sure === 'give' ? 'Tap again to give it' : 'Give the award') + '</button></div>';
    h += '<h2 class="sm-sec">Where everyone is</h2><div class="sm-card ts-log">' + R.slice().sort(function (a, b) { return a.n.localeCompare(b.n); }).map(function (p) { var x = st(p), m = x.m[w]; return '<p><span><b>' + E(p.n) + '</b><small>' + pl(weekDays(x), 'stop') + ' this week' + (m ? ', mission: ' + E(m.t.toLowerCase()) + (m.done ? ' (done)' : '') : '') + '</small></span><em>' + x.n + ' of ' + N + '</em></p>'; }).join('') + '</div><p class="sm-fine">Only coaches see this list. Players see their own pass and the team\u2019s total.</p>';
    return h + '<button type="button" class="ts-b ts-wide sp-tb" data-sp="new">' + (V.sure === 'new' ? 'Tap again: everyone goes back to stop 0' : 'Start a new season') + '</button><p class="sm-fine">Card upgrades and awards carry over.</p>' + howHTML();
  }

  /* ---- sheets ---- */
  var sh = null, back = null;
  function sheet(h, label) { if (!sh) { back = document.activeElement; sh = document.createElement('div'); sh.id = 'sp-sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); document.body.appendChild(sh); document.body.classList.add('lock'); sh.addEventListener('click', function (e) { if (e.target === sh) shut(); }); document.addEventListener('keydown', keys, true); addEventListener('hashchange', shut); } sh.setAttribute('aria-label', label); sh.innerHTML = '<div class="ts-in"><button type="button" class="ts-close" data-sp="close">Close</button>' + h + '</div>'; var f = $('.cta,.sp-opts button', sh) || $('.ts-close', sh); f.focus({ preventScroll: true }); }
  function keys(e) { if (e.key === 'Escape') { e.stopPropagation(); shut(); } if (e.key === 'Tab') { var L = [].slice.call(sh.querySelectorAll('button:not([disabled])')), i = L.indexOf(document.activeElement); e.preventDefault(); if (L.length) L[(i + (e.shiftKey ? L.length - 1 : 1)) % L.length].focus(); } }
  function shut() { if (!sh) return; sh.remove(); sh = null; QS = null; document.body.classList.remove('lock'); document.removeEventListener('keydown', keys, true); removeEventListener('hashchange', shut); K.draw(); if (back && back.isConnected) back.focus({ preventScroll: true }); }
  /* what he has done, in his own numbers: progress, not praise for talent */
  function growth(p, n) {
    var x = st(p), m = today().slice(0, 7), pm = addDays(m + '-01', -1).slice(0, 7), a = x.mo[m] || 0, b = x.mo[pm] || 0, w = weekDays(x), H = safe(function () { return hwDone(p).length; }, 0), top = CATS.filter(function (c) { return c.k !== 'fun'; }).sort(function (c, d) { return ((p.cats || {})[d.k] || 0) - ((p.cats || {})[c.k] || 0); })[0], L = [];
    if (b && a > b) L.push('That\u2019s ' + a + ' drills this month, up from ' + b + ' last month.'); else if (a > 1) L.push('That\u2019s ' + a + ' drills so far this month.'); if (w > 1) L.push(w + ' days of work this week.'); if (H > 1) L.push(H + ' homework drills finished so far.'); if (top && (p.cats || {})[top.k] > 2) L.push(p.cats[top.k] + ' ' + top.n.toLowerCase() + ' drills in the bank.');
    return L.length ? L[n % L.length] : 'Another day of work in the books.';
  }
  function done(p, n, then) { var x = st(p); x.o[n] = 1; safe(function () { save(); }); K.draw(); if (then) then(); }
  function bonus(p, n) { safe(function () { econ(p); }); p.xp = (p.xp || 0) + n; p.bank = (p.bank || 0) + n; }
  var busy = false;
  function pack(p, what, then) {
    if (busy) return; busy = true; var had = {}; ((C.state() || {}).own || []).forEach(function (c) { had[c.id] = 1; });
    (K.net() && typeof netFlush === 'function' ? netFlush() : Promise.resolve()).then(function () { return C.api('pass', { p_what: what }); }).then(function (r) { busy = false; if (then) then(); shut(); C.run(r, had); C.load(true); }, function (e) {
      busy = false; var m = String((e && e.message) || e); if (m === 'had_it') { if (then) then(); shut(); return toast('You already opened that one. It\u2019s in your binder.'); } toast({ no_cards: 'The team needs a photo or two first. Add yours!', not_yet: 'Almost. Give it a minute to save, then try again.', pass_off: 'Your coach has the pass turned off right now.' }[m] || 'Couldn\u2019t open it. Try again.'); });
  }
  function openStop(n) {
    var p = kid(); if (!p) return; var x = st(p), k = kind(p, n), op = x.o[n], leg = Math.ceil(n / LEG) - 1;
    if (n > x.n || !mine(p)) { var far = n - x.n; return sheet('<div class="sp-big k-' + (k === 'myst' ? 'step' : k) + '"><i>' + ic(k === 'myst' || k === 'step' ? 'step' : k) + '</i></div><h2>Stop ' + n + '</h2><p class="ts-c">' + (k === 'step' || k === 'myst' ? 'A stop on the way to ' + BASE[leg] + '. Two stops on each path are hiding a surprise.' : k === 'base' ? BASE[leg] + ': a pack and your base patch.' : WORDS[k] + '.') + '</p><p class="ts-c">' + (n > x.n ? pl(far, 'stop') + ' to go.' : op ? 'Already opened.' : 'Ready to open on ' + E(p.n.split(' ')[0]) + '\u2019s phone.') + '</p>', 'Stop ' + n); }
    if (op && k !== 'up') return sheet('<div class="sp-big k-' + k + ' op"><i>' + ic(k === 'ck' ? 'step' : k) + '</i></div><h2>' + (k === 'base' ? BASE[leg] : 'Stop ' + n) + '</h2><p class="ts-c">You opened this one.</p>', 'Stop ' + n);
    if (op) return toast('You used this upgrade. It\u2019s on your card.');
    if (k === 'myst') { var s = surprise(p, n); if (s === 'xp') { bonus(p, 150); return done(p, n, function () { boom(); sheet('<div class="sp-big k-myst"><i>' + ic('myst') + '</i></div><h2>Mystery stop!</h2><p class="ts-c">+150 XP. ' + growth(p, n) + '</p><button type="button" class="cta ts-wide" data-sp="close">Nice</button>', 'Mystery stop'); }); } if (s === 'up') return upSheet(n, 1); return sheet('<div class="sp-big k-myst"><i>' + ic('myst') + '</i></div><h2>Mystery stop!</h2><p class="ts-c">There\u2019s a pack hiding here.</p><button type="button" class="cta ts-wide" data-sp="pack:m' + n + '">Open the pack</button>', 'Mystery stop'); }
    if (k === 'step') { bonus(p, 25); return done(p, n, function () { boom(); sheet('<div class="sp-big k-step op"><i>' + ic('step') + '</i></div><h2>Stop ' + n + '</h2><p class="ts-c">' + growth(p, n) + '</p><p class="ts-c sp-xp">+25 XP</p><button type="button" class="cta ts-wide" data-sp="close">Keep going</button>', 'Stop ' + n); }); }
    if (k === 'pack') return sheet('<div class="sp-big k-pack"><i>' + ic('pack') + '</i></div><h2>You earned a pack</h2><p class="ts-c">' + growth(p, n) + '</p><button type="button" class="cta ts-wide" data-sp="pack:s' + n + '">Open the pack</button>', 'Pack');
    if (k === 'base') return sheet('<div class="sp-patch">' + diamond((leg + 1) / 4, BASE[leg]) + '</div><h2>' + (leg === 3 ? 'You\u2019re home!' : 'Safe at ' + BASE[leg]) + '</h2><p class="ts-c">' + pl(st(p).d.length, 'day') + ' of finished work got you here.</p><button type="button" class="cta ts-wide" data-sp="pack:s' + n + '">Open your pack</button>', BASE[leg]);
    if (k === 'up') return upSheet(n); if (k === 'ck') return quiz(3, n);
  }
  function boom() { safe(function () { burst(); }); }
  function upSheet(n, m) {
    var p = kid(), x = st(p), ph = awPics(p); if (!ph) return sheet('<div class="sp-big k-up"><i>' + ic('up') + '</i></div><h2>Card upgrade</h2><p class="ts-c">Add a photo of yourself first. This upgrade will wait for you.</p><button type="button" class="cta ts-wide" data-sp="photo">Add a photo</button>', 'Card upgrade');
    var L = CardArt.list.map(function (d) { return K.get('tc:' + d.key + '-' + ph.id); }).filter(Boolean), open = L.filter(function (c) { return (x.up[c.d] || 0) < 3; });
    sheet('<h2>' + (m ? 'Mystery stop: a card upgrade!' : 'Upgrade one of your cards') + '</h2><p class="ts-c">Pick a card. It goes from Color to Gold to Diamond, and it\u2019s only on yours. You can\u2019t buy or trade it.</p><div class="tc-grid three sp-upg">' + open.map(function (c) { var l = (x.up[c.d] || 0) + 1; return '<div class="tc-cell"><button type="button" class="tc-tap" data-sp="up:' + n + ':' + c.d + '" aria-label="' + E(c.dn + ', upgrade to ' + UP[l]) + '">' + K.html(c, { cls: 'up' + l }) + '</button><small class="tc-kn">' + E(c.dn) + '<br>' + UP[l] + '</small></div>'; }).join('') + '</div>', 'Card upgrade');
  }

  /* ---- questions: the ones he missed come back ---- */
  var POOL = null, QS = null;
  function pool() { if (POOL) return POOL; var seen = {}; POOL = []; safe(function () { Object.keys(QZ).forEach(function (k) { (Array.isArray(QZ[k]) ? QZ[k] : []).forEach(function (q) { if (Array.isArray(q) && typeof q[0] === 'string' && Array.isArray(q[1]) && q[1].length > 1 && q[1].every(function (o) { return typeof o === 'string'; }) && typeof q[2] === 'number' && q[1][q[2]] && !seen[q[0]]) { seen[q[0]] = 1; POOL.push({ id: hash(q[0]).toString(36), q: q[0], o: q[1], a: q[2], w: typeof q[3] === 'string' ? q[3] : '' }); } }); }); });
    /* Dec 25: trivia and the travel rulebook count too. Rulebook answers are listed first; it's written for 12U, so teams of another age skip it. */
    function add(q, i, w) { if (Array.isArray(q) && typeof q[0] === 'string' && Array.isArray(q[1]) && q[1].length > 1 && q[1][i] && !seen[q[0]] && !/cooperstown/i.test(q[0])) { seen[q[0]] = 1; POOL.push({ id: hash(q[0]).toString(36), q: q[0], o: q[1], a: i, w: typeof w === 'string' ? w : '' }); } }
    safe(function () { TRIVIA.forEach(function (q) { add(q, q[2], q[3]); }); }); safe(function () { var u = /(\d+)\s*u\b/i.exec(S.team || ''); if (!u || +u[1] === 12) QZ.rbook.concat(QZ.gripFacts || []).forEach(function (q) { add(q, 0, q[2]); }); });
    return POOL; }
  function shuffle(L) { for (var i = L.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = L[i]; L[i] = L[j]; L[j] = t; } return L; }
  function quiz(n, stop) {
    var p = kid(), x = st(p), t = today(), old = pool().filter(function (q) { return x.q.some(function (m) { return m.i === q.id && m.d < t; }); }).slice(0, Math.ceil(n * .7)), rest = shuffle(pool().filter(function (q) { return !x.q.some(function (m) { return m.i === q.id; }); })).slice(0, n - old.length);
    QS = { L: old.concat(rest), i: 0, ok: 0, stop: stop || 0, pick: -1, old: old.map(function (q) { return q.id; }) }; if (!QS.L.length) return toast('No questions right now'); ask();
  }
  function ask() {
    var q = QS.L[QS.i], o = QS.ord = QS.pick < 0 ? shuffle(q.o.map(function (_, i) { return i; })) : QS.ord, dn = QS.pick >= 0, right = QS.pick === q.a;
    sheet('<p class="sp-qn">Question ' + (QS.i + 1) + ' of ' + QS.L.length + (QS.old.indexOf(q.id) >= 0 ? ' \u00b7 you\u2019ve seen this one before' : '') + '</p><h2 class="sp-q">' + E(q.q) + (/\?|\.\.\.|___/.test(q.q) ? '' : ' What\u2019s the right call?') + '</h2><div class="sp-opts">' + o.map(function (i) { return '<button type="button" data-sp="ans:' + i + '"' + (dn ? ' disabled' : '') + ' class="' + (dn && i === q.a ? 'yes' : dn && i === QS.pick ? 'no' : '') + '">' + E(q.o[i]) + (dn && i === q.a ? '<em>Right answer</em>' : '') + '</button>'; }).join('') + '</div>' + (dn ? '<p class="sp-why" role="status"><b>' + (right ? 'You got it.' : 'Not this time. It\u2019ll come back so you can try it again.') + '</b> ' + E(q.w) + '</p><button type="button" class="cta ts-wide" data-sp="next">' + (QS.i + 1 < QS.L.length ? 'Next question' : 'Finish') + '</button>' : ''), 'Baseball question');
  }
  function answer(i) { var p = kid(), x = st(p), q = QS.L[QS.i], t = today(); if (QS.pick >= 0) return; QS.pick = i; x.q = x.q.filter(function (m) { return m.i !== q.id; }); if (i === q.a) QS.ok++; else { x.q.push({ i: q.id, d: t }); x.q = x.q.slice(-40); } x.qd[t] = (x.qd[t] || 0) + 1; Object.keys(x.qd).forEach(function (d) { if (d < addDays(t, -14)) delete x.qd[d]; }); safe(function () { save(); }); check(p); ask(); }
  function next() {
    if (++QS.i < QS.L.length) { QS.pick = -1; return ask(); } var p = kid(), s = QS.stop, ok = QS.ok, n = QS.L.length, miss = n - ok; QS = null;
    var h = function () { sheet('<div class="sp-big k-ck op"><i>' + ic('step') + '</i></div><h2>' + (s ? 'Checkpoint cleared' : 'Nice session') + '</h2><p class="ts-c">You got ' + ok + ' of ' + n + '.' + (miss ? ' The ' + (miss === 1 ? 'one' : miss) + ' you missed will come back later.' : '') + '</p>' + (s ? '<p class="ts-c sp-xp">+50 XP</p>' : '') + '<button type="button" class="cta ts-wide" data-sp="close">Done</button>', 'Finished'); };
    if (s) { bonus(p, 50); done(p, s, function () { boom(); h(); }); } else h();
  }

  /* ---- the coach's award card, and the back of your own card ---- */
  var AW = {}, awQ = Promise.resolve();
  function awDraw(p, i, big) { var a = st(p).aw[i], ph = awPics(p); if (!a || !ph) return Promise.resolve(''); var key = [p.id, a.id, ph.id, ph.x, ph.y, ph.z, big ? 1 : 0].join('|'); if (AW[key]) return Promise.resolve(AW[key]); return awQ = awQ.then(function () { return K.person(ph.id); }).then(function (im) { if (!im) return ''; return K.look().then(function (T) { var c = CardArt.render('award', CardArt.photo(ph.id, im, ph.b), { n: ph.n || p.n, num: p.num, pos: p.pos, x: ph.x, y: ph.y, z: ph.z, why: a.w, on: nice(a.d) }, T, big ? 1.6 : 1); return AW[key] = c.toDataURL('image/webp', .9); }); }).catch(function () { return ''; }); }
  function byId(id) { return (S.players || []).concat(safe(function () { return [me()]; }, [])).filter(function (p) { return p && String(p.id) === id; })[0]; }
  function paint() { [].forEach.call(document.querySelectorAll('img[data-aw]:not([src]):not([data-w])'), function (im) { im.dataset.w = 1; var a = im.dataset.aw.split('|'), p = byId(a[0]); if (p) awDraw(p, +a[1], im.dataset.big).then(function (u) { if (u) im.src = u; else delete im.dataset.w; }); }); }
  new MutationObserver(function () { if ($('img[data-aw]:not([src]):not([data-w])')) paint(); }).observe(document.body, { childList: true, subtree: true });
  function owner(ph) { var id = /^p:/.test(ph.who || '') ? ph.who.slice(2) : ''; if (!id) return null; var r = U.role(), p = byId(id); if (!p) return null; return r === 'coach' || r === 'player' && safe(function () { return me().id === p.id; }, false) || r === 'parent' && (safe(function () { return kidsOf(); }, []) || []).some(function (k) { return k.id === p.id; }) ? p : null; }
  function backHTML(c) {
    var p = owner(c.ph); if (!p) return ''; var x = st(p), m = today().slice(0, 7), pm = addDays(m + '-01', -1).slice(0, 7), top = CATS.filter(function (q) { return q.k !== 'fun'; }).sort(function (a, b) { return ((p.cats || {})[b.k] || 0) - ((p.cats || {})[a.k] || 0); })[0], tn = (p.cats || {})[top.k] || 0, r = function (a, b) { return '<div><dt>' + a + '</dt><dd>' + b + '</dd></div>'; };
    return '<div class="sp-back"><header><b>' + E(c.n) + '</b><small>' + E([c.num && '#' + c.num, c.pos, S.team].filter(Boolean).join(' \u00b7 ')) + '</small></header><dl>' + r('Drills this month', (x.mo[m] || 0) + (x.mo[pm] ? ' <small>last month ' + x.mo[pm] + '</small>' : '')) + r('Homework drills finished', safe(function () { return hwDone(p).length; }, 0)) + r('Drills all time', safe(function () { return total(p); }, 0)) + (tn ? r('Works most on', E(top.n)) : '') + (sp() ? r('Season pass', x.n + ' of ' + N + ' stops') : '') + (x.aw.length ? r('Coach\u2019s Awards', x.aw.length) : '') + '</dl><footer>Card ' + (c.no || '') + ' \u00b7 ' + E(c.dn) + '</footer></div>';
  }

  /* ---- taps ---- */
  function start(goal) { var R = K.roster().length; S.tc.sp = { on: true, start: monday(), goal: goal || Math.max(1, R) * 10 }; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-sp]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); var a = b.dataset.sp.split(':'), k = a[0], v = a[1], sure = V.sure, p = kid(); V.sure = '';
    if (k === 'close') return shut(); if (k === 'leg') { V.leg = +v; return K.draw(); } if (k === 'stop') return openStop(+v);
    if (k === 'aw') { sheet('<div class="ts-big"><img class="sp-aw" alt="Coach\u2019s Award" data-big="1" data-aw="' + E(p.id + '|' + v) + '"></div><h2>' + E(st(p).aw[+v].w) + '</h2><p class="ts-c">From Coach, ' + E(nice(st(p).aw[+v].d)) + '</p>', 'Coach\u2019s Award'); return; }
    if (S.peek) return toast('This is a preview. Nothing is saved.');
    if (k === 'today') { shut(); return go('home'); } if (k === 'drills') { shut(); location.href = '../bullpen/'; return; } if (k === 'photo') { shut(); K.V.tab = 'make'; K.draw(); return scrollTo(0, 0); }
    if (k === 'pick') { var m = missions(p).filter(function (q) { return q.k === v; })[0], x = st(p); if (m && !x.m[monday()]) { x.m[monday()] = m; if (!check(p)) save(); K.draw(); } return; }
    if (k === 'quiz') return quiz(5); if (k === 'ans') return answer(+v); if (k === 'next') return next();
    if (k === 'pack') return pack(p, v, function () { done(p, +v.slice(1)); }); if (k === 'team') return pack(p, 't' + v);
    if (k === 'up') { var y = st(p), n = +v, d = a[2]; if (y.o[n] || n > y.n) return shut(); y.up[d] = Math.min(3, (y.up[d] || 0) + 1); return done(p, n, function () { var c = K.get('tc:' + d + '-' + awPics(p).id); boom(); sheet('<div class="ts-big">' + K.html(c, { big: 1, cls: 'up' + y.up[d] }) + '</div><h2>' + E(c.dn) + ' is ' + UP[y.up[d]] + '</h2><p class="ts-c">' + growth(p, n) + '</p><button type="button" class="cta ts-wide" data-sp="close">Love it</button>', 'Upgraded'); }); }
    if (U.role() !== 'coach') return;
    if (k === 'on') { if (v === '1' && !sp()) { var t = K.tc(), old = t.sp; if (old && old.start) old.on = true; else { t.pub = false; t.mkt = false; start(); } toast('The season pass is on'); } else if (v === '0' && sp()) { S.tc.sp.on = false; toast('The season pass is off. Everyone\u2019s stops are saved.'); } C.fresh(); save(); return K.draw(); }
    if (k === 'new') { if (sure !== 'new') { V.sure = 'new'; return K.draw(); } var was = S.tc.sp.start, g = S.tc.sp.goal; start(g); if (S.tc.sp.start === was) { S.tc.sp.start = today() > was ? today() : addDays(was, 1); } C.fresh(); save(); toast('New season. Everyone\u2019s at home plate.'); return K.draw(); }
    if (k === 'give') { if (sure !== 'give') { V.sure = 'give'; return K.draw(); } var w = V.who, y2 = V.why; C.api('award', { p_player: w, p_why: y2 }).then(function () { var q = byId(w); toast((q ? q.n.split(' ')[0] : 'Player') + ' gets the ' + y2 + ' award'); K.draw(); }, function () { toast('Couldn\u2019t send it. Try again.'); }); }
  }, true);
  document.addEventListener('change', function (e) { var t = e.target; if (!t) return; if (t.id === 'sp-who') { V.who = t.value; V.sure = ''; } if (t.id === 'sp-why') { V.why = t.value; V.sure = ''; } if (t.id === 'sp-goal' && !S.peek) { S.tc.sp.goal = +t.value; C.fresh(); save(); K.draw(); } if (t.id === 'sp-kid') { V.kid = t.value; V.leg = -1; K.draw(); } });

  /* ---- prize packs from Basepaths Live: real packs once the pass (or packs) are on, still saved for later until then ---- */
  function giftsOpen() { return !!sp() || !!(S.tc && S.tc.pub); }
  if (typeof giftHTML === 'function') { var _gh = giftHTML; giftHTML = function (p) { if (!giftsOpen()) return _gh.apply(this, arguments); var G = (p && p.gifts) || []; if (!G.length || U.role() !== 'player') return ''; return G.map(function (g) { return '<button type="button" class="lvgift" data-sg="' + E(g.id) + '"><span>\uD83C\uDF81</span><span class="dtx"><b>Open your prize pack</b><small>' + E(String(g.t || 'Basepaths Live').replace(/^Dugout Live/, 'Basepaths Live')) + '. 4 team cards.</small></span><span class="arr">\u203a</span></button>'; }).join(''); }; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-sg]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); if (S.peek) return toast('This is a preview. Nothing is saved.'); if (busy) return; var p = kid(), id = b.dataset.sg; if (!p) return; busy = true;
    var had = {}, off = function () { p.gifts = (p.gifts || []).filter(function (g) { return g.id !== id; }); safe(function () { save(); }); }; ((C.state() || {}).own || []).forEach(function (c) { had[c.id] = 1; });
    (K.net() && typeof netFlush === 'function' ? netFlush() : Promise.resolve()).then(function () { return C.api('gift', { p_aid: id }); }).then(function (r) { busy = false; off(); safe(function () { render(); }); C.run(r, had); C.load(true); }, function (x) { busy = false; var m = String((x && x.message) || x); if (m === 'had_it') { off(); safe(function () { render(); }); } toast({ had_it: 'You already opened that one. It\u2019s in your binder.', no_cards: 'The team needs a photo or two first. Your pack will wait.' }[m] || 'Couldn\u2019t open it. Try again.'); });
  }, true);

  /* ---- sample data: the same rules on this phone ---- */
  C.sim.gift = function (a) { var p = kid(); if (!(p.gifts || []).some(function (g) { return g.id === a.p_aid; })) throw new Error('bad_gift'); if (!K.cards().length) throw new Error('no_cards'); return { cards: this.roll(p) }; };
  C.sim.pass = function (a) { var p = kid(), s = this.s(), x = st(p), w = a.p_what, n = +w.slice(1), T = this.spTeam(), key = p.id + sp().start, L = (s.had = s.had || {})[key] = s.had[key] || []; if (!sp()) throw new Error('pass_off'); if (w[0] === 't' ? T.team < T.goal * n : x.n < n) throw new Error('not_yet'); if (L.indexOf(w) >= 0) throw new Error('had_it'); if (!K.cards().length) throw new Error('no_cards'); L.push(w); return { cards: this.roll(p) }; };
  C.sim.award = function (a) { var p = byId(a.p_player); mergeInbox(p, [{ aid: 'spa-' + Date.now().toString(36), kind: 'spa', why: a.p_why, at: today() }]); return { ok: true }; };
  C.sim.spTeam = function () { var p = kid(); return { team: K.roster().reduce(function (n, q) { return n + st(q).n; }, 0), goal: sp().goal || 120, had: p && this.s().had && this.s().had[p.id + sp().start] || [] }; };

  window.zPass = { pool: pool, on: function () { return !!sp(); }, html: function () { var r = U.role(); if (r === 'coach') { C.load(false); return coachHTML(); } var p = kid(); if (!p) return ''; C.load(false); if (r === 'player') check(p, true); return passHTML(p); },
    parent: function () { if (!sp()) return ''; var L = safe(function () { return kidsOf(); }, []) || [], p = kid(); if (!p) return ''; C.load(false); return (L.length > 1 ? '<label class="sm-lbl" for="sp-kid">Player</label><div class="sm-dd"><select id="sp-kid">' + L.map(function (k) { return '<option value="' + E(k.id) + '"' + (k.id === p.id ? ' selected' : '') + '>' + E(k.n) + '</option>'; }).join('') + '</select></div>' : '') + passHTML(p); },
    lvl: function (c) { var p = owner(c.ph); return p && p.sp && p.sp.up ? p.sp.up[c.d] || 0 : 0; }, back: backHTML, st: st, check: check, kind: kind, V: V, pool: pool, today: todayState,
    line: function () { var p = kid(); if (!sp() || !p) return ''; var x = st(p), n = ready(p, x); return n ? 'Stop ' + n + ' is ready to open' : 'Stop ' + x.n + ' of ' + N + '. ' + say(x.n); } };
  safe(function () { if (view === 'zcards' || view === 'me') render(); });
})();

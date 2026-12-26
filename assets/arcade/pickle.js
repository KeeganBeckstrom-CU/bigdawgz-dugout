/* Basepaths Arcade: Pickle!
   You're caught in a rundown between second and third. Run, turn around when they throw, dive under
   the tag, grab power-ups and make them throw until somebody makes a mistake.
   Flip side ("Be the fielders"): you have the ball. Run hard at the runner and get him in one throw.
   Plugs into fx.js through window.FX_EXTRA (load this file before fx.js). Drawn on one canvas. */
(function () {
  /* the lane is measured in feet: 0 = second base, L = third base */
  var L = 70, VB = 62, TAG = 3.3, VR = 17, ACC = 58, DIVE_V = 37, DIVE_T = .26, PRONE_T = .5, DIVE_CD = 1.3, VF = 17.6;
  var LV = [
    { outs: 3, vc: 14.0, inc: .032, wind: .44, k: 1.42, vb: 50, xfer: .28, fake: 0, abort: 0, wild: .04, wildInc: .02, shrink: 1.6, creep: 2.5, pu: 6 },
    { outs: 3, vc: 15.0, inc: .036, wind: .38, k: 1.27, vb: 55, xfer: .2, fake: 0, abort: .25, wild: .03, wildInc: .018, shrink: 1.9, creep: 3, pu: 7 },
    { outs: 2, vc: 15.8, inc: .040, wind: .32, k: 1.14, vb: 60, xfer: .14, fake: .2, abort: .5, wild: .03, wildInc: .015, shrink: 2.1, creep: 3.5, pu: 8 },
    { outs: 1, vc: 16.5, inc: .044, wind: .28, k: 1.08, vb: 64, xfer: .1, fake: .3, abort: .7, wild: .02, wildInc: .012, shrink: 2.3, creep: 4, pu: 9 }];
  var FLV = [
    { n: 5, safe: 3, vr: 15.4, react: .42, juke: 0, cue: 2 },
    { n: 6, safe: 2, vr: 16.4, react: .34, juke: 0, cue: 1 },
    { n: 8, safe: 2, vr: 17.1, react: .27, juke: .3, cue: 0 },
    { n: 999, safe: 1, vr: 17.8, react: .2, juke: .45, cue: 0 }];
  var PU = { seeds: ['🌻', 'SUNFLOWER SEEDS', 'Speed boost!'], banana: ['🍌', 'BANANA PEEL', 'The next fielder on your tail slips.'], ghost: ['👻', 'GHOST MODE', 'They can’t tag what they can’t see.'], slush: ['🥤', 'BRAIN FREEZE', 'The fielders are frozen!'] };
  var TALK = { thr: ['I got it!', 'Ball! Ball!', 'Here!', 'Mine!'], mad: ['Get him!', 'He’s too fast!', 'Come on!', 'Stop running!'], juke: ['Whoa!', 'Hey!', 'No way!'], wild: ['Oops!', 'Uh oh!', 'My bad!'] };

  var DEF = {
    pickle: { name: 'Pickle!', blurb: 'You’re caught in a rundown. Juke, dive and make them throw.', unit: 'points',
      lv: ['3 outs. Slower fielders. Coach helps.', '3 outs. Faster fielders, quicker throws.', '2 outs. They fake throws. Don’t bite.', 'One out and it’s over. Fast, sneaky fielders.'] },
    rundown: { name: 'Pickle!', icon: 'pickle', blurb: 'You have the ball. Get the runner out in as few throws as you can.', unit: 'points',
      lv: ['5 runners. Your teammate yells NOW when it’s time to throw.', '6 runners. Faster. A glow shows when to throw.', '8 runners. No hints, and some runners dive under a wild tag.', 'Keep going until a runner gets away.'] }
  };
  function top(key) {
    return '<div class="pkmode" role="group" aria-label="Pick a side"><button class="' + (key === 'pickle' ? 'on' : '') + '" data-a="mode:pickle"><b>Be the runner</b><small>Stay alive</small></button><button class="' + (key === 'rundown' ? 'on' : '') + '" data-a="mode:rundown"><b>Be the fielders</b><small>Get him out</small></button></div>';
  }
  function tap(a, api) { if (a.indexOf('mode:') !== 0) return false; api.setKey(a.slice(5)); api.levels(); return true; }

  var IMGS = {};
  function img(src) { if (!IMGS[src]) { var i = new Image(); i.src = src; IMGS[src] = i; } return IMGS[src]; }
  function ok(i) { return i && i.complete && i.naturalWidth > 0; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sign(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
  function hash(n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

  function run(api, lv) {
    var G = api.G, tok = G.tok, S = api.S, sfx = api.sfx, R = api.R, pick = api.pick;
    var mode = api.key() === 'rundown' ? 'field' : 'run', lvl = LV[lv], FL = FLV[lv];
    var st = api.stage(null); st.classList.add('pk');
    var cv = document.createElement('canvas'); cv.className = 'pkcv'; st.insertBefore(cv, st.firstChild);
    var cx = cv.getContext('2d'), W = 0, H = 0, U = 1, M = 1, LY = 0, dpr = 1;
    var FXD = api.FX, mine = mode === 'run' ? '' : 'opp-', them = mode === 'run' ? 'opp-' : '';
    var SP = {   /* [image, height as a share of the stage width, which way the art faces] */
      run: [img(FXD + mine + 'runner.png'), .29, 1],
      ready: [img(FXD + them + 'fielder.png'), .245, 1], chase: [img(FXD + them + 'outfielder.png'), .33, 1],
      kick: [img(FXD + them + 'p-kick.png'), .31, -1], rel: [img(FXD + them + 'p-release.png'), .285, 1], set: [img(FXD + them + 'p-set.png'), .31, -1]
    };
    var BG = img(FXD + 'bg-field.jpg');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var K = { phase: 'wait', time: 0, score: 0, outs: 0, round: 1, throws: 0, best: 0, total: 0, safes: 0, jukes: 0, cam: L / 2, vw: 34, shake: 0, tsc: 1, slow: 0, freeze: 0,
      parts: [], floats: [], pus: [], trap: null, puT: 0, sinceCatch: 0, combo: 0, comboT: 0, lastFake: -9, hints: {}, n: 0, runSafe: 0, one: 0, thrAll: 0, tipT: 0, beat: 0 };
    var r, F, ball, ai = {};
    var inp = { l: false, r: false, ptr: {}, dive: false, sprint: false, thr: false, kl: false, kr: false, ks: false };

    /* ---------- set up one rundown ---------- */
    function mk(id, side) { return { id: id, side: side, x: 0, v: 0, role: 'back', face: side ? -1 : 1, stun: 0, wind: null, juked: false, fakeCd: 0, say: null, sayT: 0, ph: Math.random() * 6, yo: 0, slip: 0, caught: -9, catchT: 0 }; }
    function partner(f) { return F[f.id ^ 1]; }
    function holder() { for (var i = 0; i < 4; i++) if (F[i].role === 'hold') return F[i]; return null; }
    function homeOff() { return Math.min(24, 8 + (mode === 'run' ? lvl.shrink : 1.5) * K.throws); }
    /* "heat": every throw turns it up, and each new pickle starts hotter than the last */
    function heat() { return K.throws + 6 * (K.round - 1); }
    function vc() { return lvl.vc * (1 + lvl.inc * heat()); }
    /* every throw (and every new pickle) the fielders get sharper: quicker release, harder throws, less room for you */
    function windT() { return mode === 'run' ? lvl.wind * Math.max(.45, 1 - .02 * heat()) : .2; }
    function marg() { return Math.max(.5, lvl.k - .02 * heat()); }
    function vball() { return mode === 'run' ? lvl.vb * (1 + .012 * heat()) : VB; }
    function newRundown() {
      K.throws = 0; K.drop = 0; K.sinceCatch = 0; K.pus = []; K.trap = null; K.puT = R(4, 6); K.freeze = 0; K.combo = 0;
      r = { x: L / 2 + R(-4, 4), v: 0, face: 1, dive: 0, prone: 0, cd: 0, dd: 1, boost: 0, ghost: 0, banana: false, jk: null, ph: 0, out: 0, safe: 0, want: 0 };
      F = [mk(0, 0), mk(1, 0), mk(2, 1), mk(3, 1)];
      var s = Math.random() < .5 ? 0 : 1, h = F[s * 2], hp = F[s * 2 + 1], o1 = F[(1 - s) * 2], o2 = F[(1 - s) * 2 + 1];
      h.role = 'hold'; h.x = r.x + (s ? 17 : -17); hp.role = 'recv'; hp.x = s ? L - 8 : 8;
      o1.role = 'recv'; o1.x = s ? 8 : L - 8; o2.role = 'back'; o2.x = s ? -3 : L + 3;
      ball = { state: 'held', h: h, x: h.x, y: 0 };
      ai = { dec: 0, last: 0, commit: false, dove: false };
      K.cam = r.x; K.vw = 34;
    }

    /* ---------- sound ---------- */
    function beat() {   /* a little bass line that speeds up with every throw */
      if (!api.alive(tok)) return;
      if (K.phase === 'live') {
        var n = [110, 110, 131, 110, 147, 110, 131, 165][K.beat % 8]; K.beat++;
        S.tone(n, .11, 'triangle', .05); if (K.beat % 2 === 0) S.tone(4200, .02, 'square', .012);
        var h = mode === 'run' ? holder() : null;
        if (h && Math.abs(h.x - r.x) < 8 && h.stun <= 0) S.tone(70, .12, 'sine', .12);
      }
      G.timers.push(setTimeout(beat, Math.max(150, 330 - K.throws * 14)));
    }
    function slide() { S.tone(900, .28, 'sawtooth', .04, 0, 160); }
    function ding() { S.tone(1175, .09, 'triangle', .09); S.tone(1568, .16, 'triangle', .08, .08); }
    function mitt() { S.tone(160, .07, 'triangle', .2); S.tone(80, .1, 'sine', .14); }

    /* ---------- little effects ---------- */
    function dust(x, n, big) { for (var i = 0; i < n; i++) K.parts.push({ x: x + R(-1, 1), y: R(-.02, .01), vx: R(-6, 6), vy: R(-.25, -.05), t: 0, d: R(.35, .7), s: R(.6, 1.3) * (big ? 1.5 : 1), c: 'd' }); }
    function stars(x, n) { for (var i = 0; i < n; i++) K.parts.push({ x: x, y: -.22, vx: R(-9, 9), vy: R(-.5, -.1), t: 0, d: R(.5, .9), s: R(.7, 1.2), c: 's' }); }
    function float(x, txt, col) { K.floats.push({ x: x, t: 0, txt: txt, col: col || '#ffe27a' }); }
    function say(f, list) { f.say = pick(list); f.sayT = 1.3; }
    function shake(v) { if (!reduce) K.shake = Math.max(K.shake, v); }
    function add(n, x) { K.score += n; float(x == null ? r.x : x, '+' + n); hud(); }
    function tip(msg, kind, ms) { api.coach(msg, kind || '', ms || 3200); }
    function hint(k, msg, ms) { if (lv > 1 || K.hints[k]) return; K.hints[k] = (K.hints[k] || 0) + 1; tip(msg, '', ms || 2600); }

    /* ---------- the runner ---------- */
    function stepRunner(dt, want, diveReq) {
      r.cd = Math.max(0, r.cd - dt); r.boost = Math.max(0, r.boost - dt); r.ghost = Math.max(0, r.ghost - dt);
      var vmax = (mode === 'run' ? VR : rvr()) * (r.boost > 0 ? 1.35 : 1);
      if (r.dive > 0) { r.dive -= dt; r.v = r.dd * DIVE_V; if (r.dive <= 0) { r.prone = PRONE_T; dust(r.x, 6, true); } }
      else if (r.prone > 0) { r.prone -= dt; r.v += (r.dd * 3 - r.v) * Math.min(1, dt * 9); if (r.prone <= 0) r.jk = null; }
      else {
        var tv = want * vmax, a = ACC * (tv * r.v < 0 ? 1.25 : 1) * dt;
        if (tv * r.v < 0 && Math.abs(r.v) > 9 && !r.skid) { r.skid = true; dust(r.x, 5); S.tone(520, .12, 'sawtooth', .025, 0, 200); } else if (tv * r.v >= 0) r.skid = false;
        r.v += clamp(tv - r.v, -a, a); if (want) r.face = sign(want);
        if (diveReq && r.cd <= 0) { r.dive = DIVE_T; r.dd = sign(want) || r.face; r.face = r.dd; r.cd = DIVE_CD; r.jk = null; slide(); dust(r.x, 4); }
      }
      r.x = clamp(r.x + r.v * dt, -1.2, L + 1.2); r.ph += Math.abs(r.v) * dt * .55;
      if (Math.abs(r.v) > 8 && r.dive <= 0 && Math.random() < dt * 9) { K.parts.push({ x: r.x - sign(r.v) * .8, y: 0, vx: -sign(r.v) * R(1, 4), vy: R(-.12, -.03), t: 0, d: .4, s: R(.4, .8), c: 'd' }); if (Math.random() < .5) sfx.step(); }
    }
    function rvr() { return FL.vr * (1 + (lv === 3 ? .03 : .012) * K.n); }
    /* the runner the computer plays, when you have the ball */
    function aiRunner() {
      var h = holder(), want = ai.last, dive = false;
      if (ball.state === 'fly') {
        var T = ball.T, toT = sign(T.x - r.x) || 1, rd = Math.abs(T.x - r.x), remain = ball.dur - ball.t;
        if (!ai.dec && ball.t >= FL.react * (ai.commit ? 1 : .55)) ai.dec = (r.v * toT > rvr() * .7 && (rd + .5) / rvr() < remain) ? toT : -toT;
        want = ai.dec || ai.last;
      } else if (ball.state === 'loose') { want = sign(r.x - ball.x) || ai.last || 1; ai.dec = 0;   /* ball on the ground: run for the far base */
      } else if (h) {
        ai.dec = 0;
        var s = sign(r.x - h.x) || 1, d = Math.abs(r.x - h.x), hv = h.v * s;
        if (h.wind) want = ai.last;
        else if (hv > 10 || d < 9) { want = s; ai.commit = hv > 10; }
        else if (d < 17) { want = s * .55; ai.commit = false; }
        else { want = s * .7; ai.commit = false; }   /* nobody near him: he heads for the base and makes you do something */
        if (FL.juke && !ai.dove && d < TAG + 2.4 && hv > VF * .85 && h.stun <= 0 && r.cd <= 0) { ai.dove = true; if (Math.random() < FL.juke) { want = -s; dive = true; } }
        if (d > 12) ai.dove = false;
      }
      ai.last = want; return [want, dive];
    }

    /* ---------- the fielders ---------- */
    function moveTo(f, x, vmax, dt) { var d = x - f.x, tv = Math.abs(d) < .25 ? 0 : sign(d) * Math.min(vmax, Math.abs(d) * 6 + 2), a = 50 * dt; f.v += clamp(tv - f.v, -a, a); }
    function recvAhead(f, s) { var b = null; for (var i = 0; i < 4; i++) { var g = F[i]; if (g !== f && g.role === 'recv' && g.stun <= 0 && sign(g.x - r.x) === s && (!b || Math.abs(g.x - r.x) < Math.abs(b.x - r.x))) b = g; } return b; }
    function startWind(f, T, s, fake) { f.wind = { t: windT(), w0: windT(), T: T, s: s, fake: fake, t0: K.time, v0: r.v * s }; f.face = s; S.tone(700, .08, 'square', .03, 0, 1100); if (mode === 'run' && !fake) hint('thr', '<b>He’s throwing!</b> Hit the brakes and run back the other way.'); }
    function release(f) {
      var w = f.wind, T = w.T, s = w.s; f.wind = null; f.rel = .3;
      K.throws++; K.thrAll++; K.best = Math.max(K.best, K.throws);
      var gap = Math.abs(T.x - f.x), pW = mode === 'field' || K.throws <= 1 ? 0 : Math.min(.16, lvl.wild + lvl.wildInc * .5 * K.throws), q = Math.random();
      ball = { state: 'fly', x: f.x, y: 0, x0: f.x, T: T, t: 0, dur: Math.max(.2, gap / vball()), s: s, wild: q < pW, bob: q >= pW && q < pW * 1.6, from: f };
      if (mode === 'field' && K.throws >= 8) ball.wild = true;   /* that many throws and one always gets away */
      if (ball.wild) { ball.tx = s > 0 ? L + 6 : -6; ball.dur = Math.abs(ball.tx - f.x) / vball() * 1.1; }
      f.role = 'peel'; T.role = 'catch'; var p = partner(T); p.role = 'recv';
      sfx.whoosh(); if (Math.random() < .3) say(T, TALK.thr);
      ai.dec = 0;
    }
    function caught(T, noPts) {
      T.role = 'hold'; T.juked = false; T.caught = K.time; T.catchT = mode === 'run' ? lvl.xfer : .12; T.fakeCd = .5; ball = { state: 'held', h: T, x: T.x, y: 0 }; K.sinceCatch = 0; mitt();
      if (mode === 'run' && !noPts) {
        var n = 10 * Math.min(K.throws, 12); K.total++; K.combo = K.throws; K.comboT = 1.1; add(n);
        if (K.throws >= 5 && Math.random() < .35) say(T, TALK.mad);
        if (K.throws === 3) hint('more', 'Nice! <b>Every throw is a chance for them to mess up.</b> Keep it going.');
      }
    }
    function stepFielders(dt) {
      var vcn = vc(), frozen = K.freeze > 0;
      for (var i = 0; i < 4; i++) {
        var f = F[i]; f.sayT -= dt; f.ph += dt * (2 + Math.abs(f.v) * .45); f.catchT -= dt; if (f.rel) f.rel = Math.max(0, f.rel - dt); if (f.slip) f.slip = Math.max(0, f.slip - dt);
        f.yo += ((f.role === 'peel' || f.role === 'back' ? 1 : 0) - f.yo) * Math.min(1, dt * 5);
        if (frozen) { f.v = 0; continue; }
        if (f.stun > 0) { f.stun -= dt; f.v *= 1 - Math.min(1, dt * 7); f.x += f.v * dt; continue; }
        var home = f.side ? L : 0;
        if (f.role === 'hold') holdStep(f, dt, vcn);
        else if (f.role === 'recv') {
          var s = f.side ? -1 : 1, des = home + s * (homeOff() + Math.min(9, K.sinceCatch * lvl.creep)), rd = (r.x - f.x) * s;   /* rd > 0: runner is in front of me */
          f.face = sign(r.x - f.x) || s;
          if (rd < 9 && r.v * s < -2 || rd < 4) { des = clamp(r.x - s * 6, Math.min(home, f.x), Math.max(home, f.x)); moveTo(f, des, (mode === 'run' ? VR : rvr()) * .85, dt); }
          else moveTo(f, des, 11, dt);
        }
        else if (f.role === 'catch') { f.v *= 1 - Math.min(1, dt * 8); f.face = -ball.s; }
        else if (f.role === 'fetch') { moveTo(f, ball.x, Math.max(vcn, 14), dt); f.face = sign(ball.x - f.x) || f.face; if (ball.state === 'loose' && Math.abs(ball.x - f.x) < 1.4) caught(f, true); }
        else if (f.role === 'peel') { var bx = f.side ? L + 3 : -3; moveTo(f, bx, 17, dt); f.face = sign(bx - f.x) || f.face; if (Math.abs(bx - f.x) < .6) { f.role = 'back'; f.face = f.side ? -1 : 1; } }
        else { f.v *= 1 - Math.min(1, dt * 8); f.face = f.side ? -1 : 1; }
        f.x = clamp(f.x + f.v * dt, -7, L + 7);
      }
    }
    function holdStep(f, dt, vcn) {
      var s = sign(r.x - f.x) || f.face; f.fakeCd -= dt;
      if (f.catchT > 0) { f.v *= 1 - Math.min(1, dt * 10); f.face = s; return; }   /* a beat to get the ball out of the glove */
      if (f.wind) {
        var w = f.wind; w.t -= dt; f.v *= 1 - Math.min(1, dt * 10);
        /* smart fielders hold the ball if the runner has already turned back */
        if (mode === 'run' && !w.fake && !w.chk && w.t < w.w0 * .55) { w.chk = true; if (r.v * w.s < -2 && Math.random() < lvl.abort + (lvl.abort ? .02 * K.throws : 0)) { f.wind = null; f.fakeCd = 1; K.lastFake = K.time; return; } }
        if (w.t <= 0) { if (w.fake) { f.wind = null; f.fakeCd = 1.6; K.lastFake = K.time; float(f.x, 'FAKE!', '#fff'); } else release(f); }
        return;
      }
      f.face = s;
      var T = recvAhead(f, s);
      if (mode === 'field') {
        if (inp.thrReq) { inp.thrReq = false; if (T) startWind(f, T, s, false); else { tip('<b>No one to throw to.</b> He’s already past your teammate.', 'bad', 1800); } }
        if (sprinting()) K.idle = 0; else { K.idle = (K.idle || 0) + dt; if (K.idle > 2.2 && !K.hints.run) { K.hints.run = 1; tip('<b>Hold RUN AT HIM!</b> Sprint at the runner so he has to run full speed.', '', 2600); } }
        moveTo(f, r.x, sprinting() ? VF : 5.5, dt); return;
      }
      if (T && r.ghost <= 0) {
        var gap = Math.abs(T.x - f.x), rd = Math.abs(T.x - r.x), vref = VR * (r.boost > 0 ? 1.35 : 1);
        var D = vref * (windT() + gap / vball()) * marg() + TAG + 1.2;
        if (rd <= D && rd > 1 && (r.v * s > 3 || r.dive > 0 && r.dd === s)) { startWind(f, T, s, lvl.fake > 0 && f.fakeCd <= 0 && rd > D * .7 && Math.random() < lvl.fake); return; }
      }
      moveTo(f, r.x, r.ghost > 0 ? vcn * .45 : vcn, dt);
    }

    /* ---------- the ball ---------- */
    function stepBall(dt) {
      if (ball.state === 'held') { ball.x = ball.h.x; return; }
      if (ball.state === 'loose') return;
      ball.t += dt; var p = Math.min(1, ball.t / ball.dur), tx = ball.wild ? ball.tx : ball.T.x;
      ball.x = ball.x0 + (tx - ball.x0) * p; ball.y = 4 * p * (1 - p) * (ball.wild ? .3 : Math.min(.26, .06 + Math.abs(tx - ball.x0) * .006));
      if (p < 1) return;
      var T = ball.T;
      if (ball.wild) {
        ball = { state: 'loose', x: tx, y: 0, s: ball.s }; T.role = 'fetch'; T.stun = .45; say(T, TALK.wild); K.total++; K.combo = K.throws; K.comboT = 1.1;
        api.callout('WILD THROW!', 'gold', mode === 'run' ? (ball.s > 0 ? 'Go! Run for third! ▶' : '◀ Go! Run for second!') : ''); api.crowd(1.6, .22); S.tone(300, .3, 'sawtooth', .05, 0, 90);
        if (mode === 'run') { add(10 * Math.min(K.throws, 12)); api.learn('Make them throw. Every throw is a chance for a wild one.'); }
        else { K.drop = 2; T.stun = 9; r.x = clamp(r.x, 1, L - 1); return fieldEnd(false); }
      } else if (mode === 'field' && Math.random() < ((T.x - r.x) * ball.s < 1 ? .8 : K.throws >= 7 ? 1 : Math.max(0, .2 * (K.throws - 2)))) {
        var late = (T.x - r.x) * ball.s < 1;
        ball = { state: 'loose', x: T.x + ball.s * 3, y: 0, s: ball.s }; T.role = 'fetch'; T.stun = late ? 1.1 : .8; say(T, TALK.wild); S.tone(240, .2, 'triangle', .1, 0, 120);
        api.callout(late ? 'TOO LATE!' : 'DROPPED IT!', 'bad'); K.drop = late ? 1 : 2;
      } else if (ball.bob) {
        ball = { state: 'loose', x: T.x + ball.s * 2.4, y: 0, s: ball.s }; T.role = 'fetch'; T.stun = [1, .85, .7, .6][lv]; say(T, TALK.wild); K.total++; K.combo = K.throws; K.comboT = 1.1;
        api.callout('BOBBLED!', 'gold'); S.tone(240, .2, 'triangle', .1, 0, 120);
        if (mode === 'run') add(10 * Math.min(K.throws, 12));
      } else caught(T);
    }

    /* ---------- power-ups (runner side only) ---------- */
    function stepPU(dt) {
      if (mode !== 'run') return;
      K.puT -= dt;
      if (K.puT <= 0 && K.pus.length < 2 && K.throws >= 1) {
        K.puT = R(lvl.pu, lvl.pu + 4);
        var lo = homeOff() + 4, hi = L - homeOff() - 4, x = R(lo, hi), n = 0; while (Math.abs(x - r.x) < 9 && n++ < 8) x = R(lo, hi);
        var q = Math.random(); K.pus.push({ x: x, k: q < .34 ? 'seeds' : q < .62 ? 'banana' : q < .83 ? 'slush' : 'ghost', t: 0, life: 8 });
      }
      for (var i = K.pus.length - 1; i >= 0; i--) {
        var p = K.pus[i]; p.t += dt;
        if (Math.abs(p.x - r.x) < 2.2) {
          K.pus.splice(i, 1); ding(); api.callout(PU[p.k][1], 'gold', PU[p.k][2]); add(20, p.x);
          if (p.k === 'seeds') r.boost = 4; else if (p.k === 'ghost') r.ghost = 3; else if (p.k === 'slush') { K.freeze = 2.3; S.tone(1800, .5, 'sine', .05, 0, 600); } else r.banana = true;
        } else if (p.t > p.life) K.pus.splice(i, 1);
      }
      var h = holder();
      if (r.banana && h && !h.wind && h.stun <= 0) { var s = sign(r.x - h.x), d = Math.abs(r.x - h.x); if (d < 8 && r.v * s > 6) { K.trap = { x: r.x - s * 1.5 }; r.banana = false; S.tone(500, .1, 'sine', .06, 0, 300); } }
      if (K.trap && h && Math.abs(h.x - K.trap.x) < 1.2 && h.stun <= 0) { K.trap = null; h.stun = 1.7; h.slip = 1.7; h.v *= .5; slide(); stars(h.x, 8); api.callout('BANANA!', 'gold', 'He slipped!'); add(30, h.x); say(h, TALK.juke); shake(6); }
    }

    /* ---------- tags, safes, outs ---------- */
    function checks() {
      var h = holder();
      if (h && h.stun <= 0 && h.catchT <= 0 && K.freeze <= 0 && r.ghost <= 0 && Math.abs(r.x - h.x) < TAG && r.jk !== h) {
        var through = r.dive > 0 && sign(h.x - r.x) === r.dd;
        if (through && !h.juked) return juke(h);
        return out(h, through);
      }
      if (r.x <= .5) return safe(0); if (r.x >= L - .5) return safe(1);
      if (mode === 'run' && lv < 2 && h && !K.hints.dive && h.stun <= 0 && Math.abs(r.x - h.x) < 9 && r.v * sign(h.x - r.x) > 4) hint('dive', '<b>DIVE!</b> Slide under the tag right before he gets you.', 2000);
    }
    function juke(h) {
      h.stun = .95; h.juked = true; r.jk = h; K.jukes++; K.slow = .45; shake(8); stars(h.x, 10); say(h, TALK.juke); api.crowd(1.3, .2); ding();
      if (mode === 'run') { api.callout('JUKED!', 'gold', 'Right under the tag!'); add(50, h.x); api.learn('A good slide under the tag can save you. But you only fool him once.'); }
      else { api.callout('HE JUKED YOU!', 'bad'); tip('<b>Break down!</b> Slow your feet right before the tag so he can’t slide under it.', 'bad', 3600); api.learn('Break down before the tag: slow your feet so the runner can’t juke you.'); }
    }
    function endPlay(ms, fn) { K.phase = 'dead'; G.timers.push(setTimeout(function () { if (api.alive(tok)) fn(); }, ms)); }
    function out(h, dove) {
      r.out = .001; r.v = 0; stars(r.x, 12); shake(12); mitt(); S.tone(160, .3, 'triangle', .14, .05, 70); h.v = 0; h.tagT = .6;
      if (mode === 'field') return fieldEnd(true);
      K.outs++; hud(); sfx.bad();
      var why = K.time - K.lastFake < 1.3 ? ['FAKED OUT!', '<b>He faked the throw.</b> Wait until the ball is really in the air before you turn.', 'Don’t bite on a fake. Watch the ball leave his hand.']
        : dove ? ['OUT!', '<b>He was ready for it.</b> You only fool the same fielder once.', '']
        : K.time - h.caught < .6 ? ['OUT!', '<b>You ran right into the tag.</b> When he winds up to throw, hit the brakes and go back.', 'When the ball is thrown, turn around right away.']
        : r.v * sign(h.x - r.x) > 4 ? ['OUT!', '<b>Don’t run into the tag.</b> Dive right before he gets you to slide under it.', '']
        : ['OUT!', '<b>He ran you down.</b> Keep moving, and turn as soon as the ball leaves his hand.', 'Stay in the rundown as long as you can. It lets other runners move up.'];
      api.callout(why[0], 'bad'); tip(why[1], 'bad', 3800); if (why[2]) api.learn(why[2]);
      endPlay(1900, function () { if (K.outs >= lvl.outs) finishRun(); else { newRundown(); ready(); } });
    }
    function safe(side) {
      r.safe = .001; r.v = 0; r.x = side ? L : 0; dust(r.x, 14, true);
      if (mode === 'field') return fieldEnd(false);
      var b = (side ? 300 : 150) + 50 * (K.round - 1); K.safes++; K.score += b; hud(); float(r.x, '+' + b);
      api.callout('SAFE!', 'gold', side ? 'You took third! +' + b : 'Back at second. +' + b); sfx.cheer(); api.crowd(2.2, .3); api.fireworks(st, 50, 30, 34); shake(6);
      tip(side ? '<b>Safe at third!</b> You made them throw ' + K.throws + ' time' + (K.throws === 1 ? '' : 's') + ' and it paid off.' : '<b>Safe!</b> You got out of the pickle. Next one is tougher.', 'good', 3200);
      api.learn('Get in a pickle? Make them throw. You might get away, and it gives other runners time to move up.');
      endPlay(2300, function () { K.round++; newRundown(); ready(); });
    }
    function finishRun() {
      var xp = Math.min(60, Math.round(4 + K.total * .6 + K.safes * 4 + K.jukes * 2));
      api.finish(K.score, xp, K.score.toLocaleString() + ' points', ['Most throws in one pickle: ' + K.best, 'Safe ' + K.safes + ' time' + (K.safes === 1 ? '' : 's'), K.jukes + ' juke' + (K.jukes === 1 ? '' : 's')]);
    }
    /* fielder side: one runner is done */
    function fieldEnd(gotHim) {
      K.n++;
      if (gotHim) {
        var t = K.throws, pts = [150, 120, 90, 60, 40][Math.min(t, 4)]; K.got = (K.got || 0) + 1; if (t <= 1) K.one++; K.score += pts; float(r.x, '+' + pts);
        api.callout('OUT!', 'gold', t === 0 ? 'No throws! +' + pts : t === 1 ? 'One throw. Textbook! +' + pts : t + ' throws. +' + pts); sfx.good(); api.crowd(1.4, .22);
        tip(t <= 1 ? '<b>That’s how it’s done.</b> Run hard at him, one throw, tag.' : '<b>Got him, but it took ' + t + ' throws.</b> Sprint at him so he has to run full speed, then throw.', t <= 1 ? 'good' : '', 3200);
        api.learn(t <= 1 ? 'Run hard at the runner with the ball up, then make one good throw.' : 'Fewer throws means fewer mistakes. Make the runner commit before you throw.');
      } else {
        K.runSafe++; sfx.bad(); api.callout('SAFE', 'bad', 'He got away.');
        tip(K.throws === 0 || K.drop === 1 ? '<b>You held the ball too long.</b> Throw when he’s about three steps from your teammate.' : K.drop === 2 ? '<b>Too many throws.</b> Sooner or later somebody drops one. Run hard at him and get it done in one.' : '<b>He slipped away.</b> Close the gap fast so he runs out of room.', 'bad', 3800);
        api.learn('Don’t hold the ball too long. Give it up when the runner is about three steps from your teammate.');
      }
      hud();
      endPlay(2100, function () {
        if (K.runSafe >= FL.safe || K.n >= FL.n) { var g = K.got || 0; return api.finish(K.score, Math.min(60, g * 3 + K.one * 2), g + ' runner' + (g === 1 ? '' : 's') + ' out', [K.one + ' with one throw or less', K.runSafe + ' got away', K.thrAll + ' throws in all']); }
        K.round++; newRundown(); ready();
      });
    }

    /* ---------- one tick of the game ---------- */
    function sprinting() { return inp.sprint || inp.ks || Object.keys(inp.ptr).length > 0; }
    function wantDir() {
      if (inp.l || inp.kl) return inp.r || inp.kr ? 0 : -1; if (inp.r || inp.kr) return 1;
      var ks = Object.keys(inp.ptr); if (!ks.length) return 0;
      var px = inp.ptr[ks[ks.length - 1]], rx = (r.x - K.cam) * U + W / 2;
      return Math.abs(px - rx) < W * .035 ? 0 : px > rx ? 1 : -1;
    }
    function step(dt) {
      K.time += dt;
      if (K.phase === 'live') {
        K.sinceCatch += dt; if (K.freeze > 0) K.freeze -= dt;
        var w, d;
        if (mode === 'run') { w = wantDir(); d = inp.dive; inp.dive = false; r.want = w; } else { var a = aiRunner(); w = a[0]; d = a[1]; }
        stepRunner(dt, w, d); stepFielders(dt); stepBall(dt); stepPU(dt);
        if (K.phase === 'live') checks();
      } else {
        if (r.out) r.out += dt; if (r.safe) r.safe += dt;
        for (var i = 0; i < 4; i++) { var f = F[i]; f.v *= 1 - Math.min(1, dt * 6); f.x += f.v * dt; f.sayT -= dt; if (f.tagT) f.tagT -= dt; f.catchT -= dt; }
        if (ball.state === 'fly') stepBall(dt); else if (ball.state === 'held') ball.x = ball.h.x;
      }
      for (var j = K.parts.length - 1; j >= 0; j--) { var p = K.parts[j]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.c === 's') p.vy += dt * 1.1; if (p.t > p.d) K.parts.splice(j, 1); }
      for (var k = K.floats.length - 1; k >= 0; k--) { K.floats[k].t += dt; if (K.floats[k].t > 1.1) K.floats.splice(k, 1); }
      K.comboT -= dt; K.shake *= Math.pow(.001, dt); K.slow = Math.max(0, K.slow - dt / Math.max(.3, K.tsc));
      var hh = holder(), lo = r.x, hi = r.x, see = function (x) { if (Math.abs(x - r.x) < 46) { lo = Math.min(lo, x); hi = Math.max(hi, x); } };
      if (hh) { see(hh.x); var tg = hh.wind ? hh.wind.T : recvAhead(hh, sign(r.x - hh.x) || 1); if (tg) see(tg.x); }
      if (ball.state === 'fly') { see(ball.x0); see(ball.wild ? clamp(ball.tx, 0, L) : ball.T.x); } else if (ball.state === 'loose') see(clamp(ball.x, 0, L));
      var want = clamp(hi - lo + 13, K.slow > 0 ? 22 : 30, 54), mid = clamp((lo + hi) / 2, want / 2 - 9, L - want / 2 + 9);
      K.vw += (want - K.vw) * Math.min(1, dt * (want > K.vw ? 7 : 1.6)); K.cam += (mid - K.cam) * Math.min(1, dt * 5);
    }

    /* ---------- drawing ---------- */
    function sx(x) { return (x - K.cam) * U + W / 2; }
    function zoom() { U = W / K.vw; M = W * Math.pow(clamp(27 / K.vw, .5, 1.1), .55); }   /* M sizes the players: they shrink as the camera pulls back, but stay big enough to read */
    function size() {
      var b = st.getBoundingClientRect(); if (!b.width) return;
      dpr = Math.min(2, window.devicePixelRatio || 1); W = b.width; H = b.height; LY = H * .735; zoom();
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    function spr(key, x, y, face, o) {
      var s = SP[key], im = s[0]; if (!ok(im)) return; o = o || {};
      var h = M * s[1] * (o.sc || 1), w = h * im.naturalWidth / im.naturalHeight;
      cx.save(); cx.translate(x, y); if (o.rot) cx.rotate(o.rot); cx.scale(face * s[2] * (o.sq ? 1 / o.sq : 1), o.sq || 1); if (o.a != null) cx.globalAlpha = o.a;
      cx.drawImage(im, -w / 2, -h + (o.dy || 0), w, h); cx.restore();
    }
    function shadow(x, w, a) { cx.fillStyle = 'rgba(60,28,8,' + (a || .28) + ')'; cx.beginPath(); cx.ellipse(x, LY + M * .004, w, w * .22, 0, 0, 7); cx.fill(); }
    function rr(x, y, w, h, q) { cx.beginPath(); cx.moveTo(x + q, y); cx.arcTo(x + w, y, x + w, y + h, q); cx.arcTo(x + w, y + h, x, y + h, q); cx.arcTo(x, y + h, x, y, q); cx.arcTo(x, y, x + w, y, q); cx.closePath(); }
    function txt(s, x, y, px, fill, stroke, lw) { cx.font = '700 ' + px + 'px Fredoka, system-ui, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; if (stroke) { cx.lineJoin = 'round'; cx.lineWidth = lw || px * .22; cx.strokeStyle = stroke; cx.strokeText(s, x, y); } cx.fillStyle = fill; cx.fillText(s, x, y); }
    function scene() {
      var gy = H * .45, wy = H * .415, dy = H * .565;
      /* the park far away: sky, lights, stands (painted) */
      var g = cx.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, '#9cc6e6'); g.addColorStop(1, '#f6dca6'); cx.fillStyle = g; cx.fillRect(0, 0, W, gy);
      if (ok(BG)) { var bw = W * 1.16, bh = bw * 540 / 768, off = -(bw - W) * (K.cam / L); cx.drawImage(BG, 0, 0, 768, 540, off, gy - bh + H * .012, bw, bh); }
      /* outfield-style fence with signs, a bit closer */
      var wp = .55, wh = H * .058; cx.fillStyle = '#2c6a3c'; cx.fillRect(0, wy, W, wh); cx.fillStyle = '#ffd35a'; cx.fillRect(0, wy, W, H * .006); cx.fillStyle = 'rgba(20,50,26,.5)'; cx.fillRect(0, wy + wh - H * .008, W, H * .008);
      var span = 15, first = Math.floor((K.cam * wp - 30) / span) * span;
      for (var x = first; x < K.cam * wp + 30; x += span) {
        var px = (x - K.cam * wp) * U + W / 2; cx.fillStyle = '#1f4f2c'; cx.fillRect(px - 1.5, wy, 3, wh);
        var n = Math.round(x / span), sgn = ['PICKLE!', 'HUSTLE', 'SAFE!', 'GO! GO!', 'BASEPATHS', 'DIVE!'][((n % 6) + 6) % 6];
        cx.save(); cx.globalAlpha = .9; txt(sgn, px + span * U / 2, wy + wh * .56, H * .022, n % 2 ? '#ffe9a8' : '#d9f2c0'); cx.restore();
      }
      /* grass */
      g = cx.createLinearGradient(0, wy + wh, 0, dy); g.addColorStop(0, '#6fae3a'); g.addColorStop(1, '#93cc4c'); cx.fillStyle = g; cx.fillRect(0, wy + wh, W, dy - wy - wh + 2);
      var gp = .8, gs = 9; for (x = Math.floor((K.cam * gp - 20) / gs) * gs; x < K.cam * gp + 20; x += gs) { if (Math.round(x / gs) % 2) continue; var gx = (x - K.cam * gp) * U + W / 2; cx.fillStyle = 'rgba(255,255,210,.09)'; cx.beginPath(); cx.moveTo(gx, wy + wh); cx.lineTo(gx + gs * U * .8, wy + wh); cx.lineTo(gx + gs * U, dy); cx.lineTo(gx - gs * U * .1, dy); cx.fill(); }
      /* infield dirt */
      g = cx.createLinearGradient(0, dy, 0, H); g.addColorStop(0, '#e2a25c'); g.addColorStop(.45, '#d58a48'); g.addColorStop(1, '#b0622e'); cx.fillStyle = g; cx.fillRect(0, dy, W, H - dy);
      cx.fillStyle = '#5f8f2c'; cx.fillRect(0, dy - 2, W, 3); cx.fillStyle = 'rgba(120,60,20,.25)'; cx.fillRect(0, dy + 1, W, 3);
      /* the worn base path and cleat marks */
      g = cx.createLinearGradient(0, LY - H * .05, 0, LY + H * .05); g.addColorStop(0, 'rgba(255,225,170,0)'); g.addColorStop(.5, 'rgba(255,225,170,.22)'); g.addColorStop(1, 'rgba(255,225,170,0)'); cx.fillStyle = g; cx.fillRect(0, LY - H * .05, W, H * .1);
      for (x = Math.floor(K.cam - K.vw / 2 - 2); x < K.cam + K.vw / 2 + 2; x++) {
        var hx = hash(x), mx = sx(x + hx), my = LY + (hash(x + 9.3) - .5) * H * .09;
        cx.fillStyle = 'rgba(110,56,20,' + (.12 + hx * .14) + ')'; cx.beginPath(); cx.ellipse(mx, my, M * (.008 + hx * .012), M * .0035, (hx - .5), 0, 7); cx.fill();
        if (hash(x + 3.1) > .7) { cx.fillStyle = 'rgba(255,235,200,.35)'; cx.beginPath(); cx.arc(sx(x + .5), LY + H * (.07 + hash(x + 5) * .2), M * .004, 0, 7); cx.fill(); }
      }
      /* bases and their signs */
      [[0, '2ND'], [L, '3RD']].forEach(function (b) {
        var bx = sx(b[0]); if (bx < -80 || bx > W + 80) return;
        cx.fillStyle = '#7a4a26'; cx.fillRect(bx - 2.5, LY - M * .36, 5, M * .2); cx.fillStyle = '#5a3418'; rr(bx - M * .075, LY - M * .42, M * .15, M * .085, 8); cx.fill(); cx.fillStyle = '#a8703f'; rr(bx - M * .067, LY - M * .412, M * .134, M * .069, 6); cx.fill(); txt(b[1], bx, LY - M * .376, M * .045, '#fff4dc', '#4a2a14');
        shadow(bx, M * .075, .25); var bwid = M * .068, bh2 = M * .03;
        cx.fillStyle = '#fffaf0'; cx.strokeStyle = '#5a3418'; cx.lineWidth = 2.5; cx.beginPath(); cx.moveTo(bx - bwid, LY + bh2 * .3); cx.lineTo(bx - bwid * .78, LY - bh2); cx.lineTo(bx + bwid * .78, LY - bh2); cx.lineTo(bx + bwid, LY + bh2 * .3); cx.closePath(); cx.fill(); cx.stroke();
        cx.fillStyle = '#d9cdb8'; cx.fillRect(bx - bwid, LY + bh2 * .3 - 1, bwid * 2, bh2 * .35); cx.strokeRect(bx - bwid, LY + bh2 * .3 - 1, bwid * 2, bh2 * .35);
      });
    }
    function drawFielder(f) {
      var x = sx(f.x), y = LY - f.yo * H * .028, key = 'ready', o = { sc: 1 - f.yo * .1 }, face = f.face || 1;
      if (x < -M * .3 || x > M * 1.3) return;
      var mv = Math.abs(f.v) > 2.5;
      if (f.slip > 0 && f.stun > 0) { key = 'chase'; o.rot = (K.time * 9) % 6.283; o.dy = M * .12; y -= M * .1 + Math.abs(Math.sin(f.stun * 5)) * M * .05; }
      else if (f.tagT > 0) { key = 'ready'; o.rot = face * .35; }
      else if (f.wind) key = 'kick';
      else if (f.role === 'catch' || f.catchT > 0) { key = 'chase'; face = -face; }   /* glove up, eyes on the ball */
      else if (f.stun > 0) { key = 'ready'; o.rot = Math.sin(K.time * 22) * .12; }
      else if (f.role === 'hold') key = mv ? 'rel' : 'ready';                           /* running with the ball up, out of the glove */
      else if (f.role === 'fetch' || f.role === 'peel') key = 'chase';
      else if (f.role === 'recv') key = 'ready';
      else key = 'set';
      if ((key === 'chase' || key === 'rel') && !o.rot) { y -= Math.abs(Math.sin(f.ph)) * M * .02; o.rot = f.face * (key === 'rel' ? .1 + Math.sin(f.ph * 2) * .05 : .05); } else if (key === 'ready' && !o.rot) { o.sq = 1 + Math.sin(f.ph * 1.6) * .03; if (mv) y -= Math.abs(Math.sin(f.ph)) * M * .012; }
      if (K.freeze > 0) o.a = .78;
      shadow(x, M * .07 * o.sc);
      spr(key, x, y, key === 'ready' || key === 'set' ? (key === 'set' ? face : 1) : face, o);
      if (K.freeze > 0) { cx.fillStyle = 'rgba(150,220,255,.5)'; cx.beginPath(); cx.arc(x, y - M * .13, M * .1, 0, 7); cx.fill(); txt('❄️', x, y - M * .3, M * .06, '#fff'); }
      if (f.wind && mode === 'run') txt('!', x, y - M * .37, M * .1, '#ffe27a', '#7a1e10');
      if (f.stun > 0 && K.freeze <= 0 && !f.slip) txt('💫', x, y - M * .31, M * .06, '#fff');
      if (f.sayT > 0 && f.say) bubble(x, y - M * (key === 'chase' ? .37 : .3), f.say);
      if (mode === 'field' && f.role === 'hold' && K.phase === 'live') { cx.strokeStyle = 'rgba(255,226,122,.9)'; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(x, LY + M * .004, M * .085, M * .022, 0, 0, 7); cx.stroke(); }
    }
    function bubble(x, y, s) {
      cx.font = '600 ' + W * .036 + 'px Fredoka, system-ui, sans-serif'; var w = cx.measureText(s).width + W * .04, h = W * .062; x = clamp(x, w / 2 + 4, W - w / 2 - 4);
      cx.fillStyle = '#fff4dc'; cx.strokeStyle = '#4a2a14'; cx.lineWidth = 2; rr(x - w / 2, y - h, w, h, h * .45); cx.fill(); cx.stroke();
      cx.beginPath(); cx.moveTo(x - 5, y - 1); cx.lineTo(x, y + 7); cx.lineTo(x + 5, y - 1); cx.fill(); txt(s, x, y - h / 2 + 1, W * .036, '#4a2a14');
    }
    function drawRunner() {
      var x = sx(r.x), y = LY, o = {}, face = r.face;
      if (r.out) { var t = Math.min(1, r.out / .5); o.rot = -face * t * 1.5; y -= Math.sin(t * 3.14) * M * .08; o.dy = M * .1 * t; }
      else if (r.dive > 0 || r.prone > 0 || r.safe) { var up = r.safe ? Math.min(1, r.safe / .5) : r.prone > 0 && r.dive <= 0 ? 1 - r.prone / PRONE_T : 0; o.rot = (r.safe ? r.face : r.dd) * 1.35 * (1 - up * up); o.dy = M * .13 * (1 - up); y -= M * .015; face = r.safe ? r.face : r.dd; }
      else if (Math.abs(r.v) > 1) { y -= Math.abs(Math.sin(r.ph)) * M * .022; o.rot = face * Math.min(.16, Math.abs(r.v) * .008); }
      else o.sq = 1 + Math.sin(K.time * 5) * .02;
      if (r.ghost > 0) o.a = .4 + Math.sin(K.time * 14) * .1;
      shadow(x, M * .075);
      if (r.boost > 0) for (var i = 1; i <= 3; i++) spr('run', x - face * i * M * .05, y, face, { rot: o.rot, a: .16 / i * 2 });
      spr('run', x, y, face, o);
      if (r.banana) txt('🍌', x - face * M * .1, y - M * .12, M * .06, '#fff');
      if (r.ghost > 0) txt('👻', x, y - M * .34, M * .06, '#fff');
      if (r.boost > 0) txt('🌻', x, y - M * .34, M * .055, '#fff');
    }
    function drawBall() {
      var x, y, rad = M * .017;
      if (ball.state === 'held') { var h = ball.h; if (h.tagT > 0 || (!h.wind && h.stun <= 0 && Math.abs(h.v) > 2.5)) return; x = sx(h.x) + h.face * M * (h.wind ? -.07 : .05); y = LY - M * (h.wind ? .2 : .1); }
      else if (ball.state === 'loose') { x = sx(ball.x); y = LY - rad; }
      else { x = sx(ball.x); y = LY - M * .2 - ball.y * H; cx.fillStyle = 'rgba(60,28,8,.22)'; cx.beginPath(); cx.ellipse(x, LY, rad * 1.2, rad * .4, 0, 0, 7); cx.fill(); for (var i = 1; i < 5; i++) { cx.fillStyle = 'rgba(255,255,255,' + (.25 - i * .05) + ')'; cx.beginPath(); cx.arc(x - ball.s * i * rad * 1.3, y + i * 1.5 * (ball.t / ball.dur - .5) * rad, rad * (1 - i * .15), 0, 7); cx.fill(); } }
      cx.fillStyle = '#fffdf6'; cx.strokeStyle = '#5a3418'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(x, y, rad, 0, 7); cx.fill(); cx.stroke();
      cx.strokeStyle = '#d0202e'; cx.lineWidth = 1.3; cx.beginPath(); cx.arc(x - rad * .9, y, rad * .8, -.9, .9); cx.stroke(); cx.beginPath(); cx.arc(x + rad * .9, y, rad * .8, 2.24, 4.04); cx.stroke();
    }
    function minimap() {
      var x0 = W * .07, x1 = W * .93, y = H * .158, h = W * .058, m = function (x) { return x0 + W * .035 + clamp(x / L, -.03, 1.03) * (x1 - x0 - W * .07); };
      cx.fillStyle = 'rgba(59,36,20,.86)'; rr(x0, y - h / 2, x1 - x0, h, h / 2); cx.fill(); cx.strokeStyle = '#a8703f'; cx.lineWidth = 2; cx.stroke();
      cx.strokeStyle = 'rgba(255,227,168,.35)'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(m(0), y); cx.lineTo(m(L), y); cx.stroke();
      [0, L].forEach(function (b) { cx.save(); cx.translate(m(b), y); cx.rotate(.785); cx.fillStyle = '#fff4dc'; cx.fillRect(-W * .013, -W * .013, W * .026, W * .026); cx.restore(); });
      K.pus.forEach(function (p) { txt(PU[p.k][0], m(p.x), y, W * .035, '#fff'); });
      F.forEach(function (f) { if (f.role === 'back') return; cx.fillStyle = mode === 'run' ? '#e0483a' : '#a06ad8'; cx.globalAlpha = f.role === 'peel' ? .45 : 1; cx.beginPath(); cx.arc(m(f.x), y, W * .012, 0, 7); cx.fill(); cx.globalAlpha = 1; });
      cx.fillStyle = mode === 'run' ? '#a06ad8' : '#e0483a'; cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.beginPath(); cx.arc(m(r.x), y, W * .015, 0, 7); cx.fill(); cx.stroke();
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(m(ball.x), y - (ball.state === 'fly' ? W * .022 + ball.y * W * .08 : ball.state === 'held' ? W * .02 : 0), W * .007, 0, 7); cx.fill();
    }
    function draw() {
      if (!W) size(); if (!W) return; zoom();
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
      cx.save(); if (K.shake > .3) cx.translate(R(-1, 1) * K.shake, R(-1, 1) * K.shake * .6);
      scene();
      K.pus.forEach(function (p) {
        var x = sx(p.x), y = LY - M * .1 - Math.sin(p.t * 4) * M * .012, blink = p.t > p.life - 2 && Math.floor(p.t * 8) % 2; if (blink) return;
        shadow(x, M * .035, .2); cx.fillStyle = 'rgba(255,240,170,.35)'; cx.beginPath(); cx.arc(x, y, M * .062 + Math.sin(p.t * 6) * M * .006, 0, 7); cx.fill();
        cx.fillStyle = 'rgba(59,36,20,.82)'; cx.strokeStyle = '#ffd35a'; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(x, y, M * .046, 0, 7); cx.fill(); cx.stroke(); txt(PU[p.k][0], x, y + 1, M * .055, '#fff');
      });
      if (K.trap) txt('🍌', sx(K.trap.x), LY - M * .02, M * .05, '#fff');
      var list = F.slice().sort(function (a, b) { return b.yo - a.yo; });
      list.forEach(function (f) { if (f.yo > .5) drawFielder(f); });
      list.forEach(function (f) { if (f.yo <= .5 && f.role !== 'hold') drawFielder(f); });
      var h = holder(); if (h && mode === 'run') drawFielder(h);
      drawRunner(); if (h && mode === 'field') drawFielder(h);
      drawBall();
      K.parts.forEach(function (p) {
        var a = 1 - p.t / p.d, x = sx(p.x), y = LY + p.y * H;
        if (p.c === 'd') { cx.fillStyle = 'rgba(236,200,150,' + a * .8 + ')'; cx.beginPath(); cx.arc(x, y, M * .02 * p.s * (1 + p.t * 2), 0, 7); cx.fill(); }
        else { cx.globalAlpha = a; txt('★', x, y, M * .04 * p.s, '#ffe27a', '#9a4a10', 3); cx.globalAlpha = 1; }
      });
      K.floats.forEach(function (f) { cx.globalAlpha = Math.min(1, (1.1 - f.t) * 3); txt(f.txt, clamp(sx(f.x), 40, W - 40), LY - M * .4 - f.t * M * .12, W * .06, f.col, '#7a3a10'); cx.globalAlpha = 1; });
      /* the fielder side's "throw now" hint */
      if (mode === 'field' && K.phase === 'live' && FL.cue && h && !h.wind) {
        var s = sign(r.x - h.x) || 1, T = recvAhead(h, s);
        if (T) { var rd = Math.abs(T.x - r.x), lo = rvr() * (.2 + Math.abs(T.x - h.x) / VB) + 2; K.now = r.v * s > rvr() * .75 && rd >= lo && rd <= lo + 6.5;
          if (K.now) { var tx = sx(T.x); cx.strokeStyle = 'rgba(110,224,122,' + (.6 + Math.sin(K.time * 16) * .3) + ')'; cx.lineWidth = 5; cx.beginPath(); cx.ellipse(tx, LY, M * .1, M * .028, 0, 0, 7); cx.stroke(); if (FL.cue > 1) bubble(tx, LY - M * .33, 'NOW!'); } }
      }
      cx.restore();
      if (K.comboT > 0 && K.combo > 0 && mode === 'run') { var q = Math.min(1, (1.1 - K.comboT) * 6), sc = 1.5 - q * .5; cx.globalAlpha = Math.min(1, K.comboT * 3); txt('THROW ' + K.combo, W / 2, H * .25, W * .085 * sc, '#fff', '#9a4a10'); cx.globalAlpha = 1; }
      minimap();
      /* red edges when the tag is close */
      if (mode === 'run' && h && K.phase === 'live' && h.stun <= 0 && r.ghost <= 0) { var d = Math.abs(h.x - r.x); if (d < 9) { var a2 = (1 - d / 9) * (.35 + Math.sin(K.time * 12) * .12); var vg = cx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * .62); vg.addColorStop(0, 'rgba(224,60,40,0)'); vg.addColorStop(1, 'rgba(224,60,40,' + a2 + ')'); cx.fillStyle = vg; cx.fillRect(0, 0, W, H); } }
      if (K.freeze > 0) { cx.fillStyle = 'rgba(140,210,255,.12)'; cx.fillRect(0, 0, W, H); }
    }

    /* ---------- heads-up display and buttons ---------- */
    function hud() {
      /* the simpler design already puts a mute button in the header */
      var mute = document.querySelector('.ghead .sm-mute') ? '' : '<button class="pkmute" id="pkm" aria-label="Sound on or off">' + (S.muted ? '🔇' : '🔊') + '</button>';
      G.hud.innerHTML = mode === 'run'
        ? '<div class="sbx"><span class="k"><small>Score</small><b>' + K.score.toLocaleString() + '</b></span><span class="k"><small>Outs</small>' + api.dots(K.outs, lvl.outs, 'o') + '</span></div><div class="chipz"><span>Pickle ' + K.round + '</span>' + mute + '</div>'
        : '<div class="sbx"><span class="k"><small>Score</small><b>' + K.score.toLocaleString() + '</b></span><span class="k"><small>Got away</small>' + api.dots(K.runSafe, FL.safe, 'o') + '</span></div><div class="chipz"><span>Runner ' + (K.n + 1) + (FL.n < 99 ? ' of ' + FL.n : '') + '</span>' + mute + '</div>';
    }
    function hold(el, on, off) {
      el.addEventListener('pointerdown', function (e) { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} on(); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { el.addEventListener(n, function () { if (off) off(); }); });
    }
    function controls() {
      if (mode === 'run') {
        G.ctrl.innerHTML = '<button class="pkpad" id="pkl" aria-label="Run left, toward second base">◀</button><button class="bigbtn pkdive" id="pkd">DIVE!</button><button class="pkpad" id="pkr" aria-label="Run right, toward third base">▶</button>';
        hold(document.getElementById('pkl'), function () { inp.l = true; }, function () { inp.l = false; });
        hold(document.getElementById('pkr'), function () { inp.r = true; }, function () { inp.r = false; });
        hold(document.getElementById('pkd'), function () { inp.dive = true; });
      } else {
        G.ctrl.innerHTML = '<button class="bigbtn go pkrun" id="pks">RUN AT HIM<small>hold</small></button><button class="bigbtn pkthr" id="pkt">THROW</button>';
        hold(document.getElementById('pks'), function () { inp.sprint = true; }, function () { inp.sprint = false; });
        hold(document.getElementById('pkt'), function () { if (K.phase === 'live') inp.thrReq = true; });
      }
    }
    st.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; var b = st.getBoundingClientRect(); inp.ptr[e.pointerId] = e.clientX - b.left; });
    st.addEventListener('pointermove', function (e) { if (inp.ptr[e.pointerId] != null) { var b = st.getBoundingClientRect(); inp.ptr[e.pointerId] = e.clientX - b.left; } });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { st.addEventListener(n, function (e) { delete inp.ptr[e.pointerId]; }); });
    G.hud.style.pointerEvents = 'none';
    st.addEventListener('click', function (e) { if (e.target.id === 'pkm') { S.setMuted(!S.muted); hud(); } });
    function keys(e) {
      if (!api.alive(tok) || api.G !== G) { window.removeEventListener('keydown', keys); window.removeEventListener('keyup', keys); return; }
      var d = e.type === 'keydown', c = e.key;
      if (c === 'ArrowLeft' || c === 'a') inp.kl = d; else if (c === 'ArrowRight' || c === 'd') inp.kr = d;
      else if (c === ' ') { if (d && !e.repeat) { if (mode === 'run') inp.dive = true; else if (K.phase === 'live') inp.thrReq = true; } }
      else if (c === 'Shift' || c === 'ArrowUp') inp.ks = d; else return;
      if (K.phase === 'live' || K.phase === 'count') e.preventDefault();
    }
    window.addEventListener('keydown', keys); window.addEventListener('keyup', keys);
    window.addEventListener('resize', function rs() { if (!api.alive(tok) || api.G !== G) return window.removeEventListener('resize', rs); size(); });

    /* ---------- start ---------- */
    function ready() {
      K.phase = 'count'; hud(); inp.thrReq = false; inp.dive = false; if (!K.started) { K.started = true; api.coachOff(); }
      api.callout(mode === 'run' ? (K.round > 1 ? 'PICKLE ' + K.round + '!' : 'PICKLE!') : 'GET HIM!', 'gold', mode === 'run' ? (K.round > 1 ? 'Faster fielders this time' : K.outs ? 'Shake it off. Go again!' : 'Between second and third') : '');
      S.tone(523, .1, 'triangle', .08); S.tone(784, .16, 'triangle', .08, .12);
      G.timers.push(setTimeout(function () { if (api.alive(tok) && K.phase === 'count') K.phase = 'live'; }, 950));
    }
    var last = 0;
    function frame(ts) {
      if (!api.alive(tok) || api.G !== G) return;
      var dt = Math.min(.05, (ts - (last || ts)) / 1000); last = ts;
      K.tsc += ((K.slow > 0 ? .28 : 1) - K.tsc) * Math.min(1, dt * 14);
      step(dt * K.tsc); draw();
      G.raf = requestAnimationFrame(frame);
    }
    newRundown(); size(); hud();
    G.ctrl.innerHTML = '<button class="bigbtn wood" id="nx">' + (mode === 'run' ? 'I’m ready!' : 'Play ball!') + '</button>';
    document.getElementById('nx').onclick = function () { controls(); ready(); beat(); };
    tip(mode === 'run'
      ? 'You’re stuck between second and third! <b>Hold ◀ or ▶</b> (or touch a side of the field) to run. When a fielder throws, <b>turn around</b>. <b>DIVE</b> to slide under a tag or into a base.'
      : 'You’ve got the ball. <b>Hold RUN AT HIM</b> to sprint at the runner. When he’s about three steps from your teammate, hit <b>THROW</b>. Fewer throws, more points.', '', 0);
    G.raf = requestAnimationFrame(frame);
    /* for the checks in tools/: lets a test drive the game without a finger */
    window.__pk = { K: K, inp: inp, step: step, get r() { return r; }, get F() { return F; }, get ball() { return ball; }, holder: holder, lvl: lvl, mode: mode };
  }

  window.FX_EXTRA = window.FX_EXTRA || {};
  window.FX_EXTRA.pickle = { def: DEF.pickle, run: run, top: top, tap: tap };
  window.FX_EXTRA.rundown = { def: DEF.rundown, run: run, top: top, tap: tap };
})();

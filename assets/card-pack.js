/* Opening a team pack (Dec 22, 2026). The pack is drawn in the team's colors with its logo (CardArt.extra).
   Drag across the top (or tap, or press Enter) and the foil tears where your finger is, the cards rise out, and
   you flip them one at a time, best one last. Rares glow before they turn over. A case hit, or a card numbered to
   25 or less, dims the stadium and gets its own moment. Then everything lands on one table.
   window.CardPack.open(o): o.cards [{id, par, sn, isNew}], o.pic(card, big) -> picture address, o.info(card) ->
   {n, dn, kn, r}, o.pack / o.back / o.stage (picture addresses), o.par(par) -> [name, color], o.title, o.again
   ({label, go} or null), o.done(). o.solo skips the pack: one card, for something you just bought. */
(function () {
  var ac = null, O = null, fx = null, calm = matchMedia('(prefers-reduced-motion:reduce)');
  /* ---- sound: made here, no files; follows the app's mute button ---- */
  function A() { try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch (e) { return null; } }
  function muted() { try { return localStorage.getItem('bp-muted') === '1'; } catch (e) { return false; } }
  function tone(f, d, type, vol, to, at) { var c = !muted() && A(); if (!c) return; var t = c.currentTime + (at || 0), o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol || .1, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + .05); }
  function hiss(d, vol, hz, at) { var c = !muted() && A(); if (!c) return; var t = c.currentTime + (at || 0), n = Math.max(1, c.sampleRate * d | 0), b = c.createBuffer(1, n, c.sampleRate), x = b.getChannelData(0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); for (var i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2); s.buffer = b; f.type = 'highpass'; f.frequency.value = hz || 800; g.gain.value = vol || .2; s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); }
  function chord(L, d, v) { L.forEach(function (f, i) { tone(f, d, 'triangle', v, 0, i * .05); }); }
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, calm.matches ? Math.min(ms, 120) : ms); }); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---- sparks and confetti ---- */
  function Fx(cv) {
    var x = cv.getContext('2d'), P = [], W, H, on = true, raf = 0;
    function size() { var d = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); } size(); addEventListener('resize', size);
    function frame() { x.clearRect(0, 0, W, H); for (var i = P.length - 1; i >= 0; i--) { var p = P[i]; p.vy += p.g; p.vx *= .984; p.vy *= .984; p.x += p.vx; p.y += p.vy; p.a += p.va; if (--p.life <= 0 || p.y > H + 30) { P.splice(i, 1); continue; } x.globalAlpha = Math.min(1, p.life / 24); x.fillStyle = p.c; if (p.k) { x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(1, Math.cos(p.a * 2)); x.fillRect(-p.r, -p.r * .5, p.r * 2, p.r); x.restore(); } else { x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); } } x.globalAlpha = 1; raf = on && P.length ? requestAnimationFrame(frame) : 0; }
    function add(p) { if (P.length < 420) P.push(p); if (!raf) raf = requestAnimationFrame(frame); }
    return {
      burst: function (X, Y, C, n, pw, up) { if (calm.matches) return; for (var i = 0; i < n; i++) { var a = up ? -Math.PI / 2 + (Math.random() - .5) * 1.7 : Math.random() * 6.283, s = (1 + Math.random() * 9) * (pw || 1); add({ k: Math.random() < .35, x: X, y: Y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5, g: .16, r: 1.3 + Math.random() * 3.2, c: C[i % C.length], life: 40 + Math.random() * 50, a: Math.random() * 6, va: (Math.random() - .5) * .3 }); } },
      rain: function (C, n) { if (calm.matches) return; for (var i = 0; i < n; i++) add({ k: 1, x: Math.random() * W, y: -20 - Math.random() * H * .5, vx: (Math.random() - .5) * 2, vy: 2 + Math.random() * 3, g: .035, r: 3.5 + Math.random() * 4, c: C[i % C.length], life: 230, a: Math.random() * 6, va: (Math.random() - .5) * .2 }); },
      stop: function () { on = false; removeEventListener('resize', size); }
    };
  }

  function cardHTML(o, c, big) {
    var i = o.info(c), p = c.par && c.par !== 'base' ? o.par(c.par) : null;
    return '<div class="cp-face" style="--pc:' + (p ? p[1] : 'transparent') + '"><img alt="' + E(i.n + ', ' + i.dn + (p ? ', ' + p[0] + (c.sn ? ' ' + c.sn : '') : '')) + '" draggable="false" data-pic>' + '<i class="cp-shine' + (i.r === 'L' ? ' hot' : i.r === 'S' || p ? ' mid' : '') + '"></i></div>';
  }
  function fillPics(root, o, c, big) { return Promise.resolve(o.pic(c, big)).then(function (u) { if (!u) return; root.querySelectorAll('[data-pic]').forEach(function (im) { im.src = u; }); root.querySelectorAll('.cp-shine').forEach(function (s) { s.style.webkitMaskImage = s.style.maskImage = 'url(' + u + ')'; }); return u; }, function () {}); }

  function open(o) {
    if (O) shut(); var cards = o.cards.slice(), C = o.colors || ['#ffd35a', '#fff', '#7c3aed'], from = document.activeElement, dead = false, busy = false, at = -1, tilt = null;
    var score = function (c) { var i = o.info(c), pr = ['base', 'purple', 'gold', 'orange', 'red', 'black'].indexOf(c.par || 'base'); return 'CRASL'.indexOf(i.r) * 2 + pr * 1.6; }; cards.sort(function (a, b) { return score(a) - score(b); });
    var huge = function (c) { return o.info(c).r === 'L' || /^(orange|red|black)$/.test(c.par || ''); }, nice = function (c) { return o.info(c).r === 'S' || (c.par && c.par !== 'base'); };
    O = document.createElement('div'); O.id = 'cpack'; O.setAttribute('role', 'dialog'); O.setAttribute('aria-modal', 'true'); O.setAttribute('aria-label', o.title); O.style.setProperty('--c1', C[0]); O.style.setProperty('--c2', C[2] || C[0]);
    O.innerHTML = '<div class="cp-bg" style="background-image:url(' + o.stage + ')"></div><div class="cp-beam"><i></i><i></i><i></i></div><div class="cp-dim"></div>' +
      '<header class="cp-top"><b>' + E(o.title) + '</b><span><button type="button" class="cp-snd"></button><button type="button" class="cp-skip">Skip</button></span></header>' +
      '<div class="cp-mid"><div class="cp-stack"></div>' + (o.solo ? '' : '<button type="button" class="cp-pack" aria-label="Tear open the pack"><span class="cp-tilt"><img class="cp-body" src="' + o.pack + '" alt="" draggable="false"><img class="cp-strip" src="' + o.pack + '" alt="" draggable="false"><i class="cp-glow"></i><i class="cp-gloss"></i></span></button>') + '</div>' +
      '<div class="cp-say" aria-live="polite"></div><div class="cp-tray"></div><canvas class="cp-fx"></canvas><div class="cp-flash"></div>';
    document.body.appendChild(O); document.body.classList.add('lock'); fx = Fx(q('.cp-fx'));
    function q(s) { return O.querySelector(s); }
    function say(h, cls) { var s = q('.cp-say'); s.className = 'cp-say on ' + (cls || ''); s.innerHTML = h; }
    function flash(c) { var f = q('.cp-flash'); f.style.background = c; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
    function mid(e) { var r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, t: r.top, w: r.width, h: r.height, l: r.left }; }
    function snd() { var b = q('.cp-snd'); b.textContent = muted() ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', String(!muted())); } snd();
    function close(cb) { dead = true; if (fx) fx.stop(); removeEventListener('keydown', keys, true); removeEventListener('pointermove', move); removeEventListener('hashchange', bye); if (O) O.remove(); O = null; document.body.classList.remove('lock'); if (from && from.isConnected) try { from.focus(); } catch (e) {} if (cb !== false && o.done) o.done(); }
    shut = function () { close(false); }; var bye = function () { close(); };
    function keys(e) { if (O) O.classList.add('kb'); if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (O.classList.contains('end')) close(); else table(); } else if (e.key === 'Tab') { var L = [].slice.call(O.querySelectorAll('button')).filter(function (b) { return b.offsetParent && getComputedStyle(b).visibility !== 'hidden'; }), i = L.indexOf(document.activeElement); if (!L.length) return; e.preventDefault(); L[(i + (e.shiftKey ? L.length - 1 : 1)) % L.length].focus(); } }
    function move(e) { if (!tilt || calm.matches) return; var x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1; tilt.style.setProperty('--ry', x * 16 + 'deg'); tilt.style.setProperty('--rx', -y * 12 + 'deg'); tilt.style.setProperty('--mx', 50 + x * 50 + '%'); }
    addEventListener('keydown', keys, true); addEventListener('pointermove', move, { passive: true }); addEventListener('hashchange', bye);
    q('.cp-snd').onclick = function () { try { localStorage.setItem('bp-muted', muted() ? '0' : '1'); } catch (e) {} snd(); }; q('.cp-skip').onclick = function () { table(); };
    cards.forEach(function (c) { Promise.resolve(o.pic(c, true)).catch(function () {}); });   /* draw them while the pack is being opened */
    requestAnimationFrame(function () { if (O) O.classList.add('in'); });

    /* ---- the pack ---- */
    var pack = q('.cp-pack'), torn = false;
    if (o.solo) setTimeout(next, 350);
    else {
      tilt = q('.cp-tilt'); setTimeout(function () { if (dead) return; O.classList.add('land'); tone(80, .4, 'sine', .28, 45); hiss(.18, .1, 300); buzz(12); say('<b>Swipe across the top to tear it open</b><small>or just tap the pack</small>', 'low'); pack.focus({ preventScroll: true }); }, calm.matches ? 50 : 620);
      var drag = null, prog = 0, slid = 0, setP = function (v) { prog = Math.max(prog, Math.min(1, v)); pack.style.setProperty('--p', prog); };
      pack.addEventListener('pointerdown', function (e) { if (torn) return; var r = mid(pack); slid = 0; drag = { x: e.clientX, l: r.l, w: r.w, y: r.t + r.h * .09, d: e.clientX > r.x ? -1 : 1, n: 0 }; pack.style.setProperty('--dir', drag.d); try { pack.setPointerCapture(e.pointerId); } catch (x) {} });
      pack.addEventListener('pointermove', function (e) { if (!drag || torn) return; slid = Math.max(slid, Math.abs(e.clientX - drag.x)); var k = (e.clientX - drag.x) * drag.d / (drag.w * .72); if (k > prog + .012) { setP(k); hiss(.05, .16, 2600 + Math.random() * 2600); fx.burst(e.clientX, drag.y, [C[0], '#fff'], 4, .5, true); if (++drag.n % 3 === 0) buzz(6); } if (prog > .8) { drag = null; tear(); } });
      var drop = function () { if (!drag || torn) return; var m = prog; drag = null; if (m > .3) tear(); else if (m > .02) { prog = 0; pack.style.setProperty('--p', 0); } };
      pack.addEventListener('pointerup', drop); pack.addEventListener('pointercancel', drop); pack.addEventListener('click', function (e) { if (!torn && (slid < 12 || !e.detail)) tear(); });   /* a swipe that stopped short isn't a tap */
    }
    async function tear() {
      if (torn || dead) return; torn = true; tilt = null; q('.cp-say').classList.remove('on'); var r = mid(pack);
      if (prog < .5) for (var i = 1; i <= 8; i++) { pack.style.setProperty('--p', i / 8); hiss(.05, .18, 3000 + i * 300); fx.burst(r.l + r.w * i / 8, r.t + r.h * .09, [C[0], '#fff'], 5, .5, true); await wait(34); if (dead) return; }
      pack.style.setProperty('--p', 1); O.classList.add('torn'); hiss(.35, .36, 1400); buzz([20, 30, 45]); await wait(170); if (dead) return;
      flash('radial-gradient(circle at 50% 30%,#fff,' + C[0] + ' 45%,transparent 75%)'); tone(58, .8, 'sine', .45, 30); chord([523, 659, 784, 1047], 1, .045); fx.burst(r.x, r.t + r.h * .1, [C[0], '#fff', C[2] || C[0]], 90, 1.15, true);
      stack(); O.classList.add('rise'); await wait(760); if (dead) return; next();
    }
    function stack() { q('.cp-stack').innerHTML = cards.map(function (c, i) { return '<div class="cp-card" data-i="' + i + '" style="--z:' + (cards.length - i) + ';--o:' + i + '"><div class="cp-in"><img class="cp-back" src="' + o.back + '" alt="" draggable="false"><div class="cp-front">' + cardHTML(o, c, 1) + '</div></div></div>'; }).join(''); cards.forEach(function (c, i) { fillPics(q('.cp-card[data-i="' + i + '"]'), o, c, true); }); }

    /* ---- one card at a time ---- */
    async function next() {
      if (dead) return; if (!q('.cp-card')) stack(); O.classList.add('deal');
      if (at >= 0) { var pv = q('.cp-card[data-i="' + at + '"]'); toTray(at); if (pv) pv.classList.add('gone'); }
      at++; if (at >= cards.length) return table(); O.classList.remove('hush', 'boom');
      O.querySelectorAll('.cp-card').forEach(function (e) { var k = +e.dataset.i - at; e.style.setProperty('--o', Math.max(0, k)); e.classList.toggle('cur', k === 0); });
      var c = cards[at], e = q('.cp-card.cur'), p = c.par && c.par !== 'base' ? o.par(c.par) : null, col = huge(c) ? (p ? p[1] : C[0]) : p ? p[1] : nice(c) ? '#8fd7ff' : ''; e.style.setProperty('--tell', col || 'transparent'); if (col) e.classList.add('tell'); tilt = e; busy = false;
      say(cards.length > 1 ? '<b>Tap to flip</b><small>Card ' + (at + 1) + ' of ' + cards.length + '</small>' : '<b>Tap to flip</b>', 'low');
      if (at === 0) { var z = q('.cp-stack'); z.setAttribute('role', 'button'); z.tabIndex = 0; z.setAttribute('aria-label', 'Flip the card'); z.focus({ preventScroll: true }); z.onclick = tap; z.onkeydown = function (k) { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); tap(); } }; }
    }
    function tap() { if (busy || dead) return; var e = q('.cp-card.cur'); if (!e) return; if (e.classList.contains('flip')) { hiss(.08, .1, 2200); return next(); } flip(e); }
    async function flip(e) {
      busy = true; var c = cards[at], i = o.info(c), p = c.par && c.par !== 'base' ? o.par(c.par) : null, col = p ? p[1] : i.r === 'L' ? C[0] : i.r === 'S' ? '#8fd7ff' : '#fff', r = mid(e); O.style.setProperty('--hot', huge(c) ? (p ? p[1] : C[0]) : col);
      await fillPics(e, o, c, true); if (dead) return;
      if (huge(c)) {
        O.classList.add('hush'); e.classList.add('charge'); say('<b>' + (i.r === 'L' ? 'Case hit' : 'Low number') + '\u2026</b>', 'low'); for (var b = 0; b < 3; b++) { tone(56, .2, 'sine', .5, 38, b * .42); tone(74, .16, 'sine', .28, 50, b * .42 + .13); } tone(150, 1.3, 'sawtooth', .03, 1200); buzz([20, 380, 24, 360, 30]); await wait(1350); if (dead) return;
        e.classList.remove('charge'); e.classList.add('flip', 'slow'); await wait(330); if (dead) return; O.classList.remove('hush'); O.classList.add('boom'); flash('radial-gradient(circle,#fff,' + col + ' 40%,transparent 72%)'); tone(42, 1.2, 'sine', .55, 25); hiss(.9, .28, 160); chord([392, 523, 659, 784, 1047, 1319], 1.7, .055); buzz([60, 30, 120]); fx.burst(r.x, r.y, [col, '#fff', C[0]], 150, 1.6); fx.rain([col, C[0], '#fff', C[2] || col], 110);
      } else { e.classList.add('flip'); hiss(.08, .14, 3000); tone(880, .12, 'triangle', .05, 1500); await wait(200); if (dead) return; if (nice(c)) { chord([659, 831, 988, 1319], .5, .06); fx.burst(r.x, r.y, [col, '#fff'], 55, 1); buzz(20); } else chord([523, 659], .35, .05); }
      say('<b class="' + (huge(c) ? 'xl' : '') + '">' + E(i.dn) + '</b><small>' + E(i.kn) + ' \u00b7 ' + E(i.n) + (p ? ' \u00b7 <em style="--pc:' + p[1] + '">' + E(p[0]) + (c.sn ? ' ' + E(c.sn) : '') + '</em>' : '') + (c.isNew ? ' \u00b7 <u>New</u>' : '') + '</small>', huge(c) ? 'big' : 'low');
      await wait(huge(c) ? 700 : 260); busy = false; if (o.solo) { e.classList.contains('flip') && setTimeout(function () { if (!dead) table(); }, calm.matches ? 100 : 1700); }
    }
    function toTray(i) { var t = q('.cp-tray'); if (t.querySelector('[data-t="' + i + '"]')) return; var d = document.createElement('div'); d.dataset.t = i; d.innerHTML = cardHTML(o, cards[i]); t.appendChild(d); fillPics(d, o, cards[i], true); }

    /* ---- everything on the table ---- */
    function table() {
      if (dead || O.classList.contains('end')) return; torn = true; busy = true; at = cards.length; tilt = null; O.classList.remove('hush', 'boom'); O.classList.add('end', 'torn', 'land');
      var best = cards[cards.length - 1]; q('.cp-mid').innerHTML = '<div class="cp-table n' + cards.length + '">' + cards.map(function (c, i) { var p = c.par && c.par !== 'base' ? o.par(c.par) : null, k = o.info(c); return '<figure data-i="' + i + '" style="--d:' + i * 70 + 'ms">' + cardHTML(o, c) + '<figcaption><b>' + E(k.dn) + '</b><small>' + (p ? '<em style="--pc:' + p[1] + '">' + E(p[0]) + (c.sn ? ' ' + E(c.sn) : '') + '</em>' : E(k.kn)) + (c.isNew ? ' <u>New</u>' : '') + '</small></figcaption></figure>'; }).join('') + '</div>';
      cards.forEach(function (c, i) { fillPics(q('figure[data-i="' + i + '"]'), o, c, true); }); q('.cp-tray').innerHTML = '';
      var f = document.createElement('footer'); f.className = 'cp-foot'; f.innerHTML = (o.again ? '<button type="button" class="cta cp-again">' + E(o.again.label) + '</button>' : '') + '<button type="button" class="' + (o.again ? 'cp-plain' : 'cta') + ' cp-done">' + E(o.doneLabel || 'Done') + '</button>'; O.appendChild(f);
      say('<b>' + E(o.solo ? 'It\u2019s in your binder' : 'Here\u2019s what you pulled') + '</b>', 'head'); if (huge(best)) fx.rain([C[0], '#fff', C[2] || C[0]], 60);
      q('.cp-done').onclick = function () { close(); }; if (o.again) q('.cp-again').onclick = function () { var g = o.again.go; close(); g(); }; q('.cp-foot button').focus({ preventScroll: true });
    }
    return { close: close, table: table, tear: tear, tap: tap };
  }
  var shut = function () {};
  window.CardPack = { open: open, isOpen: function () { return !!O; } };
})();

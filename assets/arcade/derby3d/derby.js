/* Home Run Derby, the 3D version. The game itself (ball flight, contact, the players' motion, the ballpark,
   cameras, rules) is written in Blood: source in the repo's blood/derby3d, built to derby.wasm.
   This file is the screen around it: loading, touch, words, sound and the tournament. draw.js paints it.
   Plugs into fx.js through window.FX_EXTRA (load draw.js and this file before fx.js). */
(function () {
  var HERE = (document.currentScript && document.currentScript.src || '').replace(/derby\.js.*$/, '');
  var LV = ['Easy', 'Medium', 'Hard', 'Expert'], SWINGS = [10, 8, 8];
  var ROUND = ['Round 1', 'Semifinal', 'Final'];
  var MATCH = 5;
  var SKIN = ['#f0c8a4', '#d9a277', '#b67a4e', '#8a5532', '#57341f'];
  /* how each tone tints the two photo skins (the last two use the darker one) */
  var TINT = [[1.24, 1.26, 1.26], [1.02, .88, .74], [.70, .50, .33], [2.05, 2.1, 1.7], [.95, .92, .85]];
  var store = function (v) { try { if (v) localStorage.setItem('bp-derby3d', JSON.stringify(v)); return JSON.parse(localStorage.getItem('bp-derby3d') || '{}'); } catch (e) { return v || {}; } };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rgb(h) { return [1, 3, 5].map(function (i) { return Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2); }); }
  function shade(h, k) { return 'rgb(' + [1, 3, 5].map(function (i) { return Math.round(Math.min(255, parseInt(h.substr(i, 2), 16) * k)); }).join(',') + ')'; }

  /* ---------- the Blood module: load once, keep ---------- */
  var kit = null, loading = null;
  function get(f) { var m = document.querySelector('meta[name="bp-build"]'); return fetch(HERE + f + '?b=' + (m ? m.content : '')).then(function (r) { if (!r.ok) throw new Error(f + ' ' + r.status); return r.arrayBuffer(); }); }
  function load() {
    if (loading) return loading;
    loading = Promise.all([get('derby.wasm').then(function (b) { return WebAssembly.instantiate(b, {}); }), get('players.bin')]).then(function (r) {
      var e = r[0].instance.exports, z = new Uint8Array(r[1]); if (e.__wasm_call_ctors) e.__wasm_call_ctors();
      function room(n) { var p = e.blood_alloc(n, 16) >>> 0; if (!p) throw new Error('memory'); new Uint8Array(e.memory.buffer, p, n).fill(0); return p; }
      var zp = room(z.length), size = z[z.length - 4] | z[z.length - 3] << 8 | z[z.length - 2] << 16 | z[z.length - 1] << 24, bin = room(size);
      new Uint8Array(e.memory.buffer, zp, z.length).set(z);
      if (e.d_unpack(zp, z.length, bin, size) >>> 0 !== size) throw new Error('players');
      e.blood_free(zp, z.length);
      var h = Array.from(new Uint32Array(e.memory.buffer, bin, 16)), p = bin + 64, F = h[8], K = h[9];
      var a = { joints: [p, 75] }; p += 300; a.swingAt = [p, 3 * F * 6]; p += 3 * F * 24; a.pitchAt = [p, K * 3]; p += K * 12; a.swingTurn = [p, 3 * F * 100]; p += 3 * F * 200; a.pitchTurn = [p, K * 96]; p += K * 192; var N = h[12]; a.walkAt = [p, N * 6]; p += N * 24; a.walkTurn = [p, N * 100]; p += N * 200;
      var vp = p; p += h[1] * 24; var ip = p;
      var PV = 60000 * 9, PI = 120000, FN = 48000, pv = room(PV * 4), pi = room(PI * 4), cn = room(8), fn = room(FN * 20), lp = room(120);
      e.d_park(pv, PV, pi, PI, cn, 2); var fans = e.d_fans(fn, FN * 5) >>> 0, lamps = e.d_lamps(lp, 30) >>> 0, M = e.memory.buffer, c = new Uint32Array(M, cn, 2);
      var fan = new Float32Array(M.slice(fn, fn + fans * 20)); // shuffled, so fewer fans still fill every section
      for (var i = fans - 1; i > 0; i--) { var j = (i * 7919 + 13) % (i + 1); for (var k = 0; k < 5; k++) { var t = fan[i * 5 + k]; fan[i * 5 + k] = fan[j * 5 + k]; fan[j * 5 + k] = t; } }
      kit = { e: e, a: a, game: room(8192), out: room(920 * 4), sparks: room(1100 * 32), nSparks: 1100 * 8,
        mesh: { verts: new Uint8Array(M.slice(vp, vp + h[1] * 24)), tris: new Uint16Array(M.slice(ip, ip + h[2] * 2)), batter: [h[3], h[4]], pitcher: [h[5], h[6]], park: new Float32Array(M.slice(pv, pv + c[0] * 36)), parkIdx: new Uint32Array(M.slice(pi, pi + c[1] * 4)), fans: fan, fanCount: fans, lamps: new Float32Array(M.slice(lp, lp + lamps * 12)), sparks: 1100 * 8 } };
      [pv, pi, fn, lp].forEach(function (q, n) { e.blood_free(q, [PV * 4, PI * 4, FN * 20, 120][n]); });
      var fp = room(920 * 4); e.d_portrait(a.joints[0], a.joints[1], a.walkAt[0], a.walkAt[1], a.walkTurn[0], a.walkTurn[1], 92, fp, 920); kit.face = new Float32Array(e.memory.buffer.slice(fp, fp + 3680)); e.blood_free(fp, 3680);
      return kit;
    });
    loading.catch(function () { loading = null; });
    return loading;
  }
  function picture(src) { return new Promise(function (ok) { var i = new Image(); setTimeout(function () { ok(null); }, 20000); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; }); }

  /* ---------- painted pictures: jersey, crowd, wall, boards ---------- */
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  var FACE = '"Barlow Condensed","Arial Narrow",Impact,sans-serif', SCRIPT = '"Lobster","Brush Script MT",cursive';
  function fit(g, t, font, size, max) { do { g.font = font.replace('$', size); size -= 2; } while (size > 8 && g.measureText(t).width > max); }
  /* the front (left half) and back of a jersey. The shirt itself, its trim and the logo on the sleeve are painted in draw.js */
  function jersey(look, number, name, badge) {
    var c = canvas(1024, 512), g = c.getContext('2d'), word = ink(look.tp) === '#fff' ? '#ffffff' : '#15121c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    function put(t, x, y, font, size, max, line) { g.save(); g.translate(x, y); g.scale(1, .667); fit(g, t, font, size, max); if (line) { g.lineWidth = line; g.strokeStyle = look.ta; g.strokeText(t, 0, 0); } g.fillStyle = word; g.fillText(t, 0, 0); g.restore(); }
    g.save(); g.translate(256, 190); g.rotate(-.1); // the name across the chest, with a tail under it
    g.beginPath(); g.moveTo(-112, 34); g.quadraticCurveTo(10, 46, 128, 26); g.quadraticCurveTo(20, 62, -112, 34); g.fillStyle = look.ta; g.fill(); put(look.short, 0, 0, '$px ' + SCRIPT, 128, 296, 8); g.restore();
    put(String(number), 338, 306, '800 $px ' + FACE, 138, 116, 11);
    if (badge && badge.width) { var k = 142 / Math.max(badge.width, badge.height), w = badge.width * k, h = badge.height * k * .667, e = canvas(1024, 512), q = e.getContext('2d'); // cut out like a stitched patch, with a white edge
      for (var i = 0; i < 16; i++) q.drawImage(badge, 170 - w / 2 + 6 * Math.cos(i * .3927), 308 - h / 2 + 4 * Math.sin(i * .3927), w, h); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, 1024, 512); g.drawImage(e, 0, 0); g.drawImage(badge, 170 - w / 2, 308 - h / 2, w, h); }
    put(name.toUpperCase(), 768, 124, '800 $px ' + FACE, 70, 300, 0); put(String(number), 768, 272, '800 $px ' + FACE, 306, 290, 18);
    return c;
  }
  /* the fans are pictures of 3D people; the lower half of the file says which bits are shirt or cap, to dye in team colors */
  function crowd(look, im, wear) {
    var w = im.width, h = im.height / 2, c = canvas(w, h * 2), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); var a = g.getImageData(0, 0, w, h), m = g.getImageData(0, h, w, h).data, d = a.data;
    var tops = [look.tp, look.tp, '#e9e6de', look.ta, look.tp, '#30343f', look.tp, look.ta, '#fff', look.tp, '#e9e6de', look.tp, '#fff', look.tp, look.ta, '#8a8f9b']; if (wear) tops = wear.tops; tops = tops.map(function (x) { return x === '#fff' ? [255, 255, 255] : [1, 3, 5].map(function (i) { return parseInt(x.substr(i, 2), 16); }); }); var caps = (wear ? wear.caps : [look.tp, look.ta]).map(function (x) { return [1, 3, 5].map(function (i) { return parseInt(x.substr(i, 2), 16); }); });
    for (var i = 0, n = w * h; i < n; i++) { var q = i * 4, k = Math.floor(i % w / (w / 16)), v = m[q];
      if (d[q + 3] < 8) { d[q] = d[q + 1] = d[q + 2] = 70; continue; } if (v < 60) continue; var t = v > 190 ? tops[k] : caps[k % 2], l = d[q + 1] / 255 / (v > 190 ? .74 : .62); for (var j = 0; j < 3; j++) d[q + j] = Math.min(255, t[j] * l + 10); }
    return a;
  }
  /* ---------- the player's team card, if this phone has one ---------- */
  function js(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function cutout(key) { // read the photo the app already saved on this phone; nothing is fetched or sent
    return new Promise(function (ok) { try { var q = indexedDB.open('bp-tc', 1); q.onupgradeneeded = function () { q.result.createObjectStore('img'); }; q.onerror = function () { ok(null); }; q.onsuccess = function () { try { var r = q.result.transaction('img').objectStore('img').get(key); r.onsuccess = function () { q.result.close(); ok(r.result || null); }; r.onerror = function () { q.result.close(); ok(null); }; } catch (e) { ok(null); } }; } catch (e) { ok(null); } });
  }
  function myPhoto(P) {
    var id = P.linked && P.data.id; if (!id) return Promise.resolve(null); var last = js('bp-last') || {}, real = window.BP_TEST ? window.BP_REAL : true, org = real && last.org ? last.org : 'sample', L = org === 'sample' ? ((P.team || {}).tc || {}).ph : js('bp-tcl-' + org);
    L = (Array.isArray(L) ? L : []).filter(function (p) { return p && p.who === 'p:' + id; }); var n = L[L.length - 1]; if (!n) return Promise.resolve(null); var hero = L.filter(function (p) { return p.id === n.h; })[0] || n;
    return cutout(org + ':' + hero.id).then(function (u) { return u ? picture(u).then(function (im) { return im && { ph: hero, im: im }; }) : null; });
  }
  var artP = null;
  function cardArt() { return window.CardArt ? Promise.resolve(window.CardArt) : artP || (artP = new Promise(function (ok, no) { var t = document.createElement('script'), m = document.querySelector('meta[name="bp-build"]'); t.src = HERE.replace(/arcade\/derby3d\/$/, '') + 'card-art.js?b=' + (m ? m.content : ''); t.onload = function () { ok(window.CardArt); }; t.onerror = function () { artP = null; no(new Error('cards')); }; document.head.appendChild(t); })); }
  /* has this team put its own logo in the app? Then the park wears it instead of the Basepaths name */
  function own(Z) { return !!Z && (!!Z.bd || /^data:image\//.test(Z.logo || '')); }
  /* The loading screen: the team's logo runs across its own colors. It moves by CSS, so it keeps going while the phone is busy building the park. */
  function loader(menu, look, src) {
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches, t0 = performance.now(), over = false;
    menu.className = 'd3m d3ld'; menu.innerHTML = '<div class="ldb" role="status" aria-label="Loading"><i></i><div class="ldr"><img alt=""></div></div>'; var im = menu.querySelector('img'); im.src = src; if (/icon-192/.test(src)) im.style.borderRadius = '18%';
    menu.style.setProperty('--dk', shade(look.tp, .5)); var b = menu.firstChild; void b.offsetWidth; b.classList.add('run');
    return function (then) { if (over) return; over = true; if (calm) { then(); return; }
      setTimeout(function () { b.classList.add('out'); setTimeout(then, 520); }, Math.max(0, 1000 - (performance.now() - t0))); };
  }
  /* words that sit on the team's second color: dark on a light one, white on a dark one */
  function ink(c) { var v = rgb(c); return v[0] * .2126 + v[1] * .7152 + v[2] * .0722 > .2 ? '#15121c' : '#fff'; }
  function wall(look, logo, words) { words = words || ['HIT IT HERE', 'GO DEEP']; var ours = look.own && logo;
    var c = canvas(2048, 205), g = c.getContext('2d'); g.fillStyle = shade(look.tp, .55); g.fillRect(0, 0, 2048, 205); g.fillStyle = look.ta; g.fillRect(0, 0, 2048, 15); g.textAlign = 'center'; g.textBaseline = 'middle';
    [[256, look.name.toUpperCase(), '#fff'], [768, words[0], look.ta], [1280, ours ? look.name.toUpperCase() : 'BASEPATHS', '#fff'], [1792, words[1], look.ta]].forEach(function (t) { g.fillStyle = t[2]; fit(g, t[1], 'italic 800 $px ' + FACE, 120, ours ? 330 : 390); g.fillText(t[1], t[0], 114); });
    if (logo) (ours ? [0, 512, 1024, 1536, 2048] : [512, 1536]).forEach(function (x) { var h = Math.min(150, 116 * logo.height / logo.width * (ours ? 1.3 : 9)), w = h * logo.width / logo.height; g.drawImage(logo, x - w / 2, 109 - h / 2, w, h); });
    return c;
  }
  function ribbon(look, words) {
    var c = canvas(2048, 76), g = c.getContext('2d'); g.fillStyle = shade(look.tp, .5); g.fillRect(0, 0, 2048, 76); g.textBaseline = 'middle'; g.font = 'italic 800 58px ' + FACE; var x = 20, t = words || ['HOME RUN DERBY', look.name.toUpperCase(), 'GOING, GOING, GONE', 'MAKE SOME NOISE'];
    for (var i = 0; x < 2000; i++) { var s = t[i % 4], w = g.measureText(s).width; if (x + w > 2030) break; g.fillStyle = i % 2 ? '#fff' : look.ta; g.fillText(s, x, 41); x += w + 40; g.fillStyle = look.ta; g.fillRect(x, 32, 14, 14); x += 54; } return c;
  }
  function sign(look, logo) {
    var c = canvas(1024, 180), g = c.getContext('2d'), ours = look && look.own && logo, t = ours ? look.short.trim().toUpperCase() + ' PARK' : 'BASEPATHS PARK', x = 512, room = 940; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (ours) { var h = 164, w = h * logo.width / logo.height; if (w > 260) { h *= 260 / w; w = 260; } g.drawImage(logo, 20, 90 - h / 2, w, h); x = (1024 + 20 + w) / 2 + 8; room = 1024 - w - 60; }
    g.shadowColor = '#ffb545'; g.shadowBlur = 22; g.fillStyle = '#ffd98a'; fit(g, t, 'italic 800 $px ' + FACE, 160, room); g.fillText(t, x, 96); g.shadowBlur = 0; g.fillStyle = '#fff3d6'; g.fillText(t, x, 96); return c;
  }
  var bc = canvas(1024, 448);
  function board(look, logo, d) {
    var g = bc.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); var bg = g.createLinearGradient(0, 0, 1024, 448); bg.addColorStop(0, shade(look.tp, .62)); bg.addColorStop(1, '#0a0714'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 448); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (d.big) { g.save(); g.fillStyle = look.ta; for (var i = 0; i < 24; i++) { g.save(); g.translate(512, 224); g.rotate(i / 24 * 6.283); g.globalAlpha = .22; g.beginPath(); g.moveTo(0, 0); g.lineTo(900, -50); g.lineTo(900, 50); g.fill(); g.restore(); } g.restore(); g.fillStyle = '#fff'; fit(g, d.big, 'italic 800 $px ' + FACE, 250, 940); g.lineWidth = 14; g.strokeStyle = shade(look.tp, .5); g.strokeText(d.big, 512, d.sub ? 190 : 236); g.fillText(d.big, 512, d.sub ? 190 : 236); if (d.sub) { g.fillStyle = look.ta; g.font = '800 96px ' + FACE; g.fillText(d.sub, 512, 356); } return bc; }
    if (logo) { var h = 300, w = h * logo.width / logo.height; g.drawImage(logo, 165 - w / 2, 92, w, h); }
    g.fillStyle = look.ta; g.fillRect(330, 40, 4, 368); g.textAlign = 'left'; g.fillStyle = '#fff'; fit(g, d.name.toUpperCase(), '800 $px ' + FACE, 84, 620); g.fillText(d.name.toUpperCase(), 366, 82);
    g.fillStyle = look.ta; g.font = '700 46px ' + FACE; g.fillText('HOME RUNS', 366, 152); g.fillText('SWINGS', 700, 152); g.fillStyle = '#fff'; g.font = '800 220px ' + FACE; g.fillText(d.hr, 362, 284); g.fillText(d.left, 696, 284);
    g.fillStyle = '#cfc7e6'; g.font = '700 46px ' + FACE; g.fillText(d.line, 366, 402); return bc;
  }

  /* ---------- sound, all made here ---------- */
  function Noise(ctx) { var b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0), l = 0; for (var i = 0; i < d.length; i++) { var w = Math.random() * 2 - 1; l = l * .82 + w * .18; d[i] = w * .5 + l * 1.4; } return b; }
  function Audio(S) {
    var a = null, nz, bed, bedG, out, me = {};
    function on() { var c = S.ctx(); if (!c) { if (bedG) bedG.gain.value = 0; return null; } if (!a) { a = c; nz = Noise(a); out = a.createDynamicsCompressor(); var m = a.createGain(); m.gain.value = .9; out.connect(m); m.connect(a.destination);
      bed = a.createBufferSource(); bed.buffer = nz; bed.loop = true; bed.playbackRate.value = .55; var f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = .5; bedG = a.createGain(); bedG.gain.value = 0; bed.connect(f); f.connect(bedG); bedG.connect(out); bed.start(); } return a; }
    function burst(t, dur, type, freq, q, vol, rate) { var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = nz; s.loop = true; s.playbackRate.value = rate || 1; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + dur); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + .02); return f; }
    function ring(t, f, dur, vol, type) { var o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02); return o; }
    me.crowd = function (x) { if (on()) bedG.gain.setTargetAtTime(.05 + .34 * x * x, a.currentTime, .22); };
    me.crack = function (q) { if (!on()) return; var t = a.currentTime; burst(t, .035, 'highpass', 2400, .7, .9 * (.4 + q)); burst(t, .09, 'bandpass', 1350 + 500 * q, 2.2, 1.5 * (.35 + q)); [[438, .09, .34], [905, .07, .42], [1620, .045, .36], [2550, .03, .2]].forEach(function (r) { ring(t, r[0] * (.9 + .14 * q), r[1] * (1 + q), r[2] * (.3 + q), 'triangle'); }); ring(t, 118, .16, .5 * q); if (q > .7) burst(t + .11, .5, 'bandpass', 900, .8, .16); };
    me.swish = function () { if (!on()) return; var t = a.currentTime, f = burst(t, .22, 'bandpass', 500, 1.2, .30); f.frequency.exponentialRampToValueAtTime(1900, t + .12); };
    me.pop = function () { if (!on()) return; var t = a.currentTime; burst(t, .06, 'lowpass', 900, 1, 1.1); ring(t, 150, .1, .5); };
    me.throwIt = function () { if (!on()) return; burst(a.currentTime, .12, 'bandpass', 1500, 1, .07); };
    me.roar = function (v) { if (!on()) return; var t = a.currentTime; [[520, .9], [980, .75], [1750, .35]].forEach(function (r) { var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = nz; s.loop = true; s.playbackRate.value = .8; f.type = 'bandpass'; f.frequency.value = r[0]; f.Q.value = .9; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(r[1] * .42 * v, t + .35); g.gain.setTargetAtTime(.0001, t + 1.3, .75); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + 5); });
      for (var i = 0; i < 4 * v; i++) { var o = ring(t + .3 + Math.random() * 1.4, 1700 + Math.random() * 900, .4, .03, 'sine'); o.frequency.linearRampToValueAtTime(2700 + Math.random() * 700, t + 2.2); } };
    me.groan = function () { if (!on()) return; var t = a.currentTime, f = burst(t, 1.1, 'bandpass', 620, 1.4, .26, .6); f.frequency.linearRampToValueAtTime(300, t + 1); };
    me.boom = function () { if (!on()) return; var t = a.currentTime + .1; burst(t, .8, 'lowpass', 170, .8, .75, .5); burst(t + .18, .7, 'highpass', 3000, .5, .05); };
    me.organ = function (up) { if (!on()) return; var t = a.currentTime + .05; (up ? [392, 440, 523, 659, 784] : [330, 392, 330, 262]).forEach(function (f, i) { [1, 2, 3].forEach(function (h) { ring(t + i * .13, f * h, i === 4 ? .9 : .2, .07 / h, 'sine'); }); }); };
    me.step = function (v) { if (!on()) return; var t = a.currentTime; burst(t, .07, 'lowpass', 420, .9, .55 * (v || 1), .7); };
    me.slide = function () { if (!on()) return; var t = a.currentTime, f = burst(t, .75, 'bandpass', 1500, .6, .55, .8); f.frequency.exponentialRampToValueAtTime(500, t + .6); burst(t, .16, 'lowpass', 260, 1, .9, .6); };
    me.hush = function () { if (bedG) bedG.gain.setTargetAtTime(0, a.currentTime, .05); };
    me.stop = function () { if (bed) { try { bed.stop(); } catch (e) {} bed = null; a = null; } };
    return me;
  }

  /* ---------- one visit to the ballpark ---------- */
  function visit(api, lv) {
    var tok = api.G.tok, el = document.createElement('div'), root = document.getElementById('game'), me = store(), P = api.P;
    var Z = window.ZTC || {}, look = { tp: Z.tp || '#5C068C', ta: Z.ta || '#FFC93D', name: Z.name || 'Basepaths' }; if (Z.bd) { look.tp = '#5C068C'; look.ta = '#F2B632'; look.name = 'BigDawgz'; } look.own = own(Z);
    look.short = look.name.replace(/\s*\d+U$/i, '').slice(0, 14);
    var nm = (P.data.n || me.name || 'Slugger').split(/\s+/), last = (/^\d+$/.test(nm[nm.length - 1]) ? nm.join(' ') : nm[nm.length - 1]).slice(0, 12); me.no = me.no || P.data.num || 7; if (me.skin == null) me.skin = 1; me.lefty = me.lefty || 0;
    root.className = 'fxapp'; el.className = 'd3'; el.style.setProperty('--tm', look.tp); el.style.setProperty('--ac', look.ta);
    el.innerHTML = '<canvas class="d3c" aria-label="Home Run Derby. A hitter in a ballpark at night."></canvas><div class="d3h"></div><div class="d3m"></div>';
    document.body.appendChild(el); document.body.classList.add('d3on'); if (/Test copy/.test(document.body.textContent)) el.style.setProperty('--dn', '16px');
    var cv = el.querySelector('canvas'), hud = el.querySelector('.d3h'), menu = el.querySelector('.d3m'), draw = null, snd = Audio(api.S), raf = 0, gone = false, logo = null, mine = null, cardUp = false, H = null, seen = 0, playing = false, onOver = null, lob = null, duel = null, hintLeft = me.played ? 0 : 3;
    function hush() { if (document.hidden) snd.hush(); }
    document.addEventListener('visibilitychange', hush);
    function leave() { if (gone) return; gone = true; document.removeEventListener('visibilitychange', hush); cancelAnimationFrame(raf); if (lob) lob.close(); snd.stop(); if (draw) draw.end(); el.remove(); document.body.classList.remove('d3on'); ['keydown', 'resize'].forEach(function (k, i) { window.removeEventListener(k, [keys, size][i]); }); window.__d3 = null; }
    function quit() { leave(); api.levels(); }
    function sorry(e) { if (window.console) console.error(e); menu.className = 'd3m'; menu.innerHTML = '<div class="d3box"><h2>The park won’t load</h2><p>This game needs a newer phone or browser, or a better connection.</p><p class="d3why">' + esc(String(e && e.message || e || '').slice(0, 80)) + '</p><button class="d3go" data-d="retry">Try again</button><a class="d3sub" href="fx.html?g=derby">Play the old version</a></div>'; }

    var state = { team: rgb(look.tp), gold: rgb(look.ta), skin: TINT[me.skin], dark: me.skin > 2, ghost: 0, blur: 0, coachSkin: TINT[2], fire: 0, flying: 0, crowd: 1, flash: 0, hit: 0, trail: [.5, .5, .55], fat: 1, exposure: 1.10 };
    var scale = 1, slowFrames = 0, prev = 0, frames = 0;
    function size() { if (!draw) return; var d = Math.min(window.devicePixelRatio || 1, 2) * scale; draw.size(Math.max(2, Math.round(cv.clientWidth * d)), Math.max(2, Math.round(cv.clientHeight * d))); }
    function arr(T, at) { return new T(kit.e.memory.buffer, at[0], at[1]); }
    function tick(now) {
      if (gone) return; if (!api.alive(tok)) return leave(); raf = requestAnimationFrame(tick);
      var dt = Math.max(0, Math.min((now - prev) / 1000 || .016, .1)); // the first frame's time can be a hair before prev
      prev = now; advance(dt);
      if (document.visibilityState === 'visible' && !el.dataset.fixed) { frames++; if (dt > .026) slowFrames++; if (frames > 70) { if (slowFrames > 42 && scale > .5) { scale = Math.max(.5, scale * .8); state.lean = 1; state.crowd = Math.max(.5, state.crowd - .15); size(); } frames = slowFrames = 0; } }
    }
    function advance(dt) {
      var e = kit.e, a = kit.a; e.d_frame(kit.game, dt, cv.clientWidth / Math.max(1, cv.clientHeight), a.joints[0], a.joints[1], a.swingAt[0], a.swingAt[1], a.swingTurn[0], a.swingTurn[1], a.pitchAt[0], a.pitchAt[1], a.pitchTurn[0], a.pitchTurn[1], a.walkAt[0], a.walkAt[1], a.walkTurn[0], a.walkTurn[1], kit.sparks, kit.nSparks, kit.out, 920);
      var o = arr(Float32Array, [kit.out, 920]); H = o.subarray(844, 892); words();
      state.flying = H[0] === 4 ? 1 : 0; state.blur = playing && H[0] === 7 ? 1 : 0; state.ghost += ((playing && H[0] >= 1 && H[0] <= 3 && !H[43] ? .92 : 0) - state.ghost) * Math.min(1, dt * (H[43] ? 22 : 9)); var hot = H[16] >= 3; state.fire += ((hot && playing ? 1 : 0) - state.fire) * Math.min(1, dt * 4); state.hit *= Math.exp(-dt * 6); state.flash *= Math.exp(-dt * 2.2);
      state.trail = H[0] !== 4 ? [.10, .10, .12] : hot ? [2.2, .7, .10] : H[17] ? [1.8, 1.0, .15] : H[3] > 95 ? [.95, .88, .62] : [.35, .35, .4]; state.fat = H[0] === 4 ? 1.5 : .8; snd.crowd(o[58]); draw.frame(o, arr(Float32Array, [kit.sparks, kit.nSparks]), state);
    }

    /* ---------- broadcast words and the aiming circle ---------- */
    var ui = {};
    function buildHud(round) {
      hud.innerHTML = '<div class="d3top"><button class="d3x" data-d="quit" aria-label="Leave the derby"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="d3bug"><span class="d3hr"><b>0</b><small>HR</small></span><span class="d3who"><b>' + esc(last) + '</b><small>' + round + '</small></span><span class="d3pips" role="img"></span></div><button class="d3x" data-d="mute" aria-label="Sound"></button></div>' +
        '<svg class="d3aim" viewBox="-60 -60 120 120" aria-hidden="true"><circle class="ring" r="50"/></svg><i class="d3zone"></i><i class="d3spot"></i>' +
        '<div class="d3foe" aria-live="polite"></div><div class="d3live"><b></b><small>feet</small></div><button class="d3ff" data-d="ff" type="button"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5l9 7-9 7zM12 5l9 7-9 7z"/></svg><span>Speed up</span></button><button class="d3sw" type="button">Swing</button><div class="d3call" role="status" aria-live="polite"></div><div class="d3tell"></div><div class="d3hint"></div>';
      ['hr b', 'pips', 'aim', 'zone', 'spot', 'live', 'call', 'tell', 'hint', 'ff', 'sw', 'foe'].forEach(function (k) { ui[k.split(' ')[0]] = hud.querySelector('.d3' + k); }); ui.ring = hud.querySelector('.ring'); mute(); ui.ff.addEventListener('pointerdown', function (ev) { ev.preventDefault(); hurry(); }); ui.sw.addEventListener('pointerdown', function (ev) { ev.preventDefault(); swing(ev); });
    }
    function mute() { var b = hud.querySelector('[data-d=mute]'); if (b) b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>' + (api.S.muted ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M17 8.5a5 5 0 0 1 0 7M19.6 6a8.5 8.5 0 0 1 0 12"/>') + '</svg>'; }
    var total = 0, need = '';
    function pips() { var left = H[1], n = Math.max(total, left), h = ''; for (var i = 0; i < n; i++) h += '<i class="' + (i < left ? 'on' : '') + (i === 0 ? ' gold' : '') + '"></i>'; if (ui.pips._h !== h) { ui.pips._h = h; ui.pips.innerHTML = h; ui.pips.setAttribute('aria-label', left + ' swings left'); } }
    function call(t, sub, cls) { ui.call.className = 'd3call'; void ui.call.offsetWidth; ui.call.style.setProperty('--n', Math.max(9, t.length)); ui.call.innerHTML = '<b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : ''); ui.call.className = 'd3call on ' + (cls || ''); }
    function say(d) { draw.picture('screen', board(look, logo, d)); }
    function tally(line) { say({ name: last, hr: H[2], left: H[1], line: line || need }); }
    function feedback() {
      var late = H[9], a = Math.abs(late), q = H[8], aim = H[7], w = [74, 56, 45, 36][lv], word = q > .93 ? 'Perfect' : late < 0 ? (a > w * 1.1 ? 'Very early' : 'Early') : (a > w * 1.1 ? 'Very late' : 'Late');
      // where on the barrel the ball hit
      var w0 = cv.clientWidth, h0 = cv.clientHeight, r0 = H[12] * h0, bx = Math.max(-1.7, Math.min(1.5, (H[13] - H[10]) * w0 / (r0 * 1.35))) * (me.lefty ? -1 : 1), by = Math.max(-1.6, Math.min(1.6, (H[14] - H[11]) * h0 / r0));
      ui.tell.innerHTML = '<svg class="d3bat" viewBox="0 0 200 56" aria-hidden="true"><path d="M4 23q-3 0-3 5t3 5l5-2 62 0q30 0 52 7 44 5 66 2 8-2 8-12t-8-12q-22-3-66 2-22 7-52 7L9 25z"/><circle cx="' + (156 + bx * 24) + '" cy="' + (28 + by * 15) + '" r="8"/></svg><div class="d3bar" aria-hidden="true"><i style="left:' + Math.max(3, Math.min(97, 50 + late / w * 22)) + '%"></i></div><p><span>Timing <b class="' + (q > .93 ? 'p' : q > .6 ? 'g' : 'o') + '">' + word + '</b></span><span>Contact <b class="' + (aim > .9 ? 'p' : aim > .6 ? 'g' : 'o') + '">' + (H[3] <= 0 ? 'None' : aim > .9 ? 'Perfect' : aim > .6 ? 'Solid' : 'Off the mark') + '</b></span></p>' + (H[3] > 0 ? '<p class="n"><span><b>' + Math.round(H[3]) + '</b> mph</span><span><b>' + Math.round(H[4]) + '°</b> launch</span></p>' : '');
      ui.tell.className = 'd3tell on';
    }
    function event(k) {
      if (k === 1) { ui.tell.className = 'd3tell'; ui.call.className = 'd3call'; tally(); if (H[17]) call('Gold ball', 'Homer and you keep swinging', 'gold sm'); }
      if (k === 2) snd.throwIt();
      if (k === 3) snd.swish();
      if (k === 4) { tally(); var q = H[7] * H[8]; snd.crack(Math.min(1, q)); state.hit = q; if (navigator.vibrate) try { navigator.vibrate(q > .8 ? 40 : 15); } catch (x) {} feedback(); if (H[7] > .9 && H[8] > .93) call('Perfect Perfect', '', 'pp sm'); if (H[5] > 370) snd.roar(.45); hintLeft = Math.max(0, hintLeft - 1); }
      if (k === 5) { feedback(); call('Swing and a miss', H[7] ? '' : '', 'bad sm'); snd.pop(); snd.groan(); hintLeft = Math.max(0, hintLeft - 1); }
      if (k === 6) { snd.pop(); call('Let it go', 'No swing used', 'sm'); }
      if (k === 7) { snd.roar(1); state.flash = 1; ui.hr.textContent = H[2]; }
      if (k === 8 && H[25] || k === 11) { var f = Math.round(H[5]), over = Math.round(H[40]); call(k === 11 ? 'Off the scoreboard' : f >= 450 ? 'Out of this world' : f >= 425 ? 'Crushed' : H[16] === 3 ? 'On fire' : 'Home run', f + ' feet' + (over >= 1 ? '<em>Over the wall by ' + over + ' ft</em>' : '<em>Just cleared the wall</em>'), 'hr'); say({ big: k === 11 ? 'OFF THE BOARD!' : 'HOME RUN!', sub: f + ' FT' }); if (H[16] === 3) snd.organ(true); }
      if (k === 9 && !H[25] && H[41] && H[19] > 9.9) { call('Bounced over', 'Ground-rule double', 'sm bad'); snd.groan(); }
      else if (k === 9 && !H[25]) { call(H[4] > 48 ? 'Popped up' : H[4] < 9 ? 'On the ground' : H[5] > 330 ? 'Just short' : 'In the park', Math.round(H[5]) + ' feet', 'sm bad'); snd.groan(); }
      if (k === 10) { call('Foul ball', '', 'sm bad'); snd.groan(); }
      if (k === 13) { snd.boom(); state.flash = 1; }
      if (k === 12 && onOver) { var fn = onOver; onOver = null; fn(H[2], H[20]); }
    }
    function words() {
      var n = H[29]; if (n - seen > 8) seen = n - 8; if (playing) { for (; seen < n; seen++) event(H[30 + seen % 8]); } else seen = n;
      if (!playing) return; if (duel) duel.watch(); if (cardUp && H[0] !== 7) dropCard(); var ph = H[0], w = cv.clientWidth, h = cv.clientHeight, aim = ph >= 1 && ph <= 3 && !H[43]; pips(); hud.classList.toggle('walk', ph === 7); ui.ff.classList.toggle('on', ph === 4 || ph === 5 && H[3] > 0 && H[43]); ui.ff.classList.toggle('go', !!H[42]); ui.sw.classList.toggle('on', aim);
      ui.aim.style.opacity = ui.zone.style.opacity = aim ? 1 : 0; var R = H[12] * h; ui.aim.style.transform = 'translate(' + (H[13] * w) + 'px,' + (H[14] * h) + 'px) scale(' + R / 50 + ')';
      // green once the barrel is on the ball
      var ox = (H[13] - H[10]) * w / (R * 1.35), oy = (H[14] - H[11]) * h / R, on = ph === 3 && ox * ox + oy * oy < .3; hud.classList.toggle('lined', on);
      ui.zone.style.cssText = 'opacity:' + (aim ? 1 : 0) + ';left:' + H[21] * w + 'px;top:' + H[22] * h + 'px;width:' + (H[23] - H[21]) * w + 'px;height:' + (H[24] - H[22]) * h + 'px';
      // the closing ring (Easy and Medium) and the mark where the ball will cross (Easy)
      var k = H[15]; ui.ring.style.opacity = lv < 2 && k > -.25 && ph === 3 ? 1 : 0; ui.ring.setAttribute('r', 21 + Math.max(0, k) * 78); ui.ring.classList.toggle('now', k < .13);
      ui.spot.style.opacity = ph === 3 && lv === 0 && k > -.3 ? .95 : ph === 3 && lv === 1 && k < .6 && k > -.3 ? .8 : 0; ui.spot.style.transform = 'translate(' + H[13] * w + 'px,' + H[14] * h + 'px)';
      var fly = ph === 4 && H[5] > 250 && !(H[25] && H[39] < .3); ui.live.style.opacity = ph === 4 && H[18] > 60 ? 1 : 0; if (fly || ph === 4) ui.live.firstChild.textContent = Math.round(Math.min(H[18], H[5]));
      ui.hint.innerHTML = hintLeft > 0 && ph >= 1 && ph <= 3 ? (matchMedia('(hover:hover)').matches ? 'The mouse moves the <b>bat</b>. Click to <b>swing</b>.' : 'Slide anywhere to move the <b>bat</b>.<br>Tap when the <b>ring</b> closes.'.replace('ring', lv < 2 ? 'ring' : 'ball').replace('closes', lv < 2 ? 'closes' : 'gets there')) : '';
    }

    /* ---------- hands ---------- */
    var finger = null, fx = 0, fy = 0;
    function E() { return kit && kit.e; }
    // from the first touch, and tapping again never slows it back down
    function hurry() { if (H && (H[0] === 4 || H[0] === 5)) E().d_fast(kit.game, 1); }
    var moved = 0, downAt = 0;
    /* A touch is judged by when the finger landed, and by the picture it was answering: phones show each frame a little late. */
    var LAG = .035;
    function swing(ev, at) { var ago = ev && ev.timeStamp > 0 ? (prev - (at || ev.timeStamp)) / 1000 : 0; E().d_swing(kit.game, el.dataset.fixed ? 0 : Math.max(-.02, Math.min(.2, ago)) + (ev && ev.pointerType === 'touch' ? LAG : LAG / 2)); }
    cv.addEventListener('pointerdown', function (ev) {
      ev.preventDefault(); if (!playing) return; if (H && H[0] === 7) { E().d_skip(kit.game); return; } if (ev.pointerType === 'mouse' || finger != null) return swing(ev);
      // a new touch just as the ball gets there can only mean one thing
      if (H && H[0] === 3 && H[44] < .2) return swing(ev);
      finger = ev.pointerId; fx = ev.clientX; fy = ev.clientY; moved = 0; downAt = ev.timeStamp; try { cv.setPointerCapture(finger); } catch (e) {}
    });
    cv.addEventListener('pointermove', function (ev) {
      if (!playing || !H) return; var h = cv.clientHeight; if (ev.pointerType === 'mouse') { E().d_hold(kit.game, 1); E().d_slide(kit.game, (ev.clientX / h - H[10] * cv.clientWidth / h), ev.clientY / h - H[11]); return; }
      if (ev.pointerId !== finger) return; var dx = ev.clientX - fx, dy = ev.clientY - fy; moved += Math.abs(dx) + Math.abs(dy); fx = ev.clientX; fy = ev.clientY; if (moved > 3) E().d_hold(kit.game, 1); E().d_slide(kit.game, dx / h * 1.2, dy / h * 1.2);
    });
    // a quick tap swings; lifting a thumb that was moving the bat never does
    ['pointerup', 'pointercancel'].forEach(function (k) { cv.addEventListener(k, function (ev) { if (ev.pointerId !== finger) return; finger = null; if (!playing) return; E().d_hold(kit.game, 0); if (k === 'pointerup' && moved < 12 && ev.timeStamp - downAt < 260) swing(ev, downAt); }); });
    function keys(ev) { if (!playing) return; var m = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }[ev.key]; if (m) { E().d_hold(kit.game, 1); E().d_slide(kit.game, m[0], m[1]); ev.preventDefault(); } if (ev.target.closest && ev.target.closest('button')) return; if (ev.key === 'f' || ev.key === 'F') hurry(); if (ev.key === ' ' || ev.key === 'Enter') { if (H && H[0] === 7) E().d_skip(kit.game); else swing(); ev.preventDefault(); } }
    window.addEventListener('keydown', keys); window.addEventListener('resize', size);

    /* ---------- walking up: the team card, or one made from the 3D hitter ---------- */
    function makeCard() {
      var shot = null; try { shot = draw.portrait(kit.face, state); } catch (e) {}
      mine = Promise.all([cardArt().then(function (A) { return A.ready().then(function () { return A; }); }), myPhoto(P)]).then(function (r) {
        var A = r[0], own = r[1], ph = own ? own.ph : {}, im = own ? own.im : shot; if (!im) return null;
        var pk = (Array.isArray(ph.pk) ? ph.pk : []).filter(function (k) { return A.list.some(function (d) { return d.key === k; }); }), id = pk[0] || A.list[0].key;
        return A.render(id, A.photo(own ? ph.id : 'derby-' + me.skin + me.no + Math.random(), im, ph.b), { n: own && ph.n || nm.join(' '), num: own && ph.num || me.no, pos: own ? ph.pos : 'DH', yr: (P.team && P.team.tc || {}).yr || new Date().getFullYear(), x: ph.x, y: ph.y, z: ph.z, q: ph.q }, A.team({ tp: look.tp, ta: look.ta, name: look.name, bd: !!Z.bd, logo: logo }), 1.4);
      }).catch(function (e) { if (window.console) console.warn('card', e); return null; });
      return mine;
    }
    function showCard() {
      cardUp = true; var box = document.createElement('div'); box.className = 'd3card'; box.innerHTML = '<div class="d3cw"></div><div class="d3now"><small>Now batting</small><b>' + esc(last) + '</b><span>Number ' + me.no + '</span></div>'; hud.appendChild(box);
      (mine || makeCard()).then(function (c) { if (!c || !box.isConnected) return; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Team card for ' + nm.join(' ')); var w = box.querySelector('.d3cw'); w.appendChild(c); w.insertAdjacentHTML('beforeend', '<i></i>'); box.classList.add('on'); }); snd.organ(true); snd.roar(.5);
      say({ big: last.toUpperCase(), sub: 'NUMBER ' + me.no });
    }
    function dropCard() { cardUp = false; var b = hud.querySelector('.d3card'); if (b) { b.classList.add('off'); setTimeout(function () { b.remove(); }, 260); } }

    /* ---------- the tournament ---------- */
    var RO = window.ROSTER, seed, R;
    function newDerby() { seed = Math.floor(Math.random() * 50000) + 1; var L = RO.players.slice(), f = []; while (f.length < 7) f.push(L.splice(Math.floor(Math.random() * L.length), 1)[0]); R = { n: 0, hr: 0, best: 0, field: f.map(function (p) { return { n: p.n, p: .4 + .6 * Math.max(0, Math.min(1, (p.pow * .6 + p.con * .4 - 48) / 34)) }; }) }; }
    newDerby();
    function roll(r, k) { return kit.e.d_rival(lv, SWINGS[k], r.p, seed + r.n.length * 977 + r.n.charCodeAt(1) * 31 + k * 4001) >>> 0; }
    function playRound(k) {
      R.n = k; total = SWINGS[k]; var foe = R.foe; need = k ? foe.n.split(' ')[1] + ' hit ' + foe.s : 'Top 4 move on'; menu.className = 'd3m off'; buildHud(ROUND[k] + (k ? ' · beat ' + foe.s : '')); playing = true; duel = null; kit.e.d_plain(kit.game, 0);
      kit.e.d_start(kit.game, lv, me.lefty ? 1 : 0, total, (seed + k * 131) % 60000); if (k !== 1) { kit.e.d_walk(kit.game); showCard(); } onOver = function (hr, best) { R.hr += hr; R.best = Math.max(R.best, best); setTimeout(function () { if (!gone) roundOver(k, hr); }, 900); };
    }
    function row(p, i, on, cut) { return '<li class="' + (p.me ? 'me ' : '') + (on ? 'in' : 'out') + (cut ? ' cut' : '') + '"><i>' + (i + 1) + '</i><span>' + esc(p.n) + '</span><b>' + p.s + '</b></li>'; }
    function sheet(html) { playing = false; cardUp = false; finger = null; hud.innerHTML = ''; menu.className = 'd3m low'; menu.innerHTML = '<div class="d3box">' + html + '</div>'; }
    function roundOver(k, hr) {
      if (k === 0) {
        var all = R.field.map(function (r) { return { n: r.n, p: r.p, s: roll(r, 0) }; }); all.push({ n: last, me: 1, s: hr }); all.sort(function (a, b) { return b.s - a.s || (b.me || 0) - (a.me || 0); }); var at = all.findIndex(function (p) { return p.me; }); R.left = all.slice(0, 4).filter(function (p) { return !p.me; }); var ok = at < 4; if (ok) { var f = R.left[Math.min(R.left.length - 1, 2 - Math.min(at, 2))]; R.foe = { n: f.n, p: f.p, s: Math.max(3, roll(f, 1)) }; R.other = R.left.filter(function (p) { return p.n !== f.n; }); }
        snd.organ(ok); sheet('<p class="d3k">Round 1</p><h2>' + (ok ? 'You’re through' : 'So close') + '</h2><ol class="d3tab">' + all.map(function (p, i) { return row(p, i, i < 4, i === 3); }).join('') + '</ol>' + (ok ? '<button class="d3go" data-d="next">On to the semifinal</button>' : '<button class="d3go" data-d="done">See your score</button>')); return;
      }
      var won = hr > R.foe.s || (hr === R.foe.s && (R.best > 430 || k === 1)); var nxt = null; if (won && k === 1) { var o = R.other.map(function (r) { return { n: r.n, p: r.p, s: roll(r, 2) }; }).sort(function (a, b) { return b.s - a.s; })[0]; nxt = { n: o.n, p: o.p, s: Math.max(4, o.s) }; }
      var was = R.foe; if (nxt) R.foe = nxt; R.won = won && k === 2; snd.organ(won); if (R.won) snd.roar(1);
      sheet('<p class="d3k">' + ROUND[k] + '</p><h2>' + (R.won ? 'Derby champion' : won ? 'Winner' : 'Knocked out') + '</h2><div class="d3vs"><span class="' + (won ? 'w' : '') + '"><small>' + esc(last) + '</small><b>' + hr + '</b></span><span class="' + (won ? '' : 'w') + '"><small>' + esc(was.n) + '</small><b>' + was.s + '</b></span></div>' + (hr === was.s ? '<p>A tie goes to the longest homer.</p>' : '') + (won && k === 1 ? '<button class="d3go" data-d="next">Play the final</button>' : '<button class="d3go" data-d="done">See your score</button>'));
    }
    function done() { var hr = R.hr, w = R.won, b = Math.round(R.best), n = R.n; me.played = 1; me.titles = (me.titles || 0) + (w ? 1 : 0); me.long = Math.max(me.long || 0, b); store(me); leave(); api.finish(hr, Math.min(80, 10 + hr * 2 + n * 6 + (w ? 20 : 0)), w ? 'Derby champion!' : n ? 'You made the ' + ROUND[n].toLowerCase() + '!' : 'Good cuts!', [hr + ' home runs', 'Longest: ' + (b ? b + ' ft' : '—')].concat(me.titles ? [me.titles + (me.titles === 1 ? ' title' : ' titles')] : [])); }

    /* ---------- a quick match: five swings each against somebody from the roster ---------- */
    var BACK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', foe = null, shots = {}, capLogo = null;
    function feet(a) { return a.reduce(function (m, f) { return Math.max(m, f); }, 0); }
    function outs(a) { return a.filter(function (f) { return f > 0; }).length; }
    function club(p) { var t = RO.team(p.team); return { tp: t.tp, ta: t.ta, name: t.name, short: t.short }; }
    /* a rival's card: their picture on a team card */
    function rivalCard(p) {
      if (shots[p.id]) return shots[p.id]; var k = club(p), badge = RO.badge(p.team);
      function stand() { var shot = null; try { // no picture (offline, say): the game's own hitter in their uniform
         draw.picture('jersey', jersey(k, p.num, p.last, badge)); draw.picture('logo', badge); shot = draw.portrait(kit.face, Object.assign({}, state, { team: rgb(k.tp), gold: rgb(k.ta), skin: TINT[p.skin], dark: p.skin > 2 })); } catch (e) {} draw.picture('jersey', jersey(look, me.no, last, capLogo)); draw.picture('logo', capLogo); return shot; }
      return shots[p.id] = Promise.all([cardArt(), RO.photo(p.id).catch(stand)]).then(function (r) { var A = r[0], shot = r[1]; return A.ready().then(function () { return shot && A.render(A.list[(p.num + p.first.length) % A.list.length].key, A.photo('rival-' + p.id, shot), { n: p.n, num: p.num, pos: p.pos, yr: new Date().getFullYear() }, A.team({ tp: k.tp, ta: k.ta, name: k.name, logo: badge }), 1.2); }); }).catch(function (e) { if (window.console) console.warn('rival card', e); return null; });
    }
    function bars(p) { return '<dl class="rvb">' + RO.stats.map(function (t) { return '<div><dt>' + t[1] + '</dt><dd><i style="width:' + p[t[0]] + '%"></i></dd><b>' + p[t[0]] + '</b></div>'; }).join('') + '</dl>'; }
    function record(p) { var c = RO.rec('derby3', p.id); return c.w + c.l ? 'You’re ' + c.w + '-' + c.l + ' against ' + p.first : 'First time facing ' + p.first; }
    function meet(p) {
      foe = p; sheet('<div class="rvm" style="--rp:' + club(p).tp + ';--ra:' + club(p).ta + '"><div class="rvc"></div><div class="rvi"><p class="d3k">' + esc(club(p).name) + '</p><h2>' + esc(p.n) + '</h2><p class="rvp">Number ' + p.num + ', bats ' + (p.bats === 'L' ? 'left' : 'right') + '</p>' + bars(p) + '</div></div><blockquote>“' + esc(p.say.hi) + '”</blockquote><p class="rva">' + esc(p.about) + ' ' + esc(record(p)) + '.</p><button class="d3go" data-d="match">Play ' + esc(p.first) + '</button><div class="d3two"><button data-d="quick">Someone else</button><button data-d="home">Back</button></div>');
      var at = menu.querySelector('.rvc'); setTimeout(function () { if (gone || !at.isConnected) return; rivalCard(p).then(function (c) { if (c && at.isConnected) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Card for ' + p.n); at.appendChild(c); at.classList.add('on'); } }); }, 30);
    }
    function begin(n, sd, title) { total = n; menu.className = 'd3m off'; buildHud(title); playing = true; kit.e.d_plain(kit.game, 1); kit.e.d_start(kit.game, lv, me.lefty ? 1 : 0, n, sd % 60000); }
    function dots(a, n) { var h = ''; for (var i = 0; i < n; i++) h += '<i class="' + (i < a.length ? a[i] > 0 ? 'y' : 'n' : '') + '"></i>'; return h; }
    function playMatch() {
      var p = foe, sd = Math.floor(Math.random() * 50000) + 1, his = [], shown = 0, all = []; for (var i = 0; i < MATCH; i++) all.push(Math.round(kit.e.d_duel(lv, p.pow, p.con, sd + i * 613)));
      begin(MATCH, sd, 'Against ' + p.first); need = p.first + ' swings after you';
      function strip(t) { ui.foe.innerHTML = RO.face(p.id) + '<b>' + esc(p.first) + '</b><strong>' + outs(his) + '</strong><span class="rvd">' + dots(his, MATCH) + '</span><small>' + (t || esc(p.say.hi)) + '</small>'; ui.foe.className = 'd3foe on'; }
      strip(); var used = 0;
      duel = { watch: function () { // they swing once my ball is down
        var u = MATCH - H[1]; if (u > used && (H[0] === 5 || H[0] === 6 || H[0] <= 1)) { used = u; } if (his.length < used && his.length < MATCH) { var f = all[his.length]; his.push(f); strip(f > 0 ? 'Home run, ' + f + ' ft' : f ? 'In the park, ' + -f + ' ft' : 'Swung and missed'); ui.foe.classList.add(f > 0 ? 'hit' : 'out'); need = p.first + ' has ' + outs(his); tally(); }
      } };
      onOver = function (hr, best) { var b = Math.round(best); setTimeout(function () { if (!gone) matchOver(p, hr, b, outs(all), feet(all)); }, 1100); };
    }
    function paid(hr, xp) { var g = api.tally(hr, xp); me.played = 1; store(me); return g; }
    function matchOver(p, hr, b, h2, b2) {
      var won = hr > h2 || hr === h2 && b >= b2, tie = hr === h2, g = paid(hr, 10 + hr * 2 + (won ? 10 : 0)); RO.result('derby3', p.id, won, hr); me.long = Math.max(me.long || 0, b); store(me); snd.organ(won); if (won) snd.roar(.9); duel = null;
      var beat = RO.players.filter(function (x) { return RO.rec('derby3', x.id).w; }).length;
      sheet('<p class="d3k">' + (won ? 'Winner' : p.first + ' wins') + '</p><h2>' + (won ? tie ? 'By a longer homer' : 'You beat ' + esc(p.first) : tie ? 'Lost on distance' : 'Next time') + '</h2><div class="d3vs"><span class="' + (won ? 'w' : '') + '"><small>' + esc(last) + '</small><b>' + hr + '</b><small>' + (b ? b + ' ft' : 'No homers') + '</small></span><span class="' + (won ? '' : 'w') + '">' + RO.face(p.id) + '<small>' + esc(p.first) + '</small><b>' + h2 + '</b><small>' + (b2 ? b2 + ' ft' : 'No homers') + '</small></span></div><blockquote>“' + esc(won ? p.say.lose : p.say.win) + '”</blockquote><p class="rva">+' + g.xp + ' XP. ' + esc(record(p)) + '. You’ve beaten ' + beat + ' of 18.' + (g.up ? ' Level up: ' + esc(g.up) + '!' : '') + '</p><button class="d3go" data-d="quick">Next rival</button><div class="d3two"><button data-d="again">Rematch</button><button data-d="home">Done</button></div>');
    }
    /* everybody, and how you've done against them */
    function league() {
      sheet('<header class="lbh"><button type="button" class="lbx" data-d="home" aria-label="Back">' + BACK + '</button><div><h2>The rivals</h2><p>Beat all 18.</p></div></header>' + RO.teams.map(function (t) { return '<h3 class="rvt" style="--rp:' + t.tp + ';--ra:' + t.ta + '"><span data-badge="' + t.id + '"></span>' + esc(t.name) + '</h3><div class="rvg" style="--rp:' + t.tp + ';--ra:' + t.ta + '">' + RO.players.filter(function (p) { return p.team === t.id; }).map(function (p) { var c = RO.rec('derby3', p.id); return '<button type="button" data-d="face:' + p.id + '" class="' + (c.w ? 'won' : '') + '">' + RO.face(p.id) + '<span><b>' + esc(p.n) + '</b><small>Power ' + p.pow + ', contact ' + p.con + '</small></span><em>' + (c.w + c.l ? c.w + '-' + c.l : 'New') + '</em></button>'; }).join('') + '</div>'; }).join(''));
      menu.querySelectorAll('[data-badge]').forEach(function (s) { s.appendChild(RO.badge(s.dataset.badge)); });
    }
    /* ---------- the team lobby ---------- */
    function lobby() {
      var lv0 = lv; sheet('');
      lob = window.Lobby.open({ game: 'derby3', host: el, P: P, lv: lv, unit: 'HR', tap: function () { api.S.ctx(); }, snd: function (w) { snd.organ(w); if (w) snd.roar(.9); },
        box: function () { return menu.querySelector('.d3box'); }, show: function (h) { if (playing || menu.classList.contains('off') || !menu.querySelector('.d3box')) sheet(h); else menu.querySelector('.d3box').innerHTML = h; }, back: function () { lob.close(); lob = null; lv = api.G.lv = lv0; setup(); },
        board: function (r) { if (!playing || !ui.foe) return; ui.foe.className = 'd3foe on many'; ui.foe.innerHTML = r.seats.slice(0, 4).map(function (s) { return '<span class="' + (s.me ? 'me' : '') + '">' + esc(s.me ? 'You' : s.n.split(' ')[0]) + ' <b>' + s.score + '</b></span>'; }).join(''); },
        play: function (r, from, report) {
          lv = api.G.lv = r.lv; var had = from ? from.used : 0, sc = from ? from.score : 0, far = from ? from.tie : 0, used = 0, n = r.turns - had; begin(n, r.seed + had * 7, r.kind === 'week' ? 'Team Cup' : 'Team game'); need = 'Good luck'; report(sc, far, had, false);
          duel = { watch: function () { var u = n - H[1]; if (u > used && u < n && H[0] !== 4) { used = u; report(sc + H[2], Math.max(far, H[20]), had + u, false); } } };
          onOver = function (hr, best) { setTimeout(function () { if (gone) return; duel = null; playing = false; paid(hr, 10 + hr * 2); report(sc + hr, Math.max(far, best), r.turns, true); }, 1100); };
        } });
    }

    function setup() {
      playing = false; duel = null; kit.e.d_menu(kit.game); hud.innerHTML = ''; menu.className = 'd3m start'; var beat = RO.players.filter(function (x) { return RO.rec('derby3', x.id).w; }).length;
      menu.innerHTML = '<button class="d3x d3back" data-d="quit" aria-label="Back to levels">' + BACK + '</button><h1><small>Under the lights</small>Home Run Derby</h1><div class="d3box d3home"><button class="d3go" data-d="quick">Quick match<small>5 swings each, about a minute</small></button><button class="d3big" data-d="lobby"><b>Team Lobby</b><small>Play your teammates for prizes</small></button><div class="d3two"><button data-d="league"><b>Rivals</b><small>' + beat + ' of 18 beaten</small></button><button data-d="play"><b>Full derby</b><small>3 rounds, 8 hitters</small></button></div><button class="d3me" data-d="look">' + esc(last) + ', number ' + me.no + ', bats ' + (me.lefty ? 'left' : 'right') + ' <u>Change</u></button></div>';
    }
    function dressing() {
      sheet('<h2>Your hitter</h2><div class="d3row"><span>Bats</span><div class="d3seg"><button data-d="bat:0" aria-pressed="' + !me.lefty + '">Right</button><button data-d="bat:1" aria-pressed="' + !!me.lefty + '">Left</button></div></div>' +
        '<div class="d3row"><span>Number</span><div class="d3num"><button data-d="no:-1" aria-label="Lower number">−</button><b>' + me.no + '</b><button data-d="no:1" aria-label="Higher number">+</button></div></div><div class="d3row"><span>Hitter</span><div class="d3sk">' + SKIN.map(function (c, i) { return '<button data-d="skin:' + i + '" style="background:' + c + '" aria-label="Skin tone ' + (i + 1) + '" aria-pressed="' + (i === me.skin) + '"></button>'; }).join('') + '</div></div><button class="d3go" data-d="home">Done</button>');
    }
    function dress() { state.skin = TINT[me.skin]; state.dark = me.skin > 2; draw.picture('jersey', jersey(look, me.no, last, capLogo)); mine = null; store(me); }
    el.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-d]'); if (!b || !draw && b.dataset.d !== 'quit' && b.dataset.d !== 'retry') return; var d = b.dataset.d.split(':'), v = +d[1]; api.S.ctx();
      if (d[0] === 'quit') return quit(); if (d[0] === 'retry') return go();
      if (d[0] === 'mute') { api.S.setMuted(!api.S.muted); return mute(); } if (d[0] === 'ff') return hurry(); if (d[0] === 'play') { newDerby(); window.__d3 && (window.__d3.R = R); return playRound(0); } if (d[0] === 'quick') return meet(RO.random({ not: foe && foe.id, by: 'pow' })); if (d[0] === 'face') return meet(RO.get(d[1])); if (d[0] === 'match' || d[0] === 'again') return playMatch(); if (d[0] === 'league') return league(); if (d[0] === 'lobby') return lobby(); if (d[0] === 'home') return setup(); if (d[0] === 'look') return dressing(); if (d[0] === 'next') return playRound(R.n + 1); if (d[0] === 'done') return done();
      if (d[0] === 'bat') me.lefty = v; if (d[0] === 'skin') me.skin = v; if (d[0] === 'no') me.no = (me.no + v + 100) % 100; dress(); dressing();
    });
    cv.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); if (gone) return; cancelAnimationFrame(raf); playing = false; draw = null; sorry('lost'); });

    function go() {
      var fonts = document.fonts ? Promise.race([Promise.all(['800 40px "Barlow Condensed"', 'italic 800 40px "Barlow Condensed"', '700 40px "Barlow Condensed"', '40px Lobster'].map(function (f) { return document.fonts.load(f); })).catch(function () {}), new Promise(function (r) { setTimeout(r, 2500); })]) : 0;
      var src = !Z.logo || Z.logo === 'TEAMLOGO' ? api.IMG + 'team-logo.png' : Z.logo;
      var loaded = loader(menu, look, src), mb = document.querySelector('meta[name="bp-build"]'), art = ['skin1', 'skin2', 'cloth', 'bits', 'grass', 'fans'];
      Promise.all([load(), picture(src), fonts].concat(art.map(function (n) { return picture(HERE + n + '.webp?b=' + (mb ? mb.content : '')); }))).then(function (r) {
        if (gone || !api.alive(tok)) return leave(); logo = r[1]; var pic = {}; art.forEach(function (n, i) { if (!r[3 + i]) throw new Error(n); pic[n] = r[3 + i]; }); var lc = canvas(256, 256); if (logo) { var k = 246 / Math.max(logo.width, logo.height); lc.getContext('2d').drawImage(logo, 128 - logo.width * k / 2, 128 - logo.height * k / 2, logo.width * k, logo.height * k); }
        capLogo = lc; if (draw) return; draw = new window.Derby3DDraw(cv, { assets: kit.mesh, keep: !!window.__keep, pics: { logo: lc, jersey: jersey(look, me.no, last, lc), coach: jersey(look, 42, 'Coach', lc), fans: crowd(look, pic.fans), skin1: pic.skin1, skin2: pic.skin2, cloth: pic.cloth, bits: pic.bits, grass: pic.grass, wall: wall(look, logo), led: ribbon(look), sign: sign(look, logo), screen: board(look, logo, { big: 'HOME RUN DERBY', sub: look.name.toUpperCase() }) } });
        size(); loaded(function () { if (gone || !draw) return; setup(); prev = performance.now(); raf = requestAnimationFrame(tick);
        window.__d3 = { kit: kit, state: state, draw: draw, advance: advance, start: playRound, hold: function () { cancelAnimationFrame(raf); el.dataset.fixed = 1; }, auto: function (v) { kit.e.d_auto(kit.game, v); }, card: function () { return mine || makeCard(); }, get H() { return H; }, over: roundOver, R: R, meet: function (id) { meet(RO.get(id)); } }; });
      }).catch(sorry);
    }
    go();
  }

  function css() { ['https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,600;0,700;0,800;1,800&family=Lobster&display=swap'].forEach(function (h) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = h; document.head.appendChild(l); }); }
  css();
  var def = { name: 'Home Run Derby', icon: 'derby', blurb: 'A real ballpark at night. Aim, time it, and hit it into the seats.', unit: 'home runs',
    lv: ['Slow pitches and a ring that shows when to swing.', 'A little quicker, a little less help.', 'Real batting practice speed. No ring.', 'Fast, with movement. Every inch counts.'] };
  /* the ballpark, players, pictures and sounds, for the other 3D games */
  window.BP3D = { own: own, loader: loader, ink: ink, load: load, get: function (f) { return get(f); }, here: HERE, picture: picture, canvas: canvas, jersey: jersey, crowd: crowd, wall: wall, ribbon: ribbon, sign: sign, board: board, Audio: Audio, fit: fit, face: FACE, rgb: rgb, shade: shade, esc: esc, skin: SKIN, tint: TINT };
  window.FX_EXTRA = window.FX_EXTRA || {};
  window.FX_EXTRA.derby3 = { def: def, run: visit, top: function () { return '<div class="pkmode"><button class="on" type="button" aria-pressed="true"><b>New version</b><small>Its own high score</small></button><a href="fx.html?g=derby"><b>Old version</b><small>Same as always</small></a></div>'; } };
  if (/[?&]g=derby2\b/.test(location.search)) location.replace(location.search.replace('g=derby2', 'g=derby3'));
  if (/[?&]g=derby3\b/.test(location.search)) load().catch(function () {});
})();

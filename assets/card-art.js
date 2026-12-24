/* Card art (Dec 22, 2026). The designs Keegan picked for Big Dawgz out of the "100 card designs" page, drawn on a
   canvas from ONE cut-out photo, a name, a number, a position and a team's own colors, name and logo.
   - A design is D(id, key, name, kind, draw, dieCut). ids match the 100-design page; never renumber them.
   - kind: base | insert | rare | case. team-cards.js turns that into how often it shows up in packs.
   - Photos come in any shape, so designs never place a picture by hand: figure() stands the whole person in a
     space, close() zooms in on the top of them. If the photo cuts the person off at the bottom, the cut edge
     is tucked under a name bar or faded out.
   - Fonts are in assets/fonts/cards and only load when a card is first drawn.
   window.CardArt = { list, ready(), team(o), photo(key, img), render(id, photo, info, team, scale), extra('pack'|'back', team, year, scale) } */
(function () {
  const W = 500, H = 700, TAU = Math.PI * 2, BASE = (document.currentScript && document.currentScript.src || '').replace(/card-art\.js.*$/, '');
  const FONTS = {anton: 'Anton', bang: 'Bangers', goth: 'UnifrakturCook', ops: 'Black Ops One', fast: 'Faster One', mark: 'Permanent Marker', px: 'Press Start 2P', script: 'Yellowtail', osw: 'Oswald', play: 'Playfair Display SC', cin: 'Cinzel', type: 'Special Elite', chak: 'Chakra Petch', rock: 'Rock Salt', cond: 'Saira Extra Condensed'};
  const FFILE = {anton: 'anton', bang: 'bangers', goth: 'unifrakturcook', ops: 'black-ops-one', fast: 'faster-one', mark: 'permanent-marker', px: 'press-start-2p', script: 'yellowtail', osw: 'oswald', play: 'playfair-display-sc', cin: 'cinzel', type: 'special-elite', chak: 'chakra-petch', rock: 'rock-salt', cond: 'saira-extra'};
  /* iPhones on iOS 15 don't have roundRect */
  if (window.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { r = Math.min(+r || 0, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
  let c, SC = 1, T = null, PL = null, PH = null, R = Math.random;
  const FX = new Map();

function seed(n) { let a = n * 7919 + 13; R = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rr = (a, b) => a + R() * (b - a);
function mk(w, h) { const k = document.createElement('canvas'); k.width = Math.round(w); k.height = Math.round(h); return k; }
function rgb(h) { if (Array.isArray(h)) return h; if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }
function mix(a, b, t) { a = rgb(a); b = rgb(b); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
function al(h, a) { const v = rgb(h); return `rgba(${v[0]},${v[1]},${v[2]},${a})`; }
function stops(g, st) { st.forEach((s, i) => Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (st.length - 1), s)); return g; }
const lin = (x1, y1, x2, y2, st) => stops(c.createLinearGradient(x1, y1, x2, y2), st);
const rad = (x, y, r, st, r0 = 0) => stops(c.createRadialGradient(x, y, r0, x, y, r), st);
function fill(s) { c.fillStyle = s; c.fillRect(0, 0, W, H); }
function box(x, y, w, h, s) { c.fillStyle = s; c.fillRect(x, y, w, h); }
function on(op, a, fn) { c.save(); c.globalCompositeOperation = op; c.globalAlpha = a; fn(); c.restore(); }
function path(p, close = true) { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); if (close) c.closePath(); }
function poly(p, f, s, lw = 2) { path(p); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.lineWidth = lw; c.strokeStyle = s; c.lineJoin = 'round'; c.stroke(); } }
function circ(x, y, r, f, s, lw = 2) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.lineWidth = lw; c.strokeStyle = s; c.stroke(); } }
function rbox(x, y, w, h, r, f, s, lw = 2) { c.beginPath(); c.roundRect(x, y, w, h, r); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.lineWidth = lw; c.strokeStyle = s; c.stroke(); } }
function line(x1, y1, x2, y2, s, lw = 2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineWidth = lw; c.strokeStyle = s; c.stroke(); }
function at(x, y, r, fn, s = 1) { c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s); fn(); c.restore(); }
const starP = (x, y, n, r1, r2, o = -Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? r2 : r1, a = o + i * Math.PI / n; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
function rays(x, y, n, col, o = 0, rad_ = 1000, w = .5) { c.fillStyle = col; for (let i = 0; i < n; i++) { const a = o + i * TAU / n, b = a + TAU / n * w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rad_ * Math.cos(a), y + rad_ * Math.sin(a)); c.lineTo(x + rad_ * Math.cos(b), y + rad_ * Math.sin(b)); c.fill(); } }
function speed(x, y, n, r0, col, wmax = .03) { c.fillStyle = col; for (let i = 0; i < n; i++) { const a = R() * TAU, r = r0 * rr(.8, 1.5), w = R() * wmax; c.beginPath(); c.moveTo(x + r * Math.cos(a), y + r * Math.sin(a) * 1.2); c.lineTo(x + 900 * Math.cos(a - w), y + 900 * Math.sin(a - w)); c.lineTo(x + 900 * Math.cos(a + w), y + 900 * Math.sin(a + w)); c.fill(); } }
function dots(col, step, fn, ang = .35) { c.fillStyle = col; at(W / 2, H / 2, ang, () => { for (let y = -520; y < 520; y += step) for (let x = -520; x < 520; x += step) { const X = W / 2 + x * Math.cos(ang) - y * Math.sin(ang), Y = H / 2 + x * Math.sin(ang) + y * Math.cos(ang), r = fn(X, Y) * step * .72; if (r > .3) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } } }); }
function layer(fn) { const k = mk(W * SC, H * SC), o = c; c = k.getContext('2d', { willReadFrequently: false }); c.scale(SC, SC); fn(); c = o; return k; }
function put(k, a = 1, op = 'source-over', x = 0, y = 0) { c.save(); c.globalAlpha = a; c.globalCompositeOperation = op; c.drawImage(k, x, y, W, H); c.restore(); }
function clip(shape, fn) { c.save(); if (typeof shape === 'function') shape(); else path(shape); c.clip(); fn(); c.restore(); }
function glow(col, b, fn) { c.save(); c.shadowColor = col; c.shadowBlur = b * SC; fn(); c.restore(); }
function vig(a = .7, col = '#000000', r = 520) { fill(rad(W / 2, H * .45, r, [[0, al(col, 0)], [.45, al(col, 0)], [1, al(col, a)]])); }
function foot(col, y = 470, a = .95) { fill(lin(0, y, 0, H, [al(col, 0), [.55, al(col, a * .85)], [1, al(col, a)]])); }
const mtl = (x1, y1, x2, y2, m = T.mt) => lin(x1, y1, x2, y2, m);
function frame(lw, s, inset = 0, r = 18) { c.lineWidth = lw; c.strokeStyle = s; c.beginPath(); c.roundRect(inset + lw / 2, inset + lw / 2, W - 2 * inset - lw, H - 2 * inset - lw, Math.max(1, r - lw / 2)); c.stroke(); }


/* ---- text: always fits the width it is given ---- */
function txt(s, x, y, size, f, o = {}) {
  c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); if (o.skew) c.transform(1, 0, o.skew, 1, 0, 0);
  c.textAlign = o.al || 'center'; c.textBaseline = o.base || 'alphabetic'; const ff = `"${FONTS[f]}", Impact, sans-serif`;
  if ('letterSpacing' in c) c.letterSpacing = (o.ls || 0) + 'px'; c.font = size + 'px ' + ff; let w = c.measureText(s).width;
  if (o.max && w > o.max) { size *= o.max / w; c.font = size + 'px ' + ff; w = o.max; }
  if (o.sx) c.scale(o.sx, 1);
  c.lineJoin = 'round'; if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = (o.gb || 20) * SC; }
  if (o.sh) { const [dx, dy, col] = o.sh; c.fillStyle = col; const n = Math.max(Math.abs(dx), Math.abs(dy)); for (let i = n; i > 0; i--) c.fillText(s, dx * i / n, dy * i / n); }
  if (o.st) { (Array.isArray(o.st[0]) ? o.st : [o.st]).forEach(([col, lw]) => { c.strokeStyle = col; c.lineWidth = lw; c.strokeText(s, 0, 0); }); }
  if (o.fill !== null) { c.fillStyle = o.fill || '#fff'; if (typeof c.fillStyle === 'object' || true) c.fillText(s, 0, 0); if (o.glow && o.twice) c.fillText(s, 0, 0); }
  c.restore(); return { size, w };
}
/* gradient fill for text drawn at y with a size: coordinates are relative to the text */
const tg = (size, st) => lin(0, -size * .8, 0, size * .05, st);


/* ---- the photo ---- */
function proc(key, fn) { const k = PH.key + key; if (FX.has(k)) return FX.get(k); if (FX.size > 10) FX.delete(FX.keys().next().value); const s = PH.im, q = mk(s.width, s.height), x = q.getContext('2d', { willReadFrequently: true }); x.drawImage(s, 0, 0); const d = x.getImageData(0, 0, q.width, q.height); fn(d.data, q.width, q.height); x.putImageData(d, 0, 0); FX.set(k, q); return q; }
const lum = (d, i) => (d[i] * .35 + d[i + 1] * .5 + d[i + 2] * .15) / 255;
function sil(col) { return proc('sil' + col, d => { const v = rgb(col); for (let i = 0; i < d.length; i += 4) { d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; } }); }
function duo(st, con = 1.35) { return proc('duo' + st + con, d => { const s = st.map(rgb), n = s.length - 1; for (let i = 0; i < d.length; i += 4) { let v = Math.min(.999, Math.max(0, (lum(d, i) - .42) * con + .5)) * n, a = v | 0, t = v - a; for (let j = 0; j < 3; j++) d[i + j] = s[a][j] + (s[a + 1][j] - s[a][j]) * t; } }); }
function post(st, con = 1.5) { return proc('post' + st + con, d => { const s = st.map(rgb), n = s.length; for (let i = 0; i < d.length; i += 4) { const v = Math.min(n - 1, Math.max(0, Math.floor(((lum(d, i) - .42) * con + .5) * n))); d[i] = s[v][0]; d[i + 1] = s[v][1]; d[i + 2] = s[v][2]; } }); }
function pop(lev = 5, sat = 1.5) { return proc('pop' + lev + sat, d => { for (let i = 0; i < d.length; i += 4) { const g = lum(d, i) * 255; for (let j = 0; j < 3; j++) { let v = g + (d[i + j] - g) * sat; v = (v - 128) * 1.25 + 138; d[i + j] = Math.round(Math.min(255, Math.max(0, v)) / 255 * (lev - 1)) / (lev - 1) * 255; } } }); }

/* x = middle, y = top, h = height. o: im (recolored picture), out (outline), sh (hard shadow), glow, fade, anchor
   (what stays put when the size is changed: 1 = the feet, 0 = the head). The owner's own nudge and size go on top. */
function pl(x, y, h, o = {}) {
  const s = o.im || PH.im, q = PH.adj, k = o.raw ? 1 : q.z; y -= (k - 1) * h * (o.anchor == null ? 1 : o.anchor); h *= k; if (!o.raw) { x += q.x * W / 100; y += q.y * H / 100; }
  const w = h * PH.asp, go = () => { c.save(); c.translate(x, y); c.imageSmoothingQuality = 'high';
    if (o.out) [].concat(o.out[0] instanceof Array ? o.out : [o.out]).forEach(([col, lw]) => { const u = sil(col), n = lw > 6 ? 24 : 16; for (let i = 0; i < n; i++) { const a = i * TAU / n; c.drawImage(u, -w / 2 + lw * Math.cos(a), lw * Math.sin(a), w, h); } });
    if (o.sh) { c.save(); c.globalAlpha = o.sh[3] || .5; c.drawImage(sil(o.sh[2]), -w / 2 + o.sh[0], o.sh[1], w, h); c.restore(); }
    if (o.glow) { c.shadowColor = o.glow[0]; c.shadowBlur = o.glow[1] * SC; if (o.glow[2]) c.drawImage(s, -w / 2, 0, w, h); }
    c.drawImage(s, -w / 2, 0, w, h); c.restore(); };
  if (o.fade && PH.crop) put(layer(() => { go(); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 1; const b = y + h; c.fillStyle = lin(0, b - Math.min(120, h * .28), 0, b - 4, ['rgba(0,0,0,0)', '#000']); c.fillRect(0, b - 140, W, 170); })); else go();
  return { x, y, w, h };
}
/* the whole person, standing on bot, no wider than maxw. tuck = where a cut-off photo should end instead */
function figure(x, top, bot, maxw, o = {}) { const b = PH.crop ? (o.tuck || bot) : bot, h = Math.min(b - top, maxw * (PH.crop ? 1.12 : 1) / PH.asp); return pl(x, b - h, h, o); }
/* zoomed in from the top; the rest runs off past base */
function close(x, top, base, tw, o = {}) { let h = PH.crop ? tw / PH.asp : Math.min((base - top) * 1.32, tw * 1.25 / PH.asp), y = top; if (h < base - top) { const g = Math.min(base - top, h * 1.3); h = g; y = base - h; } return pl(x, y, h, Object.assign({ anchor: .15 }, o)); }
/* where the person's outline is, down the picture (0 to 1), for things that point at them */
function edge(b, f, side) { const r = PH.edges[Math.max(0, Math.min(39, Math.round(f * 39)))] || [0.2, 0.8]; return b.x - b.w / 2 + b.w * (side < 0 ? r[0] : r[1]); }

/* ---- pixel textures ---- */
const P_ = new Uint8Array(512); (() => { let a = 5; const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { a = (a * 16807) % 2147483647; const j = a % (i + 1);[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P_[i] = p[i & 255]; })();
function vn(x, y) { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), h = (i, j) => P_[P_[(X + i) & 255] + ((Y + j) & 255)] / 255; const a = h(0, 0), b = h(1, 0), d = h(0, 1), e = h(1, 1); return a + (b - a) * u + (d - a) * v + (a - b - d + e) * u * v; }
function fbm(x, y, o = 5) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * vn(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s; }
const TX = new Map();
function pal(st) { const s = st.map((q, i) => Array.isArray(q) ? [q[0], rgb(q[1])] : [i / (st.length - 1), rgb(q)]); const o = new Uint8ClampedArray(768); for (let i = 0; i < 256; i++) { const t = i / 255; let k = 0; while (k < s.length - 2 && t > s[k + 1][0]) k++; const f = Math.min(1, Math.max(0, (t - s[k][0]) / (s[k + 1][0] - s[k][0] || 1))); for (let j = 0; j < 3; j++) o[i * 3 + j] = s[k][1][j] + (s[k + 1][1][j] - s[k][1][j]) * f; } return o; }
/* fn(x,y) in card units returns 0..1, colored through a palette; alpha can come from a second function */
function tex(key, st, fn, af, div = 2) { const id = key + st + div; let k = TX.get(id); if (!k) { const w = Math.round(W / div), h = Math.round(H / div); k = mk(w, h); const x = k.getContext('2d'), d = x.createImageData(w, h), q = pal(st); for (let j = 0, i = 0; j < h; j++) for (let a = 0; a < w; a++, i += 4) { const v = fn(a * div, j * div), n = Math.min(255, Math.max(0, v * 255 | 0)) * 3; d.data[i] = q[n]; d.data[i + 1] = q[n + 1]; d.data[i + 2] = q[n + 2]; d.data[i + 3] = af ? 255 * Math.min(1, Math.max(0, af(a * div, j * div, v))) : 255; } x.putImageData(d, 0, 0); if (TX.size > 8) TX.delete(TX.keys().next().value); TX.set(id, k); } c.imageSmoothingQuality = 'high'; c.drawImage(k, 0, 0, W, H); }

/* ---- the team ---- */
function mark(x, y, h) { const s = T.logo; if (s) { const k = Math.min(h / s.height, h * 1.25 / s.width), w = s.width * k; c.imageSmoothingQuality = 'high'; c.drawImage(s, x - w / 2, y - s.height * k / 2, w, s.height * k); } else txt(T.ab[0], x, y + h * .34, h * .95, 'anton', { fill: '#ffffff', st: [[T.d, h * .2], [T.a, h * .11]] }); }
const NM = () => PL.full, NUM = () => PL.num ? '#' + PL.num : PL.pos || T.ab;
const roman = n => { n = +n; if (!(n > 0 && n < 100)) return ''; let s = ''; [[90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].forEach(([v, r]) => { while (n >= v) { s += r; n -= v; } }); return s; };

/* ---- die-cut: keep only what is inside a shape ---- */
function cut(shape, edge) { c.save(); c.globalCompositeOperation = 'destination-in'; if (typeof shape === 'function') shape(); else path(shape); c.fillStyle = '#000'; c.fill(); c.restore(); if (edge) { c.save(); if (typeof shape === 'function') shape(); else path(shape); c.clip(); (Array.isArray(edge[0]) ? edge : [edge]).forEach(([s, lw]) => { if (typeof shape === 'function') shape(); else path(shape); c.lineJoin = 'round'; c.lineWidth = lw * 2; c.strokeStyle = s; c.stroke(); }); c.restore(); } }


const DESIGNS = [];
function D(id, key, name, kind, draw, die) { DESIGNS.push({ id, key, name, kind, draw, die: !!die }); }

/* ================= the designs, most common first ================= */
D(100, 'flagship', 'Flagship', 'base', () => {
  fill(mtl(0, 0, 500, 700)); rbox(20, 20, 460, 660, 16, T.d); clip(() => { c.beginPath(); c.roundRect(20, 20, 460, 660, 16); }, () => { fill(rad(270, 270, 440, [T.s, T.m, T.d])); for (let i = -4; i < 14; i++) poly([[i * 60, 0], [i * 60 + 26, 0], [i * 60 - 200, 700], [i * 60 - 226, 700]], al('#ffffff', .05));
    figure(256, 84, 566, 430, { glow: ['#000000', 26], tuck: 600 }); poly([[0, 568], [500, 530], [500, 700], [0, 700]], T.d); poly([[0, 558], [500, 520], [500, 534], [0, 572]], T.a); });
  if (PL.f) txt(PL.f, 120, 598, 24, 'cond', { al: 'left', fill: T.a2, ls: 5, max: 260 }); txt(PL.l, 118, PL.f ? 656 : 642, 66, 'cond', { al: 'left', max: PL.num ? 270 : 340, ls: 1 }); circ(72, 612, 42, '#fff', T.a, 5); mark(72, 612, 58); if (PL.num) txt(PL.num, 456, 654, 76, 'cond', { al: 'right', fill: '#fff', max: 90 });
  rbox(36, 36, 74, 36, 6, T.a); txt(PL.yr, 73, 63, 26, 'cond', { fill: T.on }); if (PL.pos) { const w = 28 + PL.pos.length * 13; rbox(464 - w, 36, w, 36, 6, '#fff'); txt(PL.pos, 464 - w / 2, 63, 26, 'cond', { fill: T.d, max: w - 12 }); } });

D(7, 'stickers', 'Sticker Bomb', 'insert', () => {
  fill(T.d); const col = [T.a, T.s, '#fff', T.m, T.a2]; const S = [() => txt(NUM(), 0, 18, 58, 'ops', { fill: T.d, max: 78 }), () => txt(T.ab, 0, 20, 58, 'goth', { fill: T.d, max: 78 }), () => poly(starP(0, 0, 5, 34, 15), T.d), () => txt('LET\u2019S GO', 0, 11, 30, 'bang', { fill: T.d }), () => mark(0, 0, 66), () => { circ(0, 0, 28, '#fff'); c.strokeStyle = '#c33'; c.lineWidth = 3; clip(() => { c.beginPath(); c.arc(0, 0, 28, 0, TAU); }, () => { [-34, 34].forEach(x => { c.beginPath(); c.arc(x, 0, 26, 0, TAU); c.stroke(); }); }); }, () => txt('OUT!', 0, 15, 44, 'mark', { fill: T.d })];
  for (let i = 0; i < 150; i++) at(rr(0, 500), rr(0, 700), rr(-.6, .6), () => { const k = i % 7, f = k === 4 ? '#fff' : col[(R() * 5) | 0], dk = f === T.m || f === T.s; const sk = (g, l) => k === 3 ? rbox(-66, -26, 132, 52, 14, g, l, 5) : k === 2 ? poly(starP(0, 0, 5, 62, 30), g, l, 5) : circ(0, 0, 48, g, l, 5); [[2, 3, .3], [0, 1, .35]].forEach(([x, y, a]) => { const q = 'rgba(0,0,0,' + a + ')'; c.translate(x, y); sk(q, q); c.translate(-x, -y); }); sk(f, '#fff'); const d = T.d; if (dk) T.d = '#ffffff'; S[k](); T.d = d; }, rr(.8, 1.25));
  vig(.55); close(250, 70, 706, 470, { out: [['#ffffff', 11]], glow: ['#000000', 30] }); at(250, 632, -.05, () => { rbox(-205, -44, 410, 84, 14, T.a, '#fff', 7); txt(PL.l, 0, 24, 68, 'bang', { fill: '#fff', st: [T.d, 9], max: 370, ls: 3 }); }); });

D(59, 'trails', 'Light Trails', 'insert', () => {
  fill(lin(0, 0, 0, H, ['#040309', T.d, '#040309'])); const w = (o, front) => { for (let i = 0; i < 9; i++) { const f = t => { const a = t * TAU * 1.6 + i * .16 + o; return [250 + (150 + i * 5) * Math.cos(a), 620 - t * 520 + 42 * Math.sin(a), Math.sin(a)]; }; c.lineWidth = 2.6; c.strokeStyle = al([T.s, T.a, '#ffffff'][i % 3], .85); c.lineJoin = 'round'; c.beginPath(); let up = true; for (let t = 0; t <= 1; t += .006) { const q = f(t); if ((q[2] > 0) === front) { up ? c.moveTo(q[0], q[1]) : c.lineTo(q[0], q[1]); up = false; } else up = true; } c.stroke(); } };
  glow(T.s, 14, () => w(0, false)); figure(250, 74, 612, 430, { glow: ['#000000', 20], fade: 1, tuck: 630 }); glow(T.a, 14, () => w(0, true)); foot('#040309', 560); txt(NM(), 250, 668, 54, 'chak', { max: 430, ls: 2 }); });

D(70, 'stamp', 'First Class', 'insert', () => {
  const P = '#f6f0e0', I = '#120b1c'; fill(mtl(0, 0, 500, 700)); fill(al(T.d, .18)); box(32, 32, 436, 636, T.d); box(38, 38, 424, 624, T.m); clip([[38, 38], [462, 38], [462, 662], [38, 662]], () => { fill(lin(0, 38, 0, 662, [mix(T.s, P, .25), T.m])); for (let i = 0; i < 90; i++) line(38, 38 + i * 7, 462, 38 + i * 7, al(P, .1), 1.4); circ(250, 300, 190, al(T.a, .9)); figure(250, 112, 580, 390, { im: post([T.d, T.m, mix(T.a, P, .35), P], 1.4), tuck: 592 }); });
  txt(PL.num ? PL.num + '\u00a2' : '1ST', 64, 108, 66, 'play', { al: 'left', fill: P, max: 130 }); txt('U.S. BASEBALL', 440, 86, 26, 'cin', { al: 'right', fill: P }); box(38, 584, 424, 78, T.d); txt(NM(), 250, 636, 42, 'cin', { fill: P, max: 390, ls: 3 });
  on('multiply', .8, () => { at(386, 520, -.2, () => { circ(0, 0, 74, null, I, 4); circ(0, 0, 50, null, I, 2.5); txt(T.place, 0, -4, 20, 'type', { fill: I, max: 92 }); txt('APR 12 ' + PL.yr, 0, 18, 15, 'type', { fill: I, max: 90 }); }); for (let i = 0; i < 5; i++) { c.beginPath(); for (let x = 60; x < 320; x += 6) c.lineTo(x, 480 + i * 17 + 7 * Math.sin(x / 20)); c.lineWidth = 3.4; c.strokeStyle = I; c.stroke(); } });
  c.globalCompositeOperation = 'destination-out'; for (let i = 0; i <= 18; i++) { circ(i * 27.8, 0, 9, '#000'); circ(i * 27.8, 700, 9, '#000'); } for (let i = 0; i <= 25; i++) { circ(0, i * 28, 9, '#000'); circ(500, i * 28, 9, '#000'); } }, 1);

D(79, 'print', 'Double Print', 'insert', () => {
  const ink = (st, con) => duo(st, con); tex('rzd' + T.k, [mix(T.d, '#000000', .35), mix(T.d, T.m, .35)], (x, y) => vn(x / 2, y / 2)); circ(262, 300, 208, T.a); clip(() => { c.beginPath(); c.arc(262, 300, 208, 0, TAU); }, () => dots(al(T.d, .28), 11, (x, y) => Math.max(0, (y - 230) / 330), .4));
  const top = 84, bot = 580, w = 430, tk = 600;
  on('source-over', .92, () => figure(214, top, bot, w, { im: ink([T.d, T.s, mix(T.s, '#ffffff', .45)], 1.4), tuck: tk })); on('screen', .8, () => figure(296, top, bot, w, { im: ink([T.d, T.a, T.a2], 1.4), tuck: tk }));
  figure(254, top, bot, w, { im: ink([T.d, mix(T.m, T.s, .35), mix(T.a2, '#ffffff', .25), '#ffffff'], 1.25), out: [T.d, 5], tuck: tk });
  poly([[0, 566], [500, 548], [500, 700], [0, 700]], T.d); poly([[0, 562], [500, 544], [500, 554], [0, 572]], T.a);
  txt(PL.l, 240, 672, 106, 'anton', { fill: T.s, max: 430 }); on('screen', 1, () => txt(PL.l, 256, 668, 106, 'anton', { fill: T.a, max: 430 })); txt(PL.l, 248, 670, 106, 'anton', { fill: '#ffffff', max: 430 });
  if (PL.num) { txt(PL.num, 26, 110, 96, 'anton', { fill: T.s, al: 'left', max: 120 }); txt(PL.num, 32, 106, 96, 'anton', { fill: T.a2, al: 'left', max: 120 }); } on('multiply', .35, () => tex('rzg', ['#8d8d94', '#ffffff'], (x, y) => vn(x * 1.1, y * 1.1) > .24 ? 1 : 0, null, 1)); });

D(2, 'panels', 'Panel Breaker', 'rare', () => {
  fill('#0b0b10'); const P = [[[14, 14], [486, 14], [486, 190], [14, 240]], [[14, 254], [230, 231], [205, 500], [14, 500]], [[244, 229], [486, 204], [486, 500], [219, 500]]];
  const st = [[T.s, T.m], [T.a2, T.a], [T.m, T.d]]; P.forEach((p, i) => clip(p, () => { fill(lin(0, 0, 500, 500, st[i])); if (i === 0) { speed(250, 130, 70, 120, al('#ffffff', .5)); close(PH.crop ? 360 : 345, PH.crop ? 26 : 18, 640, PH.crop ? 350 : 540, { im: duo([T.d, T.s, '#ffffff']) }); } if (i === 1) { dots(al(T.d, .35), 12, (x, y) => (y - 230) / 300); close(118, 268, 640, 330, { im: post([T.d, T.m, T.a, '#ffffff']) }); } if (i === 2) rays(350, 360, 18, al(T.s, .5)); }));
  figure(272, 226, 628, 420, { out: [['#ffffff', 8], ['#000000', 4]], tuck: 640 });
  poly([[14, 600], [486, 575], [486, 686], [14, 686]], T.a, '#000', 5); txt(PL.l, 34, 668, 70, 'bang', { al: 'left', fill: '#fff', st: ['#000', 10], max: 330 }); if (PL.num) txt('#' + PL.num, 470, 662, 54, 'bang', { al: 'right', fill: '#000' });
  rbox(26, 26, 150, 34, 0, T.a2, '#000', 3); txt('MEANWHILE...', 101, 51, 23, 'bang', { fill: '#000' }); });

D(39, 'synth', 'Synthwave', 'rare', () => {
  fill(lin(0, 0, 0, 430, ['#0b0420', T.m, T.s, '#ff5fa2'])); for (let i = 0; i < 70; i++) circ(R() * 500, R() * 300, R() * 1.6, al('#ffffff', rr(.4, 1))); clip([[0, 0], [500, 0], [500, 430], [0, 430]], () => { circ(250, 330, 172, lin(0, 158, 0, 500, ['#fff3a6', '#ffb03a', '#ff3d8a'])); for (let i = 0; i < 8; i++) box(60, 290 + i * 19, 380, 3 + i * 1.6, mix(T.s, '#ff5fa2', .5)); }); box(0, 430, W, 270, lin(0, 430, 0, 700, ['#2a0a4a', '#07020f'])); glow('#ff4fd0', 12, () => { for (let i = -14; i <= 14; i++) line(250 + i * 16, 430, 250 + i * 95, 700, '#ff4fd0', 2); for (let i = 0; i < 10; i++) { const y = 430 + 270 * (i / 10) ** 2; line(0, y, W, y, '#ff4fd0', 2); } });
  figure(250, 74, 556, 430, { glow: ['#ff4fd0', 34, 1], fade: 1, tuck: 610 }); foot('#07020f', 540, .9); txt(PL.l, 250, 632, 104, 'fast', { max: 440, fill: tg(104, ['#ffffff', '#8fd7ff', '#1a2a7a', '#ff8ad8', '#ffffff']), st: ['#0b0420', 10] }); txt(T.full, 250, 682, 48, 'script', { fill: '#ff6fd8', glow: '#ff2fb0', gb: 18, max: 400 }); });

D(64, 'cover', 'Cover Star', 'rare', () => {
  fill(rad(250, 280, 520, [mix(T.s, '#ffffff', .25), T.s, T.m])); txt('DIAMOND', 250, 142, 150, 'play', { fill: T.a2, max: 460 }); close(256, 76, 706, 470); foot(T.d, 400, .85);
  const o = { sh: [2, 2, al(T.d, .7)] }, L = (s, y, z, f, x = {}) => txt(s, 28, y, z, f, Object.assign({ al: 'left', max: 170 }, o, x)), Q = (s, y, z, f, x = {}) => txt(s, 474, y, z, f, Object.assign({ al: 'right', max: 150 }, o, x)), who = { P: 'PITCHER', C: 'CATCHER', '1B': 'FIRST BASEMAN', '2B': 'SECOND BASEMAN', SS: 'SHORTSTOP', '3B': 'THIRD BASEMAN', LF: 'LEFT FIELDER', CF: 'CENTER FIELDER', RF: 'RIGHT FIELDER', OF: 'OUTFIELDER', DH: 'SLUGGER' }[PL.pos.split(/[^A-Z0-9]/)[0]] || (PL.pos === 'COACH' || PL.pos === 'FAN' ? PL.pos : 'PLAYER');
  L('EXCLUSIVE', 430, 32, 'anton', { fill: T.a2 }); L('THE ' + who, 456, 20, 'osw'); L('WHO PUTS IN', 480, 20, 'osw'); L('THE WORK', 504, 20, 'osw'); Q(PL.yr, 474, 62, 'anton'); Q('SEASON', 500, 18, 'osw'); Q('PREVIEW', 522, 18, 'osw');
  L(PL.l, 612, 100, 'anton', { max: 334 }); L(PL.q ? '\u201c' + PL.q.toUpperCase() + '\u201d' : 'READY FOR ' + PL.yr, 648, 26, 'play', { fill: T.a2, max: 334 }); rbox(388, 588, 90, 88, 3, '#fff'); seed(64); for (let x = 396; x < 470;) { const w = rr(1.5, 5); box(x, 596, Math.min(w, 470 - x), 60, '#000'); x += w + rr(1.5, 4); } txt('SPRING ' + PL.yr, 433, 671, 12, 'osw', { fill: '#000' }); txt(PL.num ? 'ISSUE ' + PL.num : 'SPRING ' + PL.yr, 28, 34, 18, 'osw', { al: 'left' }); txt(T.full, 474, 34, 18, 'osw', { al: 'right', max: 280 }); });

D(69, 'select', 'Player Select', 'rare', () => {
  fill(lin(0, 0, 500, 700, [T.d, T.m, T.d])); for (let i = -8; i < 20; i++) poly([[i * 44, 0], [i * 44 + 18, 0], [i * 44 - 220, 700], [i * 44 - 238, 700]], al(T.s, .16)); poly([[0, 300], [500, 200], [500, 420], [0, 520]], al(T.a, .85)); txt('SELECT YOUR PLAYER', 250, 50, 38, 'ops', { fill: T.a2, max: 440, st: ['#000', 8] }); figure(166, 78, 552, 290, { out: ['#ffffff', 6], glow: [T.a2, 30], tuck: 590 }); txt(PL.l, 482, 128, 62, 'ops', { al: 'right', max: 206, st: ['#000', 8] });
  rbox(316, 146, 172, 186, 8, 'rgba(0,0,0,.45)'); [['PWR', 9], ['SPD', 8], ['ARM', 10], ['GLV', 9], ['SWAG', 10]].forEach(([a, b], i) => { txt(a, 326, 178 + i * 34, 20, 'chak', { al: 'left' }); for (let j = 0; j < 10; j++) poly([[388 + j * 9.4, 164 + i * 34], [395 + j * 9.4, 164 + i * 34], [393 + j * 9.4, 180 + i * 34], [386 + j * 9.4, 180 + i * 34]], j < b ? (j > 7 ? '#ff4a4a' : T.a2) : 'rgba(255,255,255,.18)'); });
  for (let i = 0; i < 10; i++) { const x = 34 + (i % 5) * 88, y = 566 + (i / 5 | 0) * 64; box(x, y, 80, 58, i === 2 ? T.a : 'rgba(0,0,0,.6)'); clip([[x + 3, y + 3], [x + 77, y + 3], [x + 77, y + 55], [x + 3, y + 55]], () => { box(x, y, 80, 58, i === 2 ? T.s : mix(T.m, '#000000', .5)); if (i === 2) { const h = PH.crop ? 74 / PH.asp : 190; pl(x + 40, y + 4, h, { raw: 1 }); } else txt('?', x + 40, y + 46, 46, 'ops', { fill: al('#ffffff', .25) }); }); } txt('1P', 250, 560, 22, 'px', { fill: '#ff4a4a', st: ['#000', 6] }); });

D(75, 'blueprint', 'Blueprint', 'rare', () => {
  const b = T.bp, L = '#dfe9ff'; fill(b); for (let i = 0; i < 36; i++) line(i * 14, 0, i * 14, 700, al('#ffffff', i % 5 ? .06 : .15), 1); for (let i = 0; i < 51; i++) line(0, i * 14, 500, i * 14, al('#ffffff', i % 5 ? .06 : .15), 1);
  c.setLineDash([7, 7]); circ(250, 330, 214, null, al('#ffffff', .4), 1.5); c.setLineDash([]); const g = figure(250, 104, 566, 300, { out: [L, 2.4], im: duo([b, mix(b, '#ffffff', .3), mix(b, '#ffffff', .75), '#ffffff'], 1.4), fade: 1, tuck: 580 });
  /* f = how far down the person; the line ends in the middle of the body there */
  const dim = (f, side, ty, t) => { const y = g.y + g.h * f, m = PH.mid[Math.max(0, Math.min(39, Math.round(f * 39)))] || .5, x = g.x - g.w / 2 + g.w * m, e = side < 0 ? 34 : 466; c.save(); c.shadowColor = b; c.shadowBlur = 6 * SC; line(x, y, side < 0 ? 112 : 388, ty + 9, L, 2); c.restore(); circ(x, y, 5, L, b, 2); txt(t, e, ty, 19, 'type', { al: side < 0 ? 'left' : 'right', st: [b, 6], max: 150 }); };
  dim(.05, -1, 84, 'BASEBALL IQ'); if (PH.crop) { dim(.24, 1, 190, 'GAME FACE'); dim(.42, -1, 300, 'BIG HEART'); } else { const ft = g.x - g.w / 2 + g.w * (PH.mid[38] || .5) < 250 ? -1 : 1; dim(.31, 1, 190, 'BIG HEART'); dim(.6, -ft, 380, 'ENGINE'); dim(.965, ft, 490, 'QUICK FEET'); }
  line(40, 584, 460, 584, L, 1.6); [40, 460].forEach(x => line(x, 577, x, 591, L, 1.6)); txt('WINGSPAN: LONGER THAN IT LOOKS', 250, 606, 17, 'type', { st: [b, 5] }); c.lineWidth = 3; c.strokeStyle = L; c.strokeRect(16, 16, 468, 668); box(18, 616, 464, 66, b); c.strokeRect(16, 616, 468, 68); line(330, 616, 330, 684, L, 2); txt(PL.l, 32, 668, 46, 'cond', { al: 'left', max: 280, ls: 3 }); txt(PL.num ? 'DWG NO. ' + PL.num : 'DWG ' + T.ab, 344, 644, 19, 'type', { al: 'left', max: 130 }); txt('REV ' + PL.yr, 344, 670, 19, 'type', { al: 'left' }); });

D(62, 'closer', 'The Closer', 'case', () => {
  fill(T.d); const g = mtl(0, 0, 500, 700); frame(4, g, 14, 14); frame(1.6, g, 24, 10); c.save(); c.beginPath(); c.moveTo(48, 590); c.lineTo(48, 230); c.quadraticCurveTo(60, 60, 250, 48); c.quadraticCurveTo(440, 60, 452, 230); c.lineTo(452, 590); c.closePath(); c.fillStyle = lin(0, 50, 0, 590, [mix(T.m, '#000000', .2), T.m, T.s]); c.fill(); c.lineWidth = 4; c.strokeStyle = g; c.stroke(); c.clip(); for (let i = 0; i < 32; i++) { const a = i * TAU / 32, r = i % 2 ? 230 : 190; poly([[250 + 142 * Math.cos(a - .05), 250 + 142 * Math.sin(a - .05)], [250 + r * Math.cos(a), 250 + r * Math.sin(a)], [250 + 142 * Math.cos(a + .05), 250 + 142 * Math.sin(a + .05)]], g); } circ(250, 250, 134, T.a, T.a2, 3); for (let i = 0; i < 30; i++) poly(starP(rr(60, 440), rr(80, 560), 4, rr(4, 11), 1.6), T.a2); close(250, 116, 596, 400, { out: [T.d, 5] }); c.restore();
  [[92, 96, 1], [408, 96, -1]].forEach(([x, y, s]) => { circ(x, y, 24, T.a2); circ(x + 9 * s, y - 4, 20, T.d); }); rbox(48, 600, 404, 60, 6, '#f3ead2'); txt(PL.pos === 'COACH' ? 'THE SKIPPER' : PL.pos === 'FAN' ? 'THE BELIEVER' : 'THE CLOSER', 250, 642, 38, 'cin', { fill: T.d, ls: 6, max: 370 }); const n = roman(PL.num); if (n) txt(n, 250, 42, 20, 'cin', { fill: T.a2, st: [T.d, 8] }); rbox(120, 548, 260, 36, 18, T.d, T.a2, 2); txt(NM(), 250, 574, 22, 'cin', { fill: T.a2, max: 230 }); });

D(71, 'tagged', 'Tagged', 'case', () => {
  tex('conc', ['#4a4c50', '#7c7f84', '#a3a6aa'], (x, y) => fbm(x / 60, y / 60, 6) * .9 + (vn(x / 2, y / 2) - .5) * .15 + .05, null, 3); const spray = (x, y, r, k) => { c.fillStyle = al(k, .6); for (let i = 0; i < 260; i++) { const a = R() * TAU, d = r * Math.sqrt(R()) * 1.15; c.beginPath(); c.arc(x + d * Math.cos(a), y + d * Math.sin(a), rr(.6, 2), 0, TAU); c.fill(); } circ(x, y, r, rad(x, y, r, [al(k, .95), al(k, .7), al(k, 0)])); }; spray(150, 230, 190, T.s); spray(370, 300, 200, T.a); spray(250, 470, 190, T.m); at(250, 250, -.12, () => { txt(T.ab, 0, 110, 380, 'mark', { fill: al('#ffffff', .92), st: [T.d, 24], max: 460 }); }); for (let i = 0; i < 22; i++) { const x = rr(30, 470), y = rr(260, 480), h = rr(40, 150), k = [T.s, T.a, '#fff', T.m][i % 4]; rbox(x, y, rr(3, 7), h, 3, k); circ(x + 3, y + h, 5, k); }
  close(250, 76, 706, 470, { im: pop(256, 1.35), out: [['#ffffff', 10], [T.d, 5]] }); foot('#14151a', 530); at(250, 648, -.05, () => txt(PL.l, 0, 0, 100, 'mark', { fill: T.a2, st: [[T.d, 20], ['#fff', 5]], max: 420 })); txt('KING OF THE HILL', 250, 690, 18, 'rock', { max: 300 }); });

D(68, 'dogtag', 'Dog Tag', 'case', () => {
  const s = () => { c.beginPath(); c.roundRect(50, 60, 400, 630, 150); }, w = () => { c.beginPath(); c.roundRect(76, 150, 348, 370, 60); }; tex('dt' + T.k, T.mt, (x, y) => .5 + .5 * Math.sin((x + y * .6) / 110 + 1) * .8 + (vn(x / 90, y * 1.8) - .5) * .3, null, 1); w(); c.fillStyle = rad(250, 320, 300, [T.s, T.m, T.d]); c.fill(); clip(w, () => close(250, 162, 526, 340, { sh: [8, 10, '#000000', .4] })); w(); c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.55)'; c.stroke();
  const e = (t, y, z, m) => { txt(t, 251.5, y + 1.8, z, 'cond', { fill: 'rgba(255,255,255,.6)', max: m, ls: 3 }); txt(t, 250, y, z, 'cond', { fill: 'rgba(20,14,4,.88)', max: m, ls: 3 }); }; e(NM(), 574, 48, 320); e([PL.num && 'NO. ' + PL.num, PL.pos].filter(Boolean).join('  ') || PL.yr, 616, 34, 260); e(T.full, 652, 26, 210);
  cut(s, [['rgba(0,0,0,.4)', 14], [mtl(0, 0, 500, 700), 10]]); on('destination-out', 1, () => circ(250, 104, 17, '#000')); circ(250, 104, 20, null, 'rgba(0,0,0,.5)', 4); for (let i = 0; i < 26; i++) { const t = i / 25, x = 250 + (t < .5 ? -1 : 1) * Math.abs(.5 - t) * 2 * 236, y = 100 - Math.abs(.5 - t) * 2 * 92; circ(x, y, 8, rad(x - 3, y - 3, 10, ['#ffffff', T.mt[2], '#222222'])); } }, 1);

/* not in packs or the set: a coach hands it out for something he saw (assets/season-pass.js) */
D(101, 'award', 'Coach\u2019s Award', 'earned', () => {
  const g = mtl(0, 0, 500, 700); fill(rad(250, 260, 520, [T.s, T.m, T.d])); rays(250, 270, 30, al(T.a, .13)); at(250, 268, 0, () => { for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const a = Math.PI / 2 + s * (.28 + i * .235); at(214 * Math.cos(a), 214 * Math.sin(a), a + s * (Math.PI / 2 + .5), () => { c.beginPath(); c.ellipse(0, 0, 30, 11, 0, 0, TAU); c.fillStyle = i % 2 ? T.a : T.a2; c.fill(); }); } });
  close(250, 84, 520, 380, { glow: ['#000000', 26] }); foot(T.d, 400, 1); poly([[0, 506], [500, 480], [500, 580], [0, 606]], T.a); poly([[0, 498], [500, 472], [500, 480], [0, 506]], '#ffffff');
  txt(PL.why || 'HUSTLE', 250, 568, 74, 'anton', { fill: hsl(T.a)[2] > .45 ? T.d : '#ffffff', max: 450, rot: -.052, ls: 2 }); txt(NM(), 250, 642, 42, 'cond', { fill: '#fff', max: 420, ls: 4 }); txt([PL.on, T.full].filter(Boolean).join('  \u00b7  '), 250, 672, 20, 'cond', { fill: T.a2, max: 420, ls: 2 });
  frame(12, g, 0, 20); rbox(128, 20, 244, 38, 8, T.d, T.a, 2.5); txt('COACH\u2019S AWARD', 250, 48, 27, 'cond', { fill: T.a2, ls: 4, max: 224 }); });

/* ================= outside the drawing ================= */
const hsl = h => { const [r, g, b] = rgb(h).map(v => v / 255), x = Math.max(r, g, b), n = Math.min(r, g, b), l = (x + n) / 2, d = x - n; let u = 0; if (d) u = x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4; return [u * 60, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; };
const hex = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
const GOLD = ['#6b4a12', '#f5d77a', '#a67a22', '#fff3c4', '#b98a2c', '#5e400f'], SILVER = ['#4a5468', '#e4eaf4', '#8a96ab', '#ffffff', '#9aa6ba', '#3e4759'];
/* any team's two colors -> the dozen shades the designs use. o: {tp, ta, name, bd, logo (loaded image)} */
function team(o) {
  const name = String(o.name || 'Team').trim(), wd = name.replace(/\b\d{1,2}\s*[uU]\b/g, '').replace(/([a-z])([A-Z])/g, '$1 $2').trim() || name, full = wd.toUpperCase(), ab = (wd.match(/[A-Za-z0-9]+/g) || ['T']).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  let t; if (o.bd) t = { d: '#140826', m: '#4a1d8f', s: '#7c3aed', a: '#d9b44a', a2: '#ffe9a3', mt: GOLD, bp: '#2b1466', place: 'MICHIGAN' };
  else { const [h, s, l] = hsl(o.tp), q = hsl(o.ta), gray = s < .12, S = gray ? s : Math.min(.85, Math.max(.45, s)), warm = q[1] > .4 && q[0] > 30 && q[0] < 62, red = q[1] > .3 && (q[0] > 325 || q[0] < 18);
    t = { d: hex(h, S * .8, .085), m: hex(h, S, gray ? .2 : .29), s: hex(h, S, gray ? .42 : Math.max(.42, Math.min(.58, l))), a: q[2] < .3 ? hex(q[0], q[1], .42) : o.ta, mt: warm ? GOLD : SILVER, bp: gray ? '#17386e' : hex(h, Math.max(.5, S), .23), place: 'OPENING DAY' }; t.a2 = red || q[1] < .15 ? '#e9eefb' : hex(q[0], Math.min(1, q[1]), .84); }
  t.on = hsl(t.a)[2] > .62 ? t.d : '#ffffff'; t.k = (o.bd ? 'bd' : '') + t.m + t.a; t.full = full; t.ab = ab; t.logo = o.logo || null; return t;
}
/* measure a cut-out once: its shape, whether the photo cut the person off, and the outline down each side */
const MEAS = new Map();
function photo(key, im) {
  let m = MEAS.get(key); if (m) { m.im = im; return m; }
  const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = mk(80, 160), x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 80, 160); const d = x.getImageData(0, 0, 80, 160).data, row = j => { let a = -1, b = -1, n = 0; for (let i = 0; i < 80; i++) if (d[(j * 80 + i) * 4 + 3] > 110) { if (a < 0) a = i; b = i; n++; } return [a, b, n]; };
  let foot_ = 0; for (let j = 157; j < 160; j++) foot_ = Math.max(foot_, row(j)[2]); const edges = []; for (let i = 0; i < 40; i++) { const r = row(Math.min(159, i * 4 + 2)); edges.push(r[0] < 0 ? null : [r[0] / 80, (r[1] + 1) / 80]); }
  /* the middle of the widest solid part in each row, so a label can sit on the body and not in a gap */
  const mid = edges.map((e, i) => { const j = Math.min(159, i * 4 + 2); let s0 = -1, bw = 0, bm = .5; for (let x = 0; x <= 80; x++) { const on_ = x < 80 && d[(j * 80 + x) * 4 + 3] > 110; if (on_ && s0 < 0) s0 = x; if (!on_ && s0 >= 0) { if (x - s0 > bw) { bw = x - s0; bm = (x + s0) / 160; } s0 = -1; } } return bm; });
  m = { key, im, asp: w / h, crop: foot_ > 14, edges, mid, adj: { x: 0, y: 0, z: 1 } }; if (MEAS.size > 300) MEAS.clear(); MEAS.set(key, m); return m;
}
/* info: {n (full name), num, pos, yr, x, y, z} */
function render(id, ph, info, tm, sc = 1) {
  const d = DESIGNS.find(q => q.key === id || q.id === id); if (!d) return null; const n = String(info.n || 'Player').trim().toUpperCase().replace(/\s+/g, ' '), w = n.split(' '), li = w.length > 1 && w[w.length - 1].replace(/\W/g, '').length > 1;   /* "Sam R." goes by Sam */
  PL = { full: n, l: li ? w[w.length - 1] : w[0], f: li ? w.slice(0, -1).join(' ') : '', num: String(info.num || ''), pos: String(info.pos || '').toUpperCase().slice(0, 6), yr: String(info.yr || ''), q: String(info.q || '').slice(0, 40), why: String(info.why || '').toUpperCase().slice(0, 24), on: String(info.on || '').slice(0, 20) }; if (/^(JR|SR|II|III|IV)\.?$/.test(PL.l) && w.length > 2) { PL.l = w.slice(-2).join(' '); PL.f = w.slice(0, -2).join(' '); }
  T = tm; PH = ph; PH.adj = { x: +info.x || 0, y: +info.y || 0, z: +info.z || 1 }; const k = mk(W * sc, H * sc); SC = sc; c = k.getContext('2d'); c.scale(sc, sc); seed(d.id); c.save(); d.draw(); c.restore();
  if (!d.die) { c.setTransform(sc, 0, 0, sc, 0, 0); c.globalCompositeOperation = 'destination-in'; c.globalAlpha = 1; c.beginPath(); c.roundRect(0, 0, W, H, 20); c.fillStyle = '#000'; c.fill(); }
  return k;
}

/* the back of every card, and the foil pack they come in */
function back_() {
  fill(T.d); rbox(14, 14, 472, 672, 14, lin(0, 0, 500, 700, [T.m, T.d, T.m])); for (let i = -10; i < 24; i++) poly([[i * 44, 14], [i * 44 + 14, 14], [i * 44 - 280, 686], [i * 44 - 294, 686]], al(T.s, .22)); rays(250, 350, 28, al(T.a, .07)); frame(5, mtl(0, 0, 500, 700), 14, 14); frame(1.6, mtl(500, 0, 0, 700), 28, 10);
  circ(250, 350, 158, T.d, null); circ(250, 350, 158, null, mtl(90, 190, 410, 510), 8); circ(250, 350, 142, null, al(T.a, .5), 2); mark(250, 350, 210); c.save(); c.translate(250, 0); [96, 604].forEach((y, i) => { txt(i ? 'TEAM CARDS ' + PL.yr : T.full, 0, y + 14, i ? 30 : 46, 'anton', { fill: tg(46, [T.a2, T.a]), max: 380, ls: 4 }); }); c.restore();
  [[52, 52], [448, 52], [52, 648], [448, 648]].forEach(([x, y]) => poly(starP(x, y, 5, 13, 5.5), T.a)); }
function pack_() {
  const L = 26, B = 674; c.save(); c.beginPath(); c.moveTo(0, 0); for (let x = 0; x <= 500; x += 20) c.lineTo(x + 10, x % 40 ? 0 : 9), c.lineTo(Math.min(500, x + 20), x % 40 ? 9 : 0); c.lineTo(500, 700); for (let x = 500; x >= 0; x -= 20) c.lineTo(x - 10, x % 40 ? 700 : 691), c.lineTo(Math.max(0, x - 20), x % 40 ? 691 : 700); c.closePath(); c.clip();
  fill(lin(0, 0, 500, 700, [mix(T.s, '#ffffff', .18), T.m, T.d, T.m, T.s])); for (let i = 0; i < 16; i++) { const x = rr(-60, 500), w = rr(30, 120), t = rr(-160, 160); poly([[x, 0], [x + w, 0], [x + w + t, 700], [x + t, 700]], al(i % 3 ? '#ffffff' : T.a, rr(.03, .1))); } rays(250, 330, 26, al(T.a2, .1));
  circ(250, 330, 186, rad(250, 330, 186, [al(T.a, .55), al(T.a, .12), al(T.a, 0)])); mark(250, 330, 262);
  c.save(); c.translate(0, 0); at(250, 548, -.045, () => { poly([[-262, -52], [262, -52], [262, 40], [-262, 40]], T.d); line(-262, -52, 262, -52, T.a, 4); line(-262, 40, 262, 40, T.a, 4); txt(T.full, 0, 22, 76, 'anton', { fill: tg(76, ['#ffffff', T.a2, T.a]), max: 440, ls: 3 }); }); c.restore();
  txt(PL.yr + ' TEAM CARDS', 250, 130, 40, 'anton', { fill: '#fff', max: 420, ls: 4, sh: [2, 3, al(T.d, .8)] }); txt('4 CARDS IN EVERY PACK', 250, 632, 22, 'cond', { fill: '#fff', ls: 4 });
  [[0, 62], [B - 36, 62]].forEach(([y, h], k) => { const y0 = k ? 638 : 0; box(0, y0, W, h, lin(0, y0, 0, y0 + h, k ? [T.mt[2], T.mt[1], T.mt[4]] : [T.mt[4], T.mt[1], T.mt[2]])); for (let x = 0; x < 500; x += 9) box(x, y0, 3.4, h, 'rgba(0,0,0,.16)'); box(0, k ? y0 : y0 + h - 3, W, 3, 'rgba(0,0,0,.35)'); });
  fill(lin(0, 0, 500, 0, [[0, 'rgba(0,0,0,.35)'], [.06, 'rgba(255,255,255,.22)'], [.14, 'rgba(255,255,255,0)'], [.8, 'rgba(0,0,0,0)'], [.94, 'rgba(255,255,255,.14)'], [1, 'rgba(0,0,0,.4)']])); c.restore(); }
function extra(what, tm, yr, sc = 1) { T = tm; PL = { yr: String(yr || '') }; const k = mk(W * sc, H * sc); SC = sc; c = k.getContext('2d'); c.scale(sc, sc); seed(what === 'pack' ? 77 : 78); c.save(); (what === 'pack' ? pack_ : back_)(); c.restore(); if (what !== 'pack') { c.setTransform(sc, 0, 0, sc, 0, 0); c.globalCompositeOperation = 'destination-in'; c.globalAlpha = 1; c.beginPath(); c.roundRect(0, 0, W, H, 20); c.fillStyle = '#000'; c.fill(); } return k; }
let rdy = null;
function ready() { return rdy || (rdy = Promise.all(Object.keys(FONTS).map(k => { const f = new FontFace(FONTS[k], 'url(' + BASE + 'fonts/cards/' + FFILE[k] + '.woff2)'); return f.load().then(x => { document.fonts.add(x); }, () => { rdy = null; }); }))); }
window.CardArt = { list: DESIGNS.filter(d => d.kind !== 'earned').map(d => ({ id: d.id, key: d.key, name: d.name, kind: d.kind, die: d.die })), ready, team, photo, render, extra };
})();

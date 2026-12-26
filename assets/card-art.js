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



/* ================= materials (Dec 24): what makes a drawing look like a printed card =================
   Nothing here is a flat gradient. foil() lights a pressed shape like real stamped metal, holo() is the rainbow in a
   refractor, backdrop() is the player's own ballpark thrown out of focus, paper()/grain() are the stock and the ink. */
function soft(a, w, h, r) { r = Math.max(1, Math.round(r)); const t = new Float32Array(a.length), o = new Float32Array(a.length), n = 2 * r + 1; for (let y = 0; y < h; y++) { let q = 0; const b = y * w; for (let i = -r; i <= r; i++) q += a[b + Math.min(w - 1, Math.max(0, i))]; for (let x = 0; x < w; x++) { t[b + x] = q / n; q += a[b + Math.min(w - 1, x + r + 1)] - a[b + Math.max(0, x - r)]; } } for (let x = 0; x < w; x++) { let q = 0; for (let i = -r; i <= r; i++) q += t[Math.min(h - 1, Math.max(0, i)) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = q / n; q += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } } return o; }
const RAMP = { gold: ['#2c1a05', '#6d4a14', '#a97b2c', '#d3a952', '#f0d48c', '#fff3cf'], silver: ['#14171c', '#4b525c', '#848d98', '#b7bec7', '#e2e6ea', '#ffffff'], bronze: ['#1e0f08', '#5a3018', '#93572f', '#c48457', '#e9b98f', '#fff0df'] };
function ramp(m) { if (RAMP[m]) return RAMP[m]; const v = rgb(m); return [mix(m, '#000000', .82), mix(m, '#000000', .5), mix(m, '#000000', .18), m, mix(m, '#ffffff', .45), mix(m, '#ffffff', .88)].map(q => q || v); }
/* stamp whatever fn draws as metal. o: m (gold | silver | bronze | a color), d (how deep it is pressed), f (how many light bands), b (brushed) */
function foil(fn, o = {}) {
  const L = layer(fn), w = L.width, h = L.height, x = L.getContext('2d'), I = x.getImageData(0, 0, w, h), D_ = I.data, N = w * h, A = new Float32Array(N), P = pal(ramp(o.m || T.foil)), k = w / W, f = o.f || 1.5, dp = o.d == null ? 1.6 : o.d; for (let i = 0; i < N; i++) A[i] = D_[i * 4 + 3] / 255;
  const Hh = dp ? soft(soft(A, w, h, dp * k), w, h, dp * k * .6) : A, ox = (o.x || 0);
  for (let y = 0, i = 0; y < h; y++) for (let X = 0; X < w; X++, i++) { if (D_[i * 4 + 3] < 4) continue; const u = X / k, v = y / k, nx = X && X < w - 1 ? Hh[i - 1] - Hh[i + 1] : 0, ny = y && y < h - 1 ? Hh[i - w] - Hh[i + w] : 0, wv = vn(u / 95 + ox, v / 70 + 9), t = (u * .55 + v) / 700 * f + wv * .55 + (nx + ny * 1.3) * k * 1.1;
    const am = o.b ? .4 : 1; let q = .5 + (o.up || 0) + am * (o.up ? .7 : 1) * (.27 * Math.sin(t * TAU) + .13 * Math.sin(t * TAU * 2.7 + 1.3)) - (nx + ny * 1.4) * k * dp * .55 + (P_[(X * 7 + y * 131) & 511] / 255 - .5) * .07; if (o.b) q += .06 + (P_[(P_[y & 255] + ((u / 46 + P_[(y * 7) & 255]) & 255)) & 511] / 255 - .5) * .15 * o.b + (vn(u / 40, v * 1.1) - .5) * .1;
    const n = Math.min(255, Math.max(0, q * 255 | 0)) * 3; D_[i * 4] = P[n]; D_[i * 4 + 1] = P[n + 1]; D_[i * 4 + 2] = P[n + 2]; }
  x.putImageData(I, 0, 0); if (o.sh !== 0) { const S_ = layer(fn), z = S_.getContext('2d'); z.setTransform(1, 0, 0, 1, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#000'; z.fillRect(0, 0, w, h); put(S_, .38, 'source-over', 1.1, 1.6); put(S_, .2, 'source-over', -.6, -.7); } put(L, o.al || 1);
}
const ftxt = (s, x, y, z, f, o = {}, m = {}) => foil(() => txt(s, x, y, z, f, Object.assign({}, o, { fill: '#fff' })), Object.assign({ up: .2 }, m));
/* the rainbow in a refractor. kinds: 'ice' (cracked), 'line', 'wave'. Laid over with screen so ink still shows through. */
function holo(kind, al_ = .3, mask) {
  const k = layer(() => { const key = 'holo' + kind, S2 = []; let a = 41; const rn = () => (a = (a * 16807) % 2147483647) / 2147483647; if (kind === 'ice') for (let i = 0; i < 150; i++) S2.push([rn() * 560 - 30, rn() * 760 - 30, rn() * TAU, rn()]);
    let q = TX.get(key); if (!q) { const w = 250, h = 350; q = mk(w, h); const x = q.getContext('2d'), d = x.createImageData(w, h); for (let j = 0, i = 0; j < h; j++) for (let e = 0; e < w; e++, i += 4) { const u = e * 2, v = j * 2; let hue, l; if (kind === 'ice') { let b = 1e9, b2 = 1e9, c_ = S2[0]; for (const z of S2) { const D2 = (z[0] - u) ** 2 + (z[1] - v) ** 2; if (D2 < b) { b2 = b; b = D2; c_ = z; } else if (D2 < b2) b2 = D2; } const p = (u * Math.cos(c_[2]) + v * Math.sin(c_[2])) / 170 + c_[3]; hue = p + (u + v) / 900; l = .12 + .75 * Math.pow(.5 + .5 * Math.sin(p * TAU * 1.4), 2.2) + (Math.sqrt(b2) - Math.sqrt(b) < 2.4 ? .35 : 0); } else if (kind === 'wave') { const p = (v + 26 * Math.sin(u / 60) + 40 * vn(u / 120, v / 120)) / 26; hue = u / 420 + v / 600; l = .1 + .7 * Math.pow(.5 + .5 * Math.sin(p), 3); } else { const p = (u * .5 + v) / 700; hue = p * 2.2 + vn(u / 160, v / 160) * .5; l = (.18 + .7 * Math.pow(.5 + .5 * Math.sin(p * TAU * 2.1 + vn(u / 90, v / 90) * 3), 3)) * ((e + j) % 3 ? 1 : .55); }
        hue *= TAU; const c3 = n => 128 + 105 * Math.cos(hue + n); d.data[i] = c3(0) * l; d.data[i + 1] = c3(2.1) * l; d.data[i + 2] = c3(4.2) * l; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); if (TX.size > 14) TX.delete(TX.keys().next().value); TX.set(key, q); }
    c.imageSmoothingQuality = 'high'; c.drawImage(q, 0, 0, W, H); if (mask) { c.globalCompositeOperation = 'destination-in'; mask(); } }); put(k, al_, 'screen'); }
/* one-pixel ink and paper noise, the same size whatever the card is drawn at */
let NOI = null; function noi() { if (NOI) return NOI; NOI = mk(256, 256); const x = NOI.getContext('2d'), d = x.createImageData(256, 256); let a = 99; for (let i = 0; i < d.data.length; i += 4) { a = (a * 16807) % 2147483647; const r1 = a / 2147483647; a = (a * 16807) % 2147483647; const g = 128 + (r1 + a / 2147483647 - 1) * 128; d.data[i] = d.data[i + 1] = d.data[i + 2] = g; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); return NOI; }
function grain(a = .16, z = 1) { c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = a; c.scale(z / SC, z / SC); c.fillStyle = c.createPattern(noi(), 'repeat'); c.fillRect(0, 0, W * SC / z, H * SC / z); c.restore(); }
/* uncoated stock: fibers and a little unevenness */
function paper(a = .5) { on('multiply', a, () => tex('fib', ['#9b9b9b', '#ffffff'], (x, y) => .52 + .42 * vn(x / 1.3, y / 4.5) * vn(x / 5 + 40, y / 1.6) + .3 * fbm(x / 130, y / 130, 3), null, 1)); }
/* missing flecks of ink, like a screen print or worn foil */
function flecks(a = .5, col = '#000', cut_ = .8) { on('source-over', a, () => tex('flk' + col + cut_, [col, col], () => 1, (x, y) => (vn(x * 1.3, y * 1.3) * .55 + vn(x / 3, y / 3) * .3 + vn(x / 60, y / 60) * .3 - cut_) * 7, 1)); }
/* out-of-focus ballpark: the player's own photo with him taken out, kept only as a few dozen colors (see team-cards.js) */
function backdrop(o = {}) {
  const b = PH.bg || BG0(); c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; const s1 = mk(60, 84), x = s1.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, 60, 84); const s2 = mk(160, 224), z = s2.getContext('2d'); z.imageSmoothingQuality = 'high'; for (let i = 0; i < 7; i++) { z.globalAlpha = 1 / (i + 1); const a = i * TAU / 6; z.drawImage(s1, -4 + (i ? 3 * Math.cos(a) : 0), -5 + (i ? 3 * Math.sin(a) : 0), 168, 234); } z.globalAlpha = 1; c.drawImage(s2, -6, -8, W + 12, H + 16); c.restore();
  on('soft-light', .5, () => { c.drawImage(s2, -6, -8, W + 12, H + 16); });
  if (o.tint) on('color', o.tint, () => fill(o.col || T.s)); if (o.dark) on('multiply', o.dark, () => fill(lin(0, 0, 0, H, [[0, '#8a8a92'], [.5, '#b9b9bf'], [1, '#26262c']]))); on('multiply', .8, () => fill(rad(W / 2, H * .42, 560, [[0, '#ffffff'], [.5, '#e2e2e6'], [1, '#3c3c44']])));
}
let B0 = null; function BG0() { if (B0) return B0; B0 = mk(20, 28); const x = B0.getContext('2d'), C = [['#9fb2c4', 0, 6], ['#7d92a0', 6, 3], ['#2f4630', 9, 5], ['#22352a', 14, 2], ['#4f6b3c', 16, 5], ['#8d6a49', 21, 3], ['#a07c58', 24, 4]]; C.forEach(([k, y, h]) => { x.fillStyle = k; x.fillRect(0, y, 20, h); }); let a = 7; for (let i = 0; i < 60; i++) { a = (a * 16807) % 2147483647; x.fillStyle = a % 2 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.14)'; x.fillRect(a % 20, (a >> 5) % 28, 1 + a % 3, 1 + a % 2); } return B0; }
/* last step for every card: ink grain, light falling across the surface, and the cut edge of the stock */
function finish(kind) {
  if (kind !== 'matte') { on('screen', kind === 'chrome' ? .2 : .11, () => { fill(lin(-60, 40, 470, 660, [[0, 'rgba(255,255,255,0)'], [.2, 'rgba(255,255,255,.1)'], [.34, 'rgba(255,255,255,.75)'], [.4, 'rgba(255,255,255,.5)'], [.46, 'rgba(255,255,255,.08)'], [.7, 'rgba(255,255,255,0)'], [.86, 'rgba(255,255,255,.3)'], [1, 'rgba(255,255,255,0)']])); }); }
  grain(kind === 'matte' ? .15 : .1);
  if (kind !== 'die') { on('source-over', 1, () => { frame(1.6, lin(0, 0, 500, 700, ['rgba(255,255,255,.5)', 'rgba(255,255,255,.12)', 'rgba(0,0,0,.5)']), 0, 5); }); }
}
/* the photo itself: a little more contrast and bite, less phone-camera color, so it sits in the print */
function grade(im) {
  const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, q = mk(w, h), x = q.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const I = x.getImageData(0, 0, w, h), d = I.data, N = w * h, l = new Float32Array(N); for (let i = 0; i < N; i++) l[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; const r = Math.max(1, w / 220), b1 = soft(l, w, h, r), b2 = soft(l, w, h, r * 9);
  for (let i = 0; i < N; i++) { if (!d[i * 4 + 3]) continue; const L = l[i], sh = (L - b1[i]) * .4 + (L - b2[i]) * .1; let v = L + sh; v = v < 0 ? 0 : v > 1 ? 1 : v; v = v + (v * v * (3 - 2 * v) - v) * .42; const g = v / Math.max(.02, L); for (let j = 0; j < 3; j++) { const e = d[i * 4 + j] * Math.min(2.2, g), m = v * 255; d[i * 4 + j] = m + (e - m) * .88 + (j === 0 ? 2 : j === 2 ? -3 : 0); } const a = d[i * 4 + 3] / 255; d[i * 4 + 3] = Math.max(0, Math.min(1, (a - .3) / .62)) * 255; }
  x.putImageData(I, 0, 0); return q;
}
/* photo -> steel-engraving lines or a print screen: the picture is made of ink, not of soft color */
function engrave(col, o = {}) { return proc('eng' + col + (o.p || 0) + (o.dot || ''), (d, w, h) => { const v = rgb(col), k = h / (o.p || 150); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { if (!d[i + 3]) continue; const g = Math.min(1, Math.max(0, (lum(d, i) - .5) * 1.35 + .56)); let s; if (o.dot) { const a = (x * .8 + y * .6) / k, b = (y * .8 - x * .6) / k; s = (Math.sin(a * TAU) + Math.sin(b * TAU)) / 4 + .5; } else { const p = (y + Math.sin(x / w * 5) * k * 1.6 + Math.sin(y / h * 9) * k) / k; s = Math.abs(((p % 1) + 1) % 1 - .5) * 2; const p2 = (y * .7 + x * .72) / k, s2 = Math.abs(((p2 % 1) + 1) % 1 - .5) * 2; if (g < .42) s = Math.max(s, s2 + .1); } const ink = Math.min(1, Math.max(0, (s - g) * 5 + .5)); d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = d[i + 3] * ink; } }); }

/* ---- photographed and printed backgrounds, made in Google Flow (Dec 24) in neutral tones: assets/img/cards/art-*.webp.
   map: [dark ... light] recolors one by how bright each spot is, so the same picture works in any team's colors. ---- */
const ART_ = {}, ARTK = ['field', 'stickers', 'engrave', 'print', 'synth', 'tunnel', 'cyan', 'foil', 'brick', 'steel', 'night'];
function loadArt() { return Promise.all(ARTK.map(k => ART_[k] || new Promise(ok => { const i = new Image(); i.onload = () => { ART_[k] = i; ok(); }; i.onerror = () => ok(); i.src = BASE + 'img/cards/art-' + k + '.webp'; }))); }
function art(k, map, o = {}) { const im = ART_[k]; if (!im) { fill(lin(0, 0, 0, H, [T.m, T.d])); return; } let q = im; if (map) { const id = 'art' + k + JSON.stringify(map); q = TX.get(id); if (!q) { q = mk(im.width, im.height); const x = q.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const I = x.getImageData(0, 0, q.width, q.height), d = I.data, P = pal(map); for (let i = 0; i < d.length; i += 4) { const n = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11 | 0) * 3; d[i] = P[n]; d[i + 1] = P[n + 1]; d[i + 2] = P[n + 2]; } x.putImageData(I, 0, 0); if (TX.size > 14) TX.delete(TX.keys().next().value); TX.set(id, q); } } const z = o.z || 1; c.imageSmoothingQuality = 'high'; c.drawImage(q, W / 2 - W * z / 2 + (o.x || 0), H / 2 - H * z / 2 + (o.y || 0), W * z, H * z); }
/* where his feet meet the ground */
function ground(g, a = .5) { if (PH.crop) return; const y = g.y + g.h - 5; on('multiply', a, () => { c.translate(g.x, y); c.scale(1, .16); circ(0, 0, g.w * .56, rad(0, 0, g.w * .56, ['#000000', [.5, 'rgba(0,0,0,.7)'], [1, 'rgba(0,0,0,0)']])); }); }

const DESIGNS = [];
function D(id, key, name, kind, draw, die, fin) { DESIGNS.push({ id, key, name, kind, draw, die: !!die, fin: fin || 'gloss' }); }

/* ================= the designs, most common first ================= */
/* 1: a flagship base card. Full photo, thin foil line, printed name bar. */
D(100, 'flagship', 'Flagship', 'base', () => {
  art('field', null, { z: 1.02 }); fill(rad(250, 300, 560, [[0, 'rgba(0,0,0,0)'], [.55, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.6)']])); fill(lin(0, 0, 0, 120, ['rgba(0,0,0,.62)', 'rgba(0,0,0,0)'])); const g1 = pl(0, -9999, 10); ground(PH.crop ? g1 : { x: 256, y: 62, w: Math.min(578 * PH.asp, 470), h: Math.min(578, 470 / PH.asp) }, .55); figure(256, 62, 600, 470, { tuck: 660 });
  fill(lin(0, 430, 0, 640, ['rgba(0,0,0,0)', 'rgba(0,0,0,.45)'])); const bar = [[0, 604], [500, 566], [500, 700], [0, 700]];
  clip(bar, () => { fill(lin(0, 566, 500, 700, [T.m, T.d])); for (let i = 0; i < 40; i++) line(i * 26 - 200, 700, i * 26 - 60, 560, al('#ffffff', .045), 9); paper(.35); }); poly([[0, 594], [500, 556], [500, 566], [0, 604]], T.a); line(0, 594.5, 500, 556.5, 'rgba(255,255,255,.5)', 1); line(0, 604, 500, 566, 'rgba(0,0,0,.45)', 1.5);
  circ(74, 632, 47, T.d); foil(() => { circ(74, 632, 47, null, '#fff', 5); }, { d: 1.2 }); mark(74, 632, 62); if (PL.f) txt(PL.f, 136, 616, 21, 'cond', { al: 'left', fill: '#fff', ls: 4, max: 250, rot: -.075 });
  ftxt(PL.l, 134, PL.f ? 670 : 658, 58, 'cond', { al: 'left', ls: 1, max: PL.num ? 262 : 330, rot: -.075 }, { up: .3, d: 1.1 }); if (PL.num) txt(PL.num, 474, 656, 54, 'cond', { al: 'right', fill: '#fff', max: 74, rot: -.075 });
  foil(() => frame(2.4, '#fff', 13, 4), { d: .8 }); if (PL.pos) txt(PL.pos, 472, 48, 24, 'cond', { al: 'right', fill: '#fff', ls: 2, sh: [1, 1, 'rgba(0,0,0,.6)'], max: 90 }); ftxt(PL.yr, 30, 48, 24, 'cond', { al: 'left', ls: 2 }, { d: .7 }); });

/* 2: real vinyl on a dugout wall: peeling edges, scuffs, shadows */
D(7, 'stickers', 'Sticker Bomb', 'insert', () => {
  fill(T.d); const col = [T.a, T.s, '#e9e6df', T.m, T.a2, mix(T.s, '#000000', .35)]; const S = [() => txt(NUM(), 0, 18, 58, 'ops', { fill: T.d, max: 78 }), () => txt(T.ab, 0, 20, 58, 'goth', { fill: T.d, max: 78 }), () => poly(starP(0, 0, 5, 34, 15), T.d), () => txt('LET\u2019S GO', 0, 11, 30, 'bang', { fill: T.d }), () => mark(0, 0, 66), () => { circ(0, 0, 30, '#e9e6df'); c.strokeStyle = '#a83232'; c.lineWidth = 2.4; clip(() => { c.beginPath(); c.arc(0, 0, 30, 0, TAU); }, () => { [-36, 36].forEach(x => { c.setLineDash([3, 2.4]); c.beginPath(); c.arc(x, 0, 27, 0, TAU); c.stroke(); }); c.setLineDash([]); }); }, () => txt('OUT!', 0, 15, 44, 'mark', { fill: T.d })];
  art('stickers', [[0, '#060409'], [.16, mix(T.d, '#000000', .2)], [.34, mix(T.m, T.d, .3)], [.5, T.s], [.66, mix(T.s, T.a, .55)], [.8, mix(T.a2, '#d9d4c8', .55)], [1, '#ece8de']]);
  const at_ = [[48, 60, -.2, 0], [452, 250, .16, 1], [40, 330, .1, 4], [456, 60, .24, 3], [58, 560, -.16, 3], [450, 470, -.12, 0], [40, 440, .2, 1]]; at_.forEach(([X, Y, r_, k], i) => at(X, Y, r_, () => { const f = k === 4 ? '#e9e6df' : col[(R() * 6) | 0], dk = f === T.m || f === T.s || f === col[5]; const sk = (g, l, w = 4) => k === 3 ? rbox(-66, -26, 132, 52, 9, g, l, w) : k === 2 ? poly(starP(0, 0, 5, 62, 30), g, l, w) : k === 1 ? rbox(-44, -40, 88, 80, 8, g, l, w) : circ(0, 0, 48, g, l, w); [[1, 2, .25], [3, 5, .22], [0, .6, .5]].forEach(([x, y, a]) => { const q = 'rgba(0,0,0,' + a + ')'; c.translate(x, y); sk(q, q); c.translate(-x, -y); }); sk(f, '#dcd8cf'); const g = lin(-50, -50, 50, 50, [[0, 'rgba(255,255,255,.28)'], [.4, 'rgba(255,255,255,0)'], [.6, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.24)']]); const d = T.d; if (dk) T.d = '#ece9e2'; S[k](); T.d = d; sk(g, null, 0); sk(null, 'rgba(0,0,0,.16)', 1); }, k === 3 ? 1.05 : .92));
  on('multiply', .55, () => tex('scuf', ['#6e6e74', '#ffffff'], (x, y) => .35 + fbm(x / 40, y / 40, 5) * 1.1)); flecks(.5, '#efece5', .86); vig(.7);
  close(250, 70, 706, 470, { out: [['#dedad1', 10]], glow: ['#000000', 26] }); at(250, 634, -.05, () => { [[3, 6, .4], [1, 2, .4]].forEach(q => rbox(-205 + q[0], -44 + q[1], 410, 84, 8, `rgba(0,0,0,${q[2]})`)); rbox(-205, -44, 410, 84, 8, T.a, '#dedad1', 6); rbox(-202, -41, 404, 78, 6, lin(0, -44, 0, 40, ['rgba(255,255,255,.25)', 'rgba(255,255,255,0)', 'rgba(0,0,0,.2)'])); txt(PL.l, 0, 24, 66, 'bang', { fill: T.d, max: 370, ls: 3 }); }); });

/* 3: a long-exposure photo at night */
D(59, 'trails', 'Light Trails', 'insert', () => {
  backdrop({ dark: 1, tint: .35 }); fill('rgba(4,3,9,.62)'); const G = []; for (let i = 0; i < 40; i++) G.push([rr(-.4, .4), rr(-44, 44), rr(.4, 2.6), [T.s, T.a, '#fff3dc', T.s][i % 4], rr(.25, .95), rr(0, .22), rr(.72, 1)]);
  const w = front => layer(() => { c.lineCap = 'round'; G.forEach(([o, e, lw, k, a, t0, t1]) => { const f = t => { const q = t * TAU * 1.45 + 1.1 + o * .5; return [252 + (158 + e) * Math.cos(q) + 10 * Math.sin(t * 9 + o * 20), 628 - t * 500 + (46 + e * .3) * Math.sin(q) + e * .5, Math.sin(q)]; }; let p = f(t0); for (let t = t0; t <= t1; t += .008) { const q = f(t); if ((q[2] > 0) === front) { const z = .45 + .55 * (q[2] * .5 + .5), en = Math.min(1, (t - t0) * 14, (t1 - t) * 14); c.lineWidth = lw * z * 1.2; c.strokeStyle = al(k, a * z * Math.max(0, en)); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); } p = q; } }); });
  const lay = k => { const m = mk(100, 140), x = m.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(k, 0, 0, 100, 140); put(m, .55, 'lighter'); const m2 = mk(34, 48), z = m2.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(m, 0, 0, 34, 48); c.imageSmoothingQuality = 'high'; put(m2, .5, 'lighter'); put(k, 1, 'lighter'); };
  lay(w(false)); figure(250, 74, 622, 440, { fade: 1, tuck: 640 }); lay(w(true)); foot('#040309', 540, .92); ftxt(PL.l, 250, 660, 62, 'chak', { max: 420, ls: 3 }, { m: 'silver' }); txt([PL.f, PL.num && '#' + PL.num, PL.pos].filter(Boolean).join('   '), 250, 684, 17, 'chak', { fill: 'rgba(255,255,255,.75)', ls: 4, max: 420 }); });

/* 4: an engraved postage stamp: line art, tinted paper, a real postmark */
D(70, 'stamp', 'First Class', 'insert', () => {
  const P0 = mix(mix(T.a, T.m, .3), '#b9a88a', .28), P = hsl(P0)[2] > .66 ? mix(P0, T.m, .3) : P0, I = mix(T.d, '#000000', .25), Lt = mix(P, '#ffffff', .5); fill(P); paper(.55); clip([[40, 40], [460, 40], [460, 660], [40, 660]], () => { art('engrave', [[0, I], [.4, mix(T.m, I, .4)], [.7, mix(T.s, T.m, .55)], [.88, T.s], [1, mix(T.s, P, .45)]], { z: .94, y: -14 });
    figure(250, 104, 588, 400, { im: sil(mix(P, '#ffffff', .42)), out: [mix(P, '#ffffff', .42), 3], tuck: 592 }); on('multiply', 1, () => figure(250, 104, 588, 400, { im: engrave(I, { p: 170 }), tuck: 592 })); });
  c.lineWidth = 2; c.strokeStyle = I; c.strokeRect(40, 40, 420, 620); c.lineWidth = .8; c.strokeRect(46, 46, 408, 608); box(40, 584, 420, 76, I); for (let i = 0; i < 25; i++) line(40, 586 + i * 3, 460, 586 + i * 3, al(P, .1), .8);
  txt(PL.num ? PL.num + '\u00a2' : '1ST', 62, 106, 62, 'play', { al: 'left', fill: Lt, max: 130, sh: [1.4, 1.4, I] }); txt('U.S. BASEBALL', 440, 82, 23, 'cin', { al: 'right', fill: Lt, sh: [1, 1, I] }); txt(NM(), 250, 634, 40, 'cin', { fill: Lt, max: 380, ls: 3 });
  on('multiply', .72, () => put(layer(() => { const K = '#17141c'; at(388, 520, -.24, () => { circ(0, 0, 74, null, K, 4); circ(0, 0, 50, null, K, 2.2); txt(T.place, 0, -4, 20, 'type', { fill: K, max: 90 }); txt('APR 12 ' + PL.yr, 0, 18, 15, 'type', { fill: K, max: 88 }); }); for (let i = 0; i < 5; i++) { c.beginPath(); for (let x = 50; x < 318; x += 6) c.lineTo(x, 482 + i * 17 + 7 * Math.sin(x / 20)); c.lineWidth = 3.6; c.strokeStyle = K; c.stroke(); } on('destination-out', 1, () => tex('pmk', ['#000', '#000'], () => 1, (x, y) => (vn(x / 2, y / 2) * .5 + vn(x / 26, y / 26) * .6 - .55) * 5, 1)); })));
  flecks(.25, Lt, .84); grain(.26); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i <= 20; i++) { circ(i * 25, 0, 7.4, '#000'); circ(i * 25, 700, 7.4, '#000'); } for (let i = 0; i <= 28; i++) { circ(0, i * 25, 7.4, '#000'); circ(500, i * 25, 7.4, '#000'); } }, 1);

/* 5: a two-color gig poster, screen printed by hand */
D(79, 'print', 'Double Print', 'insert', () => {
  const K = mix(T.d, '#000000', .3), top = 84, bot = 588, w = 440, tk = 606, scr = (col, fn) => put(layer(() => { fn(); on('source-in', 1, () => fill(col)); on('destination-out', 1, () => tex('dry' + col, ['#000', '#000'], () => 1, (x, y) => (vn(x * .9, y * .9) * .5 + vn(x / 4, y / 4) * .3 + vn(x / 90, y / 50) * .45 - .84) * 8, 1)); }), .96, 'source-over'); fill(K); paper(.45);
  const pale = hsl(T.a)[2] > .8, R1 = pale ? T.s : T.a; /* a white accent would make a white card */ art('print', [[0, K], [.3, K], [.62, R1], [1, pale ? mix(T.s, '#ffffff', .1) : mix(T.a, T.a2, .25)]], { z: 1.04 }); scr(mix(T.a2, '#ffffff', .2), () => { circ(258, 285, 150, '#fff'); });
  figure(222, top, bot, w, { im: sil(pale ? T.m : T.s), tuck: tk }); on('source-over', 1, () => figure(222, top, bot, w, { im: engrave(K, { p: 128, dot: 1 }), tuck: tk })); figure(258, top + 2, bot, w, { im: sil(mix(T.a2, '#ffffff', .2)), tuck: tk }); figure(262, top, bot, w, { im: engrave(K, { p: 150, dot: 1 }), tuck: tk });
  scr(K, () => poly([[0, 574], [500, 552], [500, 700], [0, 700]], '#fff')); scr(T.a, () => poly([[0, 566], [500, 544], [500, 552], [0, 574]], '#fff')); scr(T.s, () => txt(PL.l, 243, 676, 104, 'anton', { fill: '#fff', max: 430 })); scr(mix(T.a2, '#ffffff', .2), () => txt(PL.l, 250, 671, 104, 'anton', { fill: '#fff', max: 430 }));
  if (PL.num) { txt(PL.num, 31, 109, 92, 'anton', { fill: K, st: [K, 26], al: 'left', max: 120 }); scr(T.s, () => txt(PL.num, 27, 112, 92, 'anton', { fill: '#fff', al: 'left', max: 120 })); scr(T.a2, () => txt(PL.num, 33, 107, 92, 'anton', { fill: '#fff', al: 'left', max: 120 })); } }, 0, 'matte');

/* 6: a page from a 1970s comic: ink, dot screens, cheap newsprint */
D(2, 'panels', 'Panel Breaker', 'rare', () => {
  fill('#100e12'); const P = [[[14, 14], [486, 14], [486, 190], [14, 240]], [[14, 254], [230, 231], [205, 500], [14, 500]], [[244, 229], [486, 204], [486, 500], [219, 500]]], dl = mix(T.s, '#000000', .1);
  P.forEach((p, i) => clip(p, () => { fill([mix(T.s, '#ffffff', .12), T.a, T.m][i]); if (i === 0) { speed(250, 130, 70, 120, al('#efe7d3', .6)); const a = [PH.crop ? 360 : 345, PH.crop ? 26 : 18, 640, PH.crop ? 350 : 540]; close(...a, { im: sil(mix(T.a2, '#efe7d3', .5)) }); close(...a, { im: engrave(T.d, { p: 230, dot: 1 }) }); } if (i === 1) { dots(al(T.d, .5), 9, (x, y) => .15 + (y - 230) / 360); close(118, 268, 640, 330, { im: post([T.d, T.m, T.a2, '#efe7d3']) }); } if (i === 2) { rays(350, 360, 18, al(T.s, .75)); dots(al('#000000', .35), 8, (x, y) => (y - 260) / 330); } }));
  P.forEach(p => poly(p, null, '#000', 3.4)); on('multiply', .8, () => tex('news', ['#b7a98c', '#fbf6ea'], (x, y) => .55 + .35 * vn(x / 1.4, y / 1.4) + .35 * fbm(x / 80, y / 80, 3), null, 1));
  figure(272, 226, 628, 420, { out: [['#efe7d3', 8], ['#0b0a0d', 4.5]], tuck: 640 }); on('multiply', .3, () => figure(272, 226, 628, 420, { im: engrave('#0b0a0d', { p: 170, dot: 1 }), tuck: 640 }));
  poly([[14, 600], [486, 575], [486, 686], [14, 686]], T.a, '#000', 5); clip([[14, 600], [486, 575], [486, 686], [14, 686]], () => dots(al(T.d, .3), 8, (x, y) => (y - 590) / 120)); txt(PL.l, 34, 668, 70, 'bang', { al: 'left', fill: '#f3ecda', st: ['#000', 10], max: 330 }); if (PL.num) txt('#' + PL.num, 470, 662, 54, 'bang', { al: 'right', fill: '#000' });
  rbox(26, 26, 150, 34, 0, mix(T.a2, '#efe7d3', .4), '#000', 3); txt('MEANWHILE...', 101, 51, 23, 'bang', { fill: '#000' }); flecks(.3, '#efe7d3', .87); }, 0, 'matte');

/* 7: a 1990s chrome insert */
D(39, 'synth', 'Synthwave', 'rare', () => {
  art('synth', null, { z: 1.06, y: 26 }); on('color', .34, () => fill(T.s)); on('multiply', .7, () => fill(lin(0, 0, 0, H, [[0, '#8a7f9a'], [.25, '#ffffff'], [.75, '#ffffff'], [1, '#30283c']])));
  holo('line', .2); clip(() => { c.beginPath(); c.ellipse(250, 584, 170, 16, 0, 0, TAU); }, () => fill('rgba(0,0,0,.35)')); figure(250, 70, 590, 440, { out: ['rgba(255,214,190,.5)', 1.4], fade: 1, tuck: 620 }); foot('#07030f', 520, .95); ftxt(PL.l, 250, 636, 96, 'fast', { max: 440 }, { m: 'silver', f: 3, d: 2 }); txt(T.full, 250, 680, 38, 'script', { fill: '#ff9cc4', max: 400, sh: [1, 1.5, '#3a0b26'] }); }, 0, 'chrome');

/* 8: a real newsstand cover: full photo, ink type, a little gloss */
D(64, 'cover', 'Cover Star', 'rare', () => {
  art('tunnel', null, { z: 1.12, x: -20, y: 20 }); on('color', .55, () => fill(T.s)); on('soft-light', .7, () => fill(rad(250, 260, 480, ['#ffffff', '#8a8a8a', '#000000']))); txt('DIAMOND', 250, 142, 150, 'play', { fill: T.a2, max: 460 }); close(256, 76, 706, 480); foot('#07060b', 380, .86);
  const L = (q, y, z, f, x = {}) => txt(q, 28, y, z, f, Object.assign({ al: 'left', max: 170 }, x)), Q = (q, y, z, f, x = {}) => txt(q, 474, y, z, f, Object.assign({ al: 'right', max: 150 }, x)), who = { P: 'PITCHER', C: 'CATCHER', '1B': 'FIRST BASEMAN', '2B': 'SECOND BASEMAN', SS: 'SHORTSTOP', '3B': 'THIRD BASEMAN', LF: 'LEFT FIELDER', CF: 'CENTER FIELDER', RF: 'RIGHT FIELDER', OF: 'OUTFIELDER', DH: 'SLUGGER' }[PL.pos.split(/[^A-Z0-9]/)[0]] || (PL.pos === 'COACH' || PL.pos === 'FAN' ? PL.pos : 'PLAYER');
  L('EXCLUSIVE', 440, 26, 'anton', { fill: T.a2, ls: 1 }); L('The ' + who.toLowerCase(), 466, 21, 'osw'); L('who puts in', 490, 21, 'osw'); L('the work', 514, 21, 'osw'); Q(PL.yr, 480, 54, 'anton'); Q('SEASON PREVIEW', 504, 17, 'osw', { fill: T.a2 });
  L(PL.l, 614, 96, 'anton', { max: 334 }); L(PL.q ? '\u201c' + PL.q + '\u201d' : 'Ready for ' + PL.yr, 648, 25, 'play', { fill: T.a2, max: 334 }); rbox(396, 596, 78, 74, 1, '#d9d5cc'); seed(64); for (let x = 403; x < 467;) { const w = rr(1.2, 4.2); box(x, 602, Math.min(w, 467 - x), 52, '#141216'); x += w + rr(1.3, 3.4); } txt('SPRING ' + PL.yr, 435, 665, 10, 'osw', { fill: '#141216' }); txt(PL.num ? 'Issue ' + PL.num : 'Spring ' + PL.yr, 28, 34, 17, 'osw', { al: 'left' }); txt(T.full, 474, 34, 17, 'osw', { al: 'right', max: 280 });
  on('multiply', .5, () => fill(lin(0, 0, 40, 0, [[0, '#4a4a50'], [.3, '#ffffff'], [.42, '#b5b5ba'], [.6, '#ffffff'], [1, '#ffffff']]))); });

/* 9: an arcade cabinet screen: scan lines, bleed and curved glass */
D(69, 'select', 'Player Select', 'rare', () => {
  fill(lin(0, 0, 500, 700, [T.d, T.m, T.d])); for (let i = -8; i < 20; i++) poly([[i * 44, 0], [i * 44 + 18, 0], [i * 44 - 220, 700], [i * 44 - 238, 700]], al(T.s, .2)); poly([[0, 300], [500, 200], [500, 420], [0, 520]], T.a); poly([[0, 300], [500, 200], [500, 212], [0, 312]], T.a2); txt('SELECT YOUR PLAYER', 250, 66, 21, 'px', { fill: T.a2, max: 420, sh: [3, 3, '#000'] }); figure(166, 90, 548, 290, { im: pop(14, 1.15), out: ['#efeadd', 5], tuck: 580 }); txt(PL.l, 474, 128, 32, 'px', { al: 'right', max: 230, sh: [3, 3, '#000'] });
  rbox(306, 146, 172, 186, 0, 'rgba(0,0,0,.62)', T.a2, 2); [['PWR', 9], ['SPD', 8], ['ARM', 10], ['GLV', 9], ['HRT', 10]].forEach(([a, b], i) => { txt(a, 316, 178 + i * 34, 13, 'px', { al: 'left' }); for (let j = 0; j < 10; j++) box(374 + j * 9.6, 163 + i * 34, 7.6, 15, j < b ? (j > 7 ? '#e2503f' : T.a2) : 'rgba(255,255,255,.14)'); });
  for (let i = 0; i < 10; i++) { const x = 40 + (i % 5) * 85, y = 562 + (i / 5 | 0) * 60; box(x, y, 78, 54, i === 2 ? T.a2 : 'rgba(0,0,0,.6)'); clip([[x + 3, y + 3], [x + 75, y + 3], [x + 75, y + 51], [x + 3, y + 51]], () => { box(x, y, 80, 58, i === 2 ? T.s : mix(T.m, '#000000', .5)); if (i === 2) { const h = PH.crop ? 72 / PH.asp : 180; pl(x + 39, y + 4, h, { raw: 1, im: pop(8, 1.2) }); } else txt('?', x + 39, y + 38, 24, 'px', { fill: al('#ffffff', .28) }); }); } txt('1P', 250, 552, 17, 'px', { fill: '#e2503f', sh: [2, 2, '#000'] });
  /* the tube */ const p = mk(6, 4), x = p.getContext('2d'); [['#ff5a5a', 0], ['#5aff6a', 2], ['#6a7aff', 4]].forEach(([k, a]) => { x.fillStyle = k; x.fillRect(a, 0, 2, 3); }); x.fillStyle = '#181818'; x.fillRect(0, 3, 6, 1); on('multiply', .2, () => { c.scale(.62, .82); c.fillStyle = c.createPattern(p, 'repeat'); c.fillRect(0, 0, 820, 860); }); const cp = layer(() => {}); cp.getContext('2d').setTransform(1, 0, 0, 1, 0, 0); cp.getContext('2d').drawImage(c.canvas, 0, 0); const b1 = mk(125, 175), z = b1.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(cp, 0, 0, 125, 175); put(b1, .24, 'screen', 1.5); on('multiply', 1, () => fill(rad(250, 350, 470, [[0, '#ffffff'], [.62, '#f0f0f0'], [.86, '#8a8a8a'], [1, '#1a1a1a']]))); on('screen', .16, () => { c.beginPath(); c.ellipse(170, 60, 330, 190, -.25, 0, TAU); c.fillStyle = lin(0, 0, 200, 250, ['#ffffff', 'rgba(255,255,255,0)']); c.fill(); }); });

/* 10: a sun print on heavy paper that has been folded and carried around */
D(75, 'blueprint', 'Blueprint', 'rare', () => {
  const b = mix(T.bp, '#0a2a5c', .35), L = '#d9e3ee', dk = mix(b, '#000000', .3); art('cyan', [[0, mix(dk, '#000000', .5)], [.17, dk], [.33, b], [.42, mix(b, '#ffffff', .2)], [.55, mix(b, '#ffffff', .6)], [1, '#eef3f8']]); const g = figure(250, 104, 566, 300, { im: duo([dk, mix(b, '#ffffff', .22), mix(b, '#ffffff', .62), L], 1.5), fade: 1, tuck: 580 }); figure(250, 104, 566, 300, { im: engrave(dk, { p: 210 }), fade: 1, tuck: 580 });
  const dim = (f, side, ty, t) => { const y = g.y + g.h * f, m = PH.mid[Math.max(0, Math.min(39, Math.round(f * 39)))] || .5, x = g.x - g.w / 2 + g.w * m, e = side < 0 ? 34 : 466; c.save(); c.shadowColor = dk; c.shadowBlur = 6 * SC; line(x, y, side < 0 ? 112 : 388, ty + 9, L, 1.6); c.restore(); circ(x, y, 4, L, dk, 2); txt(t, e, ty, 19, 'type', { al: side < 0 ? 'left' : 'right', st: [b, 6], fill: L, max: 150 }); };
  dim(.05, -1, 84, 'BASEBALL IQ'); if (PH.crop) { dim(.24, 1, 190, 'GAME FACE'); dim(.42, -1, 300, 'BIG HEART'); } else { const ft = g.x - g.w / 2 + g.w * (PH.mid[38] || .5) < 250 ? -1 : 1; dim(.31, 1, 190, 'BIG HEART'); dim(.6, -ft, 380, 'ENGINE'); dim(.965, ft, 490, 'QUICK FEET'); }
  line(40, 584, 460, 584, L, 1.4); [40, 460].forEach(x => line(x, 577, x, 591, L, 1.4)); txt('WINGSPAN: LONGER THAN IT LOOKS', 250, 606, 17, 'type', { st: [b, 5], fill: L }); c.lineWidth = 2.4; c.strokeStyle = L; c.strokeRect(16, 16, 468, 668); box(18, 616, 464, 66, dk); c.strokeRect(16, 616, 468, 68); line(330, 616, 330, 684, L, 1.6); txt(PL.l, 32, 668, 44, 'type', { al: 'left', max: 284, fill: L }); txt(PL.num ? 'DWG NO. ' + PL.num : 'DWG ' + T.ab, 344, 644, 19, 'type', { al: 'left', max: 130, fill: L }); txt('REV ' + PL.yr, 344, 670, 19, 'type', { al: 'left', fill: L });
  flecks(.3, L, .88); }, 0, 'matte');

/* 11: gold leaf pressed into thick matte black board */
D(62, 'closer', 'The Closer', 'case', () => {
  const K = mix(T.d, '#000000', .3), f_ = ramp(T.foil); art('foil', [[0, mix(K, '#000000', .4)], [.13, K], [.21, mix(T.d, T.m, .3)], [.32, f_[1]], [.46, f_[2]], [.6, f_[3]], [.76, f_[4]], [1, f_[5]]]);
  /* light sliding across the foil, and team color pooled behind the player */ on('screen', .55, () => fill(rad(250, 280, 250, [T.m, [.6, mix(T.m, '#000000', .55)], [1, '#000000']]))); on('color-dodge', .28, () => fill(lin(0, 60, 500, 560, [[0, '#000000'], [.26, '#3a3a3a'], [.36, '#a8a8a8'], [.46, '#3a3a3a'], [.7, '#000000'], [.86, '#6a6a6a'], [1, '#000000']])));
  close(250, 128, 566, 372, { out: [K, 2.6], glow: ['#000000', 22], anchor: .15 }); c.save(); clip([[60, 420], [440, 420], [440, 566], [60, 566]], () => fill(lin(0, 440, 0, 566, [al(K, 0), al(K, .96)]))); c.restore();
  const cv = [[0, 566], [500, 566], [500, 700], [0, 700]]; clip(cv, () => art('foil', [[0, mix(K, '#000000', .4)], [.13, K], [.21, mix(T.d, T.m, .3)], [.32, f_[1]], [.46, f_[2]], [.6, f_[3]], [.76, f_[4]], [1, f_[5]]])); ftxt(NM(), 250, 556, 27, 'cin', { max: 300, ls: 3 }, { d: 1 });
  foil(() => { line(150, 572, 350, 572, '#fff', 1.4); poly(starP(250, 572, 4, 7, 2.4), '#fff'); }, { d: .7 }); ftxt(PL.pos === 'COACH' ? 'THE SKIPPER' : PL.pos === 'FAN' ? 'THE BELIEVER' : 'THE CLOSER', 250, 612, 34, 'cin', { ls: 4, max: 236 }, { d: 1.3 }); ftxt([roman(PL.num), PL.yr].filter(Boolean).join('  \u00b7  '), 250, 640, 14, 'cin', { ls: 2, max: 104 }, { d: .7 }); }, 0, 'matte');

/* 12: spray paint on a painted brick wall */
D(71, 'tagged', 'Tagged', 'case', () => {
  art('brick', null, { z: 1.04 });
  const wall = c.canvas, keep = mk(W * SC, H * SC); keep.getContext('2d').drawImage(wall, 0, 0); const spray = (x, y, r, k, a = .85) => { circ(x, y, r, rad(x, y, r, [al(k, a), al(k, a * .8), al(k, a * .25), al(k, 0)])); c.fillStyle = al(k, .7); for (let i = 0; i < 420; i++) { const q = R() * TAU, d = r * (.5 + .85 * Math.pow(R(), .8)); c.beginPath(); c.arc(x + d * Math.cos(q), y + d * Math.sin(q), rr(.25, 1.25), 0, TAU); c.fill(); } };
  spray(140, 230, 190, T.s); spray(385, 290, 190, T.a); spray(240, 470, 190, T.m); at(250, 250, -.12, () => { txt(T.ab, 7, 118, 380, 'mark', { fill: al(T.d, .9), max: 470 }); txt(T.ab, 0, 110, 380, 'mark', { fill: '#dedbd4', st: [T.d, 16], max: 460 }); }); for (let i = 0; i < 20; i++) { const x = rr(30, 470), y = rr(260, 440), h = rr(40, 170), k = [T.s, T.a, '#dedbd4', T.d][i % 4], w = rr(1.6, 3.6); c.fillStyle = k; c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w * .35, y + h); c.arc(x, y + h, w * .85, Math.PI, 0, true); c.lineTo(x + w / 2, y); c.fill(); }
  put(keep, .5, 'multiply'); put(keep, .55, 'overlay'); on('screen', .08, () => fill('#ffffff')); vig(.75); close(250, 76, 706, 470, { out: [['#dedbd4', 7]], sh: [10, 12, '#000000', .45] }); foot('#0c0b0f', 520, .92); at(250, 648, -.05, () => { txt(PL.l, 3, 4, 100, 'mark', { fill: '#000', max: 420 }); txt(PL.l, 0, 0, 100, 'mark', { fill: T.a, max: 420 }); }); txt('KING OF THE HILL', 250, 688, 16, 'rock', { max: 300, fill: '#dedbd4' }); });

/* 13: a stamped steel or brass tag */
D(68, 'dogtag', 'Dog Tag', 'case', () => {
  const s = () => { c.beginPath(); c.roundRect(50, 60, 400, 630, 150); }, w = () => { c.beginPath(); c.roundRect(78, 152, 344, 366, 58); }; { const f_ = ramp(T.foil); clip(s, () => art('steel', [[0, f_[0]], [.22, f_[1]], [.42, f_[2]], [.56, f_[3]], [.72, f_[4]], [1, f_[5]]])); clip(s, () => { on('overlay', .55, () => fill(lin(60, 60, 440, 690, [[0, '#ffffff'], [.22, '#8a8a8a'], [.45, '#e8e8e8'], [.7, '#5a5a5a'], [1, '#b5b5b5']]))); [[9, 'rgba(255,255,255,.5)', -2.4], [9, 'rgba(0,0,0,.5)', 2.4]].forEach(([lw, k, d_]) => { c.save(); c.translate(-d_, -d_); s(); c.lineWidth = lw; c.strokeStyle = k; c.stroke(); c.restore(); }); }); } on('source-atop', .5, () => { for (let i = 0; i < 150; i++) { const x = rr(40, 460), y = rr(60, 690), l = rr(8, 80), a = rr(-.35, .35); line(x, y, x + l * Math.cos(a), y + l * Math.sin(a), al(i % 2 ? '#ffffff' : '#000000', rr(.06, .3)), rr(.3, .9)); } });
  w(); c.fillStyle = 'rgba(0,0,0,.6)'; c.save(); c.translate(0, -2); c.fill(); c.restore(); clip(w, () => { art('night', null, { z: .86, y: 0 }); on('color', .6, () => fill(T.s)); on('soft-light', .6, () => fill(rad(250, 300, 240, ['#ffffff', '#808080']))); close(250, 166, 520, 350, { sh: [6, 7, '#000000', .4] }); on('screen', .14, () => fill(lin(80, 150, 420, 520, [[0, '#ffffff'], [.35, 'rgba(255,255,255,0)'], [.62, 'rgba(255,255,255,0)'], [.63, 'rgba(255,255,255,.7)'], [.75, 'rgba(255,255,255,0)']]))); fill(lin(0, 150, 0, 190, ['rgba(0,0,0,.55)', 'rgba(0,0,0,0)'])); }); w(); c.lineWidth = 5; c.strokeStyle = lin(80, 150, 420, 520, ['rgba(0,0,0,.85)', 'rgba(0,0,0,.4)', 'rgba(255,255,255,.75)']); c.stroke();
  const e = (t, y, z, m) => { txt(t, 251, y + 1.6, z, 'cond', { fill: 'rgba(255,255,255,.7)', max: m, ls: 4 }); txt(t, 249.4, y - 1.2, z, 'cond', { fill: 'rgba(0,0,0,.75)', max: m, ls: 4 }); txt(t, 250, y, z, 'cond', { fill: mix(T.mt[4], '#000000', .8), max: m, ls: 4 }); }; e(NM(), 574, 46, 316); e([PL.num && 'NO. ' + PL.num, PL.pos].filter(Boolean).join('  ') || PL.yr, 615, 32, 260); e(T.full, 650, 24, 210);
  cut(s, [['rgba(0,0,0,.3)', 5]]); on('destination-out', 1, () => circ(250, 104, 17, '#000')); circ(250, 104, 19, null, lin(230, 85, 270, 123, ['rgba(0,0,0,.8)', 'rgba(255,255,255,.7)']), 3.4); on('source-atop', .16, () => { c.scale(1 / SC, 1 / SC); c.fillStyle = c.createPattern(noi(), 'repeat'); c.globalCompositeOperation = 'source-atop'; c.fillRect(0, 0, W * SC, H * SC); });
  for (let i = 0; i < 26; i++) { const t = i / 25, x = 250 + (t < .5 ? -1 : 1) * Math.abs(.5 - t) * 2 * 236, y = 100 - Math.abs(.5 - t) * 2 * 92; if (i) { line(x, y, x - 9, y + (t < .5 ? -3.6 : 3.6), '#4d5058', 2); } circ(x, y, 7.6, rad(x - 2.4, y - 2.6, 10, ['#ffffff', '#c3c7cd', '#6d727a', '#1c1e22'])); circ(x, y + 3.2, 3, 'rgba(255,255,255,.14)'); } }, 1);

/* not in packs or the set: a coach hands it out for something he saw (assets/season-pass.js) */
D(101, 'award', 'Coach\u2019s Award', 'earned', () => {
  art('night', null, { z: 1.15, y: 30 }); on('color', .7, () => fill(T.s)); on('soft-light', .8, () => fill(rad(250, 260, 330, ['#ffffff', '#9a9a9a', '#808080']))); foil(() => { for (const q of [-1, 1]) for (let i = 0; i < 13; i++) { const a = Math.PI / 2 + q * (.3 + i * .2); for (const u of [0, 1]) at(250 + (206 + u * 20) * Math.cos(a), 272 + (206 + u * 20) * Math.sin(a), a + q * (Math.PI / 2 + (u ? .75 : .3)), () => { c.beginPath(); c.moveTo(-24, 0); c.quadraticCurveTo(0, -11, 26, 0); c.quadraticCurveTo(0, 11, -24, 0); c.fillStyle = '#fff'; c.fill(); on('destination-out', .8, () => line(-20, 0, 20, 0, '#000', 1)); }); } }, { d: 1.8, f: 2 });
  close(250, 84, 520, 390, { sh: [6, 8, '#000000', .4] }); foot('#08060c', 380, 1); const B = [[0, 508], [500, 482], [500, 582], [0, 608]]; clip(B, () => { fill(lin(0, 482, 500, 608, [T.m, T.s, T.m])); paper(.4); }); foil(() => { poly([[0, 500], [500, 474], [500, 480], [0, 506]], '#fff'); poly([[0, 608], [500, 582], [500, 588], [0, 614]], '#fff'); frame(7, '#fff', 6, 3); }, { d: 1.2 });
  ftxt(PL.why || 'HUSTLE', 250, 568, 70, 'anton', { max: 440, rot: -.052, ls: 2 }, { d: 1.8 }); txt(NM(), 250, 648, 40, 'cond', { fill: '#fff', max: 410, ls: 4 }); txt([PL.on, T.full].filter(Boolean).join('  \u00b7  '), 250, 676, 19, 'cond', { fill: T.a2, max: 410, ls: 2 }); rbox(140, 13, 220, 40, 0, '#08060c'); foil(() => { rbox(140, 13, 220, 40, 0, null, '#fff', 2); txt('COACH\u2019S AWARD', 250, 42, 24, 'cond', { fill: '#fff', ls: 4, max: 200 }); }, { d: .9 }); });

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
  t.foil = o.bd || t.mt === GOLD ? 'gold' : 'silver'; t.on = hsl(t.a)[2] > .62 ? t.d : '#ffffff'; t.k = (o.bd ? 'bd' : '') + t.m + t.a; t.full = full; t.ab = ab; t.logo = o.logo || null; return t;
}
/* measure a cut-out once: its shape, whether the photo cut the person off, and the outline down each side */
const MEAS = new Map();
const GR = new Map(), B6 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/* bg: 20 x 28 colors as text, three letters each (0 to 63 for red, green, blue) */
function unbg(t) { if (!/^[\w-]{1680}$/.test(t || '')) return null; const k = mk(20, 28), x = k.getContext('2d'), d = x.createImageData(20, 28); for (let i = 0; i < 560; i++) { for (let j = 0; j < 3; j++) d.data[i * 4 + j] = B6.indexOf(t[i * 3 + j]) * 255 / 63; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); return k; }
function photo(key, im, bg) {
  let g = GR.get(key); if (!g) { g = grade(im); if (GR.size > 14) GR.delete(GR.keys().next().value); GR.set(key, g); } im = g;
  let m = MEAS.get(key); if (m) { m.im = im; m.bg = m.bg || unbg(bg); return m; }
  const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = mk(80, 160), x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 80, 160); const d = x.getImageData(0, 0, 80, 160).data, row = j => { let a = -1, b = -1, n = 0; for (let i = 0; i < 80; i++) if (d[(j * 80 + i) * 4 + 3] > 110) { if (a < 0) a = i; b = i; n++; } return [a, b, n]; };
  let foot_ = 0; for (let j = 157; j < 160; j++) foot_ = Math.max(foot_, row(j)[2]); const edges = []; for (let i = 0; i < 40; i++) { const r = row(Math.min(159, i * 4 + 2)); edges.push(r[0] < 0 ? null : [r[0] / 80, (r[1] + 1) / 80]); }
  /* the middle of the widest solid part in each row, so a label can sit on the body and not in a gap */
  const mid = edges.map((e, i) => { const j = Math.min(159, i * 4 + 2); let s0 = -1, bw = 0, bm = .5; for (let x = 0; x <= 80; x++) { const on_ = x < 80 && d[(j * 80 + x) * 4 + 3] > 110; if (on_ && s0 < 0) s0 = x; if (!on_ && s0 >= 0) { if (x - s0 > bw) { bw = x - s0; bm = (x + s0) / 160; } s0 = -1; } } return bm; });
  m = { key, im, bg: unbg(bg), asp: w / h, crop: foot_ > 14, edges, mid, adj: { x: 0, y: 0, z: 1 } }; if (MEAS.size > 300) MEAS.clear(); MEAS.set(key, m); return m;
}
/* info: {n (full name), num, pos, yr, x, y, z} */
function render(id, ph, info, tm, sc = 1) {
  const d = DESIGNS.find(q => q.key === id || q.id === id); if (!d) return null; const n = String(info.n || 'Player').trim().toUpperCase().replace(/\s+/g, ' '), w = n.split(' '), li = w.length > 1 && w[w.length - 1].replace(/\W/g, '').length > 1;   /* "Sam R." goes by Sam */
  PL = { full: n, l: li ? w[w.length - 1] : w[0], f: li ? w.slice(0, -1).join(' ') : '', num: String(info.num || ''), pos: String(info.pos || '').toUpperCase().slice(0, 6), yr: String(info.yr || ''), q: String(info.q || '').slice(0, 40), why: String(info.why || '').toUpperCase().slice(0, 24), on: String(info.on || '').slice(0, 20) }; if (/^(JR|SR|II|III|IV)\.?$/.test(PL.l) && w.length > 2) { PL.l = w.slice(-2).join(' '); PL.f = w.slice(0, -2).join(' '); }
  T = tm; PH = ph; PH.adj = { x: +info.x || 0, y: +info.y || 0, z: +info.z || 1 }; const k = mk(W * sc, H * sc); SC = sc; c = k.getContext('2d'); c.scale(sc, sc); seed(d.id); c.save(); d.draw(); c.restore(); if (!d.die) finish(d.fin); else { c.save(); c.globalCompositeOperation = 'source-atop'; c.restore(); }
  if (!d.die) { c.setTransform(sc, 0, 0, sc, 0, 0); c.globalCompositeOperation = 'destination-in'; c.globalAlpha = 1; c.beginPath(); c.roundRect(0, 0, W, H, 5); c.fillStyle = '#000'; c.fill(); }
  return k;
}

/* the back of every card, and the foil pack they come in */
function back_() {
  fill(T.d); rbox(14, 14, 472, 672, 14, lin(0, 0, 500, 700, [T.m, T.d, T.m])); for (let i = -10; i < 24; i++) poly([[i * 44, 14], [i * 44 + 14, 14], [i * 44 - 280, 686], [i * 44 - 294, 686]], al(T.s, .22)); rays(250, 350, 28, al(T.a, .07)); paper(.45);
  circ(250, 350, 158, T.d, null); circ(250, 350, 158, null, mtl(90, 190, 410, 510), 8); circ(250, 350, 142, null, al(T.a, .5), 2); mark(250, 350, 210); c.save(); c.translate(250, 0); [96, 604].forEach((y, i) => { txt(i ? 'TEAM CARDS ' + PL.yr : T.full, 0, y + 14, i ? 30 : 46, 'anton', { fill: tg(46, [T.a2, T.a]), max: 380, ls: 4 }); }); c.restore();
  foil(() => { frame(5, '#fff', 14, 6); frame(1.6, '#fff', 28, 4); circ(250, 350, 158, null, '#fff', 7); [[52, 52], [448, 52], [52, 648], [448, 648]].forEach(([x, y]) => poly(starP(x, y, 5, 13, 5.5), '#fff')); }, { d: 1.4 }); finish('matte'); }
function pack_() {
  const L = 26, B = 674; c.save(); c.beginPath(); c.moveTo(0, 0); for (let x = 0; x <= 500; x += 20) c.lineTo(x + 10, x % 40 ? 0 : 9), c.lineTo(Math.min(500, x + 20), x % 40 ? 9 : 0); c.lineTo(500, 700); for (let x = 500; x >= 0; x -= 20) c.lineTo(x - 10, x % 40 ? 700 : 691), c.lineTo(Math.max(0, x - 20), x % 40 ? 691 : 700); c.closePath(); c.clip();
  fill(lin(0, 0, 500, 700, [mix(T.s, '#ffffff', .18), T.m, T.d, T.m, T.s])); for (let i = 0; i < 16; i++) { const x = rr(-60, 500), w = rr(30, 120), t = rr(-160, 160); poly([[x, 0], [x + w, 0], [x + w + t, 700], [x + t, 700]], al(i % 3 ? '#ffffff' : T.a, rr(.03, .1))); } rays(250, 330, 26, al(T.a2, .1));
  circ(250, 330, 186, rad(250, 330, 186, [al(T.a, .55), al(T.a, .12), al(T.a, 0)])); mark(250, 330, 262);
  c.save(); c.translate(0, 0); at(250, 548, -.045, () => { poly([[-262, -52], [262, -52], [262, 40], [-262, 40]], T.d); line(-262, -52, 262, -52, T.a, 4); line(-262, 40, 262, 40, T.a, 4); txt(T.full, 0, 22, 76, 'anton', { fill: tg(76, ['#ffffff', T.a2, T.a]), max: 440, ls: 3 }); }); c.restore();
  txt(PL.l1 || PL.yr + ' TEAM CARDS', 250, 130, 40, 'anton', { fill: '#fff', max: 420, ls: 4, sh: [2, 3, al(T.d, .8)] }); txt(PL.l2 || '4 CARDS IN EVERY PACK', 250, 632, 22, 'cond', { fill: '#fff', ls: 4 });
  [[0, 62], [B - 36, 62]].forEach(([y, h], k) => { const y0 = k ? 638 : 0; box(0, y0, W, h, lin(0, y0, 0, y0 + h, k ? [T.mt[2], T.mt[1], T.mt[4]] : [T.mt[4], T.mt[1], T.mt[2]])); for (let x = 0; x < 500; x += 9) box(x, y0, 3.4, h, 'rgba(0,0,0,.16)'); box(0, k ? y0 : y0 + h - 3, W, 3, 'rgba(0,0,0,.35)'); });
  fill(lin(0, 0, 500, 0, [[0, 'rgba(0,0,0,.35)'], [.06, 'rgba(255,255,255,.22)'], [.14, 'rgba(255,255,255,0)'], [.8, 'rgba(0,0,0,0)'], [.94, 'rgba(255,255,255,.14)'], [1, 'rgba(0,0,0,.4)']]));
  /* crinkles in the film: ridges lit from the top left */ const rg = (x, y) => { const q = fbm(x / 120 + y / 400, y / 150, 4); return Math.pow(1 - Math.abs(q * 2 - .95), 7); }; on('screen', .34, () => tex('cr1', ['#000000', '#ffffff'], (x, y) => rg(x, y) * .75)); on('multiply', .5, () => tex('cr2', ['#ffffff', '#000000'], (x, y) => rg(x - 5, y - 6) * .75)); holo('line', PL.holo || .07); grain(.12); c.restore(); }
/* the other packs: the same wrapper in its own colors, all made from the team's. extra('pack:hit') and so on. */
const PACKS = { starter: { l1: 'STARTER PACK', l2: '2 CARDS IN EVERY PACK', t: t => ({ s: mix(t.m, '#8a90a0', .45), m: mix(t.m, '#3a3d48', .6), d: '#14151b', a: '#c9d0dc', a2: '#f2f5fa', mt: SILVER }) }, mate: { l1: 'PICK A PLAYER', l2: '3 CARDS OF ONE TEAMMATE', t: t => ({ s: mix(t.a, '#000000', .22), m: mix(t.a, '#000000', .52), d: mix(t.a, '#000000', .8) }) }, color: { l1: 'COLOR PACK', l2: '3 NUMBERED CARDS', holo: .5, t: t => ({ s: '#1d8f9c', m: t.m, d: t.d }) }, hit: { l1: 'CASE HIT PACK', l2: '1 CASE HIT FOR SURE', t: t => ({ s: '#33343c', m: '#15161b', d: '#07070a' }) } };
function extra(what, tm, yr, sc = 1) { const pk = PACKS[what.split(':')[1]]; what = what.split(':')[0]; T = pk ? Object.assign({}, tm, pk.t(tm), { k: tm.k + pk.l1 }) : tm; PL = { yr: String(yr || ''), l1: pk && pk.l1, l2: pk && pk.l2, holo: pk && pk.holo }; const k = mk(W * sc, H * sc); SC = sc; c = k.getContext('2d'); c.scale(sc, sc); seed(what === 'pack' ? 77 : 78); c.save(); (what === 'pack' ? pack_ : back_)(); c.restore(); if (what !== 'pack') { c.setTransform(sc, 0, 0, sc, 0, 0); c.globalCompositeOperation = 'destination-in'; c.globalAlpha = 1; c.beginPath(); c.roundRect(0, 0, W, H, 5); c.fillStyle = '#000'; c.fill(); } return k; }
let rdy = null;
function ready() { return rdy || (rdy = Promise.all([loadArt()].concat(Object.keys(FONTS).map(k => { const f = new FontFace(FONTS[k], 'url(' + BASE + 'fonts/cards/' + FFILE[k] + '.woff2)'); return f.load().then(x => { document.fonts.add(x); }, () => { rdy = null; }); })))); }
window.CardArt = { list: DESIGNS.filter(d => d.kind !== 'earned').map(d => ({ id: d.id, key: d.key, name: d.name, kind: d.kind, die: d.die })), ready, team, photo, render, extra };
})();

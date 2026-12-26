/* Golden Game of the Day: one Arcade game pays double XP each day.
   The game comes from the date, so it's the same one on every phone with nothing to sync.
   Every game gets a turn before any game repeats. Load after arcade/data.js. */
(function () {
  var A = window.ARC || {};
  var FX = { pickle: 'Pickle!', derby: 'Home Run Derby', bases: 'Run the Bases', glove: 'Gold Glove', ace: 'Ace', corn: 'Can of Corn' };
  var keys = Object.keys(FX);
  (A.GGROUPS || []).forEach(function (g) { g[2].forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); });
  function dayNum(d) { d = d || new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }
  /* a steady shuffle of the games for one cycle (mulberry32 seeded by the cycle number) */
  function order(cyc) {
    var s = (cyc * 2654435761) >>> 0, a = keys.slice();
    function rnd() { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  function keyFor(n) {
    var N = keys.length, cyc = Math.floor(n / N), o = order(cyc);
    if (cyc > 0) { var prev = order(cyc - 1); if (prev[N - 1] === o[0]) { o[0] = o[1]; o[1] = prev[N - 1]; } }   /* never the same game two days running */
    return o[n % N];
  }
  function info(k) {
    var g = (A.GAMES || []).find(function (x) { return x[0] === k; });
    return { key: k, name: FX[k] || (g ? g[2] : k), blurb: g ? g[3] : '', href: (FX[k] ? 'fx.html?g=' : 'game.html?g=') + k, icon: k };
  }
  var today = keyFor(dayNum());
  window.Golden = {
    key: today, mult: 2, today: info(today),
    /* the fielder side of Pickle! counts as Pickle! */
    is: function (k) { return k === today || (k === 'rundown' && today === 'pickle'); },
    xp: function (k, xp) { return this.is(k) ? Math.round(xp * this.mult) : xp; },
    tomorrow: function () { return info(keyFor(dayNum() + 1)); },
    keyFor: keyFor, dayNum: dayNum, keys: keys
  };
})();

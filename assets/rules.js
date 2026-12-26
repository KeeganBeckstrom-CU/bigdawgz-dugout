/* Two team rules on the pages outside the team app (Bullpen, Arcade, Clubhouse, Museum, Film Room):
   1. The coach's throwing lock: players don't see Throwing drills or the Cleary Throwing Program unless the coach
      unlocked them. Drills the coach assigned still open. (The app already did this; these pages did not.)
   2. A parent's screen-time limit and bedtime, with the same numbers and wording as the team app.
      Time on these pages now counts too.
   Load after profile.js and drills/data.js, before drills.js. Reads the team save; changes nothing else. */
(function () {
  var TEAM = 'dugout12u-v3';
  function read() { try { return JSON.parse(localStorage.getItem(TEAM) || 'null'); } catch (e) { return null; } }
  var Pf = window.Profile, T = (Pf && Pf.team) || read(), who = T && T.who;
  if (!T || !who || who === 'coach' || who === 'parent') return;
  var me = (Pf && Pf.linked && Pf.data) || (T.players || []).filter(function (p) { return p.id === who; })[0];
  if (!me) return;

  /* ---- 1. throwing lock ---- */
  var X = window.DRL;
  if (X && !T.throwOpen) {
    var sent = {}; (me.hw || []).forEach(function (h) { sent[h.id] = 1; });
    var gone = {};
    X.D = X.D.filter(function (d) { if (d.c === 'throw' && !sent[d.id]) { gone[d.id] = 1; return false; } return true; });
    var keep = function (id) { return !gone[id]; };
    X.PATHS = X.PATHS.map(function (a) { var b = a.slice(); b[3] = a[3].filter(keep); return b; }).filter(function (a) { return a[0] !== 'throw' && a[3].length; });
    X.GOALS = X.GOALS.map(function (a) { var b = a.slice(); b[3] = a[3].filter(keep); return b; }).filter(function (a) { return a[3].length; });
    document.documentElement.classList.add('throw-locked');
    var st = document.createElement('style');
    st.textContent = '.throw-locked a[href="#program"],.throw-locked .spot[data-a="spot:throw"]{display:none!important}';
    document.head.appendChild(st);
    var noProg = function () { if (location.hash === '#program' || location.hash === '#path/throw') location.replace('#'); };
    noProg(); window.addEventListener('hashchange', noProg);
  }

  /* ---- 2. screen time ---- */
  var peek = false; try { peek = !!sessionStorage.getItem('bp-peek-doc'); } catch (e) {}
  if (peek) return;                                        /* a coach looking through a player's eyes */
  var path = location.pathname, fun = /\/(play|clubhouse)\//.test(path) && !/film\.html$/.test(path), game = /\/play\/(game|fx)\.html$/.test(path);
  function day() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function set() { return Object.assign({ lim: 0, mode: 'fun', bed: '' }, me.scrl || {}); }
  function left() { var s = set(), t = day(); if (!s.lim) return Infinity; var b = me.scrb && me.scrb.d === t ? me.scrb.min : 0; return (s.lim + b) * 60 - (((s.mode === 'fun' ? me.scrf : me.scr) || {})[t] || 0); }
  function bed() { var s = set(); if (!s.bed) return false; var n = new Date(), m = n.getHours() * 60 + n.getMinutes(), a = s.bed.split(':'); return m >= a[0] * 60 + +a[1] || m < 300; }
  function blocked() { return (left() <= 0 || bed()) && (set().mode === 'all' || fun); }
  function lock() {
    if (document.getElementById('zlimit')) return;
    var all = set().mode === 'all', b = bed(), root = path.replace(/(bullpen|play|clubhouse|museum)\/.*$/, '');
    var d = document.createElement('div'); d.id = 'zlimit'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-label', 'Time is up');
    d.innerHTML = '<div><span>' + (b ? '🌙' : '⏰') + '</span><h2>' + (b ? "It's past bedtime." : all ? "That's your app time for today." : 'Game time is done for today.') + '</h2><p>' +
      (all ? 'See you tomorrow. Rest up.' : 'Homework and drills are still open. Go get better!') + '</p>' +
      (all ? '' : '<a href="' + root + 'app/#go=home">Homework</a><a href="' + root + 'bullpen/">Drills</a>') +
      '<small>' + (b ? 'Your parent set app bedtime.' : 'Your parent set a daily limit. Ask them if you need more time.') + '</small></div>';
    var st = document.createElement('style');
    st.textContent = '#zlimit{position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:24px 24px 110px;background:rgba(20,10,30,.93);color:#fff;text-align:center;font:500 16px/1.45 Archivo,system-ui,sans-serif}#zlimit div{max-width:320px;display:grid;gap:12px}#zlimit span{font-size:54px}#zlimit h2{margin:0;font-size:26px}#zlimit p{margin:0}#zlimit a{display:block;padding:14px;border-radius:16px;background:#ffd35a;color:#3a1d06;font-weight:700;text-decoration:none}#zlimit small{opacity:.8;font-size:13.5px}';
    document.head.appendChild(st); document.body.appendChild(d);
  }
  function choosing() { return !game || !!document.querySelector('[data-a^="lv:"]'); }   /* never cut a game off in the middle */
  function look() { if (blocked() && choosing()) lock(); }
  if (document.body) look(); document.addEventListener('DOMContentLoaded', look); window.addEventListener('load', look);
  document.addEventListener('click', function () { setTimeout(look, 60); });
  var n = 0;
  function write() {
    if (Pf && Pf.linked) { Pf.save(); return; }
    var N = read(); if (!N) return; var p = (N.players || []).filter(function (x) { return x.id === who; })[0]; if (!p) return;
    p.scr = me.scr; p.scrf = me.scrf; try { localStorage.setItem(TEAM, JSON.stringify(N)); } catch (e) {}
  }
  setInterval(function () {
    if (document.hidden || document.getElementById('zlimit')) return;
    var t = day(); me.scr = me.scr || {}; me.scr[t] = (me.scr[t] || 0) + 15;
    if (fun) { me.scrf = me.scrf || {}; me.scrf[t] = (me.scrf[t] || 0) + 15; }
    if (++n % 2 === 0) write(); look();
  }, 15000);
  window.addEventListener('pagehide', function () { if (n % 2) write(); });
  window.zLimit = { blocked: blocked, left: left };
})();

/* Player view across the whole app (Nov 30, 2026).
   When a coach opens Player view in the team app, the app keeps a copy of that player's data for this visit
   (sessionStorage 'bp-peek-doc'). Every page (park, Bullpen, Clubhouse, Museum, Arcade…) loads this file first:
   while Player view is on, the pages read that copy instead of the coach's, so they show exactly what the
   player sees. Anything tapped stays in this visit only — nothing is saved to the player or the coach.
   A small gold bar on every page leads back to Coach's View. Load this before every other script. */
(function () {
  var SS = window.sessionStorage, LS = window.localStorage;
  var doc = null; try { doc = SS.getItem('bp-peek-doc'); } catch (e) {}
  var root = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/assets\/peek\.js(\?.*)?$/, '') : '../'; })();
  window.zPeekExit = function (to) {
    try { SS.removeItem('bp-peek'); SS.removeItem('bp-peek-doc'); Object.keys(SS).forEach(function (k) { if (/^bp-peek:/.test(k)) SS.removeItem(k); }); } catch (e) {}
    location.href = root + 'app/#' + (to || 'coach&go=team');
  };
  if (!doc) return;
  var TEAM = 'dugout12u-v3', BASE = 'dz-base', MOVE = { 'bp-moments-v2': 1, 'bp-moments-owner': 1, 'bp-profile': 1 };
  var P = Storage.prototype, g = P.getItem, s = P.setItem, r = P.removeItem;
  function key(k) { return k === TEAM || k === BASE ? 'bp-peek-doc' : MOVE[k] ? 'bp-peek:' + k : null; }
  P.getItem = function (k) { var m = this === LS && key(k); return m ? g.call(SS, m) : g.call(this, k); };
  P.setItem = function (k, v) { var m = this === LS && key(k); return m ? s.call(SS, m, v) : s.call(this, k, v); };
  P.removeItem = function (k) { var m = this === LS && key(k); return m ? (m === 'bp-peek-doc' ? undefined : r.call(SS, m)) : r.call(this, k); };

  var who = '', kind = 'player';
  try { var T = JSON.parse(doc); kind = T.who === 'parent' ? 'parent' : 'player'; var p = (T.players || []).filter(function (x) { return x.id === T.who; })[0]; who = kind === 'parent' ? 'a parent' : p ? p.n : 'a player'; } catch (e) {}
  function bar() {
    if (document.getElementById('zpeek')) return;
    var b = document.createElement('div'); b.id = 'zpeek'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>👀 ' + (kind === 'parent' ? 'Parent' : 'Player') + ' view: ' + String(who).replace(/[&<>"]/g, '') + '</span><button type="button">Back to Coach</button>';
    b.querySelector('button').addEventListener('click', function () { window.zPeekExit(); });
    document.body.appendChild(b);
    var st = document.createElement('style');
    st.textContent = '#zpeek{position:fixed;z-index:2147483000;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 118px);transform:translateX(-50%);display:flex;align-items:center;gap:8px;max-width:calc(100% - 16px);padding:5px 5px 5px 12px;border-radius:999px;background:#ffd35a;color:#3a1d06;font:600 13px Fredoka,system-ui,sans-serif;box-shadow:0 3px 0 #9a5a10,0 6px 14px rgba(0,0,0,.35);white-space:nowrap}' +
      '#zpeek span{overflow:hidden;text-overflow:ellipsis}#zpeek button{flex:none;border:0;border-radius:999px;padding:6px 12px;background:#3a1d06;color:#ffe27a;font:700 13px Fredoka,system-ui,sans-serif;cursor:pointer}';
    document.head.appendChild(st);
  }
  if (document.body) bar(); else document.addEventListener('DOMContentLoaded', bar);
})();

/* Parent view preview for Keegan (Dec 7, 2026): when the head coach opens Parent view from Coach's View,
   a bar at the top lets him pick which player's parent to see the app as. Only his account gets it
   (other coaches keep the plain preview of the first player). Nothing is saved: it's the same preview. */
(function () {
  if (typeof render !== 'function') return;
  function keegan() {
    try { if (typeof NET === 'undefined' || !NET) return true; return /^keegan\b/i.test((ME && ME.name) || ''); } catch (e) { return false; }
  }
  function on() { try { return S && S.peek && S.who === 'parent' && keegan(); } catch (e) { return false; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var css = document.createElement('style');
  css.textContent = '.zpp{display:flex;align-items:center;gap:8px;margin:10px 16px 0;padding:8px 10px 8px 14px;border-radius:16px;background:#ffd35a;color:#3a1d06;font:600 14px Fredoka,system-ui,sans-serif;box-shadow:0 3px 0 #9a5a10}' +
    '.zpp label{flex:none}.zpp select{flex:1;min-width:0;min-height:40px;padding:6px 10px;border:0;border-radius:12px;font:700 15px Fredoka,system-ui,sans-serif;color:#3a1d06;background:#fff4dc}';
  document.head.appendChild(css);
  window.zPPick = function (id) {
    try {
      if (!S.players.some(function (p) { return p.id === id; })) return;
      S.kids = [id]; window._kid = id; render(); scrollTo(0, 0);
    } catch (e) {}
  };
  var _r = render;
  render = function () {
    _r.apply(this, arguments);
    if (!on()) return;
    try {
      var app = document.getElementById('app'); if (!app || app.querySelector('.zpp')) return;
      var L = S.players.filter(function (p) { return !p.tmp; }); if (L.length < 2) return;
      var cur = (S.kids || [])[0];
      var bar = '<div class="zpp" role="group" aria-label="Preview as a parent"><label for="zppsel">👀 Parent of</label><select id="zppsel" onchange="zPPick(this.value)">' +
        L.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === cur ? ' selected' : '') + '>' + esc(p.n) + (p.num ? ' #' + p.num : '') + '</option>'; }).join('') + '</select></div>';
      var top = app.querySelector('header.top');
      if (top) top.insertAdjacentHTML('afterend', bar); else app.insertAdjacentHTML('afterbegin', bar);
    } catch (e) {}
  };
})();

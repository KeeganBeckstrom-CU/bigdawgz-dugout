/* A way in to Ask the rulebook: on a coach's Today and More, and on a parent's More. Everyone can also find it in search.
   Loaded after simple.js. If anything here fails the app carries on. */
(function () {
  if (typeof render !== 'function' || !document.documentElement.classList.contains('simple')) return;
  var me = document.currentScript && document.currentScript.src || '', BASE = me.replace(/assets\/rules-link\.js.*$/, '');
  function row() { return '<a class="sm-row" data-rules="1" href="' + BASE + 'rules/"><img src="' + BASE + 'assets/img/scoreboard.png" alt=""><span><b>Ask the rulebook</b><small>Answers with the page in the real book</small></span></a>'; }
  function add() {
    var who = S.who, v = view, m = document.querySelector('#app main'); if (!m || S.peek || m.querySelector('[data-rules]')) return;
    if (who === 'coach' && v === 'ztoday') { var n = [].filter.call(m.querySelectorAll('h2.sm-sec'), function (h) { return h.textContent === 'Next up'; })[0], r = n && n.nextElementSibling; if (r) r.insertAdjacentHTML('afterend', '<div class="sm-list" style="margin-top:8px">' + row() + '</div>'); }
    else if ((who === 'coach' || who === 'parent') && v === 'zmore') { var h = m.querySelector('.sm-title'); if (h) h.insertAdjacentHTML('afterend', '<h2 class="sm-sec">At a game</h2><div class="sm-list">' + row() + '</div>'); }
  }
  var _r = render; render = function () { _r.apply(this, arguments); try { add(); } catch (e) {} };
  try { add(); } catch (e) {}
})();

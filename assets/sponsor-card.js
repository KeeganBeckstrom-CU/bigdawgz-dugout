/* Sponsor card for parents (Dec 7, 2026): a "Sponsor the BigDawgz" button that opens sponsor/,
   the 2027 sponsorship levels page parents can read and share with businesses.
   Shows at the top of Payments and at the bottom of My Player for parents (and the coach's parent view),
   and at the top of Coach's View → Money for coaches. */
(function () {
  if (typeof render !== 'function' || typeof S === 'undefined') return;
  var I = '../assets/img/';
  var css = document.createElement('style');
  css.textContent = '.zsp{display:flex;align-items:center;gap:12px;margin:10px 0 14px;padding:12px 14px;border-radius:16px;text-decoration:none;background:linear-gradient(180deg,rgba(255,214,90,.22),rgba(40,20,8,.3));box-shadow:inset 0 0 0 2px #e9b949;color:#fff4dc}' +
    '.zsp img{width:46px;height:46px;object-fit:contain;flex:none}.zsp b{display:block;font:700 17px Fredoka,sans-serif;color:#ffe27a}' +
    '.zsp small{display:block;font:500 13.5px Fredoka,sans-serif;color:#f3e2c0}.zsp .arr{margin-left:auto;font-size:22px}';
  document.head.appendChild(css);
  function card(coach) {
    return '<a class="zsp" href="../sponsor/"><img src="' + I + 'trophy.png" alt=""><span><b>Sponsor the BigDawgz</b>' +
      '<small>' + (coach ? 'The sponsor page parents see: levels from $100 to $1,000 for Cooperstown. Open it to share with a business.' : 'Levels from $100 to $1,000 for the Cooperstown trip. Share it with a business you know.') +
      '</small></span><span class="arr">›</span></a>';
  }
  function parent() { try { return isParent(); } catch (e) { return false; } }
  try {
    if (typeof moneyHTML === 'function') {
      var _m = moneyHTML;
      moneyHTML = function () {
        var h = _m.apply(this, arguments);
        if (!parent() || typeof h !== 'string' || h.indexOf('zsp') >= 0) return h;
        var i = h.indexOf('<main>');
        return i >= 0 ? h.slice(0, i + 6) + card() + h.slice(i + 6) : h;
      };
    }
    if (typeof famHTML === 'function') {
      var _f = famHTML;
      famHTML = function () {
        var h = _f.apply(this, arguments);
        if (!parent() || typeof h !== 'string' || h.indexOf('zsp') >= 0) return h;
        var i = h.lastIndexOf('</main>');
        return i >= 0 ? h.slice(0, i) + card() + h.slice(i) : h;
      };
    }
    if (typeof moneyPanel === 'function') {
      var _mp = moneyPanel;
      moneyPanel = function () {
        var h = _mp.apply(this, arguments), c = false;
        try { c = isCoach() && !S.peek; } catch (e) {}
        return c && typeof h === 'string' && h.indexOf('zsp') < 0 ? card(true) + h : h;
      };
    }
  } catch (e) {}
})();

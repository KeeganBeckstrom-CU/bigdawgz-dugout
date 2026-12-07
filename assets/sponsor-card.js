/* Sponsor card for parents (Dec 7, 2026): a "Sponsor the BigDawgz" button that opens sponsor/,
   the 2027 sponsorship levels page parents can read and share with businesses.
   Shows at the top of Payments and at the bottom of My Player for parents (and the coach's parent view),
   and as its own Sponsors tab in Coach's View (window.zSponHTML, used by assets/app-screens.js). */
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
      '</small></span><span class="arr">›</span></a>' + ask(coach);
  }
  function ask(coach) {
    return '<a class="zsp" href="../sponsor/ask/"><img src="' + I + 'chest-open.png" alt=""><span><b>Businesses to ask</b>' +
      '<small>' + (coach ? '73 local businesses with phone, email, hours, address and a suggested level. Parents see this list too.' : '73 local businesses with phone, email, hours and directions. Find one you know and send them our page.') +
      '</small></span><span class="arr">›</span></a>';
  }
  function parent() { try { return isParent(); } catch (e) { return false; } }
  try {
    if (typeof moneyHTML === 'function') {
      var _m = moneyHTML;
      moneyHTML = function () {
        var h = _m.apply(this, arguments);
        if (!parent() || typeof h !== 'string' || h.indexOf('class="zsp"') >= 0) return h;
        var i = h.indexOf('<main>');
        return i >= 0 ? h.slice(0, i + 6) + card() + h.slice(i + 6) : h;
      };
    }
    if (typeof famHTML === 'function') {
      var _f = famHTML;
      famHTML = function () {
        var h = _f.apply(this, arguments);
        if (!parent() || typeof h !== 'string' || h.indexOf('class="zsp"') >= 0) return h;
        var i = h.lastIndexOf('</main>');
        return i >= 0 ? h.slice(0, i) + card() + h.slice(i) : h;
      };
    }
  } catch (e) {}

  /* ---------- Coach's View → Sponsors ---------- */
  var TIERS = [['trophy', 'Home Run', '$1,000', 'Large banner logo, featured TOCA TV slide, top of the website, 3 Instagram posts, "presented by" on highlight videos'],
    ['bats', 'Triple', '$500', 'Small banner logo, website logo and link, TOCA TV rotation, 2 Instagram shoutouts'],
    ['glove', 'Double', '$250', 'Small banner logo, TOCA TV rotation, 1 Instagram shoutout'],
    ['ball', 'Single', '$100', 'Name on the website, TOCA TV rotation, Instagram thank-you post'],
    ['chest-open', 'Grand Slam', 'Custom', 'A package built around the business']];
  css.textContent += '.zspt{display:flex;align-items:center;gap:10px;padding:10px 12px;margin:0 0 8px;border-radius:14px;background:rgba(40,20,8,.22)}' +
    '.zspt img{width:34px;height:34px;object-fit:contain;flex:none}.zspt b{font:700 16px Fredoka,sans-serif}.zspt small{display:block;font:500 13px Fredoka,sans-serif;opacity:.85}' +
    '.zspt em{margin-left:auto;font:700 17px Fredoka,sans-serif;font-style:normal;color:#ffe27a;white-space:nowrap}' +
    '.zspb{display:block;width:100%;min-height:50px;margin:4px 0 10px;border:0;border-radius:14px;font:700 16px Fredoka,sans-serif;background:#ffe27a;color:#4a2a14;cursor:pointer}' +
    '.zsph{font:700 18px Fredoka,sans-serif;margin:14px 2px 8px}.zspn{font:500 13.5px Fredoka,sans-serif;opacity:.85;margin:6px 2px 12px}';
  function link() { return new URL('../sponsor/', location.href).href; }
  window.zSponShare = function () {
    var u = link(), t = function (m) { try { toast(m); } catch (e) {} };
    if (navigator.share) { navigator.share({ title: 'Sponsor the BigDawgz', text: 'Help send the BigDawgz 12U to Cooperstown in 2027. Sponsor levels from $100 to $1,000.', url: u }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { t('Sponsor link copied'); }, function () { t(u); }); else t(u);
  };
  /* ---------- Official Sponsors: a team-wide list (S.spons) the coach keeps; it rides in the team save so parents see it ---------- */
  var LEVELS = ['Home Run', 'Triple', 'Double', 'Single', 'Grand Slam', 'In-kind'];
  var PRICE = { 'Home Run': '$1,000', 'Triple': '$500', 'Double': '$250', 'Single': '$100', 'Grand Slam': 'Custom', 'In-kind': 'In-kind' };
  var ICON = { 'Home Run': 'trophy', 'Triple': 'bats', 'Double': 'glove', 'Single': 'ball', 'Grand Slam': 'chest-open', 'In-kind': 'chest-open' };
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function spons() { return (S && Array.isArray(S.spons)) ? S.spons : []; }
  function phoneMarks() { try { return JSON.parse(localStorage.getItem('bd_spon_ask_v1') || '{}'); } catch (e) { return {}; } }
  function has(n) { return spons().some(function (x) { return x.n.toLowerCase() === String(n).toLowerCase(); }); }
  function commit(msg) { try { save(); } catch (e) {} try { render(); } catch (e) {} try { if (msg) toast(msg); } catch (e) {} }
  window.zSponAdd = function (n, t) {
    if (n == null) { var a = document.getElementById('zspn'), b = document.getElementById('zspl'); n = a && a.value.trim(); t = b && b.value; }
    if (!n) { try { toast('Type the business name'); } catch (e) {} return; }
    if (LEVELS.indexOf(t) < 0) t = 'Single';
    if (!Array.isArray(S.spons)) S.spons = [];
    var i = S.spons.findIndex(function (x) { return x.n.toLowerCase() === n.toLowerCase(); });
    if (i >= 0) S.spons[i].t = t; else S.spons.push({ n: n, t: t, at: Date.now() });
    commit(n + ' is an Official Sponsor');
  };
  window.zSponDel = function (i) { var x = spons()[i]; if (!x) return; S.spons.splice(i, 1); commit(x.n + ' removed'); };
  function officialHTML() {
    var L = spons().slice().sort(function (a, b) { return LEVELS.indexOf(a.t) - LEVELS.indexOf(b.t) || a.n.localeCompare(b.n); });
    var h = '<div class="zsph">Official Sponsors</div>';
    h += L.length ? L.map(function (x) {
      return '<div class="zspt"><img src="' + I + ICON[x.t] + '.png" alt=""><span><b>' + esc(x.n) + '</b><small>' + esc(x.t) + ' · ' + PRICE[x.t] + '</small></span>' +
        '<button class="zspx" type="button" aria-label="Remove ' + esc(x.n) + '" onclick="zSponDel(' + spons().indexOf(x) + ')">✕</button></div>';
    }).join('') : '<p class="zspn">No official sponsors yet. Add one when a business signs up. Every family sees this list.</p>';
    var M = phoneMarks(), sug = Object.keys(M).filter(function (n) { return /^off:/.test(M[n]) && !has(n); });
    if (sug.length) h += '<p class="zspn">Marked Official Sponsor on this phone. Tap to add for the whole team:</p>' + sug.map(function (n) {
      var t = M[n].slice(4);
      return '<button class="zspb alt" type="button" onclick="zSponAdd(' + esc(JSON.stringify(n)) + ',' + esc(JSON.stringify(t)) + ')">Add ' + esc(n) + ' · ' + esc(t) + '</button>';
    }).join('');
    var names = (window.BD_PROSPECTS || []).map(function (x) { return '<option value="' + esc(x.n) + '">'; }).join('');
    h += '<div class="zspadd"><input id="zspn" list="zspdl" placeholder="Business name" autocomplete="off"><datalist id="zspdl">' + names + '</datalist>' +
      '<select id="zspl" aria-label="Level">' + LEVELS.map(function (l) { return '<option>' + l + '</option>'; }).join('') + '</select>' +
      '<button class="zspb" type="button" onclick="zSponAdd()">Add Official Sponsor</button></div>';
    return h;
  }
  css.textContent += '.zspx{margin-left:auto;flex:none;width:40px;height:40px;border:0;border-radius:12px;background:rgba(40,20,8,.35);color:#fff4dc;font:700 16px Fredoka,sans-serif;cursor:pointer}' +
    '.zspb.alt{background:rgba(40,20,8,.35);color:#fff4dc;box-shadow:inset 0 0 0 2px rgba(255,232,190,.3)}' +
    '.zspadd{display:grid;grid-template-columns:1fr auto;gap:8px;margin:6px 0 4px}.zspadd .zspb{grid-column:1/-1;margin:0}' +
    '.zspadd input,.zspadd select{min-height:46px;padding:8px 12px;border:0;border-radius:12px;font:600 16px Fredoka,sans-serif;color:#4a2a14;background:#fff4dc;min-width:0}';
  /* team save carries S.spons; everyone (parents too) gets it back */
  try {
    var td = teamDoc; teamDoc = function () { var d = td.apply(this, arguments); d.spons = (S && S.spons) || []; return d; };
    var tdo = teamDocOf; teamDocOf = function (b) { var d = tdo.apply(this, arguments); d.spons = (b && b.spons) || []; return d; };
    var as = applyServer; applyServer = function (r) {
      var T = (r && r.team) || {}, d = as.apply(this, arguments);
      try {
        S.spons = Array.isArray(T.spons) ? T.spons : [];
        if (S.who === 'coach' && T.team) netLast = JSON.stringify(teamDocOf(S));
        /* the pages' copy of the team data was written before this; put the list in it so sponsor/ask/ can show it */
        ['dugout12u-v3', 'dz-base'].forEach(function (k) { var m = JSON.parse(localStorage.getItem(k) || 'null'); if (m) { m.spons = S.spons; localStorage.setItem(k, JSON.stringify(m)); } });
      } catch (e) {}
      return d;
    };
  } catch (e) {}

  window.zSponHTML = function () {
    return card(true) +
      '<button class="zspb" type="button" onclick="zSponShare()">Share the sponsor page</button>' +
      officialHTML() +
      '<div class="zsph">Levels</div>' + TIERS.map(function (x) {
        return '<div class="zspt"><img src="' + I + x[0] + '.png" alt=""><span><b>' + x[1] + '</b><small>' + x[3] + '</small></span><em>' + x[2] + '</em></div>';
      }).join('') +
      '<p class="zspn">Businesses email bigdawgztravelball@gmail.com to sponsor. Parents see the same page from Payments and My Player. Record sponsor money in Team → Money as Fundraising.</p>';
  };
  /* the old app adds a Families button to the first tab row it finds; in Coach's View Families is under Team now */
  var _r = render;
  render = function () {
    _r.apply(this, arguments);
    try { document.querySelectorAll('#app .ztabs [data-a="ct:families"]').forEach(function (b) { b.parentNode.classList.remove('bw7'); b.remove(); }); } catch (e) {}
  };
})();

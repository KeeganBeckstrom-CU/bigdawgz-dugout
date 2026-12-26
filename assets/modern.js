/* Modern look (Dec 26), to compare on the test site. ?look=new or ?look=now; remembered on this device, new unless chosen.
   Looks only: it adds a photo opening to the three home screens and swaps painted clip-art for line icons. Every button is the app's own. */
(function () {
  var D = document, H = D.documentElement, K = 'bp-look2', ls = null;
  try { ls = window.localStorage; } catch (e) {}
  var q = (location.search.match(/[?&]look=(new|now)\b/) || [])[1], look = 'new';
  if (0) try { ls.setItem(K, q); } catch (e) {}
  var src = D.currentScript.src, base = src.replace(/modern\.js.*$/, 'modern/'), v = (src.match(/\?.*/) || [''])[0], on = look === 'new';
  window.BPLOOK = look; H.classList.add('lk'); if (on) H.classList.add('mod');
  D.write('<link rel="stylesheet" href="' + base + 'modern.css' + v + '">');
  var IC = {"cat/arm": "<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\" /> <path d=\"M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27\" />", "cat/ath": "<path d=\"M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z\" />", "cat/catch": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\" />", "cat/field": "<path d=\"M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2\" /> <path d=\"M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2\" /> <path d=\"M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8\" /> <path d=\"M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15\" />", "cat/film": "<path d=\"m12.296 3.464 3.02 3.956\" /> <path d=\"M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z\" /> <path d=\"M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\" /> <path d=\"m6.18 5.276 3.1 3.899\" />", "cat/fun": "<path d=\"M10 2.015a3 3 0 0 1 .836 3.216\" /> <path d=\"M14.53 8.849c0-.798.37-1.596 1.755-1.596 1.126 0 1.855-.515 1.855-1.684C18.153 2.948 20.6 2 22 2\" /> <path d=\"M15 2h.01\" /> <path d=\"M21 16h.01\" /> <path d=\"M22 11.764a3 3 0 0 0-4.246.247\" /> <path d=\"M22 7h.01\" /> <path d=\"M3.828 15.828 8.13 20.13\" /> <path d=\"m5.46 11.462 7.001 7\" /> <path d=\"M6 3h.01\" /> <path d=\"M6.591 8.465a1 1 0 0 1 1.585-.249l7.595 7.454a1 1 0 0 1-.341 1.646l-12.134 4.68A1 1 0 0 1 2 20.713L6.54 8.579z\" />", "cat/goal": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <circle cx=\"12\" cy=\"12\" r=\"6\" /> <circle cx=\"12\" cy=\"12\" r=\"2\" />", "cat/hit": "<path d=\"M19.6 3.2a2.1 2.1 0 0 1 1.2 3.6L10.6 15.6 7 18.2 5.8 17l2.6-3.6 8.8-10.2a2.1 2.1 0 0 1 2.4 0z\"/><path d=\"m5.8 17-1.4 1.4M4 17.6 6.4 20\"/><circle cx=\"17.5\" cy=\"17.5\" r=\"2.6\"/>", "cat/iq": "<path d=\"M12 18V5\" /> <path d=\"M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4\" /> <path d=\"M17.707 6.294A3 3 0 1 0 12 5a3 3 0 1 0-5.707 1.294\" /> <path d=\"M17.996 5.125a4 4 0 0 1 2.526 5.77\" /> <path d=\"M18 18a4 4 0 0 0 2-7.465\" /> <path d=\"M19.967 17.482a4 4 0 1 1-7.967.517 4 4 0 1 1-7.967-.517\" /> <path d=\"M6 18a4 4 0 0 1-2-7.465\" /> <path d=\"M6.004 5.125a4 4 0 0 0-2.526 5.77\" />", "cat/of": "<path d=\"M12 2v2\" /> <path d=\"m4.93 4.93 1.41 1.41\" /> <path d=\"M20 12h2\" /> <path d=\"m19.07 4.93-1.41 1.41\" /> <path d=\"M15.947 12.65a4 4 0 0 0-5.925-4.128\" /> <path d=\"M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6\" />", "cat/path": "<path d=\"M9 5h8.5a1 1 0 0 1 0 7h-11a1 1 0 0 0 0 7H15\" /> <circle cx=\"18\" cy=\"19\" r=\"3\" /> <circle cx=\"6\" cy=\"5\" r=\"3\" />", "cat/pitch": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M2 12A10 10 0 0 0 12 2\" /> <path d=\"M22 12a10 10 0 0 0-10 10\" /> <path d=\"m11.5 8.5-2-2\" /> <path d=\"m14.5 17.5-2-2\" /> <path d=\"m17.5 14.5-2-2\" /> <path d=\"m8.5 11.5-2-2\" />", "cat/run": "<path d=\"M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0\" /> <path d=\"M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0\" /> <path d=\"M16 17h4\" /> <path d=\"M4 13h4\" />", "cat/star": "<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z\" />", "x/money": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8\" /> <path d=\"M12 18V6\" />", "x/raise": "<path d=\"M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17\" /> <path d=\"m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9\" /> <path d=\"m2 16 6 6\" /> <circle cx=\"16\" cy=\"9\" r=\"2.9\" /> <circle cx=\"6\" cy=\"5\" r=\"3\" />", "x/live": "<path d=\"M16.247 7.761a6 6 0 0 1 0 8.478\" /> <path d=\"M19.075 4.933a10 10 0 0 1 0 14.134\" /> <path d=\"M4.925 19.067a10 10 0 0 1 0-14.134\" /> <path d=\"M7.753 16.239a6 6 0 0 1 0-8.478\" /> <circle cx=\"12\" cy=\"12\" r=\"2\" />", "x/sponsor": "<path d=\"m11 17 2 2a1 1 0 1 0 3-3\" /> <path d=\"m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4\" /> <path d=\"m21 3 1 11h-2\" /> <path d=\"M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3\" /> <path d=\"M3 4h8\" />", "x/say": "<path d=\"M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z\" /> <path d=\"M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14\" /> <path d=\"M8 6v8\" />", "cat/throw": "<path d=\"M13 5h6v6\" /> <path d=\"M19 5 5 19\" />", "img/bats": "<path d=\"M19.6 3.2a2.1 2.1 0 0 1 1.2 3.6L10.6 15.6 7 18.2 5.8 17l2.6-3.6 8.8-10.2a2.1 2.1 0 0 1 2.4 0z\"/><path d=\"m5.8 17-1.4 1.4M4 17.6 6.4 20\"/><circle cx=\"17.5\" cy=\"17.5\" r=\"2.6\"/>", "img/binder": "<path d=\"M12 5v16\" /> <path d=\"M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z\" />", "img/chest-open": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\" /> <path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\" /> <path d=\"M12 11h4\" /> <path d=\"M12 16h4\" /> <path d=\"M8 11h.01\" /> <path d=\"M8 16h.01\" />", "img/chest": "<rect width=\"8\" height=\"4\" x=\"8\" y=\"2\" rx=\"1\" ry=\"1\" /> <path d=\"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2\" /> <path d=\"M12 11h4\" /> <path d=\"M12 16h4\" /> <path d=\"M8 11h.01\" /> <path d=\"M8 16h.01\" />", "img/coin": "<path d=\"M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z\" />", "img/glove": "<path d=\"M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23\" />", "img/museum-icon": "<path d=\"M10 18v-7\" /> <path d=\"M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z\" /> <path d=\"M14 18v-7\" /> <path d=\"M18 18v-7\" /> <path d=\"M3 22h18\" /> <path d=\"M6 18v-7\" />", "img/scoreboard": "<path d=\"M8 2v3\" /> <path d=\"M16 2v3\" /> <rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" /> <path d=\"M3 9h18\" /> <path d=\"M8 13h.01\" /> <path d=\"M12 13h.01\" /> <path d=\"M16 13h.01\" /> <path d=\"M8 17h.01\" /> <path d=\"M12 17h.01\" /> <path d=\"M16 17h.01\" />", "img/trophy": "<path d=\"M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2\" /> <path d=\"M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2\" /> <path d=\"M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3\" /> <path d=\"M4 22h16\" /> <path d=\"M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z\" /> <path d=\"M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3\" />", "img/ball": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M2 12A10 10 0 0 0 12 2\" /> <path d=\"M22 12a10 10 0 0 0-10 10\" /> <path d=\"m11.5 8.5-2-2\" /> <path d=\"m14.5 17.5-2-2\" /> <path d=\"m17.5 14.5-2-2\" /> <path d=\"m8.5 11.5-2-2\" />"};
  function g(f, d) { try { return f(); } catch (e) { return d; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function icon(im) {
    if (!im.src || im._m === im.src) return; im._m = im.src;
    var k = im.src.split('?')[0].split('/').slice(-2).join('/').replace(/\.\w+$/, ''); var w = (im.closest('button,a') || im.parentElement).textContent; k = /^\s*(Team Finance|Dues)/.test(w) ? 'x/money' : /^\s*Fundraising/.test(w) ? 'x/raise' : /^\s*Basepaths Live/.test(w) ? 'x/live' : /^\s*Sponsors/.test(w) ? 'x/sponsor' : /announcement/i.test(w) ? 'x/say' : k; if (!IC[k]) return;
    im.style.content = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 44 44" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + IC[k] + '</svg>') + '")'; im.classList.add('mi');
  }
  var PICS = '.sm-row>img,.sm-big>img,.sm-ti img,.sm-tile img,.rowb>img,.rowb .pi,.hw img,.ph>img,.phi,.hubtitle img,.fhero img,.dic img,.zth img,.zsk img,.pcard>img';
  /* the picture in the opening: the player's photo, or the team logo when there is none or they chose the logo */
  function fill(h, id) {
    var im = h.querySelector('.mh-p'); if (!im || !id) return;
    var H0 = g(function () { return zTeamCards.hero(id); }, null) || { list: [], id: '' }, want = id + ':' + (H0.id || 'logo'), b = h.querySelector('.mh-e');
    if (H0.list.length && H0.can && !b) { b = D.createElement('button'); b.type = 'button'; b.className = 'mh-e'; b.setAttribute('aria-label', 'Change picture'); b.title = 'Change picture'; b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.6-3.6a2 2 0 0 0-2.8 0L6 20"/></svg>'; h.appendChild(b); }
    if (b) { b.hidden = !(H0.list.length && H0.can); b.onclick = function () { pick(id); }; }
    if (im.dataset.f === want) return;
    function logo() { im.classList.add('lg'); im.classList.remove('cr'); im.src = g(function () { return LOGO; }, '') || ''; }
    if (!H0.id) { im.dataset.f = want; logo(); return; }
    var u = g(function () { return zTeamCards.mem[H0.id]; }, '');
    if (u) { im.dataset.f = want; im.src = u; im.classList.remove('lg'); crop(im); return; }
    if (im.dataset.w !== want) { im.dataset.w = want; logo(); g(function () { zTeamCards.person(H0.id).then(function (x) { if (x) dress(); }); }); }
  }
  /* a photo cut off at the waist or legs fades out at the bottom instead of ending in a hard line */
  function crop(im) {
    im.classList.remove('cr'); var u = im.src, t = new Image();
    t.onload = function () { g(function () { var c = D.createElement('canvas'), w = c.width = 60, h = c.height = Math.max(20, Math.round(60 * t.naturalHeight / t.naturalWidth)), x = c.getContext('2d'), d, n = 0, i; x.drawImage(t, 0, 0, w, h); d = x.getImageData(0, h - 2, w, 1).data; for (i = 3; i < d.length; i += 4) if (d[i] > 120) n++; if (im.src === u) im.classList.toggle('cr', n > w * .22); }); };
    t.src = u;
  }
  function pick(id) {
    var H0 = zTeamCards.hero(id), d = D.createElement('dialog'); d.className = 'mh-d'; d.setAttribute('aria-label', 'Change picture');
    d.innerHTML = '<h2>Change picture</h2><p>This is the big picture at the top. Your cards stay the same.</p><div class="mh-o">' + H0.list.slice().reverse().map(function (p, i, a) { return '<button type="button" data-v="' + esc(p.id) + '" aria-pressed="' + (H0.id === p.id) + '"><img alt="" src="' + esc(zTeamCards.mem[p.id] || '') + '"><b>' + (a.length > 1 ? 'Photo ' + (a.length - i) : 'Photo') + '</b></button>'; }).join('') +
      '<button type="button" data-v="logo" aria-pressed="' + !H0.id + '"><img alt="" src="' + esc(g(function () { return LOGO; }, '')) + '"><b>Team logo</b></button></div><button type="button" class="mh-x">Close</button>';
    D.body.appendChild(d); d.addEventListener('close', function () { d.remove(); });
    H0.list.forEach(function (p) { if (!zTeamCards.mem[p.id]) zTeamCards.person(p.id).then(function () { var m = d.querySelector('[data-v="' + p.id + '"] img'); if (m && zTeamCards.mem[p.id]) m.src = zTeamCards.mem[p.id]; }); });
    d.addEventListener('click', function (e) { var b = e.target.closest('button'); if (e.target === d || (b && b.className === 'mh-x')) return d.close(); if (!b) return; zTeamCards.heroSet(id, b.dataset.v).then(dress); d.close(); dress(); });
    d.showModal();
  }
  function hero(role) {
    var m = D.querySelector('#app>main'); if (!m) return; var h = m.querySelector('.mh'), vw = g(function () { return view; }, '');
    var logo = g(function () { return LOGO; }, '') || '', team = g(function () { return S.team; }, '') || '';
    if (role === 'player' && vw === 'home') {
      var hi = m.querySelector('.zhero .zhi'), z = m.querySelector('.zhero'); if (!hi) return;
      var p = g(function () { return S.players.find(function (x) { return x.id === S.who; }); }, null) || {}, id = p.id || g(function () { return S.who; }, '');
      var t = (hi.querySelector('h1') || hi).textContent.trim(), i = t.indexOf(' '), a = i > 0 ? t.slice(0, i) : t, b = i > 0 ? t.slice(i + 1) : '', sub = [].map.call(hi.querySelectorAll('p,small,span'), function (x) { return x.textContent.trim(); }).filter(Boolean), last = hi.lastElementChild ? hi.lastElementChild.textContent.trim() : '';
      var sig = t + last + (m.querySelector('.zview') ? 1 : 0);
      if (!h) { h = D.createElement('section'); h.className = 'mh'; m.insertBefore(h, m.querySelector('.sm-teamtop') || z); }
      if (h.dataset.s !== sig) {
        h.dataset.s = sig;
        h.innerHTML = '<p class="mh-k">' + esc(team) + '</p><b class="mh-a" aria-hidden="true">' + esc(a) + '</b><img class="mh-p lg" alt="" src="' + esc(logo) + '"><div class="mh-t"><h1 aria-label="' + esc(t) + '" style="--n:' + Math.max(7, b.length) + '">' + esc(b || a) + '</h1><p>' + esc(last) + '</p>' + (m.querySelector('.zview') ? '<button type="button" class="mh-go">Start homework</button>' : '') + '</div><div class="mh-s"></div>';
        var go = h.querySelector('.mh-go'); if (go) go.onclick = function () { var x = D.querySelector('#app .zview'); if (x) x.click(); };
      }
      var st = m.querySelector('.zstats'), s = h.querySelector('.mh-s'); if (st && s && !s.firstChild) s.innerHTML = [].map.call(st.children, function (c) { return '<div>' + c.innerHTML + '</div>'; }).join('');
      m.classList.add('mh-on'); fill(h, id);
    } else if (role === 'coach' && vw === 'ztoday') {
      var ti = m.querySelector('.sm-title'), tw = m.querySelector('.sm-two'), tl = m.querySelector('.sm-tiles'); if (!ti || !tw || h) return;
      h = D.createElement('section'); h.className = 'mh mh-c'; h.innerHTML = '<img class="mh-p lg" alt="" src="' + esc(logo) + '">'; m.insertBefore(h, ti); h.append(ti, tw); if (tl) h.append(tl);
    } else if (role === 'parent' && vw === 'fam') {
      var ph = D.querySelector('#app>.ph.tband'); if (!ph) return; var on = g(function () { return D.querySelector('.seg.kids .on').dataset.a.split(':')[1]; }, '') || g(function () { return S.kid || (S.kids || [])[0]; }, '') || '';
      ph.classList.add('mh', 'mh-f'); if (!ph.querySelector('.mh-p')) ph.insertAdjacentHTML('beforeend', '<img class="mh-p lg" alt="" src="' + esc(logo) + '">'); if (on) fill(ph, on);
    }
  }
  /* the older look leaves a parent's app without the team's colors, and a switch from parent to player too: same rule as team-colors.js */
  function colors() {
    if (H.style.getPropertyValue('--tp')) return;
    var j = function (k) { return g(function () { return JSON.parse(ls.getItem(k) || 'null'); }, null); }, x = function (v) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : ''; };
    var l = j('bp-last') || {}, c = l.org ? j('bp-brand-' + l.org) : null, b = (c && c.b) || {}, bd = b.preset === 'bigdawgz' || (!c && /big\s*dawgz/i.test((j('dugout12u-v3') || {}).team || ''));
    H.style.setProperty('--tp', bd ? '#6A3BD6' : x(b.primary) || '#2F6FD6'); H.style.setProperty('--ta', bd ? '#FFC93D' : x(b.accent) || '#FF8A3D');
  }
  function dress() {
    if (!on) return; colors(); D.querySelectorAll(PICS).forEach(icon);
    var z = D.getElementById('zbar'); if (z && D.getElementById('app')) g(function () { hero(z.classList.contains('coach') ? 'coach' : z.classList.contains('parent') ? 'parent' : 'player'); });
  }
  function bar() { return; /* the Before/Modern strip is for the test site */
    var z = D.getElementById('ztest'), l = D.getElementById('lkbar'); if (z && l && z.parentNode !== l) l.appendChild(z); if (l) return;
    var n = D.createElement('div'); n.id = 'lkbar'; n.setAttribute('role', 'group'); n.setAttribute('aria-label', 'Compare looks (test site only)');
    n.innerHTML = [['now', 'Before'], ['new', 'Modern']].map(function (a) { return '<button type="button" data-lk="' + a[0] + '" aria-pressed="' + (look === a[0]) + '">' + a[1] + '</button>'; }).join('');
    n.addEventListener('click', function (e) { var b = e.target.closest('[data-lk]'); if (!b) return; e.stopPropagation(); try { ls.setItem(K, b.dataset.lk); } catch (x) {} var u = new URL(location.href); if (u.searchParams.has('look')) { u.searchParams.set('look', b.dataset.lk); history.replaceState(null, '', u); } location.reload(); });
    D.body.insertBefore(n, D.body.firstChild);
  }
  var tick = 0;
  D.addEventListener('bp-photos', dress);
  D.addEventListener('DOMContentLoaded', function () { bar(); dress(); new MutationObserver(function () { if (tick) return; tick = 1; requestAnimationFrame(function () { tick = 0; bar(); dress(); }); }).observe(D.body, { childList: true, subtree: true }); });
})();

/* Find near you (Dec 25): tournaments, sponsors, fields, indoor places and money ideas by distance from any Michigan city or zip.
   All of it is public information in find-data.js. No sign-in, no database, nothing is sent anywhere. */
(function () {
  'use strict';
  var D = window.FD, $ = document.getElementById('app'); if (!D || !$) return;
  var LS = 'bp-find-near', st = { tab: 't', at: '', mi: 50, age: 12, mo: '', k: '', n: 25 };
  try { var o = JSON.parse(localStorage.getItem(LS) || '{}'); ['tab', 'at', 'mi', 'age', 'mo'].forEach(function (k) { if (o[k] != null) st[k] = o[k]; }); } catch (e) {}
  try { if (!st.at) st.at = String(localStorage.getItem('bp-find-zip') || '').replace(/[^\w .-]/g, ''); } catch (e) {}   /* the zip from Find businesses */
  if (!/^[tsfim]$/.test(st.tab)) st.tab = 't';
  function save() { try { localStorage.setItem(LS, JSON.stringify({ tab: st.tab, at: st.at, mi: st.mi, age: st.age, mo: st.mo })); } catch (e) {} }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function where(q) { q = String(q || '').trim().toLowerCase().replace(/,?\s*(mi|michigan)\.?$/, '').replace(/\b(township|twp|charter)\b\.?/g, '').replace(/^saint /, 'st ').replace(/\s+/g, ' ').trim(); if (!q) return null; var z = /^\d{5}/.exec(q); if (z) { z = D.zip[z[0]]; return z ? [z[0], z[1]] : null; } return D.city[q] || D.city[q.replace(/^st\.? /, 'st. ')] || D.city[q.replace(/^st\.? /, 'saint ')] || null; }
  function miles(a, y, x) { var p = Math.PI / 180, h = Math.pow(Math.sin((y - a[0]) * p / 2), 2) + Math.cos(a[0] * p) * Math.cos(y * p) * Math.pow(Math.sin((x - a[1]) * p / 2), 2); return 7918 * Math.asin(Math.sqrt(h)); }
  var MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function day(s) { return MO[+s.slice(5, 7) - 1] + ' ' + (+s.slice(8)); }
  function dates(a, b) { return a === b ? day(a) : a.slice(0, 7) === b.slice(0, 7) ? day(a) + ' to ' + (+b.slice(8)) : day(a) + ' to ' + day(b); }
  function ages(L) { var a = L[0], b = L[L.length - 1]; return L.length > 1 && b - a === L.length - 1 ? a + 'U to ' + b + 'U' : L.map(function (n) { return n + 'U'; }).join(', '); }
  function link(href, t, a) { return '<a href="' + E(href) + '"' + (/^http/.test(href) ? ' target="_blank" rel="noopener"' : '') + (a ? ' aria-label="' + E(a) + '"' : '') + '>' + t + '</a>'; }
  function call(p, n) { p = String(p || '').replace(/[^\d+]/g, ''); return p ? link('tel:' + p, 'Call', 'Call ' + n) : ''; }
  function web(u, n) { return u ? link(/^https?:/i.test(u) ? u : 'https://' + u, 'Website', n + ' website') : ''; }
  function map(q, n) { return link('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q), 'Directions', 'Directions to ' + n); }
  function far(m) { return m < 1 ? 'Under 1 mile' : Math.round(m) + ' mile' + (Math.round(m) === 1 ? '' : 's'); }
  function box(top, h, ps, act) { return '<article class="fn-it"><p class="fn-top">' + top + '</p><h3>' + E(h) + '</h3>' + ps.filter(Boolean).map(function (p) { return '<p>' + E(p) + '</p>'; }).join('') + (act ? '<div class="fn-act">' + act + '</div>' : '') + '</article>'; }
  function near(L, y, x) { var a = where(st.at); return L.map(function (r) { return [miles(a, r[y], r[x]), r]; }).filter(function (r) { return r[0] <= st.mi; }).sort(function (p, q) { return p[0] - q[0]; }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var KM = { rest: 'Restaurant night', grant: 'Grant or sponsor', rec: 'Rec programs only', fam: 'For one family' };
  var TAB = {
    t: { n: 'Tournaments', one: 'tournament', list: function () { var t = today(); return near(D.t.filter(function (r) { return r[3] >= t && (!+st.age || r[4].indexOf(+st.age) >= 0) && (!st.mo || r[2].slice(5, 7) === st.mo || r[3].slice(5, 7) === st.mo); }), 5, 6).sort(function (a, b) { return a[1][2] < b[1][2] ? -1 : a[1][2] > b[1][2] ? 1 : a[0] - b[0]; }); },
      row: function (m, r) { return box(dates(r[2], r[3]) + ' · ' + far(m), r[0], [r[1] + ' · ' + ages(r[4]), r[7] ? 'Entry fee ' + r[7] : ''], link(r[8] ? 'https://mibaseball.usssa.com/events/' : 'https://www.google.com/search?q=' + encodeURIComponent(r[0] + ' ' + r[1] + ' Michigan 2027 baseball tournament'), r[8] ? 'Details and sign up' : 'Look it up', 'Find ' + r[0])); },
      src: 'Dates from the public boards at <a href="https://www.infosports.com/baseball/" target="_blank" rel="noopener">InfoSports</a> and <a href="https://mibaseball.usssa.com/events/" target="_blank" rel="noopener">USSSA Michigan</a>, saved Dec 25, 2026. Distance is to the city, not the field. Check with the organizer before you sign up.' },
    s: { n: 'Sponsors', one: 'business', many: 'businesses', list: function () { return near(D.s, 8, 9); },
      row: function (m, r) { return box(far(m) + (r[1] ? ' · ' + E(r[1]) : ''), r[0], [[r[2], r[3]].filter(Boolean).join(', '), 'Listed by ' + r[7].join(' and ')], call(r[4], r[0]) + web(r[5], r[0]) + (r[6] ? link('mailto:' + r[6], 'Email', 'Email ' + r[0]) : '')); },
      src: 'These businesses are linked on a Michigan youth league\u2019s website, almost always as a sponsor. For chains, this shows the store closest to that league. Business details from Overture Maps.' },
    f: { n: 'Fields', one: 'place', list: function () { return near(D.f, 3, 4); },
      row: function (m, r) { var n = r[0] || 'Ball fields'; return box(far(m) + ' · ' + r[1] + ' diamond' + (r[1] === 1 ? '' : 's'), n, [r[2], [r[5] ? 'Has turf' : '', r[6] ? 'Has lights' : '', r[7] === 'school' ? 'School field. Ask before you use it' : ''].filter(Boolean).join(' · ')], map(r[3] + ',' + r[4], n)); },
      src: 'Ball diamonds from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> through Overture Maps. Names can be off, and not every turf field or light is marked.' },
    i: { n: 'Indoor', one: 'place', list: function () { return near(D.i, 6, 7); },
      row: function (m, r) { return box(far(m), r[0], [[r[1], r[2]].filter(Boolean).join(', ')], call(r[4], r[0]) + web(r[5], r[0]) + map([r[0], r[1], r[2], 'MI'].filter(Boolean).join(' '), r[0])); },
      src: 'Baseball training, cages, domes and fieldhouses from Overture Maps. Call first to check hours, prices and whether they rent to teams.' },
    m: { n: 'Raise money', one: 'idea', list: function () { return D.m.map(function (r) { return [0, r]; }); },
      row: function (m, r) { return box(KM[r[1]], r[0], [r[2], 'When: ' + r[3], 'Nonprofit papers: ' + r[4], r[6] ? '' : 'Not confirmed on the official page yet. Check first.'], r[5] ? link(r[5], 'Open page', r[0] + ' page') : ''); },
      src: 'Checked Dec 25, 2026. In Michigan, only a nonprofit approved by the state can run a raffle or 50/50. <a href="https://www.michigan.gov/cg/raffles" target="_blank" rel="noopener">State raffle rules</a>' }
  };
  function opt(v, t, cur) { return '<option value="' + v + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + t + '</option>'; }
  function body() {
    var t = TAB[st.tab], ok = st.tab === 'm' || where(st.at), L = ok ? t.list() : [], h;
    if (!ok) h = '<p class="fn-n" role="status">' + (st.at ? 'We couldn\u2019t find that place. Try a Michigan city or zip code.' : 'Type a Michigan city or zip code.') + '</p>';
    else h = '<p class="fn-n" role="status">' + (L.length ? L.length.toLocaleString() + ' ' + (L.length === 1 ? t.one : t.many || t.one + 's') + (st.tab === 'm' ? '' : ' within ' + st.mi + ' miles') : 'Nothing within ' + st.mi + ' miles. Try a bigger distance.') + '</p>' + L.slice(0, st.n).map(function (r) { return t.row(r[0], r[1]); }).join('') + (L.length > st.n ? '<button type="button" class="fn-more" data-fn="more">Show more</button>' : '');
    document.getElementById('fnb').innerHTML = h + '<p class="fn-src">' + t.src + '</p>';
  }
  function draw() {
    var t = st.tab;
    $.innerHTML = '<div class="tf-title"><div><h1>Find near you</h1><small>For any Michigan team</small></div></div><div class="fn-tabs" role="tablist">' + Object.keys(TAB).map(function (k) { return '<button type="button" role="tab" data-fn="tab:' + k + '" aria-selected="' + (k === t) + '">' + TAB[k].n + '</button>'; }).join('') + '</div>' +
      (t === 'm' ? '' : '<div class="fn-form"><input id="fnat" value="' + E(st.at) + '" placeholder="City or zip" aria-label="Michigan city or zip" autocomplete="postal-code" enterkeyhint="search"><select id="fnmi" aria-label="Distance">' + [10, 25, 50, 100, 500].map(function (n) { return opt(n, n === 500 ? 'All Michigan' : n + ' miles', st.mi); }).join('') + '</select></div>') +
      (t === 't' ? '<div class="fn-row2"><select id="fnage" aria-label="Age group">' + opt(0, 'All ages', st.age) + [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map(function (n) { return opt(n, n + 'U', st.age); }).join('') + '</select><select id="fnmo" aria-label="Month">' + opt('', 'Any month', st.mo) + ['01', '02', '03', '04', '05', '06', '07', '08', '10'].map(function (m) { return opt(m, MO[+m - 1], st.mo); }).join('') + '</select></div>' : '') + '<div id="fnb"></div>';
    body(); var on = $.querySelector('[aria-selected=true]'); if (on && on.offsetLeft + on.offsetWidth > innerWidth) on.parentNode.scrollLeft = on.offsetLeft - 40;
  }
  $.addEventListener('click', function (e) { var b = e.target.closest('[data-fn]'); if (!b) return; var a = b.dataset.fn.split(':'); if (a[0] === 'more') { st.n += 25; body(); } else { st.tab = a[1]; st.n = 25; save(); draw(); } });
  $.addEventListener('input', function (e) { if (e.target.id !== 'fnat') return; st.at = e.target.value; st.n = 25; clearTimeout(st.w); st.w = setTimeout(function () { save(); body(); }, 250); });
  $.addEventListener('change', function (e) { var k = { fnmi: 'mi', fnage: 'age', fnmo: 'mo' }[e.target.id]; if (!k) return; st[k] = k === 'mo' ? e.target.value : +e.target.value; st.n = 25; save(); body(); });
  draw(); window.zFind = { st: st, tab: TAB, where: where };
})();

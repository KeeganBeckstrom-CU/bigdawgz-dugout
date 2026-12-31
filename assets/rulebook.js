/* Ask the rulebook (Dec 31, 2026). Type a question the way you'd say it; get a plain answer with the rule number and page in the real book.
   The answers are written ahead of time in rules-data.js (made by tools/rules/build.py, which checks every quote and page against the books).
   The matching happens on the phone: nothing is sent anywhere, there is no AI service, and it works without signal once opened (rules/sw.js).
   If nothing fits well enough it says so and lists the book pages that use those words. It never makes up a rule. */
(function () {
  'use strict';
  var D = window.RB, $ = document.getElementById('app'); if (!D || !$) return;
  var LS = 'bp-rulebook', st = { set: 'U', q: '' }, SURE = .5, MAYBE = .34;
  try { if (JSON.parse(localStorage.getItem(LS) || '{}').set === 'M') st.set = 'M'; } catch (e) {}
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- words ---------- */
  var STOP = {}; 'a an the and or of to in on at by for from is are be been it its as that this with if he his him not no any all may shall will was were which when who such than then into out up'.split(' ').forEach(function (w) { STOP[w] = 1; });
  function stem(w) {   /* the same steps as stem() in build.py, so words match its page list */
    if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + 'y';
    var S = ['ing', 'ed', 'es', 's'];
    for (var i = 0; i < 4; i++) if (w.slice(-S[i].length) === S[i] && w.length - S[i].length >= 3 && !/ss$/.test(w)) { w = w.slice(0, -S[i].length); if (w.length > 3 && w.slice(-1) === w.slice(-2, -1) && !/[ls]$/.test(w)) w = w.slice(0, -1); break; }
    return w.length > 4 && /e$/.test(w) ? w.slice(0, -1) : w;
  }
  /* the ways people say the same thing */
  var SAY = [
    [/\b(\d+) ?(?:and|&) ?under\b/g, '$1u'], [/\bd3k\b|\bdrop+(?:ed|s)? (?:the )?(?:3rd|third) strike\b|\b(?:catcher )?drop(?:s|ped)? strike (?:3|three)\b/g, 'droppedthird'],
    [/\b1st\b/g, 'first'], [/\b2nd\b/g, 'second'], [/\b3rd\b/g, 'third'], [/\bball (?:4|four)\b|\bbase on balls\b|\bwalk(?:ed|s)?\b(?! off)/g, 'walk'],
    [/\bhbp\b|\bhit by (?:a |the )?pitch(?:ed ball)?\b|\b(?:pitch|ball) hits? (?:the |a )?(?:batter|hitter)\b|\b(?:batter|hitter|kid|he|player)s? (?:gets?|got|is|was) (?:hit|plunked|drilled|beaned)\b/g, 'hitbypitch'],
    [/\binfield fly(?: rule)?\b|\biff\b/g, 'infieldfly'], [/\bpop ?-?(?:up|fly)s?\b/g, 'popup'], [/\bpick(?:ed|ing)? ?-?offs?\b|\bpick(?:ed|ing|s)? (?:over|to|at)\b/g, 'pickoff'],
    [/\btag(?:ged|ging|s)? up\b/g, 'tagup'], [/\bleft ?-?hand(?:ed|er)?(?: pitcher)?\b|\blefty\b|\blefties\b|\bsouthpaw\b/g, 'lefty'],
    [/\bbase ?(?:line|path)s?\b/g, 'basepath'], [/\bset position\b|\bcome set\b|\bcoming set\b/g, 'set stop'], [/\bwind ?-?up\b/g, 'windup'],
    [/\bpitching rubber\b|\bpitcher'?s plate\b|\bslab\b/g, 'rubber'], [/\bhome ?plate\b|\bthe plate\b/g, 'home plate'],
    [/\bre-? ?ent(?:er|ry|ering)s?\b|\b(?:go|come|put|sub)(?:es|ing)? back in(?:to)?\b/g, 'reenter'], [/\bdesignated hitter\b/g, 'dh'], [/\bextra hitter\b/g, 'eh'],
    [/\bballs? ?-?strikes? count\b/g, 'count'], [/\bintentional(?:ly)? walk(?:ed)?\b|\bibb\b/g, 'intentionalwalk'], [/\bcheck(?:ed)? ?-?sw(?:ing|ung)\b/g, 'checkswing'],
    [/\bfoul ?-?tip(?:ped|s)?\b/g, 'foultip'], [/\bover ?-?thr(?:ow|ew|own)s?\b|\bthr(?:ow|ew|own)n? (?:it |the ball )?away\b/g, 'overthrow'], [/\bdug ?out\b/g, 'dugout'],
    [/\bcourtesy run(?:ner|ners)?\b|\bspeed.?up runner\b/g, 'courtesyrunner'], [/\bout of (?:order|turn)\b|\bwrong (?:batter|hitter|kid|order)\b|\bbatted? out of order\b/g, 'outoforder'],
    [/\bmercy(?: rule)?\b|\brun[- ]rule[sd]?\b/g, 'mercyrule'], [/\bumpires?\b|\bumps?\b|\bblue\b/g, 'umpire'], [/\bhitters?\b|\bbatters?\b/g, 'batter'], [/\bjump(?:ed|s)? over\b|\bhurdl(?:e|ed|es|ing)\b|\bleap(?:ed|s|t)? over\b/g, 'jumpover'],
    [/\bplow(?:ed|s)?\b|\btruck(?:ed|s)?\b|\bcollid(?:e|ed|es)\b|\bcollision\b|\bran? over\b|\bruns? over\b|\brun(?:s|ning)? into\b|\bran into\b/g, 'collide'],
    [/\bthr(?:ew|own|ows|owing)\b/g, 'throw'], [/\bran\b/g, 'run'], [/\bstole\b|\bstolen\b/g, 'steal'], [/\bleft\b|\bleaves\b/g, 'leave'], [/\bcaught\b/g, 'catch'], [/\bswung\b/g, 'swing'], [/\bslid\b/g, 'slide'], [/\bkids?\b|\bboys?\b|\bguys?\b/g, 'player'],
    [/\bbags?\b/g, 'base'], [/\b(?:everybody|everyone|whole team|entire roster|all (?:the |my |our )?(?:batters|players|\d+))\b/g, 'roster'], [/\bliners?\b/g, 'line drive'], [/\bbaserunners?\b/g, 'runner'], [/\bvap(?:e|es|ing)\b/g, 'vape'], [/\bbases (?:juiced|full)\b/g, 'bases loaded'], [/\brelievers?\b/g, 'pitcher'], [/\b(?:borrow|pick ?up)\b/g, 'guest'], [/\beight\b/g, '8'], [/\bcan'?t\b/g, 'cant'], [/\bfake(?:d|s)?\b|\bfeint(?:s|ed|ing)?\b/g, 'fake'], [/\bmitt\b/g, 'glove'], [/\bcoaches\b|\bmanager\b/g, 'coach'], [/\bparents?\b|\bfans?\b|\bspectators?\b/g, 'fan'], [/\bbloody|blood\b/g, 'blood']
  ];
  var LITTLE = {}; 'a an the and or of to in on at by for from is are be been it its as that this with if he his him her she they them their we our us my i you your me do does did can could would should will what whats when where who how why there then than so just get gets got have has had was were am about rule rules legal allowed allow okay ok happen happens call called game baseball please tell mean means count counts goes go one much many our their other'.split(' ').forEach(function (w) { LITTLE[w] = 1; });
  function toks(s, all) {
    s = ' ' + String(s || '').toLowerCase().replace(/[\u2018\u2019]/g, "'") + ' ';
    SAY.forEach(function (r) { s = s.replace(r[0], r[1]); });
    var L = s.replace(/'(s|t|re|ll|d)\b/g, '$1').match(/[a-z0-9]+/g) || [], seen = {};
    return L.filter(function (w) { return all || !LITTLE[w]; }).map(stem).filter(function (w) { return seen[w] ? 0 : (seen[w] = 1); });
  }
  /* ---------- match a question to a written answer ---------- */
  var df = {}, N = 0, DOC = D.a.map(function (e) {
    var ph = [e.q].concat(e.k.split('|')).map(function (p) { return toks(p); }), bag = {};
    ph.forEach(function (p) { p.forEach(function (w) { bag[w] = 1; }); }); toks(e.a + ' ' + e.u).forEach(function (w) { if (!bag[w]) bag[w] = .45; });
    Object.keys(bag).forEach(function (w) { if (bag[w] === 1) df[w] = (df[w] || 0) + 1; else df[w] = (df[w] || 0) + .25; }); N++;
    return { e: e, ph: ph, bag: bag };
  });
  function idf(w) { return Math.log(1 + N / ((df[w] || 0) + .5)); }
  function near(w, V) {   /* one slip of the thumb */
    var best = '', k, i, j, d;
    for (k in V) { if (Math.abs(k.length - w.length) > 1 || k[0] !== w[0]) continue; i = 0; while (i < k.length && k[i] === w[i]) i++; j = 0; while (j < Math.min(k.length, w.length) - i && k[k.length - 1 - j] === w[w.length - 1 - j]) j++; d = Math.max(k.length, w.length) - i - j; if ((d <= 1 || (d === 2 && k.length === w.length && k[i] === w[i + 1] && k[i + 1] === w[i])) && (!best || V[k] > V[best])) best = k; }
    return best || w;
  }
  var RAW = {}; D.a.forEach(function (e) { [e.q].concat(e.k.split('|')).forEach(function (p) { (p.toLowerCase().match(/[a-z]+/g) || []).forEach(function (w) { RAW[w] = (RAW[w] || 0) + 1; }); }); });
  function slip(q) { return String(q).toLowerCase().replace(/[a-z]{5,}/g, function (w) { return RAW[w] || df[stem(w)] || STOP[w] || LITTLE[w] ? w : near(w, RAW); }); }
  function ask(q) {
    var T = toks(slip(q)), tot = T.reduce(function (s, w) { return s + idf(w); }, 0); if (!T.length) return [];
    return DOC.map(function (d) {
      var cov = 0, best = 0, n = 0, s; T.forEach(function (w) { cov += (d.bag[w] || 0) * idf(w); if (d.bag[w] === 1) n++; });
      d.ph.forEach(function (p) { if (!p.length) return; var hit = 0, len = 0; p.forEach(function (w) { var i = idf(w); len += i; if (T.indexOf(w) >= 0) hit += i; }); var f = 2 * hit / (len + tot); if (f > best) best = f; });
      s = .55 * best + .45 * cov / tot; return { e: d.e, s: T.length > 1 && n < 2 ? Math.min(s, SURE - .02) : s };   /* one shared word is never enough to be sure */
    }).sort(function (a, b) { return b.s - a.s; });
  }
  /* sure enough to answer straight away: a good match, and clearly better than the next one. Otherwise we ask which one they mean. */
  function sure(R) { return !!R[0] && R[0].s >= SURE && !(R[1] && R[0].s - R[1].s < .06); }
  /* ---------- find pages in the books by their words ---------- */
  function pages(q, n) {
    var T = [], sc = {}, P = D.pages, all = String(q).toLowerCase().match(/[a-z]{2,}/g) || [];
    all.forEach(function (w) { if (STOP[w] || LITTLE[w]) return; w = stem(w); if (D.idx[w] && T.indexOf(w) < 0) T.push(w); });
    T.forEach(function (w) { var L = D.idx[w].split(' '), id = Math.log(1 + P.length / L.length); L.forEach(function (x) { x = x.split('.'); sc[x[0]] = (sc[x[0]] || 0) + id * (+x[1]) * 2.2 / (+x[1] + 1.2); }); });
    return Object.keys(sc).filter(function (i) { return st.set === 'U' || P[i][0] !== 'U'; }).sort(function (a, b) { return sc[b] - sc[a]; }).slice(0, n).map(function (i) { return P[i]; });
  }

  /* ---------- screens ---------- */
  function href(b, pdf) { return D.books[b].url + '#page=' + pdf; }
  function rule(c) { return /^#/.test(c[1]) ? 'Item ' + c[1] : /^\d/.test(c[1]) ? 'Rule ' + c[1] : c[1]; }
  function cite(c) {
    var b = D.books[c[0]];
    return '<div class="rb-c"><b>' + E(b.s) + ', ' + E(rule(c)) + '</b><span class="rb-pg">Page ' + c[3] + (c[0] === 'T' ? ' of Part II' : '') + ' in the book (page ' + c[4] + ' of the PDF)</span><q>' + E(c[2]) + '</q><a href="' + E(href(c[0], c[4])) + '" target="_blank" rel="noopener" aria-label="Open the ' + E(b.s) + ' at PDF page ' + c[4] + '">Open the book</a></div>';
  }
  function answer(e) {
    var usssa = st.set === 'U', none = /^The MLB book (has no|does not)/.test(e.a), C = e.c.filter(function (c) { return usssa || c[0] !== 'U'; });
    var h = '<article class="rb-a" id="rba" tabindex="-1">' + '<h2>' + E(e.q) + '</h2>';
    if (usssa && e.u) h += '<h3>USSSA</h3><p>' + E(e.u) + '</p>' + (none ? '' : '<h3>MLB rule</h3><p>' + E(e.a) + '</p>');
    else h += '<h3>MLB rule</h3><p>' + E(e.a) + '</p>' + (usssa ? '<p class="rb-q">We found no separate USSSA rule for this. USSSA uses the MLB rules for anything its own book leaves out.</p>' : '');
    if (usssa) C = C.filter(function (c) { return c[0] === 'U'; }).concat(C.filter(function (c) { return c[0] !== 'U'; }));
    return h + (C.length ? '<h3 style="margin-top:18px">Check it in the book</h3>' + C.map(cite).join('') : '') + '</article>';
  }
  function qs(L) { return '<div class="rb-l">' + L.map(function (e) { return '<button type="button" data-rb="a:' + e.id + '">' + E(e.q) + '</button>'; }).join('') + '</div>'; }
  function pgs(q, n) {
    var L = pages(q, n); if (!L.length) return '';
    return '<h2 class="rb-h">Pages in the books that use your words</h2><div class="rb-pgs">' + L.map(function (p) { return '<div><span><b>' + E(D.books[p[0]].s) + ', page ' + p[1] + '</b><small>' + E((p[3] ? p[3].replace(/^#/, 'Item #') + '. ' : '') + 'PDF page ' + p[2]) + '</small></span><a href="' + E(href(p[0], p[2])) + '" target="_blank" rel="noopener" aria-label="Open the ' + E(D.books[p[0]].s) + ' at PDF page ' + p[2] + '">Open</a></div>'; }).join('') + '</div>';
  }
  var TOP = ['balk-lefty', 'iff', 'd3k', 'overthrow', 'ptc-innings', 'crun'];
  function byId(id) { for (var i = 0; i < D.a.length; i++) if (D.a[i].id === id) return D.a[i]; }
  function topics() { var T = []; D.a.forEach(function (e) { if (T.indexOf(e.t) < 0) T.push(e.t); }); return T; }
  function foot() {
    return '<div class="rb-books"><h2 class="rb-h">The books</h2><div class="rb-pgs">' + ['U', 'M', 'T'].map(function (b) { b = D.books[b]; return '<div><span><b>' + E(b.n) + '</b><small>' + E(b.ed) + '</small></span><a href="' + E(b.url) + '" target="_blank" rel="noopener" aria-label="Open the ' + E(b.s) + '">Open</a></div>'; }).join('') + '</div></div>' +
      '<p class="rb-src">The answers are our own short versions, written from these books on ' + E(D.saved) + '. If an answer and the book disagree, the book is right. Your tournament can add its own rules, and the umpire\u2019s call stands. The umpire manual is the newest copy we found, so the 2026 rulebook wins if they differ. The answers work without signal after you open this page once. Opening a book needs signal, so save the books to your phone before a game.</p>';
  }
  function view() {
    var h = decodeURIComponent(location.hash.slice(1)), m = /^(a|q|t)=(.*)$/.exec(h); if (!m) return { k: 'home' };
    return m[1] === 'a' && !byId(m[2]) ? { k: 'home' } : { k: m[1], v: m[2] };
  }
  function body() {
    var v = view(), b = '', back = '<button type="button" class="rb-back" data-rb="home">\u2039 All rules</button>';
    if (v.k === 'home') return '<h2 class="rb-h">Asked a lot</h2>' + qs(TOP.map(byId).filter(Boolean)) + '<h2 class="rb-h">Look by topic</h2><div class="rb-t">' + topics().map(function (t) { return '<button type="button" data-rb="t:' + E(t) + '">' + E(t) + '<small>' + D.a.filter(function (e) { return e.t === t; }).length + ' answers</small></button>'; }).join('') + '</div>' + foot();
    if (v.k === 't') return back + '<h2 class="rb-h">' + E(v.v) + '</h2>' + qs(D.a.filter(function (e) { return e.t === v.v; }));
    if (v.k === 'a') { var e = byId(v.v); return back + answer(e) + '<h2 class="rb-h">More on this</h2>' + qs(ask(e.q).filter(function (r) { return r.e !== e && r.e.t === e.t; }).slice(0, 4).map(function (r) { return r.e; })); }
    var R = ask(v.v), top = R[0], rest = R.filter(function (r) { return r.s > .3; });
    if (sure(R)) return back + answer(top.e) + (rest.length > 1 ? '<h2 class="rb-h">Not what you asked? Try these</h2>' + qs(rest.slice(1, 5).map(function (r) { return r.e; })) : '') + pgs(v.v, 3);
    if (top && top.s >= MAYBE) return back + '<div class="rb-a" id="rba" tabindex="-1"><h2>Which one do you mean?</h2>' + qs(rest.slice(0, 5).map(function (r) { return r.e; })) + '</div>' + pgs(v.v, 4);
    var P = pgs(v.v, 6);
    return back + '<div class="rb-a" id="rba" tabindex="-1"><h2>We don\u2019t have a written answer for that</h2><p>' + (P ? 'We won\u2019t guess at a rule. These pages of the real books use your words, so look there or ask the umpire.' : 'Try saying it with baseball words, like \u201crunner left early on a fly ball\u201d.') + '</p></div>' + P + (rest.length ? '<h2 class="rb-h">Closest questions we have</h2>' + qs(rest.slice(0, 4).map(function (r) { return r.e; })) : '');
  }
  function paint(focus) {
    document.getElementById('rbb').innerHTML = body(); var v = view(), i = document.getElementById('rbq'); if (v.k === 'q') i.value = v.v; else if (v.k === 'home') i.value = '';
    document.getElementById('rboff').hidden = navigator.onLine !== false;
    if (focus) { var a = document.getElementById('rba'); if (a) { try { a.focus({ preventScroll: true }); } catch (e) {} } window.scrollTo(0, 0); }
  }
  $.innerHTML = '<div class="tf-title"><div><h1>Ask the rulebook</h1><small>Every answer shows its page in the real book</small></div></div>' +
    '<form class="rb-ask" id="rbf" role="search"><input id="rbq" type="search" placeholder="Is that a balk?" aria-label="Your rules question" autocomplete="off" enterkeyhint="search" maxlength="200"><button type="submit">Ask</button></form><p class="rb-hint">Say it your own way. To talk instead of type, tap the mic on your phone\u2019s keyboard.</p>' +
    '<div class="rb-set" role="group" aria-label="Which rules">' + [['U', 'USSSA'], ['M', 'MLB rules only']].map(function (x) { return '<button type="button" data-rb="set:' + x[0] + '" aria-pressed="' + (st.set === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
    '<p class="rb-off" id="rboff" role="status" hidden>No signal. Answers and page numbers still work. The books won\u2019t open until you\u2019re back online.</p><div id="rbb" aria-live="polite"></div>';
  function to(h) { if (location.hash === h || (!h && !location.hash)) paint(true); else if (h) location.hash = h; else { history.pushState(null, '', location.pathname + location.search); paint(true); } }
  document.getElementById('rbf').addEventListener('submit', function (e) { e.preventDefault(); var i = document.getElementById('rbq'), q = i.value.trim(); if (!q) { i.focus(); return; } i.blur(); to('#q=' + encodeURIComponent(q)); });
  $.addEventListener('click', function (e) {
    var b = e.target.closest('[data-rb]'); if (!b) return; var a = b.dataset.rb, i = a.indexOf(':'), k = i < 0 ? a : a.slice(0, i), v = a.slice(i + 1);
    if (k === 'home') return to('');
    if (k === 'set') { st.set = v; try { localStorage.setItem(LS, JSON.stringify({ set: v })); } catch (x) {} $.querySelectorAll('.rb-set button').forEach(function (n) { n.setAttribute('aria-pressed', String(n === b)); }); paint(); return; }
    to('#' + k + '=' + encodeURIComponent(v));
  });
  addEventListener('hashchange', function () { paint(true); }); addEventListener('popstate', function () { paint(true); });
  addEventListener('online', function () { paint(); }); addEventListener('offline', function () { paint(); });
  paint(); window.zRules = { ask: ask, pages: pages, SURE: SURE, MAYBE: MAYBE, sure: sure };
  try { if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js'); } catch (e) {}
})();

/* Basepaths bell (Dec 19, 2026): "what's new" inside the app. A bell on each person's first screen with a count,
   and a list: events today and tomorrow (the reminder), Coach's latest announcement, homework to do, IOU packs,
   and for coaches: team requests, arm-pain flags and who can't make the next event.
   Everything is worked out from what the app already has on the phone. Nothing here talks to the team database,
   and what's been seen is remembered on the phone. Loaded after simple.js; if anything in here fails the app carries on.
   Dec 31, 2026: new design (bell.css). "Needs you" comes first, with the answer right on it; chat is one line per chat;
   anything can be cleared, one at a time or all at once (dz_push_clear, supabase/basepaths-chat-joining.sql; without it, on this phone only). */
(function () {
  if (typeof render !== 'function' || !document.documentElement.classList.contains('simple')) return;
  function safe(f, d) { try { var v = f(); return v == null ? d : v; } catch (e) { return d; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function role() { return safe(function () { return S.peek ? '' : !S.who || S.who === 'pending' ? '' : S.who === 'coach' ? 'coach' : S.who === 'parent' ? 'parent' : 'player'; }, ''); }
  var HOME = { player: 'home', parent: 'fam', coach: 'ztoday' };
  function key() { return 'bp-bell-' + safe(function () { return (BP.org && BP.org.id) || 'team'; }, 'team') + '-' + safe(function () { return String(S.who); }, ''); }
  function seen() { try { return JSON.parse(localStorage.getItem(key()) || '{}') || {}; } catch (e) { return {}; } }
  function plus(d, n) { var x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
  function pl(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function first(n) { var w = String(n || '').split(' '); return /\d/.test(w[1] || '') ? w.join(' ') : w[0]; }
  function hwLine(p, t) {
    var L = (p.hw || []).filter(function (h) { return !h.done; }); if (!L.length) return null;
    var late = L.filter(function (h) { return (h.due || '') && h.due < t; }).length, due = L.map(function (h) { return h.due || ''; }).filter(Boolean).sort()[0];
    return { n: L.length, s: late ? pl(late, 'drill') + ' past due' : due ? 'Next one due ' + safe(function () { return nice(due); }, due) : 'Open Today to see them', k: L.map(function (h) { return h.aid || h.id; }).join(',').slice(0, 160) };
  }
  function items() {
    var r = role(), out = []; if (!r) return out;
    var t = safe(function () { return today(); }, ''), tm = t ? plus(t, 1) : '';
    var soon = safe(function () { return upcoming().filter(function (e) { return e.d <= tm; }).slice(0, 3); }, []);
    soon.forEach(function (e) {
      out.push({ k: 'ev:' + e.id + ':' + e.d + ':' + (e.time || ''), ic: 'cal', t: (e.d === t ? 'Today' : 'Tomorrow') + (e.time ? ' at ' + e.time : '') + ': ' + e.t, s: e.at || '', go: r === 'coach' ? 'ct:cal' : 'sched' });
      var who = r === 'coach' && window.zRsvpNames ? safe(function () { return zRsvpNames(e.id); }, '') : '';
      if (who) out.push({ k: 'out:' + e.id + ':' + who, ic: 'out', t: who, s: e.t + (e.d === t ? ', today' : ', tomorrow'), go: 'ct:cal' });
    });
    if (r === 'parent') {   /* the next event in the coming 3 days, until they've answered for each player */
      var ev = safe(function () { return upcoming().filter(function (e) { return e.d <= plus(t, 3); })[0]; }, null);
      if (ev && canRsvp()) safe(function () { return kidsOf(); }, []).forEach(function (p) {
        var a0 = answer(ev.id, p.id); if (a0 && !ASK[ev.id + p.id]) return;
        out = out.filter(function (x) { return x.k.indexOf('ev:' + ev.id + ':') !== 0; });
        out.push({ k: 'rsvp:' + ev.id + ':' + p.id, ic: 'cal', need: 1, t: 'Is ' + first(p.n) + ' coming ' + (ev.d === t ? 'today' : ev.d === tm ? 'tomorrow' : new Date(ev.d + 'T12:00').toLocaleDateString('en-US', { weekday: 'long' })) + '?', s: ev.t + (ev.time ? ', ' + ev.time : ''), ask: { e: ev.id, d: ev.d, p: p.id, a: a0 }, go: 'sched' });
      });
    }
    var a = safe(function () { return (S.ann || []).slice(-1)[0]; }, null);
    if (a && a.t && (!a.at || a.at >= plus(t, -7))) out.push({ k: 'ann:' + (a.id || '') + ':' + String(a.t).slice(0, 24), ic: 'ann', t: 'From Coach: ' + a.t, s: safe(function () { return nice(a.at); }, ''), go: 'znews' });
    if (r === 'player') {
      var p = safe(function () { return me(); }, null);
      if (p) {
        var h = hwLine(p, t); if (h) out.push({ k: 'hw:' + h.k, ic: 'hw', need: 1, t: pl(h.n, 'homework drill') + ' to do', s: h.s, go: 'home' });
        (p.gifts || []).forEach(function (g) { out.push({ k: 'gift:' + g.id, ic: 'gift', t: 'You won an IOU for a ' + safe(function () { return lvPack(g.pk); }, 'prize') + ' pack', s: 'Saved for you. It opens when card packs arrive.', go: 'home' }); });
      }
    }
    if (r === 'parent') safe(function () { return kidsOf(); }, []).forEach(function (p) {
      var h = hwLine(p, t); if (h) out.push({ k: 'hw:' + p.id + ':' + h.k, ic: 'hw', need: 1, t: first(p.n) + ' has ' + pl(h.n, 'homework drill') + ' to do', s: h.s, go: 'fam', kid: p.id });
    });
    if (r === 'coach') {
      var W = safe(function () { return accts().filter(function (u) { return u.status === 'pending'; }); }, []), more = safe(function () { return zReqCount(); }, 0) - W.length;
      W.forEach(function (u) { var kid = safe(function () { return zJoin.note(u.id); }, ''); out.push({ k: 'req:' + u.id, ic: 'req', need: 1, who: u.name, t: u.name + ' wants to join', s: ({ coach: 'As a coach', player: 'Player', parent: 'Parent', fan: 'Family member' }[u.role] || '') + (kid ? ' of ' + kid : ''), btn: 'Review', go: 'zreq' }); });
      if (more > 0) out.push({ k: 'more:' + more, ic: 'req', need: 1, t: pl(more, 'other team request') + ' waiting', s: 'People to match with a player', btn: 'Review', go: 'zreq' });
      safe(function () { return S.players || []; }, []).filter(function (p) { return p && p.pain; }).forEach(function (p) {
        out.push({ k: 'pain:' + p.id + ':' + (p.pain.aid || p.pain.at || ''), ic: 'arm', need: 1, t: first(p.n) + '\u2019s arm hurts', s: p.pain.note || ('Flagged' + (p.pain.from ? ' by ' + p.pain.from : '')), go: 'arm' });
      });
    }
    return out;
  }
  /* "Is Jake coming?": the same "Can't make it" list as the schedule (dz_rsvp_set). With sample data it's remembered until the page closes. */
  var ASK = {}, YES = {};
  function ansKey() { return key() + '-yes'; }
  function canRsvp() { return !net() || !!safe(function () { return zRsvp.ok; }, false); }
  function outs() { return safe(function () { return zRsvp.out; }, []) || []; }
  function answer(e, p) { if (outs().some(function (x) { return x.e === e && x.p === p; })) return 'no'; var Y = safe(function () { return JSON.parse(localStorage.getItem(ansKey()) || '{}'); }, {}); return Y[e + p] || YES[e + p] ? 'yes' : ''; }
  function setAnswer(q, going) {
    var done = function () {
      var L = outs().filter(function (x) { return !(x.e === q.e && x.p === q.p); }); if (!going) L.push({ e: q.e, p: q.p, d: q.d, note: '', by: '' });
      safe(function () { zRsvp.out = L; });
      var Y = safe(function () { return JSON.parse(localStorage.getItem(ansKey()) || '{}'); }, {}); if (going) Y[q.e + q.p] = 1; else delete Y[q.e + q.p]; try { localStorage.setItem(ansKey(), JSON.stringify(Y)); } catch (e) {}
      ASK[q.e + q.p] = 1; refresh(); toast(going ? 'Great, see you there' : 'Coach will see they can\u2019t make it');
    };
    if (S.peek) { toast('This is a preview. Nothing is saved.'); return; }
    if (!net()) return done();
    rpc('dz_rsvp_set', { p_tok: TOK, p_event: q.e, p_kid: q.p, p_out: !going, p_day: q.d, p_note: '' }).then(done, function () { toast('That didn\u2019t save. Try again.'); });
  }
  var SVG = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
  function ico(p) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>'; }
  var IC = { cal: ['#6A3BD6', '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'], out: ['#A8432F', '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>'], ann: ['#8A5A00', '<path d="M4 9v6h4l8 5V4L8 9z"/>'], hw: ['#1F7A63', '<path d="M4 12l5 5L20 6"/>'], gift: ['#8A5A00', '<path d="M3 8h18v4H3zM5 12h14v9H5zM12 8v13"/>'], req: ['#A33B6F', '<circle cx="10" cy="8" r="4"/><path d="M3 21c0-4 3-7 7-7M18 13v8M14 17h8"/>'], arm: ['#A8432F', '<path d="M12 3l10 18H2zM12 10v5M12 18v.5"/>'], form: ['#A33B6F', '<path d="M4 20l1-5L16 4l4 4L9 19z"/>'], chat: ['#23587F', '<path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-8l-4 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/>'] };
  /* Dec 20: the bell is all notifications: Right now (worked out on the phone, as before), Recent (what the team's
     notifications sent this person in the last 30 days: dz_push_inbox) and Settings (the same as More > Notifications). */
  var IN = { rows: null, at: 0, busy: false, off: false };
  function net() { return safe(function () { return !!(NET && TOK) && !S.peek; }, false); }
  function inKey() { return key() + '-in'; }
  function inSeen() { return +safe(function () { return localStorage.getItem(inKey()); }, 0) || 0; }
  function loadIn(force) {
    if (IN.busy || IN.off || !net() || typeof rpc !== 'function') return;
    if (!force && Date.now() - IN.at < 60000) return;
    IN.busy = true;
    rpc('dz_push_inbox', { p_tok: TOK }).then(function (r) { IN.rows = (r && r.items) || []; IN.at = Date.now(); IN.busy = false; badge(); refresh(); },
      function (e) { IN.busy = false; IN.at = Date.now(); if (/dz_push_inbox|PGRST202|schema cache|Could not find/i.test(String(e && e.message))) IN.off = true; if (!IN.rows) IN.rows = []; refresh(); });
  }
  /* ---- clearing ---- */
  function cleared() { return safe(function () { return JSON.parse(localStorage.getItem(key() + '-clr') || '{}'); }, {}) || {}; }
  function clear(keys, ids, upto) {
    var C = cleared(), live = {}; items().forEach(function (x) { live[x.k] = 1; });
    Object.keys(C).forEach(function (k) { if (k[0] !== '#' && !live[k]) delete C[k]; });   /* forget the ones that are over */
    keys.forEach(function (k) { C[k] = 1; }); ids.forEach(function (i) { C['#' + i] = 1; });
    try { localStorage.setItem(key() + '-clr', JSON.stringify(C)); } catch (e) {}
    IN.rows = IN.rows && IN.rows.filter(function (x) { return ids.indexOf(x.id) < 0; });
    if (net()) (upto ? [{ p_upto: upto }] : ids.map(function (i) { return { p_id: i }; })).forEach(function (a) { rpc('dz_push_clear', Object.assign({ p_tok: TOK }, a)).catch(function () {}); });
    refresh(); badge();
  }
  /* everything in the bell, as lines: what's on this phone, then what was sent (chat rolled up, repeats left out) */
  function lines() {
    var C = cleared(), L = items().filter(function (x) { return !C[x.k]; }), all = items(), s = SHOWN ? SHOWN.s0 : inSeen(), S0 = SHOWN ? SHOWN.S0 : seen(), chat = {}, out = [];
    var rows = (IN.rows || []).filter(function (x) { return !C['#' + x.id]; }), sent = rows.filter(function (x) { return x.kind === 'ann'; }).map(function (x) { return x.body; });
    L.forEach(function (x) { if (x.ic === 'ann' && sent.some(function (b) { return x.t.indexOf(b.slice(0, 60)) >= 0; })) return; x.new = !S0[x.k]; out.push(x); });
    rows.forEach(function (x) {
      var n = x.id > s, t = String(x.title || '').replace(/^[^A-Za-z0-9]+/, '');
      if (x.kind === 'join' && all.some(function (y) { return y.who && String(x.body).indexOf(y.who + ' ') === 0; })) return;   /* already up top, still waiting */
      var mt = x.kind === 'chat' && / mentioned you(?: \u00B7 (.+))?$/.exec(t);
      if (mt) { out.push({ ic: 'chat', t: first(t) + ' mentioned you' + (mt[1] ? ' in ' + mt[1] : ''), s: x.body, at: x.at, ids: [x.id], path: x.path, room: (String(x.path || '').match(/#(\w+)$/) || [])[1], new: n }); return; }
      if (x.kind === 'chat') {
        var key1 = (String(x.path || '').match(/#(\w+)$/) || [])[1] || (/ \u00B7 Everyone$/.test(t) ? 'all' : 'cp'), rm = (t.match(/ \u00B7 (.+)$/) || [])[1] || '', by = first(t), g = chat[key1];   /* a chat with one person has no name after the dot */
        if (!g) { g = chat[key1] = { ic: 'chat', room: key1, rm: rm, ids: [], by: [], at: x.at, s: x.body, path: x.path }; out.push(g); }
        g.ids.push(x.id); if (g.by.indexOf(by) < 0) g.by.push(by); g.new = g.new || n;
        g.t = g.ids.length > 1 ? g.ids.length + (rm ? ' messages in ' + rm : ' messages from ' + by) : rm ? by + ' in ' + rm : by + ' sent you a message'; if (g.ids.length > 1 && !rm) g.s = x.body && !g.s ? x.body : g.s; else if (g.ids.length > 1) g.s = g.by.slice(0, 2).join(', ') + (g.by.length > 2 ? ' and ' + (g.by.length - 2) + ' more' : ''); return;
      }
      out.push({ ic: { ann: 'ann', hw: 'hw', form: 'form', sched: 'cal', join: 'req', out: 'out', arm: 'arm' }[x.kind] || 'ann', t: x.kind === 'ann' ? 'From ' + t : t, s: x.body, at: x.at, ids: [x.id], path: x.path, new: n, need: x.kind === 'form' ? 1 : 0, btn: x.kind === 'form' ? 'Open form' : '' });
    });
    return out;
  }
  function unseen() { return lines().filter(function (x) { return x.new; }).length; }
  function badge() {
    var b = document.querySelector('.sm-bell'); if (!b) return; var n = unseen(), i = b.querySelector('i');
    b.classList.toggle('on', !!n); b.setAttribute('aria-label', n ? pl(n, 'new notification') + '. Open notifications' : 'Notifications');
    if (n) { if (!i) { i = document.createElement('i'); b.appendChild(i); } i.textContent = n > 9 ? '9+' : n; } else if (i) i.remove();
  }
  function place() {
    var r = role(), m = document.querySelector('#app > main'); if (!r || !m || safe(function () { return view; }, '') !== HOME[r]) return;
    loadIn(false);
    if (m.querySelector('.sm-bell')) { badge(); return; }
    var b = document.createElement('button'); b.type = 'button'; b.className = 'sm-bell'; b.dataset.bell = '1';
    b.innerHTML = SVG;
    var row = document.createElement('div'); row.className = 'sm-toprow';
    var tb = m.querySelector(':scope > .sm-teams');
    if (tb) { tb.before(row); row.append(tb, b); } else { row.classList.add('alone'); row.append(b); m.prepend(row); }
    badge();
  }
  function ago(t) {
    var d = (Date.now() - new Date(t).getTime()) / 6e4; if (!(d >= 0)) return '';
    if (d < 1) return 'Just now'; if (d < 60) return Math.round(d) + ' min ago'; if (d < 1440) return Math.round(d / 60) + ' hr ago';
    var n = Math.round(d / 1440); return n === 1 ? 'Yesterday' : n < 7 ? n + ' days ago' : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  var TAB = 'all', QUIET = null;
  function rowH(x, i) {
    var c = IC[x.ic] || IC.ann, q = x.ask;
    return '<li class="nb' + (x.new ? ' new' : '') + '"><button type="button" class="sm-bell-r" data-bell="go:' + i + '"><i style="background:' + c[0] + '">' + ico(c[1]) + '</i><span><b>' + E(x.t) + '</b>' + (x.s ? '<small>' + E(x.s) + '</small>' : '') + (x.at ? '<small class="sm-bell-t">' + E(ago(x.at)) + '</small>' : '') + '</span>' + (x.new ? '<em aria-label="New"></em>' : '') + '</button>' +
      '<button type="button" class="nb-x" data-bell="clr:' + i + '" aria-label="Clear: ' + E(x.t) + '">' + ico('<path d="M6 6l12 12M18 6L6 18"/>') + '</button>' +
      (q ? '<div class="nb-a"><button type="button" data-bell="yes:' + i + '" aria-pressed="' + (q.a === 'yes') + '">Going</button><button type="button" data-bell="no:' + i + '" aria-pressed="' + (q.a === 'no') + '">Can\u2019t make it</button></div>' : x.btn ? '<div class="nb-a"><button type="button" data-bell="go:' + i + '">' + E(x.btn) + '</button></div>' : '') + '</li>';
  }
  function body(L) {
    var x = '<button type="button" class="nb-i" data-bell="x" aria-label="Close">' + ico('<path d="M6 6l12 12M18 6L6 18"/>') + '</button>';
    if (TAB === 'set') return '<header><button type="button" class="nb-i" data-bell="tab:all" aria-label="Back to notifications">' + ico('<path d="M15 5l-7 7 7 7"/>') + '</button><h2>What you hear about</h2>' + x + '</header>' + (window.zNotifSettings ? safe(function () { return zNotifSettings.html(); }, '') : '') +
      (QUIET == null ? '' : '<button type="button" role="switch" class="nb-q" data-bell="quiet" aria-checked="' + QUIET + '"><span><b>Quiet hours, 8 PM to 8 AM</b><small>No chat alerts at night. They\u2019ll be in the bell. Announcements and schedule changes still come through.</small></span><i></i></button>');
    var h = '<header><h2>Notifications</h2><button type="button" class="nb-i" data-bell="tab:set" aria-label="Notification settings">' + ico('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>') + '</button>' + x + '</header>';
    var NSX = window.zNotifSettings; if (NSX && safe(function () { return NSX.need(); }, false)) h += safe(function () { return NSX.html(); }, '');   /* turning them on comes first until it's done */
    var tab = function (k, t) { return '<button type="button" data-bell="tab:' + k + '" aria-pressed="' + (TAB === k) + '">' + t + '</button>'; }, need = L.filter(function (y) { return y.need; }), day = new Date().toDateString();
    h += '<div class="nb-t">' + tab('all', 'All') + tab('need', 'Needs you' + (need.length ? ' (' + need.length + ')' : '')) + (L.length ? '<button type="button" class="nb-c" data-bell="clrall">Clear all</button>' : '') + '</div>';
    var sec = function (t, f) { var o = L.map(function (y, i) { return f(y) ? rowH(y, i) : ''; }).join(''); return o ? '<h3>' + t + '</h3><ul>' + o + '</ul>' : ''; }, H0 = sec('Needs you', function (y) { return y.need; });
    if (TAB !== 'need') H0 += sec('Coming up', function (y) { return !y.need && !y.at; }) + sec('Today', function (y) { return !y.need && y.at && new Date(y.at).toDateString() === day; }) + sec('Earlier', function (y) { return !y.need && y.at && new Date(y.at).toDateString() !== day; });
    return h + (H0 || '<p class="sm-bell-e">' + (net() && !IN.rows && !IN.off ? 'Loading\u2026' : 'You\u2019re all caught up.') + '</p>');
  }
  var SHOWN = null;
  function mark() { var S1 = seen(); items().forEach(function (x) { S1[x.k] = 1; }); var mx = (IN.rows || []).reduce(function (a, x) { return Math.max(a, x.id); }, SHOWN ? SHOWN.s0 : 0); try { localStorage.setItem(key(), JSON.stringify(S1)); localStorage.setItem(inKey(), String(mx)); } catch (e) {} }
  function refresh() {
    var d = document.getElementById('sm-bellsh'), c = d && d.querySelector('.sm-bell-c'); if (!c || !SHOWN) return;
    var y = c.scrollTop, f = document.activeElement, fk = f && c.contains(f) && f.dataset.bell; d._items = lines(); c.innerHTML = body(d._items); c.scrollTop = y; mark(); badge();
    if (fk) { var g = c.querySelector('[data-bell="' + fk + '"]') || c.querySelector('[data-bell=x]'); if (g) g.focus({ preventScroll: true }); }
  }
  window.zBellRefresh = refresh;
  function open() {
    var old = document.getElementById('sm-bellsh'); if (old) old.remove();
    SHOWN = { S0: seen(), s0: inSeen() }; TAB = 'all'; ASK = {};
    var d = document.createElement('div'); d.id = 'sm-bellsh'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Notifications');
    d.innerHTML = '<div class="sm-bell-c"></div>'; document.body.appendChild(d); refresh(); d.querySelector('[data-bell=x]').focus({ preventScroll: true });
    if (window.zPush && zPush.tidy) zPush.tidy();
    loadIn(true); if (window.zNotifSettings) safe(function () { zNotifSettings.load(); });
    if (net() && window.zPush) zPush.prefs().then(function (r) { QUIET = !(r.kinds && r.kinds.quiet === false); refresh(); }, function () {}); else QUIET = QUIET == null ? true : QUIET;
  }
  function close() { var d = document.getElementById('sm-bellsh'); if (d) d.remove(); SHOWN = null; ASK = {}; badge(); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-bell]');
    if (!b) { if (e.target.id === 'sm-bellsh') close(); return; }
    e.preventDefault(); e.stopPropagation();
    var k = b.dataset.bell;
    if (k === '1') { safe(open); return; }
    if (k === 'x') { close(); return; }
    var d = document.getElementById('sm-bellsh'), a = k.split(':'), x = d && d._items && d._items[+a[1]];
    if (a[0] === 'tab') { TAB = a[1]; refresh(); d.querySelector('.sm-bell-c').scrollTop = 0; return; }
    if (a[0] === 'quiet') { var on = !QUIET; if (S.peek) return; if (!net()) { QUIET = on; refresh(); return; } zPush.prefs({ quiet: on }).then(function (r) { if (!r.kinds || r.kinds.quiet == null) { toast('Quiet hours aren\u2019t switched on for your team yet.'); return; } QUIET = r.kinds.quiet; refresh(); }, function () { toast('That didn\u2019t save. Try again.'); }); return; }
    if (a[0] === 'clrall') { var ids = [].concat.apply([], d._items.map(function (y) { return y.ids || []; })); clear(d._items.filter(function (y) { return y.k; }).map(function (y) { return y.k; }), ids, ids.length ? Math.max.apply(null, ids) : 0); return; }
    if (!x) return;
    if (a[0] === 'clr') { clear(x.k ? [x.k] : [], x.ids || []); return; }
    if (a[0] === 'yes' || a[0] === 'no') { setAnswer(x.ask, a[0] === 'yes'); return; }
    if (a[0] !== 'go') return;
    close();
    safe(function () {
      if (x.kid) window._kid = x.kid;
      if (x.room || /^parents-chat\//.test(x.path || '')) { location.href = '../parents-chat/' + (x.room ? '#' + x.room : ''); return; }
      var g = x.go || (String(x.path || '').match(/#go=([\w:]+)/) || [])[1] || HOME[role()];
      if (/^ct:/.test(g)) { window._ct = g.slice(3); go('team'); } else if (safe(function () { return view; }, '') === g) render(); else go(g);
    });
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  var _r = render;
  render = function () { _r.apply(this, arguments); try { place(); } catch (e) {} };
  try { place(); } catch (e) {}
})();

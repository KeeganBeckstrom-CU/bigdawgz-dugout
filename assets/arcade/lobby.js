/* The Team Lobby: play teammates in any arcade game. Database side: supabase/basepaths-game-rooms.sql.
   A game opens it with
     Lobby.open({ game: 'derby3', box: element, P: Profile, unit: 'HR', words: {turns, tie...}, back: fn, play: fn(room, from, report) })
   and, while somebody plays, calls report(score, tie, used, done). `from` is where a cup turn left off.
   Only players on the same team are ever in here. There is no typing between players.
   With sample data (the test copy) made-up teammates join and play, and nothing leaves the phone. */
(function () {
  var LV = ['Easy', 'Medium', 'Hard', 'Expert'], PLACE = ['', '1st', '2nd', '3rd'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function th(n) { return PLACE[n] || n + 'th'; }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var SAY = { rooms_off: 'Coach has team games turned off right now.', players_only: 'This part is for players.', not_claimed: 'Pick your name on the roster in the app first.', gone: 'That room has closed.', started: 'They already started. Join the next one.', full: 'That room is full.', cup_open: 'There’s already a cup going.', slow_down: 'That’s a lot of rooms. Take a break and try again soon.', need_two: 'You need at least one teammate.', not_yours: 'Only the player who opened the room can start it.', signed_out: 'Sign in to play with your team.', not_ready: 'The Team Lobby isn’t open for your team yet.', offline: 'Can’t reach your team. Check your connection.' };

  /* ---------- the team database ---------- */
  function net() { return window.BP_TEST ? window.BP_REALNET || null : (window.zTeamSync || {}).cfg || null; }
  function rpc(fn, a) {
    var c = net(), tok = get('dz-mirror-tok'); if (!tok || tok === 'dz-token') tok = get('dz-token'); if (!tok) return Promise.reject(new Error('signed_out')); a.p_tok = tok;
    return fetch(c.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: c.key, 'Content-Type': 'application/json' }, body: JSON.stringify(a) }).then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { if (r.ok) return j; throw new Error(j && (j.code === 'PGRST202' ? 'not_ready' : j.message) || 'offline'); }); }, function () { throw new Error('offline'); });
  }

  /* ---------- sample data: teammates who aren't really there ---------- */
  function Sim(P) {
    var T = P.team || {}, coach = T.who === 'coach', my = { id: P.data.id || 'me', n: P.data.n || 'You', num: P.data.num }, crew = (T.players || []).filter(function (p) { return p.id !== my.id && p.n && !p.tmp; }).slice(0, 9).map(function (p) { return { id: p.id, n: p.n, num: p.num }; });
    if (crew.length < 3) crew = [['Sam', 4], ['Riley', 12], ['Jordan', 21], ['Casey', 8]].map(function (c, i) { return { id: 'sim' + i, n: c[0], num: c[1] }; });
    var rooms = [], recent = [], KEY = 'bp-lobby-sample';
    function seat(p, me) { return { id: p.id, n: p.n, num: p.num, me: !!me, score: 0, tie: 0, used: 0, done: false, place: null, xp: 0, q: .25 + Math.random() * .4, next: 0 }; }
    function room(o) { return Object.assign({ id: 'r' + Math.random().toString(36).slice(2), game: o.game, kind: 'now', lv: 0, turns: 5, seed: 1 + Math.floor(Math.random() * 50000), prize: '', status: 'open', by: '', mine: false, seats: [], t0: Date.now() }, o); }
    function turn(s, r) { s.used++; if (Math.random() < s.q) { s.score++; s.tie = Math.max(s.tie, 372 + Math.round(Math.pow(Math.random(), 2) * 95)); } if (s.used >= r.turns) s.done = true; }
    function finish(r) {
      r.status = 'done'; var L = r.seats.filter(function (s) { return s.used; }).sort(function (a, b) { return b.score - a.score || b.tie - a.tie; }), n = L.length, top = r.kind === 'week' ? [100, 60, 40] : [30, 20, 15];
      L.forEach(function (s) { s.place = 1 + L.filter(function (o) { return o.score > s.score || o.score === s.score && o.tie > s.tie; }).length; s.xp = n < 2 ? 0 : s.place <= 3 && s.place < n ? top[s.place - 1] : 10; s.done = true; if (s.me && s.xp) P.award(s.xp); });
      rooms = rooms.filter(function (x) { return x !== r; }); if (n) recent.unshift(r); recent = recent.slice(0, 5); keep();
    }
    function keep() { try { localStorage.setItem(KEY, JSON.stringify(rooms.filter(function (r) { return r.kind === 'week'; }))); } catch (e) {} }
    function step() {
      var now = Date.now(); rooms.slice().forEach(function (r) {
        if (r.kind === 'week') { if (now > r.ends) finish(r); return; }
        if (r.status === 'open') { if (r.mine && r.seats.length < 4 && now - r.t0 > 2200 * r.seats.length) { var free = crew.filter(function (c) { return !r.seats.some(function (s) { return s.id === c.id; }); }); if (free.length) r.seats.push(seat(free[Math.floor(Math.random() * free.length)])); } if (!r.mine && r.in && now - r.in > 4500) begin(r); }
        if (r.status === 'live' && now > r.start) { r.seats.forEach(function (s) { if (s.me || s.done) return; if (!s.next) s.next = r.start + 4000 + Math.random() * 3000; while (now > s.next && !s.done) { turn(s, r); s.next += 5500 + Math.random() * 4000; } }); if (r.seats.every(function (s) { return s.done; })) finish(r); }
      });
    }
    function begin(r) { r.status = 'live'; r.start = Date.now() + 5000; }
    function out(r) { var o = JSON.parse(JSON.stringify(r)); o.start_ms = r.start ? r.start - Date.now() : null; o.left_ms = r.ends ? r.ends - Date.now() : 0; o.seats.sort(function (a, b) { return b.score - a.score || b.tie - a.tie; }); return o; }
    function cup(game, prize, by) { var r = room({ game: game, kind: 'week', status: 'live', turns: 10, prize: prize, by: by, ends: Date.now() + 6 * 864e5 }); if (!coach) crew.slice(0, 5).forEach(function (c) { var s = seat(c); while (!s.done) turn(s, r); r.seats.push(s); }); return r; }
    function find(id) { var r = rooms.concat(recent).filter(function (x) { return x.id === id; })[0]; if (!r) throw new Error('gone'); return r; }
    function mine(r) { return r.seats.filter(function (s) { return s.me; })[0]; }
    try { rooms = JSON.parse(get(KEY) || '[]') || []; } catch (e) {}
    return function (fn, a) {
      return new Promise(function (ok) { setTimeout(ok, 60); }).then(function () {
        step(); if (T.duelsOff && fn !== 'dz_room_list') throw new Error('rooms_off'); var r;
        if (fn === 'dz_room_list') {
          if (!coach && !rooms.some(function (x) { return x.kind === 'week'; }) && !recent.some(function (x) { return x.kind === 'week'; })) { rooms.push(cup(a.p_game, 'Coach buys the winner a slushie', 'Coach')); keep(); }
          if (!coach && !rooms.some(function (x) { return x.kind === 'now'; })) { var h = crew[0]; rooms.push(room({ game: a.p_game, by: h.n, seats: [seat(h), seat(crew[1])] })); }
          return { off: !!T.duelsOff, coach: coach, rooms: rooms.map(out), recent: recent.map(out) };
        }
        if (fn === 'dz_room_make') { if (a.p_kind === 'week' && rooms.some(function (x) { return x.kind === 'week'; })) throw new Error('cup_open'); if (a.p_kind === 'week') { r = cup(a.p_game, coach ? a.p_prize : '', my.n); r.lv = a.p_lv; r.turns = a.p_turns; if (coach) r.seats = crew.slice(0, 4).map(function (c) { var s = seat(c); while (!s.done) turn(s, r); return s; }); } else { rooms = rooms.filter(function (x) { return !(x.mine && x.status === 'open'); }); r = room({ game: a.p_game, lv: a.p_lv, turns: a.p_turns, by: my.n, mine: true, seats: [seat(my, true)] }); } rooms.push(r); keep(); return out(r); }
        r = find(a.p_id); var s = mine(r);
        if (fn === 'dz_room_join') { if (!s) { if (r.kind === 'now' && r.status !== 'open') throw new Error('started'); r.seats.push(seat(my, true)); r.in = Date.now(); keep(); } return out(r); }
        if (fn === 'dz_room_start') { if (r.seats.length < 2) throw new Error('need_two'); if (r.status === 'open') begin(r); return out(r); }
        if (fn === 'dz_room_tick') { if (s && !s.done && a.p_score != null && r.status === 'live') { s.score = Math.max(s.score, a.p_score); s.tie = Math.max(s.tie, a.p_tie || 0); s.used = Math.max(s.used, a.p_used || 0); s.done = !!a.p_done; step(); keep(); } return out(r); }
        if (fn === 'dz_room_leave') { if (coach) finish(r); else if (r.status === 'open') { if (r.mine) rooms = rooms.filter(function (x) { return x !== r; }); else r.seats = r.seats.filter(function (x) { return !x.me; }), r.in = 0; } else if (s && !s.done) { if (s.used) s.done = true; else r.seats = r.seats.filter(function (x) { return x !== s; }); } keep(); return { ok: true }; }
      });
    };
  }

  /* ---------- the screens ---------- */
  var sims = {};
  function open(o) {
    var W = Object.assign({ turns: 'swings', Turns: 'Swings', tie: 'Ties go to the longest homer.', same: 'Everyone gets the same pitches', busy: 'Scores update as they swing' }, o.words || {}), real = !!net(), key = o.game, call = real ? rpc : sims[key] || (sims[key] = Sim(o.P)), timer = 0, shut = false, busy = false, view = 'list', cur = null, seen = '', form = { kind: 'now', lv: o.lv || 0, turns: 5 }, note = '', coach = false, last = null;
    function api(fn, a) { a = a || {}; if (fn === 'list' || fn === 'make') a.p_game = key; return call('dz_room_' + fn, a); }
    function err(e) { return SAY[e && e.message] || (/signed|session/i.test(e && e.message || '') ? SAY.signed_out : 'That didn’t work. Try again.'); }
    function again(ms) { clearTimeout(timer); if (!shut) timer = setTimeout(poll, ms); }
    function paint(h) { if (h !== seen) { var b = o.box(), at = b && b.scrollTop, f = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.l, inp = b && b.querySelector('input'), v = inp ? inp.value : null, typing = inp && inp === document.activeElement; seen = h; o.show(h); b = o.box(); b.scrollTop = at || 0; var i2 = b.querySelector('input'); if (i2 && v != null) { i2.value = v; if (typing) i2.focus(); } else if (f) { var t = b.querySelector('[data-l="' + f + '"]'); if (t) t.focus({ preventScroll: true }); } } }
    function mine(r) { return r.seats.filter(function (s) { return s.me; })[0]; }
    function head(t, sub) { return '<header class="lbh"><button type="button" class="lbx" data-l="back" aria-label="Back"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><div><h2>' + t + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div></header>' + (note ? '<p class="lbn" role="status">' + esc(note) + '</p>' : ''); }
    function left(ms) { var d = ms / 864e5; return d >= 1.5 ? Math.round(d) + ' days left' : d >= 1 ? '1 day left' : ms > 36e5 ? Math.round(ms / 36e5) + ' hours left' : 'Closing soon'; }
    function table(r, n) {
      var L = r.seats, k = 0; if (!L.length) return '';
      return '<ol class="lbt">' + L.slice(0, n || 12).map(function (s, i) { if (!i || s.score !== L[i - 1].score || s.tie !== L[i - 1].tie) k = i + 1; return '<li class="' + (s.me ? 'me' : '') + '"><i>' + (r.status === 'open' ? '' : k) + '</i><span>' + esc(s.n) + (s.num != null ? ' <small>#' + esc(s.num) + '</small>' : '') + '</span>' + (r.status === 'open' ? '<em>In</em>' : (r.status === 'done' && s.xp ? '<em>+' + s.xp + ' XP</em>' : s.done || !s.used && r.kind === 'week' ? '' : '<em>' + s.used + ' of ' + r.turns + '</em>') + '<b>' + s.score + '</b>') + '</li>'; }).join('') + '</ol>';
    }
    function list(r) {
      if (r.off) return head('Team Lobby') + '<p class="lbe">' + SAY.rooms_off + '</p>';
      var cup = r.rooms.filter(function (x) { return x.kind === 'week'; })[0], now = r.rooms.filter(function (x) { return x.kind === 'now'; }), h = head('Team Lobby', W.same);
      if (cup) { var me = mine(cup), done = me && me.done; h += '<section class="lbc"><p class="lbk">Team Cup <span>' + left(cup.left_ms) + '</span></p><h3>' + (cup.prize ? esc(cup.prize) : '100 XP to the winner') + '</h3><p>One turn each. ' + cup.turns + ' ' + W.turns + ' on ' + LV[cup.lv] + '.' + (cup.prize ? ' Plus 100, 60 and 40 XP for the top three.' : ' 60 and 40 XP for second and third.') + '</p>' + table(cup, 5) + (r.coach ? '<button type="button" class="lbb" data-l="close:' + cup.id + '">End the cup and give out XP</button>' : done ? '<p class="lbk">Your turn is in. Check back to see if it holds up.</p>' : '<button type="button" class="lbg" data-l="cup:' + cup.id + '">' + (me && me.used ? 'Finish your turn' : 'Take your turn') + '</button>') + '</section>'; }
      if (!r.coach) h += '<h3 class="lbs">Play right now</h3>' + (now.length ? now.map(function (x) { return '<button type="button" class="lbr" data-l="join:' + x.id + '"' + (x.status !== 'open' && !mine(x) ? ' disabled' : '') + '><span><b>' + (x.mine ? 'Your' : esc(x.by) + '’s') + ' game</b><small>' + LV[x.lv] + ', ' + x.turns + ' ' + W.turns + ', ' + x.seats.length + (x.seats.length === 1 ? ' player' : ' players') + '</small></span><em>' + (x.status === 'open' ? 'Join' : mine(x) ? 'Back in' : 'Playing') + '</em></button>'; }).join('') : '<p class="lbe">No games open. Start one and your teammates will see it here.</p>') + '<button type="button" class="lbg" data-l="new:now">Start a game</button>';
      if (!cup) h += '<button type="button" class="lbb" data-l="new:week">Start a week-long Team Cup</button>';
      if (r.recent.length) h += '<h3 class="lbs">Last results</h3>' + r.recent.slice(0, 3).map(function (x) { var w = x.seats.filter(function (s) { return s.place === 1; }).map(function (s) { return esc(s.n); }), m = mine(x); return '<p class="lbw"><b>' + w.join(' and ') + '</b> won ' + (x.kind === 'week' ? 'the Team Cup' : 'a game of ' + x.seats.length) + (m && m.place > 1 ? '. You were ' + th(m.place) : '') + '</p>'; }).join('');
      return h;
    }
    function seg(k, opts, on) { return '<div class="d3seg">' + opts.map(function (x) { return '<button type="button" data-l="' + k + ':' + x[0] + '" aria-pressed="' + (x[0] === on) + '">' + x[1] + '</button>'; }).join('') + '</div>'; }
    function make() { var week = form.kind === 'week'; return head(week ? 'New Team Cup' : 'New game', week ? 'Open for 7 days. Everybody gets one turn.' : 'Up to 12 teammates at once') + '<div class="lbf"><span>Level</span>' + seg('lv', [[0, 'Easy'], [1, 'Med'], [2, 'Hard'], [3, 'Expert']], form.lv) + '</div><div class="lbf"><span>' + W.Turns + '</span>' + seg('turns', [[5, '5'], [10, '10']], form.turns) + '</div>' + (week && coach ? '<label class="lbp"><span>Prize for the winner (optional)</span><input maxlength="80" placeholder="Bats first on Saturday"></label>' : '') + '<button type="button" class="lbg" data-l="make">' + (week ? 'Start the cup' : 'Open the room') + '</button>'; }
    function wait(r) { var n = r.seats.length, s = Math.ceil((r.start_ms || 0) / 1000); return head(r.mine ? 'Your game' : esc(r.by) + '’s game', LV[r.lv] + ', ' + r.turns + ' ' + W.turns) + (r.status === 'live' ? '<p class="lbcount">' + Math.max(1, s) + '</p>' : '') + table(r) + (r.status === 'live' ? '' : r.mine ? '<button type="button" class="lbg" data-l="start"' + (n < 2 ? ' disabled' : '') + '>' + (n < 2 ? 'Waiting for a teammate' : 'Start with ' + n + ' players') + '</button>' : '<p class="lbe">Waiting for ' + esc(r.by) + ' to start.</p>') + '<button type="button" class="lbb" data-l="leave">' + (r.mine ? 'Close the room' : 'Leave') + '</button>'; }
    function result(r) {
      var m = mine(r) || {}, over = r.status === 'done', tie = over && r.seats.filter(function (s) { return s.place === 1; }).length > 1;
      return head(over ? m.place === 1 ? tie ? 'Tied for first' : 'You won' : 'You finished ' + th(m.place) : r.kind === 'week' ? 'Your turn is in' : 'Waiting for the rest', over ? '' : r.kind === 'week' ? m.score + ' ' + o.unit + '. The cup closes in ' + left(r.left_ms).replace(' left', '').toLowerCase() + '.' : W.busy) + table(r) + '<p class="lbe">' + W.tie + '</p><button type="button" class="lbg" data-l="back">Back to the lobby</button>';
    }
    function draw() { paint(view === 'list' ? last ? list(last) : head('Team Lobby') + '<p class="lbe">Finding your team…</p>' : view === 'make' ? make() : view === 'wait' ? wait(cur) : view === 'end' ? result(cur) : seen); }
    function begin(r, from) { clearTimeout(timer); view = 'play'; cur = r; seen = ''; o.play(r, from, report); }
    function poll() {
      if (shut || busy) return again(600); var v = view; if (v === 'make' || v === 'off') return;
      var p = v === 'list' ? api('list').then(function (r) { last = r; coach = !!r.coach; }) : v === 'play' ? tick() : api('tick', { p_id: cur.id }).then(function (r) { cur = r; });
      p.then(function () { if (shut || view !== v) return; if (v === 'wait' && cur.status === 'live' && cur.start_ms <= 0) return begin(cur, null); if (v !== 'play') draw(); if (v === 'end' && cur.status === 'done') { if (o.snd) o.snd(mine(cur) && mine(cur).place === 1); return; } again(v === 'list' ? 4000 : v === 'wait' ? cur.status === 'live' ? 400 : 1500 : v === 'end' && cur.kind === 'week' ? 8000 : 1800); },
        function (e) { if (shut || view !== v) return; if (v === 'play') return again(2500); if (e.message === 'gone') { note = v === 'wait' ? 'That room has closed.' : ''; view = 'list'; seen = ''; return poll(); } if (v === 'list' && !last) { view = 'off'; paint(head('Team Lobby') + '<p class="lbe">' + esc(err(e)) + '</p>' + (e.message === 'offline' ? '<button type="button" class="lbg" data-l="retry">Try again</button>' : '')); return; } again(3000); });
    }
    /* what my phone says about my turn; kept until the team has it */
    var my = null, gotAt = 0;
    function tick() { var s = my; return api('tick', s ? { p_id: cur.id, p_score: s[0], p_tie: s[1], p_used: s[2], p_done: s[3] } : { p_id: cur.id }).then(function (r) { cur = r; if (o.board) o.board(r); if (s && s[3] && view === 'play') { view = 'end'; seen = ''; draw(); if (cur.status !== 'done') again(1500); else if (o.snd) o.snd(mine(cur) && mine(cur).place === 1); } }); }
    function report(score, tie, used, done) { my = [score, Math.round(tie), used, !!done]; if (done) { view = 'play'; seen = ''; paint(head('Sending your score') + '<p class="lbe">Hang on a second.</p>'); } again(done ? 0 : 50); }
    function act(p) { busy = true; note = ''; p.then(function () { busy = false; }, function (e) { busy = false; note = err(e); seen = ''; draw(); again(1500); }); }
    function click(ev) {
      var b = ev.target.closest('[data-l]'); if (!b || shut) return false; var d = b.dataset.l.split(':'), v = d[1]; if (o.tap) o.tap();
      if (busy) return true;
      if (d[0] === 'back') { note = ''; if (view === 'list' || view === 'off') { close(); o.back(); } else if (view === 'wait' && cur.status === 'open') leave(); else { my = null; view = 'list'; seen = ''; draw(); again(0); } }
      if (d[0] === 'retry') { view = 'list'; draw(); again(0); }
      if (d[0] === 'new') { form.kind = v; form.turns = v === 'week' ? 10 : 5; view = 'make'; draw(); }
      if (d[0] === 'lv' || d[0] === 'turns') { form[d[0]] = +v; draw(); }
      if (d[0] === 'make') { var i = o.box().querySelector('input'); act(api('make', { p_kind: form.kind, p_lv: form.lv, p_turns: form.turns, p_prize: i ? i.value : '' }).then(function (r) { my = null; if (r.kind === 'week') { view = 'list'; } else { cur = r; view = 'wait'; } draw(); again(r.kind === 'week' ? 0 : 1200); })); }
      if (d[0] === 'join' || d[0] === 'cup') act(api('join', { p_id: v }).then(function (r) { my = null; cur = r; var m = mine(r); if (r.kind === 'week' || r.status === 'live' && m && m.used && !m.done) return begin(r, m.used ? m : null); view = m && m.done ? 'end' : 'wait'; draw(); again(400); }));
      if (d[0] === 'start') act(api('start', { p_id: cur.id }).then(function (r) { cur = r; draw(); again(400); }));
      if (d[0] === 'leave') leave();
      if (d[0] === 'close') { if (b.dataset.sure) act(api('leave', { p_id: v }).then(function () { again(0); })); else { b.dataset.sure = 1; b.textContent = 'Tap again to end it for everyone'; } }
      return true;
    }
    function leave() { act(api('leave', { p_id: cur.id }).then(function () { view = 'list'; seen = ''; draw(); again(0); })); }
    function close() { shut = true; clearTimeout(timer); }
    o.host.addEventListener('click', click);
    draw(); poll();
    return { close: function () { if (!shut && cur && (view === 'wait' && cur.status === 'open' || view === 'play' && cur.kind === 'now')) api('leave', { p_id: cur.id }).catch(function () {}); close(); o.host.removeEventListener('click', click); } };
  }
  window.Lobby = { open: open };
})();

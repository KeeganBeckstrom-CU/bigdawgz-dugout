/* Basepaths painted park: home screen behavior */
(function () {
  var app = document.getElementById('app');
  var world = document.getElementById('world');
  var cam = document.getElementById('cam');

  /* Fit the park to the phone. Home plate (the daily chest) always sits just above the
     bottom bar, and the Scoreboard sign always sits just below the top bar, so nothing overlaps. */
  var IMG_RATIO = 1456 / 814;
  var CHEST_Y = .77, CHEST_BELOW = 14;    // lowest signs (Museum, Film Room) sit just above the bottom bar
  var SCORE_Y = .265, SIGN_H = 104;       // scoreboard sign height above its post
  function layout() {
    var w = app.clientWidth, h = app.clientHeight;
    var hud = document.querySelector('.hud').offsetHeight;
    var dk = document.querySelector('.dock'), dock = dk ? dk.offsetHeight : 24;   /* no bottom bar on the park (Nov 30) */
    var wh = w * IMG_RATIO;
    var maxTop = (h - dock - 12) - (CHEST_Y * wh + CHEST_BELOW);   // keep the chest above the dock
    var minTop = (hud + 8) - (SCORE_Y * wh - SIGN_H);              // keep the scoreboard sign under the top bar
    var top = Math.min(maxTop, Math.max(minTop, (h - wh) / 2 + 40));
    world.style.setProperty('--world-top', Math.round(top) + 'px');
    app.classList.toggle('short', maxTop < minTop);
  }
  window.addEventListener('resize', layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  layout();

  /* Homework count on the center sign (players: their own open homework for today and before) */
  try {
    var hw = (Profile.linked && Profile.data.hw) || [], t0 = Profile.today();
    var open = hw.filter(function (h) { return h && !h.done && (!h.on || h.on <= t0); }).length;
    var hn = document.getElementById('hwn');
    if (Profile.linked) { hn.hidden = false; hn.textContent = open ? open + ' to do' : 'All done ✓'; hn.classList.toggle('done', !open); }
  } catch (e) {}

  /* XP and level from this device's saved progress */
  var L = Profile.level();
  document.getElementById('xp').textContent = Profile.data.xp.toLocaleString();
  document.getElementById('lvlFill').style.width = L.pct + '%';
  document.getElementById('lvlName').textContent = 'Lv ' + L.num;
  document.getElementById('lvlTrack').setAttribute('aria-label', L.n + ', ' + Math.round(L.pct) + '% to ' + (L.next || 'the top'));

  /* Mute */
  var mute = document.getElementById('mute');
  function paintMute() { mute.classList.toggle('muted', Sound.muted); mute.setAttribute('aria-label', Sound.muted ? 'Turn sound on' : 'Mute sound'); }
  mute.addEventListener('click', function () { Sound.setMuted(!Sound.muted); paintMute(); if (!Sound.muted) Sound.pop(); });
  paintMute();

  /* Tap anything: a wood knock, the camera dives toward it, then its page opens */
  document.querySelectorAll('[data-go]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      var r = el.getBoundingClientRect(), a = app.getBoundingClientRect();
      cam.style.transformOrigin = ((r.left + r.width / 2 - a.left) / a.width * 100) + '% ' + ((r.top + r.height / 2 - a.top) / a.height * 100) + '%';
      Sound.knock(); Sound.whoosh();
      app.classList.add('diving');
      setTimeout(function () { window.location.href = el.getAttribute('href'); }, 480);
    });
  });
  /* Coming back with the browser's back button: undo the dive */
  window.addEventListener('pageshow', function () { app.classList.remove('diving'); });
})();

/* Who's signed in (from the team app) decides where each sign goes */
(function () {
  var who = Profile.who, T = Profile.team, coach = who === 'coach', parent = who === 'parent', player = !!who && !coach && !parent;
  var tok = false; try { tok = !!localStorage.getItem('dz-token') || (JSON.parse(localStorage.getItem('bp-accts') || '[]') || []).length > 0; } catch (e) {}
  /* signed in on this phone: every link goes straight to that spot (the app opens your team), never back to "Who's here?" */
  var A = 'app/#', R = function (to) { return who || tok ? A + 'go=' + to : A + 'signin'; };
  function set(sel, href) { var e = document.querySelector(sel); if (e) e.setAttribute('href', href); }
  set('a.sign[href="app/"]', coach ? R('team') : R('sched'));
  set('a.daily', coach ? A + 'go=team&a=ct:cal' : parent ? R('fam') : R('home'));
  var hs = document.getElementById('hwsub'); if (hs && coach) hs.textContent = 'Plan + assign'; else if (hs && parent) hs.textContent = 'Your player\'s plan';
  set('.dock a[href="locker/"]', parent ? R('fam') : R('locker'));
  set('.dock a[href="cards/"]', R('cards'));
  set('.dock a[href="packs/"]', R('cards'));
  set('a.more', coach ? R('more') : parent ? R('acct') : R('me'));
  var sb = document.querySelector('a.sign[href^="app/"] .board b'), ss = document.querySelector('a.sign[href^="app/"] .board small');
  if (coach && sb) { sb.textContent = "Coach's View"; ss.textContent = 'Team'; }
  else if (sb) { sb.textContent = 'Scoreboard'; ss.textContent = 'Schedule'; }
  var nm = document.getElementById('teamName');
  if (nm) nm.textContent = player && Profile.data.n ? Profile.data.n : (T && T.team) || 'BigDawgz 12U';
  var crest = document.querySelector('.crest');
  if (crest) {
    var b = document.createElement('a'); b.href = who || tok ? 'app/#teams' : 'app/#signin'; b.className = 'crestb'; b.setAttribute('aria-label', who || tok ? 'My teams and switch account' : 'Sign in');
    crest.parentNode.insertBefore(b, crest); b.appendChild(crest);
    if (!who && !tok) { var s = document.createElement('a'); s.href = 'app/#signin'; s.className = 'signin'; s.textContent = 'Sign in'; document.querySelector('.hud').appendChild(s); }
  }
})();

/* Film Room videos as homework.
   Each Film Room video gets a homework id "fm_<film id>" (Baseball IQ), so the coach can assign it
   like a drill. Players see it on Home; tapping it plays the video right there, and "I watched it"
   checks the homework off (+10 XP, same as the Film Room). Watching it in the Film Room counts too. */
(function () {
  if (typeof DR === 'undefined' || typeof S === 'undefined') return;
  var PRE = 'fm_';
  function safe(f, d) { try { return f(); } catch (e) { return d; } }
  function list() { return safe(function () { return films(); }, null) || (typeof FILMS !== 'undefined' ? FILMS : []); }
  function ytId(u) { var m = String(u || '').match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : ''; }
  function E(s) { return safe(function () { return esc(String(s == null ? '' : s)); }, ''); }

  /* register every film (built-in and coach-added) as an assignable item */
  function reg() {
    list().forEach(function (f) {
      var k = PRE + f[0];
      if (DR[k]) return;
      DR[k] = { id: k, c: 'iq', n: f[1], t: 0, lv: 0, who: 'solo', where: 'inside', eq: 'Phone or TV', why: f[4] || '', steps: [], cues: [], game: '', v: f[3], film: 1, fid: f[0], src: f[2] || '', sec: f[5] || '', len: f[6] || '', grown: f[7] === 'grown' };
    });
  }
  reg();
  window.zFilms = function () { reg(); return list().map(function (f) { return DR[PRE + f[0]]; }).filter(Boolean); };

  /* films are always "watch" homework; tidy any that came from the Assign tab */
  function tidy() {
    (S.players || []).forEach(function (p) { (p.hw || []).forEach(function (h) { if (String(h.id).indexOf(PRE) === 0) { if (h.mode !== 'watch') h.mode = 'watch'; if (!h.reps) h.reps = 'Film Room video'; } }); });
  }

  /* ---------- player: watch it right here ---------- */
  function openFilm(k) {
    var x = DR[k]; if (!x) return;
    var p = safe(function () { return me(); }, null), coach = safe(function () { return isCoach() || isParent(); }, false);
    var i = p && !coach ? p.hw.findIndex(function (h) { return h.id === k && !h.done; }) : -1;
    var seen = p && p.seen && p.seen[x.fid];
    var o = document.getElementById('zfilm'); if (!o) { o = document.createElement('div'); o.id = 'zfilm'; document.body.appendChild(o); }
    o.innerHTML = '<div class="zf-bg" data-zf-x></div><div class="zf-sh" role="dialog" aria-modal="true" aria-label="' + E(x.n) + '"><button class="zf-x" data-zf-x aria-label="Close">✕</button>' +
      '<small>Film Room' + (i >= 0 ? ' · Homework' : '') + '</small><h2>' + E(x.n) + '</h2>' +
      '<div class="zf-vid"><iframe src="https://www.youtube-nocookie.com/embed/' + ytId(x.v) + '?rel=0&modestbranding=1&playsinline=1" title="' + E(x.n) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>' +
      (x.src ? '<p class="zf-src">' + E(x.src) + '</p>' : '') + (x.why ? '<p>' + E(x.why) + '</p>' : '') +
      (coach ? '' : i >= 0 ? '<button class="zf-done" data-zf-done="' + k + '">I watched it · +10 XP</button>' : '<p class="zf-src">' + (seen ? '✓ You watched this one' : '') + '</p>') + '</div>';
    o.className = 'on'; document.documentElement.classList.add('zc-lock');
  }
  function closeFilm() { var o = document.getElementById('zfilm'); if (o) { o.className = ''; o.innerHTML = ''; } document.documentElement.classList.remove('zc-lock'); }

  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('[data-zf-x]')) { closeFilm(); return; }
    var d = e.target.closest('[data-zf-done]');
    if (d) {
      var p = me(), k = d.dataset.zfDone, i = p.hw.findIndex(function (h) { return h.id === k && !h.done; });
      if (i >= 0) { bpvWatched(p, i); p.seen = p.seen || {}; p.seen[DR[k].fid] = 1; save(); }
      closeFilm(); render(); return;
    }
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.dataset.a;
    /* any homework row or button for a film opens the player instead of the drill page */
    if (a.indexOf('drill:' + PRE) === 0) { e.preventDefault(); e.stopImmediatePropagation(); openFilm(a.slice(6)); return; }
    /* watched it in the Film Room: that checks off the homework too */
    if (a.indexOf('fseen:') === 0) {
      var fid = a.slice(6);
      setTimeout(function () { var p = me(); if (!p) return; var did = 0; (p.hw || []).forEach(function (h) { if (h.id === PRE + fid && !h.done) { h.done = today(); h.watched = 1; did = 1; } }); if (did) { save(); render(); } }, 0);
    }
    /* from the Film Room page (coach): assign this video */
    if (a.indexOf('zcfilm:') === 0) { e.preventDefault(); e.stopImmediatePropagation(); if (window.zCalAssign) zCalAssign([PRE + a.slice(7)]); }
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeFilm(); });

  /* Film Room videos as <optgroup>s, one per Film Room section */
  window.zFilmOptions = filmGroups;
  function filmGroups(cur, pre) {
    var F = zFilms(), S0 = (window.ZFILM && ZFILM.sections) || [['', 'Film Room videos']];
    return S0.map(function (s) {
      var L = F.filter(function (x) { return (x.sec || '') === s[0]; }); if (!L.length) return '';
      return '<optgroup data-zfg="1" label="' + E((pre || '') + s[1]) + '">' + L.map(function (x) { return '<option value="' + x.id + '"' + (cur === x.id ? ' selected' : '') + '>' + E(x.n) + (x.len ? ' (' + x.len + ')' : '') + '</option>'; }).join('') + '</optgroup>';
    }).join('');
  }
  /* Quick assign (Assign tab): Film Room videos in the drill list */
  function inject() {
    var sel = document.querySelector('#app select#qd'); if (!sel || sel.querySelector('[data-zfg]')) return;
    var cur = safe(function () { return qa.id; }, '');
    sel.insertAdjacentHTML('beforeend', filmGroups(cur, '🎬 '));
  }
  var r0 = render;
  render = function () { reg(); tidy(); r0(); safe(inject); };
})();

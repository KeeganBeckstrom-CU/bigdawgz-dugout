/* Coach's View → Activity (like the Cleary and WLN pitching apps' Total Activity).
   Players most recently active first: what they've done today and how long ago. Tap a player to see
   everything they did that day, with times, and step back day by day.
   Uses each player's activity log (p.feed, written by assets/team-sync.js) plus what the app already
   keeps (finished homework, drill log), so days before the log started still show something. */
(function () {
  if (typeof teamHTML !== 'function') return;
  var I = '../assets/img/', FX = { pickle: 'Pickle!', rundown: 'Pickle! (fielders)', derby: 'Home Run Derby', bases: 'Run the Bases', glove: 'Gold Glove', ace: 'Ace', corn: 'Can of Corn' };
  var EMO = { hw: '✅', drill: '⚾', game: '🎮', film: '🎬', lesson: '🏛️', quiz: '📝', xtra: '💪', xp: '⭐' };
  function E(s) { try { return esc(String(s == null ? '' : s)); } catch (e) { return ''; } }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dayOf(t) { return ymd(new Date(t)); }
  function shift(k, n) { var d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
  function clock(t) { return new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
  function ago(t) {
    var m = Math.round((Date.now() - new Date(t).getTime()) / 60000);
    if (m < 1) return 'just now'; if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60); if (h < 24) return h + ' hr ago';
    var d = Math.round(h / 24); return d === 1 ? 'yesterday' : d < 7 ? d + ' days ago' : new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function drill(id) { try { return (DR[id] && DR[id].n) || 'a drill'; } catch (e) { return 'a drill'; } }
  function game(k) { try { var g = (typeof GAMES !== 'undefined' ? GAMES : []).filter(function (x) { return x[0] === k; })[0]; if (g) return g[2]; } catch (e) {} return FX[k] || k; }
  function film(id) { try { return (DR['fm_' + id] && DR['fm_' + id].n) || 'a Film Room video'; } catch (e) { return 'a Film Room video'; } }
  function moment(id) { var m = (window.BP_MOMENTS || []).filter(function (x) { return x[0] === id; })[0]; return m ? m[3] : 'a history lesson'; }
  function what(e) {
    var id = e.id0 != null ? e.id0 : e.id;
    switch (e.k) {
      case 'hw': return (e.m === 'watch' || String(id).indexOf('fm_') === 0 ? 'Watched homework: ' : 'Finished homework: ') + drill(id);
      case 'drill': return 'Did a drill: ' + drill(id);
      case 'game': return 'Played ' + game(id) + (e.n > 1 ? ' ×' + e.n : '') + (e.hi ? ' · new high score' : '');
      case 'film': return 'Watched ' + film(id);
      case 'lesson': return 'History lesson: ' + moment(id);
      case 'quiz': return 'Week ' + id + ' history quiz · ' + e.s + ' right';
      case 'xtra': return 'Extra practice: ' + e.n;
      default: return 'Earned XP';
    }
  }
  /* everything a player did on day k: the log, plus older records with no time */
  function dayItems(p, k) {
    var L = (p.feed || []).filter(function (e) { return e.t && dayOf(e.t) === k; }).map(function (e) { return { t: e.t, k: e.k, txt: what(e), x: e.x }; });
    var has = {}; L.forEach(function (e) { has[e.txt] = 1; });
    (p.hw || []).forEach(function (h) { if (h.done === k) { var x = what({ k: 'hw', id: h.id, m: h.mode }); if (!has[x]) { L.push({ k: 'hw', txt: x }); has[x] = 1; } } });
    (p.log || []).forEach(function (l) { if (l.d === k) { var x = what({ k: 'drill', id: l.id }); if (!has[x] && !has[x.replace('Did a drill', 'Finished homework')]) { L.push({ k: 'drill', txt: x }); has[x] = 1; } } });
    return L.sort(function (a, b) { return (b.t || '') < (a.t || '') ? -1 : 1; });
  }
  function lastAt(p) { return p.at || (p.last ? p.last + 'T12:00:00' : ''); }

  window.zActHTML = function () {
    var t = ymd(new Date()), L = S.players.filter(function (p) { return !p.tmp; }).map(function (p) {
      var items = dayItems(p, t), due = (p.hw || []).filter(function (h) { return h.done === t || (!h.done && (!h.on || h.on <= t)); });
      return { p: p, at: lastAt(p), items: items, hd: due.filter(function (h) { return h.done; }).length, ht: due.length };
    }).sort(function (a, b) { return (b.at || '').localeCompare(a.at || '') || a.p.n.localeCompare(b.p.n); });
    var on = L.filter(function (r) { return r.at; }), quiet = L.filter(function (r) { return !r.at; });
    var row = function (r) {
      var p = r.p, last = r.items[0];
      return '<button class="zact-r" data-zact="' + E(p.id) + '" style="--c:' + E(p.col) + '"><span class="zav" style="--c:' + E(p.col) + '"><b>' + E(p.num) + '</b></span>' +
        '<span class="zact-m"><b>' + E(p.n) + '</b><small>' + (r.items.length ? E(last.txt) : p.last === t ? 'Opened the app today' : 'Nothing yet today') + '</small></span>' +
        '<span class="zact-d">' + (r.items.length ? '<b>' + r.items.length + '</b> today' : '—') + (r.ht ? '<small>HW ' + r.hd + '/' + r.ht + '</small>' : '') + '</span>' +
        '<span class="zact-t">' + (r.at ? E(p.at ? ago(r.at) : (p.last === t ? 'today' : ago(r.at))) : 'never') + '</span></button>';
    };
    var today = on.filter(function (r) { return r.items.length || r.p.last === t; }).length;
    return '<section class="zact"><div class="zact-h"><h2>Activity</h2><p>' + today + ' of ' + L.length + ' active today · most recent first. Tap a player to see their day.</p></div>' +
      '<div class="zact-l">' + (on.map(row).join('') || '<p class="zact-e">Nobody has been active yet.</p>') + '</div>' +
      (quiet.length ? '<details class="zact-q"' + (on.length ? '' : ' open') + '><summary>' + quiet.length + ' with no activity yet</summary><div class="zact-l">' + quiet.map(row).join('') + '</div></details>' : '') + '</section>';
  };

  /* ---- a player's day ---- */
  var cur = null;
  function sheetHTML() {
    var p = S.players.filter(function (x) { return x.id === cur.id; })[0]; if (!p) return '';
    var t = ymd(new Date()), k = cur.k, items = dayItems(p, k), d = new Date(k + 'T12:00:00');
    var xp = items.reduce(function (a, e) { return a + (e.x || 0); }, 0);
    var due = (p.hw || []).filter(function (h) { return h.due === k && !h.done; });
    return '<div class="zact-bg" data-zactx></div><div class="zact-sh" role="dialog" aria-modal="true" aria-label="' + E(p.n) + '\'s day" tabindex="-1">' +
      '<button class="zact-x" data-zactx aria-label="Close">✕</button><small>What they did</small><h3>' + E(p.n) + '</h3>' +
      '<div class="zact-dn"><button data-zactd="-1" aria-label="Previous day">‹</button><b>' + (k === t ? 'Today' : k === shift(t, -1) ? 'Yesterday' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })) + '</b><button data-zactd="1" ' + (k < t ? '' : 'disabled') + ' aria-label="Next day">›</button></div>' +
      (items.length ? '<ul class="zact-i">' + items.map(function (e) { return '<li><i aria-hidden="true">' + (EMO[e.k] || '•') + '</i><span>' + E(e.txt) + '</span><small>' + (e.t ? clock(e.t) : '') + '</small></li>'; }).join('') + '</ul>' + (xp ? '<p class="zact-xp">+' + xp + ' XP</p>' : '')
        : '<p class="zact-e">Nothing that day.</p>') +
      (due.length ? '<p class="zact-due">Homework due this day and not done: ' + due.map(function (h) { return E(drill(h.id)); }).join(', ') + '</p>' : '') +
      '<div class="zact-a"><button data-zactp data-a="player:' + E(p.id) + '">Open ' + E(String(p.n).split(' ')[0]) + '\'s page ›</button></div></div>';
  }
  function open(id, k) { cur = { id: id, k: k || ymd(new Date()) }; var o = document.getElementById('zact'); if (!o) { o = document.createElement('div'); o.id = 'zact'; document.body.appendChild(o); } o.className = 'on'; o.innerHTML = sheetHTML(); document.documentElement.classList.add('zc-lock'); }
  function close() { var o = document.getElementById('zact'); if (o) { o.className = ''; o.innerHTML = ''; } cur = null; document.documentElement.classList.remove('zc-lock'); }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var r = e.target.closest('[data-zact]'); if (r) { e.preventDefault(); open(r.dataset.zact); return; }
    if (e.target.closest('[data-zactx]')) { close(); return; }
    var m = e.target.closest('[data-zactd]'); if (m && cur) { var k = shift(cur.k, +m.dataset.zactd), t = ymd(new Date()); if (k <= t && k >= shift(t, -60)) { cur.k = k; document.getElementById('zact').innerHTML = sheetHTML(); } return; }
    if (e.target.closest('[data-zactp]')) setTimeout(close, 0);   /* the app's own handler opens the player */
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && cur) close(); });

  var st = document.createElement('style');
  st.textContent =
    '.zact{margin-top:12px}.zact-h h2{margin:0;font:700 22px Archivo,sans-serif;color:#ffe27a}.zact-h p{margin:2px 0 10px;font:500 13.5px Archivo,sans-serif;color:#f3e2c0}' +
    '.zact-l{display:flex;flex-direction:column;gap:6px}' +
    '.zact-r{display:grid;grid-template-columns:40px minmax(0,1fr) auto 64px;align-items:center;gap:10px;width:100%;padding:10px 12px!important;border:0;border-radius:14px;background:rgba(40,20,8,.5);box-shadow:inset 0 0 0 1.5px rgba(255,227,168,.22);color:#fff4dc;text-align:left!important;cursor:pointer;font-family:Archivo,sans-serif}' +
    '.zact-r .zav{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:var(--c,#ffd35a);box-shadow:inset 0 0 0 2px rgba(255,255,255,.35)}.zact-r .zav b{color:#fff;font:700 15px Archivo,sans-serif;text-shadow:0 1px 2px rgba(0,0,0,.5)}' +
    '.zact-m{min-width:0;display:flex;flex-direction:column}.zact-m b{font:700 16px Archivo,sans-serif}.zact-m small{font:500 12.5px Archivo,sans-serif;color:#f3d9ae;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.zact-d{display:flex;flex-direction:column;align-items:flex-end;font:500 12.5px Archivo,sans-serif;color:#f3d9ae}.zact-d b{color:#ffe27a;font:700 16px Archivo,sans-serif}' +
    '.zact-t{text-align:right;font:600 12px Archivo,sans-serif;color:#ffe27a}' +
    '.zact-q{margin-top:10px}.zact-q summary{cursor:pointer;font:600 14px Archivo,sans-serif;color:#f3e2c0;padding:6px 2px}.zact-q .zact-r{opacity:.75}.zact-e{color:#f3d9ae;font:500 14px Archivo,sans-serif}' +
    '#zact{display:none}#zact.on{display:block;position:fixed;inset:0;z-index:9999}.zact-bg{position:absolute;inset:0;background:rgba(15,7,2,.6)}' +
    '.zact-sh{position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:min(520px,100%);box-sizing:border-box;max-height:88vh;overflow:auto;padding:18px 16px calc(18px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;background:linear-gradient(180deg,#7a4a26,#4e2c14);box-shadow:0 -10px 40px rgba(0,0,0,.5),inset 0 0 0 2px #ffd35a;color:#fff4dc;font-family:Archivo,sans-serif}' +
    '.zact-sh>small{font:600 12.5px Archivo,sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#ffe27a}.zact-sh h3{margin:0 0 8px;font:700 24px Archivo,sans-serif}' +
    '.zact-x{position:absolute;right:14px;top:14px;width:38px;height:38px;border:0;border-radius:50%;background:rgba(40,20,8,.6);color:#ffe27a;font:700 18px Archivo,sans-serif;cursor:pointer}' +
    '.zact-dn{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:4px 0 10px}.zact-dn b{font:700 17px Archivo,sans-serif}.zact-dn button{width:44px;height:40px;border:0;border-radius:12px;background:rgba(40,20,8,.55);color:#ffe27a;font:700 22px Archivo,sans-serif;cursor:pointer}.zact-dn button:disabled{opacity:.3}' +
    '.zact-i{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}.zact-i li{display:grid;grid-template-columns:26px 1fr auto;align-items:center;gap:8px;padding:9px 10px;border-radius:12px;background:rgba(40,20,8,.45)}.zact-i i{font-style:normal;font-size:18px}.zact-i span{font:500 14.5px Archivo,sans-serif}.zact-i small{font:600 12px Archivo,sans-serif;color:#ffe27a}' +
    '.zact-xp{margin:8px 2px 0;font:700 14px Archivo,sans-serif;color:#ffe27a}.zact-due{margin:10px 2px 0;font:500 13px Archivo,sans-serif;color:#ffb199}' +
    '.zact-a{margin-top:14px;display:flex;justify-content:center}.zact-a button{border:0;border-radius:12px;padding:10px 18px;background:linear-gradient(180deg,#ffd35a,#e8a21c);color:#4a2a14;font:700 15px Archivo,sans-serif;cursor:pointer}';
  document.head.appendChild(st);
})();

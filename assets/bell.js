/* Basepaths bell (Dec 19, 2026): "what's new" inside the app. A bell on each person's first screen with a count,
   and a list: events today and tomorrow (the reminder), Coach's latest announcement, homework to do, IOU packs,
   and for coaches: team requests, arm-pain flags and who can't make the next event.
   Everything is worked out from what the app already has on the phone. Nothing here talks to the team database,
   and what's been seen is remembered on the phone. Loaded after simple.js; if anything in here fails the app carries on. */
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
    var a = safe(function () { return (S.ann || []).slice(-1)[0]; }, null);
    if (a && a.t && (!a.at || a.at >= plus(t, -7))) out.push({ k: 'ann:' + (a.id || '') + ':' + String(a.t).slice(0, 24), ic: 'ann', t: 'From Coach: ' + a.t, s: safe(function () { return nice(a.at); }, ''), go: r === 'parent' ? 'sched' : HOME[r] });
    if (r === 'player') {
      var p = safe(function () { return me(); }, null);
      if (p) {
        var h = hwLine(p, t); if (h) out.push({ k: 'hw:' + h.k, ic: 'hw', t: pl(h.n, 'homework drill') + ' to do', s: h.s, go: 'home' });
        (p.gifts || []).forEach(function (g) { out.push({ k: 'gift:' + g.id, ic: 'gift', t: 'You won an IOU for a ' + safe(function () { return lvPack(g.pk); }, 'prize') + ' pack', s: 'Saved for you. It opens when card packs arrive.', go: 'home' }); });
      }
    }
    if (r === 'parent') safe(function () { return kidsOf(); }, []).forEach(function (p) {
      var h = hwLine(p, t); if (h) out.push({ k: 'hw:' + p.id + ':' + h.k, ic: 'hw', t: first(p.n) + ' has ' + pl(h.n, 'homework drill') + ' to do', s: h.s, go: 'fam', kid: p.id });
    });
    if (r === 'coach') {
      var n = safe(function () { return zReqCount(); }, 0); if (n) out.push({ k: 'req:' + n, ic: 'req', t: pl(n, 'team request') + ' waiting', s: 'People asking to join, parents and new players', go: 'zreq' });
      safe(function () { return S.players || []; }, []).filter(function (p) { return p && p.pain; }).forEach(function (p) {
        out.push({ k: 'pain:' + p.id + ':' + (p.pain.aid || p.pain.at || ''), ic: 'arm', t: first(p.n) + '\u2019s arm hurts', s: p.pain.note || ('Flagged' + (p.pain.from ? ' by ' + p.pain.from : '')), go: 'arm' });
      });
    }
    return out;
  }
  var SVG = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
  var DOT = { cal: '#6FB1FF', out: '#FF8A80', ann: '#FFD35A', hw: '#7EE0A1', gift: '#FFB74D', req: '#C9A7FF', arm: '#FF8A80' };
  function place() {
    var r = role(), m = document.querySelector('#app > main'); if (!r || !m || safe(function () { return view; }, '') !== HOME[r]) return;
    if (m.querySelector('.sm-bell')) return;
    var L = items(), S0 = seen(), n = L.filter(function (x) { return !S0[x.k]; }).length;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'sm-bell' + (n ? ' on' : ''); b.dataset.bell = '1';
    b.setAttribute('aria-label', n ? pl(n, 'new thing') + '. Open what\u2019s new' : 'What\u2019s new');
    b.innerHTML = SVG + (n ? '<i>' + (n > 9 ? '9+' : n) + '</i>' : '');
    var row = document.createElement('div'); row.className = 'sm-toprow';
    var tb = m.querySelector(':scope > .sm-teams');
    if (tb) { tb.before(row); row.append(tb, b); } else { row.classList.add('alone'); row.append(b); m.prepend(row); }
  }
  function open() {
    var L = items(), S0 = seen(), old = document.getElementById('sm-bellsh'); if (old) old.remove();
    var d = document.createElement('div'); d.id = 'sm-bellsh'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'What\u2019s new');
    d.innerHTML = '<div class="sm-bell-c"><button type="button" class="sm-bell-x" data-bell="x" aria-label="Close">\u2715</button><h2>What\u2019s new</h2>' +
      (L.length ? L.map(function (x, i) { return '<button type="button" class="sm-bell-r' + (S0[x.k] ? '' : ' new') + '" data-bell="go:' + i + '"><i style="background:' + (DOT[x.ic] || '#fff') + '"></i><span><b>' + E(x.t) + '</b>' + (x.s ? '<small>' + E(x.s) + '</small>' : '') + '</span><em aria-hidden="true">\u203A</em></button>'; }).join('')
        : '<p class="sm-bell-e">You\u2019re all caught up.</p>') +
      '<p class="sm-bell-f">Reminders for today and tomorrow show up here each time you open the app.</p></div>';
    d._items = L; document.body.appendChild(d);
    var S1 = {}; L.forEach(function (x) { S1[x.k] = 1; }); try { localStorage.setItem(key(), JSON.stringify(S1)); } catch (e) {}
    var b = document.querySelector('.sm-bell'); if (b) { b.classList.remove('on'); var i = b.querySelector('i'); if (i) i.remove(); }
  }
  function close() { var d = document.getElementById('sm-bellsh'); if (d) d.remove(); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-bell]');
    if (!b) { if (e.target.id === 'sm-bellsh') close(); return; }
    e.preventDefault(); e.stopPropagation();
    var k = b.dataset.bell;
    if (k === '1') { safe(open); return; }
    if (k === 'x') { close(); return; }
    if (k.indexOf('go:') === 0) {
      var d = document.getElementById('sm-bellsh'), x = d && d._items && d._items[+k.slice(3)]; close(); if (!x) return;
      safe(function () {
        if (x.kid) window._kid = x.kid;
        if (/^ct:/.test(x.go)) { window._ct = x.go.slice(3); go('team'); } else if (safe(function () { return view; }, '') === x.go) render(); else go(x.go);
      });
    }
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  var _r = render;
  render = function () { _r.apply(this, arguments); try { place(); } catch (e) {} };
  try { place(); } catch (e) {}
})();

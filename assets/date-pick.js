/* The app's own date picker, used for every date box (replaces the phone's pop-up calendar).
   Each <input type="date"> is kept (hidden) so every screen still reads and listens to it the same way;
   a field button shows the date and opens a sheet with:
   - a box to type the date (7/10/27 or 7/10/2027), so the year is easy to set
   - month and year you can tap to jump to (year grid, month grid), plus ‹ › arrows
   - a day grid, with today ringed and days outside the box's min/max greyed out
   Picking a day sets the box and fires input + change, exactly like the phone's calendar did. */
(function () {
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, d) { return y + '-' + pad(m + 1) + '-' + pad(d); }
  function today() { var d = new Date(); return iso(d.getFullYear(), d.getMonth(), d.getDate()); }
  function parts(s) { return s ? [+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)] : null; }
  function nice(s) { var p = parts(s); return new Date(p[0], p[1], p[2]).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function valOf(inp) { return proto.get.call(inp); }

  /* the field's name, for the sheet's heading */
  function nameOf(inp) {
    var l = inp.closest('label'); if (!l) return 'Pick a date';
    var s = l.querySelector('span:not(.zdp-f span), b, small');
    var t = (s ? s.textContent : '') || Array.prototype.filter.call(l.childNodes, function (n) { return n.nodeType === 3; }).map(function (n) { return n.textContent; }).join(' ');
    t = t.trim().replace(/\s+/g, ' '); return t && t.length < 40 ? t : 'Pick a date';
  }

  var n = 0;
  function deco(inp) {
    if (inp.dataset.zdp) return;
    var cs = getComputedStyle(inp), overlay = cs.opacity === '0' || cs.position === 'absolute';
    inp.dataset.zdp = 'p' + (++n);
    var ph = inp.getAttribute('placeholder') || 'Pick a date';
    inp.type = 'hidden';
    /* keep the field's text in step when a screen sets .value itself */
    Object.defineProperty(inp, 'value', { configurable: true, get: function () { return valOf(inp); }, set: function (v) { proto.set.call(inp, v); show(inp); } });
    if (overlay) { var host = inp.closest('label') || inp.parentNode; host.dataset.zdpFor = inp.dataset.zdp; host.style.cursor = 'pointer'; return; }
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'zdp-f'; b.dataset.zdpFor = inp.dataset.zdp; b.dataset.ph = ph;
    /* look like the box it replaces */
    ['background-color', 'background-image', 'border', 'border-radius', 'box-shadow', 'color', 'font-family', 'font-size', 'font-weight', 'min-height', 'padding'].forEach(function (k) { b.style.setProperty(k, cs.getPropertyValue(k)); });
    inp.insertAdjacentElement('afterend', b);
    show(inp);
  }
  function show(inp) {
    var b = document.querySelector('.zdp-f[data-zdp-for="' + inp.dataset.zdp + '"]'); if (!b) return;
    var v = valOf(inp);
    b.innerHTML = '<span class="' + (v ? '' : 'ph') + '">' + E(v ? nice(v) : b.dataset.ph) + '</span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
    b.setAttribute('aria-label', nameOf(inp) + ': ' + (v ? nice(v) : 'not set'));
  }
  function scan() { document.querySelectorAll('input[type="date"]').forEach(deco); }

  /* ---------- the sheet ---------- */
  var P = null; /* { inp, y, m, mode: 'day'|'month'|'year', y0 } */
  function ok(s) { var mn = P.inp.getAttribute('min'), mx = P.inp.getAttribute('max'); return (!mn || s >= mn) && (!mx || s <= mx); }
  function open(inp) {
    var v = valOf(inp), t = today(), mn = inp.getAttribute('min'), base = parts(v || (mn && mn > t ? mn : t));
    P = { inp: inp, y: base[0], m: base[1], mode: 'day' };
    var o = document.getElementById('zdp'); if (!o) { o = document.createElement('div'); o.id = 'zdp'; document.body.appendChild(o); }
    o.className = 'on'; draw();
    setTimeout(function () { var x = o.querySelector('.zdp-sh'); if (x) x.focus(); }, 30);
  }
  function close() { var o = document.getElementById('zdp'); if (o) { o.className = ''; o.innerHTML = ''; } P = null; }
  function pick(s) {
    var inp = P.inp; close();
    proto.set.call(inp, s); show(inp);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function draw() {
    var o = document.getElementById('zdp'); if (!o || !P) return;
    var v = valOf(P.inp), t = today(), body = '';
    if (P.mode === 'year') {
      var y0 = P.y0 = P.y0 || P.y - 4;
      body = '<div class="zdp-nav"><button data-zdp="ypg:-12" aria-label="Earlier years">‹</button><b>' + y0 + ' – ' + (y0 + 11) + '</b><button data-zdp="ypg:12" aria-label="Later years">›</button></div><div class="zdp-g3">' +
        Array.apply(null, Array(12)).map(function (_, i) { var y = y0 + i; return '<button class="' + (y === P.y ? 'on' : '') + (y === +t.slice(0, 4) ? ' td' : '') + '" data-zdp="y:' + y + '">' + y + '</button>'; }).join('') + '</div>';
    } else if (P.mode === 'month') {
      body = '<div class="zdp-nav"><button data-zdp="ym:-1" aria-label="Previous year">‹</button><button class="zdp-t" data-zdp="mode:year">' + P.y + ' ▾</button><button data-zdp="ym:1" aria-label="Next year">›</button></div><div class="zdp-g3">' +
        MON.map(function (mn, i) { return '<button class="' + (i === P.m ? 'on' : '') + '" data-zdp="m:' + i + '">' + mn.slice(0, 3) + '</button>'; }).join('') + '</div>';
    } else {
      var first = new Date(P.y, P.m, 1).getDay(), days = new Date(P.y, P.m + 1, 0).getDate(), cells = '';
      for (var i = 0; i < first; i++) cells += '<i></i>';
      for (var d = 1; d <= days; d++) {
        var s = iso(P.y, P.m, d), dis = !ok(s);
        cells += '<button class="' + (s === v ? 'on' : '') + (s === t ? ' td' : '') + '" data-zdp="d:' + s + '"' + (dis ? ' disabled' : '') + ' aria-label="' + E(nice(s)) + '">' + d + '</button>';
      }
      body = '<div class="zdp-nav"><button data-zdp="mv:-1" aria-label="Previous month">‹</button><span><button class="zdp-t" data-zdp="mode:month">' + MON[P.m] + ' ▾</button><button class="zdp-t" data-zdp="mode:year">' + P.y + ' ▾</button></span><button data-zdp="mv:1" aria-label="Next month">›</button></div>' +
        '<div class="zdp-wk"><i>S</i><i>M</i><i>T</i><i>W</i><i>T</i><i>F</i><i>S</i></div><div class="zdp-g7">' + cells + '</div>';
    }
    o.innerHTML = '<div class="zdp-bg" data-zdp="x"></div><div class="zdp-sh" role="dialog" aria-modal="true" aria-label="' + E(nameOf(P.inp)) + '" tabindex="-1">' +
      '<div class="zdp-hd"><small>' + E(nameOf(P.inp)) + '</small><b>' + (v ? E(nice(v)) : 'No date yet') + '</b><button class="zdp-x" data-zdp="x" aria-label="Close">✕</button></div>' +
      '<label class="zdp-ty"><span>Type it</span><input id="zdpT" inputmode="numeric" autocomplete="off" placeholder="mm/dd/yyyy" value="' + (v ? +v.slice(5, 7) + '/' + +v.slice(8) + '/' + v.slice(0, 4) : '') + '"><button data-zdp="ty">Set</button></label><p class="zdp-err" aria-live="polite"></p>' +
      body +
      '<div class="zdp-ft">' + (ok(t) ? '<button data-zdp="d:' + t + '">Today</button>' : '') + (v && !P.inp.required ? '<button data-zdp="clr">Clear</button>' : '') + '</div></div>';
  }
  function typed() {
    var el = document.getElementById('zdpT'), er = document.querySelector('#zdp .zdp-err'), s = (el && el.value || '').trim();
    var m = s.match(/^(\d{1,2})[\/\-. ](\d{1,2})[\/\-. ](\d{2}|\d{4})$/) || s.match(/^(\d{2})(\d{2})(\d{4}|\d{2})$/);
    if (!m) { er.textContent = 'Type it like 7/10/2027'; return; }
    var mo = +m[1] - 1, d = +m[2], y = +m[3]; if (y < 100) y += 2000;
    var dt = new Date(y, mo, d);
    if (mo < 0 || mo > 11 || dt.getMonth() !== mo || dt.getDate() !== d) { er.textContent = 'That date doesn’t exist'; return; }
    var iv = iso(y, mo, d);
    if (!ok(iv)) { var mn = P.inp.getAttribute('min'), mx = P.inp.getAttribute('max'); er.textContent = mn && iv < mn ? 'Pick ' + nice(mn) + ' or later' : 'Pick ' + nice(mx) + ' or earlier'; return; }
    pick(iv);
  }

  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var f = e.target.closest('[data-zdp-for]');
    if (f) { e.preventDefault(); e.stopPropagation(); var inp = document.querySelector('input[data-zdp="' + f.dataset.zdpFor + '"]'); if (inp) open(inp); return; }
    var b = e.target.closest('[data-zdp]'); if (!b || !P) return;
    e.preventDefault(); e.stopPropagation();
    var a = b.dataset.zdp.split(':'), k = a[0], v = a[1];
    if (k === 'x') return close();
    if (k === 'd') return pick(v);
    if (k === 'clr') return pick('');
    if (k === 'ty') return typed();
    if (k === 'mv') { P.m += +v; if (P.m < 0) { P.m = 11; P.y--; } if (P.m > 11) { P.m = 0; P.y++; } }
    if (k === 'mode') { P.mode = v; P.y0 = null; }
    if (k === 'ypg') P.y0 += +v;
    if (k === 'y') { P.y = +v; P.mode = 'month'; }
    if (k === 'ym') P.y += +v;
    if (k === 'm') { P.m = +v; P.mode = 'day'; }
    draw();
  }, true);
  document.addEventListener('keydown', function (e) {
    if (!P) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Enter' && e.target.id === 'zdpT') { e.preventDefault(); typed(); }
  });
  /* type 07102027 or 7/10/27: add the slashes as they type */
  document.addEventListener('input', function (e) {
    if (e.target.id !== 'zdpT') return;
    var el = e.target, s = el.value; document.querySelector('#zdp .zdp-err').textContent = '';
    if (/^\d{8}$/.test(s)) el.value = s.slice(0, 2) + '/' + s.slice(2, 4) + '/' + s.slice(4);
  });

  var st = document.createElement('style');
  st.textContent =
    '.zdp-f{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;max-width:100%;box-sizing:border-box;text-align:left;cursor:pointer;line-height:1.2}' +
    '.zdp-f span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.zdp-f span.ph{opacity:.6}.zdp-f svg{flex:none;opacity:.8}' +
    '.zdate .zdp-f{flex:none;width:auto;max-width:170px}' +
    '#zdp{display:none}#zdp.on{display:block;position:fixed;inset:0;z-index:99999}' +
    '.zdp-bg{position:absolute;inset:0;background:rgba(15,7,2,.6)}' +
    '.zdp-sh{position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:min(440px,100%);box-sizing:border-box;max-height:92vh;overflow:auto;padding:16px 16px calc(16px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;background:linear-gradient(180deg,#7a4a26,#4e2c14);box-shadow:0 -10px 40px rgba(0,0,0,.5),inset 0 0 0 2px #ffd35a;color:#fff4dc;font-family:Fredoka,sans-serif;outline:none}' +
    '.zdp-hd{position:relative;padding-right:44px;margin-bottom:10px}.zdp-hd small{display:block;font:600 12.5px Fredoka,sans-serif;color:#ffe27a;letter-spacing:.04em;text-transform:uppercase}.zdp-hd b{font:700 22px Fredoka,sans-serif}' +
    '.zdp-x{position:absolute;right:0;top:0;width:38px;height:38px;border:0;border-radius:50%;background:rgba(40,20,8,.6);color:#ffe27a;font:700 18px Fredoka,sans-serif;cursor:pointer}' +
    '.zdp-ty{display:flex;align-items:center;gap:8px;padding:6px 6px 6px 12px;border-radius:14px;background:rgba(40,20,8,.55);box-shadow:inset 0 0 0 1.5px rgba(255,227,168,.25)}' +
    '.zdp-ty span{font:600 13px Fredoka,sans-serif;color:#f3d9ae;white-space:nowrap}' +
    '.zdp-ty input{flex:1;min-width:0;border:0;background:transparent;color:#fff4dc;font:600 18px Fredoka,sans-serif;padding:6px 0;outline:none}' +
    '.zdp-ty button,.zdp-ft button{border:0;border-radius:12px;padding:9px 16px;background:linear-gradient(180deg,#ffd35a,#e8a21c);color:#4a2a14;font:700 15px Fredoka,sans-serif;cursor:pointer}' +
    '.zdp-err{min-height:16px;margin:4px 2px 2px;font:500 12.5px Fredoka,sans-serif;color:#ffb199}' +
    '.zdp-nav{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:4px 0 8px}.zdp-nav>span{display:flex;gap:6px}' +
    '.zdp-nav>button{width:44px;height:40px;border:0;border-radius:12px;background:rgba(40,20,8,.55);color:#ffe27a;font:700 22px Fredoka,sans-serif;cursor:pointer}.zdp-nav b{font:700 17px Fredoka,sans-serif}' +
    '.zdp-t{border:0;border-radius:12px;padding:8px 12px;background:rgba(255,211,90,.16);box-shadow:inset 0 0 0 1.5px rgba(255,211,90,.45);color:#fff4dc;font:700 17px Fredoka,sans-serif;cursor:pointer}' +
    '.zdp-wk,.zdp-g7{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}.zdp-wk i{font:600 12px Fredoka,sans-serif;font-style:normal;color:#f3d9ae;text-align:center;padding:2px 0}' +
    '.zdp-g7 button,.zdp-g3 button{height:44px;border:0;border-radius:12px;background:rgba(40,20,8,.45);color:#fff4dc;font:600 16px Fredoka,sans-serif;cursor:pointer}' +
    '.zdp-g3{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.zdp-g3 button{height:52px}' +
    '.zdp-g7 button.td,.zdp-g3 button.td{box-shadow:inset 0 0 0 2px #ffd35a}' +
    '.zdp-g7 button.on,.zdp-g3 button.on{background:linear-gradient(180deg,#ffd35a,#e8a21c);color:#4a2a14;box-shadow:none}' +
    '.zdp-g7 button:disabled{opacity:.28;cursor:default}' +
    '.zdp-ft{display:flex;gap:8px;justify-content:center;margin-top:12px}.zdp-ft:empty{display:none}.zdp-ft button+button{background:rgba(40,20,8,.55);color:#ffe27a}';
  st.textContent +=
    '#zdp .zdp-ty input{border:0!important;background:transparent!important;box-shadow:none!important;padding:6px 0!important;margin:0!important;height:auto!important;font:600 18px Fredoka,sans-serif!important;color:#fff4dc!important}' +
    '#zdp .zdp-g7 button,#zdp .zdp-g3 button,#zdp .zdp-nav>button,#zdp .zdp-x{display:flex!important;align-items:center;justify-content:center;text-align:center!important;padding:0!important;margin:0!important;min-width:0;width:auto}' +
    '#zdp .zdp-x{width:38px!important}#zdp .zdp-nav>button{width:44px!important}' +
    '#zdp .zdp-ty button,#zdp .zdp-ft button,#zdp .zdp-t{padding:9px 16px!important;margin:0!important;width:auto!important;text-align:center!important}';
  document.head.appendChild(st);

  var q = 0;
  new MutationObserver(function () { if (q) return; q = requestAnimationFrame(function () { q = 0; scan(); }); })
    .observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
})();

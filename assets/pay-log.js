/* Payment log (Coach's View → Team → Money): every recorded payment in one list, newest first,
   grouped by month with totals, filter by method (Venmo/Cash/Check/Other) and search by player or note,
   plus a CSV download. Lets the coach line it up against the Venmo statement to spot payments not recorded yet. */
(function () {
  if (typeof moneyPanel !== 'function') return;
  var st = { m: 'All', q: '', open: false };
  var css = document.createElement('style');
  css.textContent = '.zpl{margin:14px 0 10px;padding:12px 14px;border-radius:18px;background:rgba(40,20,8,.28);box-shadow:inset 0 0 0 2px rgba(255,232,190,.14)}' +
    '.zpl>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:10px;font:700 18px Fredoka,sans-serif;min-height:40px}.zpl>summary::-webkit-details-marker{display:none}' +
    '.zpl>summary small{display:block;font:500 13px Fredoka,sans-serif;opacity:.85}.zpl>summary em{margin-left:auto;font-style:normal;font-size:22px}' +
    '.zpl[open]>summary em{transform:rotate(90deg)}' +
    '.zplf{display:flex;gap:6px;overflow-x:auto;margin:10px 0 8px;scrollbar-width:none}.zplf::-webkit-scrollbar{display:none}' +
    '.zplf button{flex:none;min-height:38px;padding:6px 12px;border:0;border-radius:999px;font:600 14px Fredoka,sans-serif;color:#fff4dc;background:rgba(40,20,8,.35);cursor:pointer}' +
    '.zplf button.on{background:#ffe27a;color:#4a2a14}' +
    '.zplq{width:100%;min-height:44px;padding:8px 12px;border:0;border-radius:12px;font:600 16px Fredoka,sans-serif;color:#4a2a14;background:#fff4dc;margin:0 0 8px}' +
    '.zplm{display:flex;justify-content:space-between;font:700 15px Fredoka,sans-serif;color:#ffe27a;margin:12px 2px 6px}' +
    '.zplr{display:grid;grid-template-columns:52px 1fr auto;gap:2px 10px;align-items:center;padding:8px 10px;margin:0 0 6px;border-radius:12px;background:rgba(40,20,8,.25);font:500 14px Fredoka,sans-serif}' +
    '.zplr .d{font-weight:600;opacity:.9}.zplr b{font-weight:700}.zplr small{display:block;opacity:.8;font-size:12.5px}.zplr .a{font:700 16px Fredoka,sans-serif;text-align:right}' +
    '.zplr .tag{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;font-size:11.5px;background:#ffe27a;color:#4a2a14}' +
    '.zplt{font:600 14px Fredoka,sans-serif;margin:4px 2px 8px}.zpln{font:500 13px Fredoka,sans-serif;opacity:.85;margin:10px 2px 4px}' +
    '.zplc{display:block;width:100%;min-height:46px;margin:10px 0 0;border:0;border-radius:12px;font:700 15px Fredoka,sans-serif;background:rgba(40,20,8,.35);color:#fff4dc;box-shadow:inset 0 0 0 2px rgba(255,232,190,.3);cursor:pointer}';
  document.head.appendChild(css);
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pays() { try { return (money().pay || []).slice(); } catch (e) { return []; } }
  function who(id) { try { var p = P(id); return p ? p.n : 'Unknown player'; } catch (e) { return 'Unknown player'; } }
  function $$(n) { try { return fmt(n); } catch (e) { return '$' + n; } }
  function meth(x) { var m = x.method || 'Other'; return ['Venmo', 'Cash', 'Check'].indexOf(m) >= 0 ? m : 'Other'; }
  function rows() {
    var q = st.q.toLowerCase();
    return pays().filter(function (x) {
      if (st.m !== 'All' && meth(x) !== st.m) return false;
      return !q || (who(x.player) + ' ' + (x.note || '') + ' ' + (x.method || '') + ' ' + x.amt).toLowerCase().indexOf(q) >= 0;
    }).sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
  }
  function monthName(d) { var t = new Date((d || '1970-01-01') + 'T12:00:00'); return t.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); }
  function day(d) { var t = new Date((d || '1970-01-01') + 'T12:00:00'); return t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function listHTML() {
    var L = rows(), tot = L.reduce(function (s, x) { return s + (+x.amt || 0); }, 0), h = '', cur = '';
    h += '<p class="zplt">' + L.length + ' payment' + (L.length === 1 ? '' : 's') + ' · ' + $$(tot) + '</p>';
    var by = {}; L.forEach(function (x) { var k = (x.d || '').slice(0, 7); by[k] = (by[k] || 0) + (+x.amt || 0); });
    L.forEach(function (x) {
      var k = (x.d || '').slice(0, 7);
      if (k !== cur) { cur = k; h += '<div class="zplm"><span>' + E(monthName(x.d)) + '</span><span>' + $$(by[k]) + '</span></div>'; }
      h += '<div class="zplr"><span class="d">' + E(day(x.d)) + '</span><span><b>' + E(who(x.player)) + '</b>' + (x.kind === 'fund' ? '<span class="tag">Fundraising</span>' : '') +
        '<small>' + E(x.method || 'Other') + (x.note ? ' · ' + E(x.note) : '') + '</small></span><span class="a">' + $$(x.amt) + '</span></div>';
    });
    return L.length ? h : h + '<p class="zpln">No payments match.</p>';
  }
  window.zPL = function (k, v) {
    if (k === 'm') { st.m = v; var el = document.getElementById('zplf'); if (el) Array.prototype.forEach.call(el.children, function (b) { b.classList.toggle('on', b.textContent === v); }); }
    if (k === 'q') st.q = v;
    if (k === 'open') { st.open = v; return; }
    var box = document.getElementById('zpll'); if (box) box.innerHTML = listHTML();
  };
  window.zPLcsv = function () {
    var L = rows(), q = function (s) { s = String(s == null ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var csv = 'Date,Player,Amount,Method,Type,Note\n' + L.map(function (x) { return [x.d, who(x.player), x.amt, x.method || '', x.kind === 'fund' ? 'Fundraising' : 'Season fee', x.note || ''].map(q).join(','); }).join('\n');
    try {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'bigdawgz-payments.csv';
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    } catch (e) { try { navigator.clipboard.writeText(csv); toast('Copied the list'); } catch (x) {} }
  };
  function logHTML() {
    var n = pays().length;
    return '<details class="zpl"' + (st.open ? ' open' : '') + ' ontoggle="zPL(\'open\',this.open)"><summary><span>🧾 Payment log<small>Every payment recorded (' + n + '). Check it against your Venmo.</small></span><em>›</em></summary>' +
      '<div class="zplf" id="zplf">' + ['All', 'Venmo', 'Cash', 'Check', 'Other'].map(function (m) { return '<button type="button" class="' + (st.m === m ? 'on' : '') + '" onclick="zPL(\'m\',\'' + m + '\')">' + m + '</button>'; }).join('') + '</div>' +
      '<input class="zplq" type="search" placeholder="Search player, note or amount" value="' + E(st.q) + '" oninput="zPL(\'q\',this.value)" aria-label="Search payments">' +
      '<div id="zpll">' + listHTML() + '</div>' +
      '<p class="zpln">To find a missed payment: open Venmo, go to your statements or transactions, and look for anything that isn\'t in this list. Tap the family above to record it.</p>' +
      '<button type="button" class="zplc" onclick="zPLcsv()">Download as a spreadsheet (CSV)</button></details>';
  }
  var _mp = moneyPanel;
  moneyPanel = function () {
    var h = _mp.apply(this, arguments);
    try { if (!isCoach() || S.peek) return h; } catch (e) { return h; }
    var i = h.indexOf('<h3 class="sec">💵 Families');
    return i >= 0 ? h.slice(0, i) + logHTML() + h.slice(i) : h + logHTML();
  };
})();

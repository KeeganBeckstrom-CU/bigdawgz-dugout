/* Team colors on the painted pages (park, Bullpen, Clubhouse, Arcade, Museum, team app).
   Reads the team you're in: its colors + logo come from the team's brand (saved by the team app as
   'bp-brand-<team id>'); BigDawgz gets purple + gold + the pitbull; a team with nothing set gets Basepaths blue.
   Sets --tp (team color), --ta (accent), --tpd (dark team color), --tph (hue) on <html>, and the class
   tc-accent (team trim on the wood) or tc-full (wood tinted to the team color).
   Parents have their own look (html.zpar / body.pv), so this skips them. Load early in <head>. */
(function () {
  var H = document.documentElement, ROOT = (document.currentScript && document.currentScript.src || '').replace(/assets\/team-colors\.js.*$/, '');
  function js(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function hex(v) { return /^#[0-9a-f]{6}$/i.test(v || '') ? v : ''; }
  /* Dec 18: runs again when a coach presses "Update my team's look", so the page changes right away */
  window.zTeamColors = function () { run(); };
  run();
  function run() {
  var T = js('dugout12u-v3') || {};
  if (T.who === 'parent' && /\/app\//.test(location.pathname)) {   /* their own look, but in the team's two colors, never a default blue */
    var pl = js('bp-last') || {}, pc = pl.org ? js('bp-brand-' + pl.org) : null, pb = (pc && pc.b) || {}, pd = pb.preset === 'bigdawgz' || (!pc && /big\s*dawgz/i.test(T.team || ''));
    H.style.setProperty('--tp', pd ? '#6A3BD6' : hex(pb.primary) || '#2F6FD6'); H.style.setProperty('--ta', pd ? '#FFC93D' : hex(pb.accent) || '#FF8A3D'); return;
  }   /* Dec 18: parents keep their own look in the team app, but get team colors on Play, Film Room and the other pages */
  var q = new URLSearchParams(location.search);
  var last = js('bp-last') || {}, c = last.org ? js('bp-brand-' + last.org) : null, b = (c && c.b) || {};
  var name = q.get('tn') || T.team || '';
  var bd = !q.get('tp') && (b.preset === 'bigdawgz' || (!c && /big\s*dawgz/i.test(name)));
  var tp = hex(q.get('tp')) || (bd ? '#6A3BD6' : hex(b.primary) || '#2F6FD6');
  var ta = hex(q.get('ta')) || (bd ? '#FFC93D' : hex(b.accent) || '#FF8A3D');
  var ini = (name || 'Team').replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase() || 'T';
  var badge = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="' + tp + '" stroke="' + ta + '" stroke-width="6"/><text x="50" y="64" font-family="Arial Black,Arial" font-weight="900" font-size="38" text-anchor="middle" fill="#fff">' + ini + '</text></svg>');
  /* no logo uploaded yet: the Basepaths logo (Dec 18), never another team's */
  var logo = q.get('tp') ? badge : typeof b.logo === 'string' && /^data:image\//.test(b.logo) ? b.logo : bd ? 'TEAMLOGO' : ROOT + 'icon-192.png';
  /* Dec 18: no background or banner photos. The background is the team colors (html.ztc-team, team-colors.css).
     A second logo (small spots) and an other logo (a faint stamp) when the team added them. */
  var pic = function (v) { return typeof v === 'string' && /^data:image\//.test(v) ? v : ''; }, logo2 = pic(b.logo2), logo3 = pic(b.logo3);
  H.classList.remove('ztc-bg', 'ztc-ban');

  /* hue of the team color, for tinting the wood */
  var r = parseInt(tp.substr(1, 2), 16) / 255, g = parseInt(tp.substr(3, 2), 16) / 255, bl = parseInt(tp.substr(5, 2), 16) / 255;
  var mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), d = mx - mn, h = 0;
  if (d) h = mx === r ? ((g - bl) / d) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4;
  h = Math.round(h * 60 + 360) % 360;
  var sat = mx ? d / mx : 0;

  H.classList.add('ztc-team');
  H.style.setProperty('--tp', tp);
  H.style.setProperty('--ta', ta);
  H.style.setProperty('--tph', h + 'deg');
  H.style.setProperty('--tps', sat < .25 ? '0' : '1');
  var style = q.get('tc') || window.ZTC_STYLE || 'accent';   /* the page can pick its style: park = accent + field, Bullpen = full */
  if (style === 'none') return;   /* preview only: the page without team colors */
  H.classList.add('ztc', style === 'full' ? 'ztc-full' : 'ztc-accent');
  window.ZTC = { tp: tp, ta: ta, name: name, logo: logo, logo2: logo2, logo3: logo3, bd: bd, style: style === 'full' ? 'ztc-full' : 'ztc-accent' };

  /* team logo where the painted pages show a crest */
  function crest() {
    var src = logo === 'TEAMLOGO' ? ROOT + 'assets/img/team-logo.png' : logo;
    document.querySelectorAll('img.crest, img[data-tc-logo]').forEach(function (i) { if (logo !== 'TEAMLOGO' || !/team-logo\.png/.test(i.src)) i.src = src; i.alt = (name || 'Team') + ' logo'; });
    /* the field itself: wall pads, dugout + concession awnings and scoreboard flags repainted in the team's two colors,
       the team logo painted on the center-field grass and the team name on the center-field wall */
    var world = document.querySelector('.cam .world');
    if (world && !world.querySelector('.tc-m')) {
      var nm = (name || 'Team').toUpperCase().replace(/[<>&"]/g, '');
      world.insertAdjacentHTML('beforeend',
        '<i class="tc-m a" aria-hidden="true"></i><i class="tc-m b" aria-hidden="true"></i>' +
        '<img class="tc-grass l" src="' + src + '" alt="" aria-hidden="true"><img class="tc-grass r" src="' + src + '" alt="" aria-hidden="true">' +
        '<svg class="tc-wall l" viewBox="0 0 200 40" aria-hidden="true"><text x="100" y="29" text-anchor="middle">' + nm + '</text></svg>' +
        '<svg class="tc-wall r" viewBox="0 0 200 40" aria-hidden="true"><text x="100" y="29" text-anchor="middle">' + nm + '</text></svg>');
    }
    /* pennants along the top of the park */
    var app = document.querySelector('.app .cam, .cr .roomwrap');
    if (app && !document.querySelector('.tc-pen')) {
      var n = 14, tri = '';
      for (var i = 0; i < n; i++) tri += '<path d="M' + (i * 100 / n) + ' 0 L' + ((i + .5) * 100 / n) + ' 9 L' + ((i + 1) * 100 / n) + ' 0Z" fill="' + (i % 2 ? ta : tp) + '"/>';
      var p = document.createElement('div'); p.className = 'tc-pen'; p.setAttribute('aria-hidden', 'true');
      p.innerHTML = '<svg viewBox="0 0 100 10" preserveAspectRatio="none"><path d="M0 0.4 Q50 2.4 100 0.4" stroke="#5a3418" stroke-width=".5" fill="none"/>' + tri + '</svg>';
      app.appendChild(p);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', crest); else crest();
  }
})();

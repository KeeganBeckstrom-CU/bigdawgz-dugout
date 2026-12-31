/* The rival league: two clubs, 18 players, the same people in every arcade game.
   Load this file before a game that wants opponents. Everything is made up; none of them are real players.

   Ratings run from 20 to 99:
     pow  power          how far they hit it
     con  contact        how often they hit it
     spd  speed          running the bases, covering ground
     arm  throw power    how hard they throw
     fld  fielding       sure hands

   window.ROSTER
     .teams                      the two clubs, with colors
     .players                    all 18
     .get(id) .team(id) .random({ not: id, by: 'pow' })
     .ovr(p)                     one overall number
     .face(id)                   their head, as html; size it with .rvf in lobby.css
     .photo(id)                  promise of their picture, waist up on clear
     .rec(game, id)              { w, l, best } against this player on this phone
     .result(game, id, won, n)   save how a game went
     .badge(teamId)              the club logo, on a canvas
   and each player has say.hi, say.win and say.lose
   Keep the ids for good: records are saved under them. */
(function () {
  var T = [
    { id: 'rac', name: 'Rail City Raccoons', short: 'Raccoons', tp: '#25405A', ta: '#FF8A3C' },
    { id: 'gee', name: 'Gravel Lake Geese', short: 'Geese', tp: '#14573C', ta: '#FFC23D' }
  ];
  /* id, team, first, last, number, position, bats, skin tone 0-4, build (1 = average), pow, con, spd, arm, fld, about, hello, when they win, when they lose */
  var P = [
    ['moose', 'rac', 'Moose', 'Maddox', 44, '1B', 'R', 1, 1.16, 97, 58, 24, 66, 52, 'Eats four sandwiches before every game. Hits like it.', 'I only know one swing. The big one.', 'Told you. Big one.', 'You hit it farther than me? Teach me.'],
    ['rocket', 'rac', 'Rocket', 'Reyes', 2, 'SS', 'R', 2, .93, 62, 84, 95, 82, 91, 'Once stole second, third and the catcher’s snack.', 'Blink and you’ll miss me.', 'Too quick!', 'Rematch. Right now. Let’s go.'],
    ['ace', 'rac', 'Ace', 'Okafor', 18, 'P', 'R', 4, 1, 48, 62, 60, 98, 80, 'Pitches all day, then asks to hit.', 'I know what pitch I’d throw you.', 'Pitchers can rake too.', 'Fine. Face me on the mound next time.'],
    ['boomer', 'rac', 'Boomer', 'Banks', 33, 'LF', 'L', 3, 1.08, 90, 66, 48, 70, 55, 'Calls every homer before it lands. Usually right.', 'Watch the scoreboard. I might break it.', 'Boom. Boom. Boom.', 'That was loud. I liked it.'],
    ['dot', 'rac', 'Dot', 'Delgado', 5, '2B', 'L', 2, .9, 45, 92, 83, 58, 89, 'Has not struck out since second grade.', 'I don’t miss. Just so you know.', 'Contact wins. Every time.', 'Good swings. I counted them.'],
    ['spud', 'rac', 'Spud', 'Novak', 27, 'C', 'R', 0, 1.1, 74, 70, 30, 88, 84, 'Talks to every batter. Never stops.', 'So what’d you have for lunch?', 'Anyway, like I was saying, I won.', 'You’re fun. Want a sunflower seed?'],
    ['wheels', 'rac', 'Wheels', 'Whitaker', 7, 'CF', 'R', 4, .94, 52, 78, 99, 74, 93, 'Runs to practice. And home. And back again.', 'First one around the bases?', 'I’m not even tired.', 'I’ll run it off.'],
    ['slick', 'rac', 'Slick', 'Sandoval', 13, '3B', 'R', 2, .98, 66, 80, 64, 90, 94, 'Nothing gets by him at third. Nothing.', 'Looking sharp today. Me, I mean.', 'Smooth.', 'Okay, that was pretty smooth.'],
    ['fern', 'rac', 'Fern', 'Castillo', 21, 'RF', 'L', 1, .95, 71, 82, 72, 93, 77, 'Threw a runner out from the parking lot.', 'Good luck. I mean it.', 'Good game. Really.', 'You earned that one.'],
    ['tank', 'gee', 'Tank', 'Tolliver', 55, '1B', 'R', 3, 1.2, 99, 52, 20, 72, 48, 'Strongest player in the league. Slowest too.', 'Tank ready.', 'Tank win.', 'Tank respect you.'],
    ['diesel', 'gee', 'Diesel', 'Dunn', 10, 'C', 'R', 1, 1.12, 82, 64, 35, 91, 79, 'Never takes a day off. Not even his birthday.', 'Let’s get to work.', 'That’s what practice does.', 'Back to the cage for me.'],
    ['honk', 'gee', 'Honk', 'Halloran', 99, 'LF', 'L', 0, 1.05, 85, 73, 55, 64, 60, 'Yells HONK after every homer. The whole park joins in.', 'HONK.', 'HONK HONK HONK!', '...honk.'],
    ['birdie', 'gee', 'Birdie', 'Bell', 4, 'SS', 'R', 4, .92, 50, 88, 88, 80, 96, 'Best glove in the league, and she’ll tell you so.', 'You can’t hit it where I’m not.', 'Highlight of the day!', 'Okay, THAT was the highlight.'],
    ['knux', 'gee', 'Knuckles', 'Kim', 31, 'P', 'L', 1, .97, 38, 55, 52, 94, 86, 'Throws a knuckleball nobody can catch, his catcher included.', 'Even I don’t know where it’s going.', 'I did not see that coming.', 'Makes sense. I’m a pitcher.'],
    ['zip', 'gee', 'Zip', 'Zamora', 1, 'CF', 'L', 2, .9, 44, 86, 98, 69, 90, 'Wants to race everyone. Lost once, to a dog.', 'Race you after?', 'Zip, zip, hooray!', 'Bet I’d beat you in a race, though.'],
    ['juno', 'gee', 'Juno', 'Jackson', 24, '3B', 'R', 3, .98, 78, 79, 61, 85, 83, 'Good at everything. Captain of the Geese.', 'I’ve watched your swing. It’s good.', 'That’s how the Geese do it.', 'You’d look good in green.'],
    ['pickles', 'gee', 'Pickles', 'Park', 8, '2B', 'R', 1, .91, 57, 95, 74, 55, 87, 'Gets out of every rundown. That’s where the name is from.', 'I’ve been in tougher spots.', 'Kind of a big dill.', 'Well, now I’m in a pickle.'],
    ['lefty', 'gee', 'Lefty', 'Lindqvist', 16, 'RF', 'L', 0, 1.06, 88, 76, 42, 89, 63, 'Bats left, throws left, puts the left shoe on first.', 'Guess which way I’m hitting it.', 'Right on. I mean left on.', 'That didn’t go right. Or left.']
  ].map(function (a) { return { id: a[0], team: a[1], first: a[2], last: a[3], n: a[2] + ' ' + a[3], num: a[4], pos: a[5], bats: a[6], skin: a[7], build: a[8], pow: a[9], con: a[10], spd: a[11], arm: a[12], fld: a[13], about: a[14], say: { hi: a[15], win: a[16], lose: a[17] } }; });
  var KEY = 'bp-rivals', STAT = [['pow', 'Power'], ['con', 'Contact'], ['spd', 'Speed'], ['arm', 'Throwing'], ['fld', 'Fielding']];
  function get(id) { return P.filter(function (p) { return p.id === id; })[0] || null; }
  function team(id) { return T.filter(function (t) { return t.id === id; })[0] || null; }
  function read() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function rec(game, id) { var r = (read()[id] || {})[game]; return r ? { w: +r[0] || 0, l: +r[1] || 0, best: +r[2] || 0 } : { w: 0, l: 0, best: 0 }; }
  function result(game, id, won, n) { var a = read(), r = rec(game, id); if (won) r.w++; else r.l++; r.best = Math.max(r.best, +n || 0); (a[id] = a[id] || {})[game] = [r.w, r.l, r.best]; try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} return r; }
  function random(o) { o = o || {}; var L = P.filter(function (p) { return p.id !== o.not; }); if (o.by) L = L.concat(L.filter(function (p) { return p[o.by] >= 70; })); return L[Math.floor(Math.random() * L.length)]; }
  function badge(id) { // drawn here so it needs no download: a raccoon and a goose
    var t = team(id), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 256; g.lineJoin = g.lineCap = 'round';
    function shape(fill, d, line) { var p = new Path2D(d); g.fillStyle = fill; g.fill(p); if (line) { g.lineWidth = line; g.strokeStyle = t.ta; g.stroke(p); } }
    if (id === 'rac') {
      var head = 'M46 34Q72 30 96 56Q128 46 160 56Q184 30 210 34Q220 66 206 96Q228 126 224 150Q176 176 152 214Q128 232 104 214Q80 176 32 150Q28 126 50 96Q36 66 46 34Z';
      shape('#8d99a8', head, 14); shape('#8d99a8', head); shape('#dfe5ec', 'M128 62Q142 92 150 104Q184 84 206 100Q214 116 210 134Q176 128 158 158Q150 176 128 178Q106 176 98 158Q80 128 46 134Q42 116 50 100Q72 84 106 104Q114 92 128 62Z');
      shape('#17202c', 'M54 122Q82 96 112 118Q118 134 104 146Q78 156 48 142Q46 130 54 122ZM202 122Q174 96 144 118Q138 134 152 146Q178 156 208 142Q210 130 202 122Z'); shape(t.ta, 'M72 126L102 122L98 136L82 138ZM184 126L154 122L158 136L174 138Z');
      shape('#17202c', 'M108 174Q128 164 148 174Q146 194 128 198Q110 194 108 174Z');
    } else {
      var goose = 'M62 222Q52 170 74 136Q88 112 80 92Q70 40 118 30Q156 26 172 56L228 82Q236 92 226 98L170 104Q150 124 154 152Q160 194 200 222Z';
      shape('#10231b', goose, 14); shape('#10231b', goose); shape('#f3f1e6', 'M96 112Q92 78 116 74Q140 76 140 98Q134 116 112 124Q100 124 96 112Z'); shape(t.ta, 'M170 58L228 82Q236 92 226 98L166 102Q160 82 170 58Z'); shape('#10231b', 'M176 84L222 90L176 93Z');
      shape('#fff', 'M126 44L156 58Q152 70 138 66Q128 60 126 44Z'); shape('#c8322b', 'M140 54L152 58Q150 66 142 63Z'); shape('#f3f1e6', 'M84 222Q82 178 100 156Q112 194 150 222Z');
    }
    return c;
  }
  /* what they look like: rivals/<id>.webp is a cut-out from the waist up, rivals/faces.webp holds every head, six to a row */
  var HERE = (document.currentScript && document.currentScript.src || '').replace(/roster\.js.*$/, ''), V = document.querySelector('meta[name="bp-build"]'), HEADS = 'ace birdie boomer diesel dot fern honk juno knux lefty moose pickles rocket slick spud tank wheels zip'.split(' '), pics = {};
  function url(f) { return HERE + 'rivals/' + f + '.webp?b=' + (V ? V.content : ''); }
  function face(id) { var i = HEADS.indexOf(id), t = team((get(id) || {}).team); return i < 0 || !t ? '' : '<span class="rvf" aria-hidden="true" style="background-image:url(' + url('faces') + '),linear-gradient(160deg,' + t.tp + ',#0b0a1a);background-position:' + i % 6 * 20 + '% ' + Math.floor(i / 6) * 50 + '%,0 0"></span>'; }
  function photo(id) { return pics[id] || (pics[id] = new Promise(function (ok, no) { var m = new Image(); m.onload = function () { ok(m); }; m.onerror = function () { delete pics[id]; no(new Error('photo ' + id)); }; m.src = url(id); })); }
  window.ROSTER = { teams: T, players: P, stats: STAT, get: get, team: team, random: random, rec: rec, result: result, badge: badge, face: face, photo: photo,
    ovr: function (p) { return Math.round((p.pow + p.con + p.spd + p.arm + p.fld) / 5); } };
})();

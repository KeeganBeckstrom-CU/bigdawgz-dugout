/* Team chat (rooms Dec 17, safety Dec 19, new design Dec 31, 2026).
   A Messages list, then one chat: Announcements (ann: coaches post, everyone reads), Coaches & parents (cp: players
   can't see it) and Everyone (all). People can also start chats of their own (rooms named g...: one person or a group; a player only together
   with a parent), send PDFs, GIFs and videos (supabase/functions/chat-files), edit and search.
   Also: mute a chat, pins, sign-up lists, @mentions, send later, voice messages, translate, photos and files,
   and a chat for each game that shows up by itself. Everything past plain messages needs supabase/basepaths-chat-joining.sql;
   until that's been run, NEW is false and this uses the older calls (basepaths-chat-safety.sql), without those extras.
   With sample data it's a practice chat whose messages stay on this phone, so every button can be tried. */
(function () {
  var REAL = window.BP_REALNET, CFG = REAL || { url: 'https://test-copy.invalid', key: 'off' };
  var $ = function (id) { return document.getElementById(id); }, H = document.documentElement;
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function J(k) { try { return JSON.parse(ls(k) || 'null'); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var tok = [ls('dz-token'), ls('dz-mirror-tok')].filter(function (t) { return /^[0-9a-f]{24,}$/i.test(t || ''); })[0] || null, DEMO = !REAL && window.BP_TEST;
  var team = J('dugout12u-v3') || {}, who = team.who, role = !who ? '' : who === 'coach' ? 'coach' : who === 'parent' ? 'parent' : 'player';
  var NAME = { ann: 'Announcements', cp: 'Coaches & parents', all: 'Everyone' }, EMO = ['👍', '❤', '😂', '⚾', '🔥', '🙏'];
  var PH = { ann: 'Write an announcement', cp: 'Message coaches and parents', all: 'Message the whole team' };
  var M = [], R = [], last = 0, me = null, people = 0, busy = false, room = '', reply = null, NEW = true, SAFE = false, IMG = {}, sig = '', opener = null, GI = {}, editing = null, AT = null, FU = {}, UP = {}, PK = null, WH = {}, TG = [], REC = null, MU = false, PN = [];
  var box = $('msgs'), tx = $('tx'), foot = $('foot'), bar = $('bar'), sh = $('sh'), flag = $('flag'), rev = $('rev'), hid = $('hid');
  function say(s) { var t = $('toast'); t.textContent = s; t.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(function () { t.classList.remove('on'); }, 3000); }
  function svg(p) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>'; }
  var IC = { reply: '<path d="M9 7l-5 5 5 5M4 12h9a7 7 0 0 1 7 7"/>', flag: '<path d="M5 21V4h13l-3 4 3 4H5"/>', hide: '<path d="M4 4l16 16M9.5 5.5A10 10 0 0 1 21 12a14 14 0 0 1-2.5 3.4M6 7.5A14 14 0 0 0 3 12s3 6 9 6a9 9 0 0 0 3.5-.7"/>', del: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', pic: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M4 18l5-4 3 2 4-4 5 5"/>', edit: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>', vid: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 11l6-4v10l-6-4z"/>', pdf: '<path d="M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h5"/>', mute: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H9M3 16s3-1 3-8M10 20a2 2 0 0 0 4 0M3 3l18 18"/>', bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>', pin: '<path d="M9 3h6l-1 6 4 4H6l4-4zM12 13v8"/>', list: '<path d="M4 6l1.5 1.5L8 5M4 13l1.5 1.5L8 12M12 7h8M12 14h8M12 20h8M4 20h3"/>', later: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', lang: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', game: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', add: '<circle cx="10" cy="8" r="4"/><path d="M3 21c0-4 3-7 7-7M18 13v8M14 17h8"/>', out: '<path d="M10 4H5v16h5M14 8l5 4-5 4M19 12H9"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', ok: '<path d="M5 12l5 5L20 7"/>', poll: '<path d="M5 20V10M12 20V4M19 20v-7"/>', two: '<circle cx="9" cy="8" r="3.4"/><path d="M3 20c0-4 2.6-6 6-6s6 2 6 6M16 5a3.4 3.4 0 0 1 0 6.4M17.5 14.4c2.2.7 3.5 2.6 3.5 5.6"/>', all: '<circle cx="12" cy="12" r="9"/><path d="M6 6c3 3 3 9 0 12M18 6c-3 3-3 9 0 12"/>' };
  /* "Pat Smith (Jake)" -> Pat Smith + Jake */
  function nm(by) { var x = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(by || ''); return x ? { n: x[1], r: x[2] } : { n: by || '', r: '' }; }
  var COL = ['#B4472E', '#23587F', '#1F7A63', '#A33B6F', '#7A5A12', '#5B4BB5', '#3F6B2A', '#8B3A3A'];
  function av(by, u) { var w = nm(by).n.split(/\s+/).filter(Boolean), h = 0; String(u || by).split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return '<span class="av" aria-hidden="true" style="background:' + COL[h % COL.length] + '">' + esc(((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase()) + '</span>'; }
  /* the team's own logo (saved by the app as bp-brand-<team>), or the Basepaths logo when it has none. Never another team's. */
  function crest() { var l = J('bp-last') || {}, c = l.org ? J('bp-brand-' + l.org) : null, b = (c && c.b) || {}, t = J('dugout12u-v3') || {}; return /^data:image\//.test(b.logo || '') ? b.logo : DEMO || b.preset === 'bigdawgz' || (!c && /big\s*dawgz/i.test(t.team || '')) ? '../assets/img/team-logo.png' : '../icon-192.png'; }
  function rav(r) { var g = GI[r], o = g && g.direct && others(g)[0]; if (o) return av(o.n, o.u).replace('class="av"', 'class="av lg pp"'); return '<span class="av lg" aria-hidden="true">' + (r === 'ann' ? '<img src="' + esc(crest()) + '" alt="">' : svg(IC[r === 'all' ? 'all' : g && g.ev ? 'game' : 'two'])) + '</span>'; }
  /* chats people started: what to call them */
  function isG(r) { return /^g\w+$/.test(r || ''); }
  function others(g) { return (g.who || []).filter(function (x) { return !x.me; }); }
  function names(L) { return L.length < 3 ? L.join(' and ') : L.slice(0, 2).join(', ') + ' and ' + (L.length - 2) + ' more'; }
  function f1(n) { return n.split(' ')[0]; }
  function rn(r) { var g = GI[r]; if (!isG(r)) return NAME[r] || ''; if (!g) return 'Chat'; if (g.name) return g.name; var o = others(g); return !o.length ? 'Just you' : o.length === 1 ? nm(o[0].n).n : names(o.map(function (x) { return f1(nm(x.n).n); })); }
  function ph(r) { return PH[r] || (GI[r] && GI[r].direct ? 'Message ' + f1(rn(r)) : 'Message the group'); }
  /* a game's chat: "Tomorrow at 6:00 PM" */
  function evDay(e) { var t = new Date(e.d + 'T12:00'), k = t.toDateString(); return k === new Date().toDateString() ? 'Today' : k === new Date(Date.now() + 864e5).toDateString() ? 'Tomorrow' : t.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }); }
  function evLine(e) { return e.off ? 'Canceled' : evDay(e) + (e.time ? ' at ' + e.time : '') + (e.at ? ', ' + e.at : ''); }
  var AUTO = /^Sent a (photo|GIF|video|voice message|PDF: .*)$/;
  function mineRooms() { return role === 'player' ? ['ann', 'all'] : ['ann', 'cp', 'all']; }

  /* ---- the practice chat (sample data): same calls, saved on this phone ---- */
  var DK = 'bp-demo-chat4';
  function ago(h) { return new Date(Date.now() - h * 36e5).toISOString(); }
  function demo(fn, a) {
    var tom = new Date(Date.now() + 864e5), D = J(DK) || { n: 9, seen: {}, r: [], q: {}, l: [], g: [
      { room: 'g3', name: 'Game vs Michigan Bulls', ppl: ['coach', 'c2', 'parent', 'x1', 'x2', 'x3'], out: ['Mia'], at: ago(1), ev: { d: tom.getFullYear() + '-' + ('0' + (tom.getMonth() + 1)).slice(-2) + '-' + ('0' + tom.getDate()).slice(-2), t: 'Game vs Michigan Bulls', time: '6:00 PM', at: 'Heritage Park, Field 3', addr: '' } },
      { room: 'g1', name: 'Saturday carpool', by: 'x1', ppl: ['x1', 'x2', 'coach', 'parent'] }, { room: 'g2', name: '', direct: true, by: 'x3', ppl: ['x3', role === 'player' ? '-' : role] }], m: [
      { id: 7, room: 'g1', by: 'Pat Smith (Jake)', uid: 'x1', body: 'I can take three kids on Saturday. Who needs a ride?', at: ago(5), re: { x2: '🙏' } },
      { id: 8, room: 'g2', by: 'Chris Lee (Leo)', uid: 'x3', body: 'Do you have Leo\u2019s other cleat? It might be in your trunk.', at: ago(30), re: {} },
      { id: 1, room: 'cp', by: 'Pat Smith (Jake)', uid: 'x1', body: 'Is practice still at 8 Saturday? Which gloves should they bring?', at: ago(26), re: {} },
      { id: 2, room: 'cp', by: 'Coach (Coach)', uid: 'coach', body: 'Yes! Bring both gloves.', at: ago(25), reply: 1, re: { x1: '👍', x2: '👍', x3: '⚾' } },
      { id: 3, room: 'cp', by: 'Dana Reyes (Mia)', uid: 'x2', body: 'Food after practice?', at: ago(3), re: {}, poll: ['Tacos', 'Pizza', 'Heading home'], v: { x1: 0, x2: 0, x3: 1 } },
      { id: 4, room: 'all', by: 'Coach (Coach)', uid: 'coach', body: 'Great work this week, team!', at: ago(20), re: { x1: '🔥' } },
      { id: 5, room: 'ann', by: 'Coach (Coach)', uid: 'coach', body: 'Practice Saturday is at 8 AM. Please be there 15 minutes early, in full gear.', at: ago(2), re: {} }] };
    var uid = role, name = role === 'coach' ? 'Coach (Coach)' : role === 'parent' ? 'You (Parent)' : 'You (Player)', r = a.p_room, t = a.p_body || '';
    function no(m) { return Promise.reject(new Error(m)); }
    function find(id) { return D.m.filter(function (x) { return x.id === id && (!r || x.room === r); })[0]; }
    /* the people in the practice chat. Jake and Mia have a parent on the app, Leo doesn't. */
    var ALL = [{ u: 'coach', n: 'Coach (Coach)', r: 'coach' }, { u: 'c2', n: 'Brady Cole (Coach)', r: 'coach' }, { u: 'parent', n: 'You (Parent)', r: 'parent' }, { u: 'x1', n: 'Pat Smith (Jake)', r: 'parent' }, { u: 'x2', n: 'Dana Reyes (Mia)', r: 'parent' }, { u: 'x3', n: 'Chris Lee (Leo)', r: 'parent' },
      { u: 'k1', n: 'Jake Smith (Player)', r: 'player', par: ['x1'] }, { u: 'k2', n: 'Mia Reyes (Player)', r: 'player', par: ['x2'] }, { u: 'k3', n: 'Sam Ortiz (Player)', r: 'player', par: [] }].filter(function (x) { return x.u !== 'parent' || role === 'parent'; });
    function G(k) { return D.g.filter(function (x) { return x.room === k && x.ppl.indexOf(uid) >= 0; })[0]; }
    function info(g) { return { name: g.name, ev: g.ev || null, out: g.out || null, direct: !!g.direct, own: !g.direct && !g.ev && (g.by === uid || role === 'coach'), who: ALL.filter(function (x) { return g.ppl.indexOf(x.u) >= 0; }).map(function (x) { return { u: x.u, n: x.n, r: x.r, me: x.u === uid }; }) }; }
    function withPar(w) { w.slice().forEach(function (u) { var k = ALL.filter(function (x) { return x.u === u; })[0]; (k && k.par || []).forEach(function (q) { if (w.indexOf(q) < 0) w.push(q); }); }); return w; }
    function rooms() { return mineRooms().concat(D.g.filter(function (x) { return G(x.room); }).map(function (x) { return x.room; })); }
    if (isG(r) && !G(r)) return no('not_in_chat');
    D.l = D.l.filter(function (x) { if (x.at > Date.now()) return true; D.m.push({ id: ++D.n, room: x.room, by: x.by, uid: x.uid, body: x.body, at: new Date(x.at).toISOString(), re: {} }); return false; });
    function out(x) { put(DK, JSON.stringify(D)); return Promise.resolve(x || { ok: true }); }
    if (role === 'player' && r === 'cp') return no('parents_only');
    if (fn === 'dz_chat2_rooms') return out({ rooms: rooms().map(function (k) { var L = D.m.filter(function (x) { return x.room === k; }), x = L[L.length - 1] || {}, s = D.seen[uid + k] || 0; return { room: k, by: x.by, mine: x.uid === uid, at: x.at, body: x.body, photo: !!x.img, poll: !!x.poll, info: G(k) ? info(G(k)) : null, made: (G(k) || {}).at, quiet: !!D.q[uid + k], new: L.filter(function (y) { return y.id > s && y.uid !== uid; }).length, people: k === 'cp' ? 14 : 26 }; }) });
    if (fn === 'dz_chat2_people') return out({ people: ALL.filter(function (x) { return x.u !== uid; }) });
    if (fn === 'dz_chat2_new') {
      var w = withPar([uid].concat(a.p_who)), ex = w.length === 2 && !a.p_name && D.g.filter(function (x) { return x.direct && x.ppl.length === 2 && w.every(function (u) { return x.ppl.indexOf(u) >= 0; }); })[0];
      if (ex) return out({ room: ex.room }); D.g.push({ room: 'g' + (++D.n), name: a.p_name || '', direct: w.length === 2 && !a.p_name, by: uid, ppl: w, at: new Date().toISOString() }); return out({ room: 'g' + D.n });
    }
    if (fn === 'dz_chat2_room_set') {
      var g = G(r); if (a.p_do === 'name') g.name = a.p_name; if (a.p_do === 'add') g.ppl = withPar(g.ppl.concat(a.p_who.filter(function (u) { return g.ppl.indexOf(u) < 0; })));
      if (a.p_do === 'leave' || a.p_do === 'remove') { var o = a.p_do === 'leave' ? uid : a.p_who[0]; if (ALL.some(function (k) { return k.r === 'player' && k.u !== o && g.ppl.indexOf(k.u) >= 0 && k.par.indexOf(o) >= 0; })) return no('kid_here'); g.ppl = g.ppl.filter(function (u) { return u !== o; }); }
      return out();
    }
    if (fn === 'dz_chat2_mute') { D.q[uid + r] = a.p_on; return out(); }
    if (fn === 'dz_chat2_pin') { find(a.p_id).pin = a.p_on ? Date.now() : 0; return out(); }
    if (fn === 'dz_chat2_sign') { var sg = find(a.p_id), w0 = sg.sg[a.p_item] = sg.sg[a.p_item] || []; if (w0.indexOf(uid) >= 0) w0.splice(w0.indexOf(uid), 1); else if (w0.length >= sg.list[a.p_item].n) return no('spot_taken'); else w0.push(uid); return out(); }
    if (fn === 'dz_chat2_who') return out({ who: ALL.filter(function (x) { return x.u !== uid && (G(r) ? G(r).ppl.indexOf(x.u) >= 0 : r !== 'cp' || x.r !== 'player'); }) });
    if (fn === 'dz_chat2_media') return out({ items: D.m.filter(function (x) { return x.room === r && (x.img || x.file); }).reverse().map(function (x) { return { id: x.id, by: x.by, u: x.uid, mine: x.uid === uid, at: x.at, photo: !!x.img, file: x.file }; }) });
    if (fn === 'dz_chat2_later') { if (a.p_do === 'add') D.l.push({ id: 'l' + (++D.n), room: r, uid: uid, by: name, body: t, at: +new Date(a.p_at) }); if (a.p_do === 'cancel') D.l = D.l.filter(function (x) { return x.id !== a.p_id; }); return out({ later: D.l.filter(function (x) { return x.room === r && x.uid === uid; }).map(function (x) { return { id: x.id, body: x.body, at: new Date(x.at).toISOString() }; }) }); }
    if (fn === 'dz_chat2_edit') { var ed = find(a.p_id); if (/\b(stupid|idiot)\b/i.test(t)) return no('bad_words'); if (!ed || ed.uid !== uid) return no('gone'); ed.body = t; ed.edited = 1; return out(); }
    if (fn === 'dz_chat2_search') { var qq = a.p_q.toLowerCase(), RR = rooms(); return out({ hits: D.m.filter(function (x) { return RR.indexOf(x.room) >= 0 && (x.body + ' ' + x.by + ' ' + (x.file ? x.file.n : '') + ' ' + (x.poll || []).join(' ')).toLowerCase().indexOf(qq) >= 0; }).reverse().map(function (x) { return { id: x.id, room: x.room, by: x.by, u: x.uid, mine: x.uid === uid, body: x.body, at: x.at, file: x.file && x.file.n }; }) }); }
    if (fn === 'dz_chat2_send') {
      if (r === 'ann' && role !== 'coach') return no('coach_only');
      if (/\b(stupid|idiot)\b/i.test(t + (a.p_poll || []).join(' '))) return no('bad_words');   /* stands in for the server's word filter */
      if (role === 'player' && /(https?:\/\/|www\.|\S+@\S+\.\S+|\d{3}[-. )]*\d{3}[-. ]*\d{4})/.test(t)) return no('no_contact');
      D.m.push({ id: ++D.n, room: r, by: name, uid: uid, body: t || (a.p_file ? (/pdf/.test(UP[a.p_file].t) ? 'Sent a PDF: ' + UP[a.p_file].n : /gif/.test(UP[a.p_file].t) ? 'Sent a GIF' : /audio/.test(UP[a.p_file].t) ? 'Sent a voice message' : 'Sent a video') : 'Sent a photo'), list: a.p_list, sg: {}, tags: (a.p_tags || []).map(function (u) { return nm(ALL.filter(function (x) { return x.u === u; })[0].n).n; }), file: a.p_file ? { n: UP[a.p_file].n, t: UP[a.p_file].t, s: UP[a.p_file].s } : null, fid: a.p_file, at: new Date().toISOString(), reply: a.p_reply, poll: a.p_poll, v: {}, re: {}, img: a.p_photo }); return out();
    }
    if (fn === 'dz_chat2_react') { var x = find(a.p_id); if (!x) return no('gone'); if (x.re[uid] === a.p_emoji) delete x.re[uid]; else x.re[uid] = a.p_emoji; return out(); }
    if (fn === 'dz_chat2_vote') { var y = find(a.p_id); if (!y) return no('gone'); if (y.v[uid] === a.p_opt) delete y.v[uid]; else y.v[uid] = a.p_opt; return out(); }
    if (fn === 'dz_chat2_photo') { var z = find(a.p_id); return z && z.img ? out({ img: z.img }) : no('gone'); }
    if (fn === 'dz_pchat_del') { D.m = D.m.filter(function (q) { return !(q.id === a.p_id && (q.uid === uid || role === 'coach')); }); return out(); }
    if (fn === 'dz_pchat_report') { var q = find(a.p_id); if (q && !D.r.some(function (w) { return w.msg === q.id; })) D.r.push({ msg: q.id, room: q.room, by: q.by, body: q.body, n: 1, who: name, why: '', there: true }); return out(); }
    if (fn === 'dz_pchat_reports') return out({ reports: D.r });
    if (fn === 'dz_pchat_report_done') { if (a.p_action !== 'keep') D.m = D.m.filter(function (w) { return w.id !== a.p_msg; }); D.r = D.r.filter(function (w) { return w.msg !== a.p_msg; }); return out(); }
    var L = D.m.filter(function (w) { return w.room === r; }); if (L.length) D.seen[uid + r] = L[L.length - 1].id;
    return out({ me: { name: name, coach: role === 'coach', role: role }, safety: 1, quiet: !!D.q[uid + r], later: D.l.filter(function (x) { return x.room === r && x.uid === uid; }).length, pins: L.filter(function (x) { return x.pin; }).sort(function (x, y) { return y.pin - x.pin; }).map(function (x) { return { id: x.id, by: x.by, u: x.uid, body: x.body }; }), info: G(r) ? info(G(r)) : null, people: G(r) ? G(r).ppl.length : r === 'cp' ? 14 : 26, reports: role === 'coach' ? D.r.length : 0, msgs: L.filter(function (w) { return w.id > (a.p_after || 0); }).map(function (w) {
      var c = {}, mine = w.uid === uid, b = w.reply && D.m.filter(function (k) { return k.id === w.reply; })[0]; Object.keys(w.re).forEach(function (k) { c[w.re[k]] = c[w.re[k]] || { e: w.re[k], n: 0, me: false }; c[w.re[k]].n++; if (k === uid) c[w.re[k]].me = true; });
      return { id: w.id, by: w.by, u: w.uid, mine: mine, body: w.body, at: w.at, edited: !!w.edited, pin: !!w.pin, tags: w.tags, list: w.list ? w.list.map(function (z, i) { var W0 = (w.sg || {})[i] || []; return { t: z.t, n: z.n, me: W0.indexOf(uid) >= 0, who: W0.map(function (u) { return u === uid ? name.replace(/ \(.*/, '') : nm((ALL.filter(function (x) { return x.u === u; })[0] || { n: 'Someone' }).n).n; }) }; }) : null, file: w.file, photo: !!w.img, re: w.reply ? (b ? { id: b.id, by: b.by, u: b.uid, body: b.body } : {}) : null, reacts: Object.keys(c).map(function (k) { return c[k]; }),
        poll: w.poll ? { o: w.poll, n: w.poll.map(function (_, i) { return Object.keys(w.v).filter(function (k) { return w.v[k] === i; }).length; }), me: w.v[uid] == null ? null : w.v[uid] } : null, seen: mine ? (Date.now() - new Date(w.at) > 36e5 ? G(r) ? G(r).ppl.length - 1 : 11 : 0) : null };
    }) });
  }

  async function rpc(fn, args) {
    args = Object.assign({ p_tok: tok }, args || {});
    if (DEMO) return demo(fn, args);
    var r = await fetch(CFG.url + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: CFG.key, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    var t = await r.text(), j = null; try { j = JSON.parse(t); } catch (e) {}
    if (!r.ok) { var e = new Error((j && j.message) || t || 'error'); e.code = (j && j.code) || r.status; throw e; }
    return j;
  }
  /* PDFs, GIFs and videos: chat-files hands out a link, the file goes straight to private storage */
  async function links(b) {
    if (DEMO) { if (b.action === 'up') { UP.n = (UP.n || 0) + 1; UP['f' + UP.n] = { n: b.name, t: b.type, s: b.size }; return { id: 'f' + UP.n }; }
      var D = J(DK) || { m: [] }, x = D.m.filter(function (y) { return y.id === b.msg; })[0]; if (x && UP[x.fid] && UP[x.fid].url) return { url: UP[x.fid].url }; throw new Error('demo_file'); }
    var r = await fetch(CFG.url + '/functions/v1/chat-files', { method: 'POST', headers: { apikey: CFG.key, 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ tok: tok }, b)) }), j = null;
    try { j = await r.json(); } catch (e) {}
    if (!r.ok || !j || j.error) throw new Error((j && j.error) || (r.status === 404 ? 'files_off' : 'file_failed')); return j;
  }
  function putFile(url, f, step) {
    return new Promise(function (ok, no) {
      var x = new XMLHttpRequest(), d = new FormData(); d.append('cacheControl', '3600'); d.append('', f, 'file');
      x.open('PUT', url); x.setRequestHeader('apikey', CFG.key); x.setRequestHeader('x-upsert', 'false');
      x.upload.onprogress = function (e) { if (e.lengthComputable) step(Math.round(e.loaded / e.total * 100)); };
      x.onload = function () { if (x.status < 300) ok(); else no(new Error(x.status === 413 ? 'too_big' : 'file_failed')); }; x.onerror = function () { no(new Error('file_failed')); }; x.send(d);
    });
  }
  /* where a video was taken is written inside it as text, like +42.33-083.04+180/. Zero the numbers and leave the rest alone. */
  async function noPlace(f) {
    var b = new Uint8Array(await f.arrayBuffer()), n = b.length, d = function (i) { return b[i] > 47 && b[i] < 58; }, sg = function (i) { return b[i] === 43 || b[i] === 45; };
    for (var i = 0; i < n - 16; i++) {
      if (!sg(i) || !d(i + 1) || !d(i + 2) || b[i + 3] !== 46 || !d(i + 4)) continue;
      var j = i + 4; while (d(j)) j++; if (!sg(j) || !d(j + 1) || !d(j + 2) || !d(j + 3) || b[j + 4] !== 46 || !d(j + 5)) continue;
      j += 5; while (j < n && (d(j) || sg(j) || b[j] === 46)) j++;
      for (var k = i; k < j; k++) if (d(k)) b[k] = 48; i = j;
    }
    return new Blob([b], { type: f.type });
  }
  function missing(e) { return e.code === 'PGRST202' || e.code === 404 || /could not find the function/i.test(e.message); }
  /* tell the room's phones (supabase/functions/push; the server reads the message itself) */
  function ping() {
    if (DEMO || !REAL || !tok) return;
    fetch(CFG.url.replace(/\/$/, '') + '/functions/v1/push', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CFG.key },
      body: JSON.stringify({ action: 'send', tok: tok, kind: 'chat', data: {}, site: /\/bigdawgz-dugout-next\//.test(location.pathname) ? 'test' : 'live' }) }).catch(function () {});
  }
  function stop(msg) { $('list').hidden = true; $('room').hidden = true; foot.hidden = true; $('stop').hidden = false; $('stop').textContent = msg; stop.on = true; H.classList.remove('inroom'); }
  function why(e) {
    var m = e.message || '';
    return /spot_taken/.test(m) ? 'Someone just took that spot.' : /pins_full/.test(m) ? 'Five messages are pinned already. Unpin one first.' : /coach_pins/.test(m) ? 'Only coaches can pin in this chat.' : /bad_time/.test(m) ? 'Pick a time in the next 60 days.' : /bad_list/.test(m) ? 'Add at least one thing to sign up for.' : /kid_here/.test(m) ? 'Their player is in this chat, so a parent has to stay.' : /needs_parent/.test(m) ? 'That player has no parent on the app yet, so they can\u2019t be added.' : /not_in_chat/.test(m) ? 'You\u2019re not in this chat any more.' : /too_late/.test(m) ? 'It\u2019s too late to change that message.' : /too_big/.test(m) ? 'That file is too big.' : /storage_full/.test(m) ? 'The team\u2019s file space is full. Ask a coach to delete old videos.' : /files_off/.test(m) ? 'Files and voice messages aren\u2019t switched on for your team yet.' : /demo_file/.test(m) ? 'Sample files are forgotten when you leave this page.' : /bad_file|file_failed/.test(m) ? 'That file didn\u2019t send. Try again.' : /coach_only/.test(m) ? 'Only coaches can post announcements.' : /grownups_only/.test(m) ? 'Only grown-ups can do that.' : /slow_down/.test(m) ? 'Slow down a little' : /bad_words/.test(m) ? 'Not sent. Keep it clean: that word isn\u2019t allowed in team chat.' : /no_contact/.test(m) ? 'Not sent. Players can\u2019t share phone numbers, emails or links here.' : /muted/.test(m) ? 'A coach paused your chat for now.' : /gone/.test(m) ? 'That message was deleted.' : /bad_photo/.test(m) ? 'That photo didn\u2019t work. Try another one.' : 'That didn\u2019t work. Check your connection.';
  }
  function dayOf(d) { var t = new Date(d); if (t.toDateString() === new Date().toDateString()) return 'Today'; if (t.toDateString() === new Date(Date.now() - 864e5).toDateString()) return 'Yesterday'; return t.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
  function clock(d) { return new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }

  /* ---- the Messages list ---- */
  function when(x) { return new Date(x.at || x.made || 0).getTime(); }
  function drawList() {
    R.forEach(function (x) { if (x.info) GI[x.room] = x.info; }); $('new').hidden = !NEW || role === 'player'; $('find').hidden = !NEW; if ($('q').value.trim().length > 1) return;
    $('rooms').innerHTML = R.slice().sort(function (a, b) { return (b.room === 'ann') - (a.room === 'ann') || when(b) - when(a); }).map(function (x) {
      var ev = x.info && x.info.ev, d = x.at ? dayOf(x.at) : '', what = !x.at ? (ev ? evLine(ev) : x.room === 'ann' ? 'Messages from your coach show up here' : 'No messages yet. Say hi') : (x.mine ? 'You' : nm(x.by).n.split(' ')[0]) + ': ' + (x.poll ? 'Poll: ' : '') + x.body;
      return '<button type="button" class="rr' + (x.new ? ' new' : '') + (x.quiet ? ' quiet' : '') + '" data-room="' + x.room + '">' + rav(x.room) + '<span><b>' + esc(rn(x.room)) + (x.quiet ? '<span class="qz" aria-label="Muted">' + svg(IC.mute) + '</span>' : '') + '</b><small>' + esc(what) + '</small></span><em>' + (d === 'Today' ? clock(x.at) : d) + (x.new ? '<i aria-label="' + x.new + ' new">' + (x.new > 99 ? '99+' : x.new) + '</i>' : '') + '</em></button>';
    }).join('');
  }
  async function loadList() {
    if (NEW) try { R = (await rpc('dz_chat2_rooms')).rooms; if (!room) drawList(); return; } catch (e) { if (!missing(e)) return listErr(e); NEW = false; }
    /* the older calls: last message of each chat, and new ones since this phone last looked */
    var L = [], K = mineRooms();
    for (var i = 0; i < K.length; i++) try {
      var r = await rpc('dz_pchat_get', { p_room: K[i] }), ms = r.msgs || [], x = ms[ms.length - 1] || {}, s = +ls(K[i] === 'ann' ? 'bp-ann-seen' : 'bp-chat-seen-' + K[i]);
      if (!s && K[i] !== 'ann' && x.id) put('bp-chat-seen-' + K[i], s = x.id);
      L.push({ room: K[i], by: x.by, mine: x.mine, at: x.at, body: x.body, new: ms.filter(function (m) { return !m.mine && m.id > (s || 0); }).length });
    } catch (e) { if (!/bad_room/.test(e.message) && !(K[i] === 'cp' && /parents_only/.test(e.message))) return listErr(e); }
    R = L; if (!room) drawList();
  }
  function listErr(e) {
    if (/parents_only/.test(e.message)) stop('Ask your coach to approve you on the team first.');
    else if (/signed_out|no_team|not_on_team/.test(e.message)) stop('Sign in to Basepaths, then open the chat from the app.');
    else if (!R.length && !room) $('rooms').innerHTML = '<p class="empty">Can\u2019t reach the chat right now. Check your connection.</p>';
  }
  function visit(r, at) { history.pushState({ r: 1 }, '', '#' + r); open(r, at); }
  $('rooms').addEventListener('click', function (e) { var b = e.target.closest('[data-room]'); if (b) visit(b.dataset.room, +b.dataset.at || null); });

  /* ---- search: every chat I'm in ---- */
  function hot(t, q) { var i = t.toLowerCase().indexOf(q.toLowerCase()); if (i < 0) return esc(t.slice(0, 110)); var a = Math.max(0, i - 30); return (a ? '\u2026' : '') + esc(t.slice(a, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length, i + q.length + 80)); }
  async function find() {
    var q = $('q').value.trim(); if (q.length < 2) { drawList(); return; }
    try {
      var L = (await rpc('dz_chat2_search', { p_q: q })).hits, HL = hidden(); if (q !== $('q').value.trim()) return; L = L.filter(function (x) { return x.mine || !HL[x.u]; });
      $('rooms').innerHTML = L.length ? L.map(function (x) { return '<button type="button" class="rr" data-room="' + x.room + '" data-at="' + x.id + '">' + av(x.by, x.u) + '<span><b>' + hot(x.mine ? 'You' : nm(x.by).n, q) + ' <i>in ' + esc(rn(x.room)) + '</i></b><small class="w">' + hot(x.file && x.body.indexOf(x.file) < 0 ? x.body + ' (' + x.file + ')' : x.body, q) + '</small></span><em>' + dayOf(x.at) + '</em></button>'; }).join('') : '<p class="empty">Nothing found for \u201C' + esc(q) + '\u201D.</p>';
    } catch (e) { say(why(e)); }
  }
  $('q').addEventListener('input', function () { clearTimeout(find.t); find.t = setTimeout(find, 300); });
  $('find').addEventListener('submit', function (e) { e.preventDefault(); find(); $('q').blur(); });

  /* ---- start a chat, or add people to one ---- */
  async function pick(toRoom) {
    try { PK = { L: (await rpc('dz_chat2_people')).people, on: {}, room: toRoom }; } catch (e) { return say(why(e)); }
    if (toRoom) { var inn = {}; GI[toRoom].who.forEach(function (x) { inn[x.u] = 1; }); PK.in = inn; PK.L = PK.L.filter(function (x) { return !inn[x.u]; }); }
    sheet('<h2>' + (toRoom ? 'Add people' : 'New chat') + '</h2>' + (PK.L.length > 7 ? '<input type="search" id="pq" placeholder="Find a person" aria-label="Find a person">' : '') + '<div class="pl" id="pl"></div><div id="pf2"></div>', toRoom ? 'Add people' : 'New chat'); people2();
  }
  function people2() {
    var q = ($('pq') ? $('pq').value : '').trim().toLowerCase(), H1 = { coach: 'Coaches', parent: 'Parents', player: 'Players' }, on = Object.keys(PK.on), h = '';
    ['coach', 'parent', 'player'].forEach(function (k) {
      var L = PK.L.filter(function (x) { return x.r === k && x.n.toLowerCase().indexOf(q) >= 0; }); if (!L.length) return;
      h += '<h3>' + H1[k] + '</h3>' + L.map(function (x) { var w = nm(x.n), no = k === 'player' && !(x.par || []).length; return '<button type="button" class="act pr" data-pk="' + x.u + '" aria-pressed="' + !!PK.on[x.u] + '"' + (no ? ' disabled' : '') + '>' + av(x.n, x.u) + '<span>' + esc(w.n) + (no ? '<small>No parent on the app yet</small>' : k === 'parent' && w.r ? '<small>' + esc(w.r) + '\u2019s family</small>' : '') + '</span><i>' + svg(IC.ok) + '</i></button>'; }).join('');
    });
    $('pl').innerHTML = h || '<p>Nobody by that name.</p>';
    var who = PK.L.filter(function (x) { return PK.on[x.u]; }), par = []; who.forEach(function (x) { (x.par || []).forEach(function (u) { if (!PK.on[u] && !(PK.in || {})[u] && par.indexOf(u) < 0) par.push(u); }); });
    var extra = PK.L.filter(function (x) { return par.indexOf(x.u) >= 0; }).map(function (x) { return nm(x.n).n; }), kid = who.some(function (x) { return x.r === 'player'; }), keep = $('gn') ? $('gn').value : '', grp = !PK.room && (who.length > 1 || kid), foc = document.activeElement === $('gn');
    $('pf2').innerHTML = (kid ? '<p class="nt">' + (extra.length ? esc(names(extra)) + ' will be in this chat too. ' : '') + 'Players only chat here with a parent in the chat.</p>' : '') + (PK.room && who.length ? '<p class="nt">They\u2019ll see what\u2019s already been said.</p>' : '') +
      (grp ? '<label>Group name (optional)<input id="gn" maxlength="40" placeholder="Saturday carpool"></label>' : '') + '<button type="button" class="big" data-do="start"' + (who.length ? '' : ' disabled') + '>' + (PK.room ? 'Add to chat' : grp ? 'Start group chat' : who.length ? 'Chat with ' + esc(f1(nm(who[0].n).n)) : 'Pick who to chat with') + '</button>';
    if ($('gn')) { $('gn').value = keep; if (foc) $('gn').focus(); }
  }
  sh.addEventListener('input', function (e) { if (e.target.id === 'pq') people2(); });
  $('new').addEventListener('click', function () { pick(''); });
  async function start() {
    var w = Object.keys(PK.on), r;
    try {
      if (PK.room) { await rpc('dz_chat2_room_set', { p_room: PK.room, p_do: 'add', p_who: w }); shut(); say('Added'); return pull(true); }
      r = await rpc('dz_chat2_new', { p_who: w, p_name: $('gn') ? $('gn').value.trim() : '' }); shut(); R = (await rpc('dz_chat2_rooms')).rooms; R.forEach(function (x) { if (x.info) GI[x.room] = x.info; }); visit(r.room);
    } catch (e) { say(why(e)); }
  }
  /* who's in a started chat */
  function about() {
    var g = GI[room], grown = role !== 'player', ppl = g && !g.ev;
    sheet('<h2>' + esc(rn(room)) + '</h2>' + (ppl ? '<div class="pl">' + g.who.map(function (x) { return '<div class="act pr">' + av(x.n, x.u) + '<span>' + esc(nm(x.n).n) + (x.me ? ' (you)' : '') + '<small>' + esc(nm(x.n).r) + '</small></span>' + (g.own && !x.me ? '<button type="button" class="ic" data-do="kick:' + x.u + '" aria-label="Take ' + esc(nm(x.n).n) + ' out">' + svg(IC.x) + '</button>' : '') + '</div>'; }).join('') + '</div>' : g ? '<p>All the coaches and parents are in this chat. It goes away two days after the game.</p>' : '<p>' + esc($('sub').textContent) + '</p>') +
      act('media', 'pic', 'Photos and files') + (room === 'ann' ? '' : act('mute', MU ? 'bell' : 'mute', MU ? 'Turn alerts back on' : 'Mute this chat')) +
      (ppl && grown && !g.direct ? act('addp', 'add', 'Add people') : '') + (ppl && g.own ? act('name', 'edit', 'Rename this chat') : '') + (ppl && grown ? act('leave', 'out', 'Leave this chat', true) : ''), 'About this chat');
  }
  async function mute() { var on = !MU; try { await rpc('dz_chat2_mute', { p_room: room, p_on: on }); MU = on; shut(); say(on ? 'Muted. You\u2019ll still get an alert if someone @mentions you.' : 'Alerts are on again'); R.forEach(function (x) { if (x.room === room) x.quiet = on; }); } catch (e) { say(why(e)); } }

  /* photos and files of this chat */
  async function media() {
    var r0 = room, L; sheet('<h2>Photos and files</h2><div id="md"><p>Loading\u2026</p></div>', 'Photos and files');
    try { L = (await rpc('dz_chat2_media', { p_room: r0 })).items; } catch (e) { shut(); return say(why(e)); }
    var HL = hidden(), box2 = $('md'); if (!box2) return; L = L.filter(function (x) { return x.mine || !HL[x.u]; });
    var P = L.filter(function (x) { return x.photo; }), F = L.filter(function (x) { return x.file; });
    box2.innerHTML = !L.length ? '<p>Nothing here yet. Photos, videos, PDFs and voice messages from this chat show up here.</p>' :
      (P.length ? '<div class="mg">' + P.map(function (x) { return '<button type="button" data-do="see:' + x.id + '" aria-label="Photo from ' + esc(nm(x.by).n) + ', ' + dayOf(x.at) + '"><img alt="" data-mp="' + x.id + '"' + (IMG[x.id] ? ' src="' + IMG[x.id] + '"' : '') + '></button>'; }).join('') + '</div>' : '') +
      F.map(function (x) { var t = x.file.t; return '<button type="button" class="act pr" data-do="see:' + x.id + '">' + svg(IC[/pdf/.test(t) ? 'pdf' : /audio/.test(t) ? 'mic' : /gif/.test(t) ? 'pic' : 'vid']) + '<span>' + esc(/gif/.test(t) ? 'GIF' : /video/.test(t) ? 'Video' : x.file.n) + '<small>' + esc(nm(x.by).n) + ', ' + dayOf(x.at) + '</small></span></button>'; }).join('');
    for (var i = 0; i < P.length && $('md') === box2; i++) if (!IMG[P[i].id]) try { IMG[P[i].id] = (await rpc('dz_chat2_photo', { p_room: r0, p_id: P[i].id })).img; var im = box2.querySelector('[data-mp="' + P[i].id + '"]'); if (im) im.src = IMG[P[i].id]; } catch (e) {}
  }
  function jump(id) { shut(); var x = box.querySelector('.m[data-id="' + id + '"]'); if (!x) return open(room, id); [].forEach.call(box.querySelectorAll('.hit'), function (y) { y.classList.remove('hit'); }); x.classList.add('hit'); x.scrollIntoView({ block: 'center' }); }

  /* pinned messages */
  function pinBar() { $('pins').hidden = !PN.length || !room; H.classList.toggle('haspin', !!PN.length && !!room); if (PN.length) $('pins').innerHTML = svg(IC.pin) + '<span>' + esc(PN[0].body) + '</span>' + (PN.length > 1 ? '<em>' + PN.length + ' pinned</em>' : ''); }
  $('pins').addEventListener('click', function () { if (PN.length === 1) return jump(PN[0].id); sheet('<h2>Pinned</h2>' + PN.map(function (x) { return '<button type="button" class="act pr" data-do="see:' + x.id + '">' + svg(IC.pin) + '<span>' + esc(x.body) + '<small>' + esc(nm(x.by).n) + '</small></span></button>'; }).join(''), 'Pinned messages'); });
  function canPin() { return NEW && role !== 'player' && ((me && me.coach) || isG(room)); }

  /* send later */
  function two(n) { return ('0' + n).slice(-2); }
  function local(d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + 'T' + two(d.getHours()) + ':' + two(d.getMinutes()); }
  function laterForm() {
    var d = new Date(Date.now() + 864e5); d.setHours(8, 0, 0, 0); if (new Date().getHours() < 7) d.setDate(d.getDate() - 1);
    sheet('<h2>Send later</h2><form id="lf"><label>Message<textarea name="t" rows="3" maxlength="1000" required>' + esc(tx.value) + '</textarea></label><label>When<input type="datetime-local" name="w" required value="' + local(d) + '" min="' + local(new Date()) + '"></label><button class="big">Schedule message</button></form>', 'Send later');
  }
  async function laterList() {
    try { var L = (await rpc('dz_chat2_later', { p_room: room, p_do: 'list' })).later; } catch (e) { return say(why(e)); }
    sheet('<h2>Waiting to send</h2>' + (L.length ? L.map(function (x) { return '<div class="act pr">' + svg(IC.later) + '<span>' + esc(x.body) + '<small>' + new Date(x.at).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '</small></span><button type="button" class="ic" data-do="unlater:' + x.id + '" aria-label="Don\u2019t send this">' + svg(IC.x) + '</button></div>'; }).join('') : '<p>Nothing is waiting.</p>'), 'Waiting to send');
  }
  function laterBar(n) { $('later').hidden = !n; if (n) $('later').innerHTML = svg(IC.later) + (n === 1 ? '1 message is' : n + ' messages are') + ' waiting to send'; }
  $('later').addEventListener('click', laterList);

  /* voice messages: up to 2 minutes */
  function mmss(n) { return Math.floor(n / 60) + ':' + two(n % 60); }
  function recStop() { if (!REC) return; var x = REC; REC = null; clearInterval(x.t); x.drop = true; try { if (x.m.state !== 'inactive') x.m.stop(); } catch (e) {} x.s.getTracks().forEach(function (t) { t.stop(); }); }
  async function voice() {
    if (!window.MediaRecorder || !navigator.mediaDevices) return say('This phone can\u2019t record here.');
    var st; try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return say('Allow the microphone for this site to record a voice message.'); }
    var ty = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0], bits = [], n = 0, mr = new MediaRecorder(st, Object.assign({ audioBitsPerSecond: 48000 }, ty ? { mimeType: ty } : {})), x = { m: mr, s: st };
    sheet('<h2>Recording</h2><p class="rec" role="timer" id="rt">0:00</p><button type="button" class="big" data-do="recdone">Done</button>', 'Record a voice message'); REC = x;
    mr.ondataavailable = function (e) { if (e.data && e.data.size) bits.push(e.data); };
    mr.onstop = function () {
      clearInterval(x.t); st.getTracks().forEach(function (t) { t.stop(); }); if (x.drop) return; REC = null;
      var t = (mr.mimeType || ty || 'audio/webm').split(';')[0], b = new Blob(bits, { type: t === 'audio/webm' ? t : 'audio/mp4' }), u = URL.createObjectURL(b); if (!b.size) { shut(); return say('Nothing was recorded. Try again.'); }
      sheet.file = { f: b, t: b.type, n: 'Voice message ' + mmss(Math.max(1, n)), url: u };
      sheet('<h2>Send this voice message?</h2><audio controls src="' + u + '"></audio><button type="button" class="big" data-do="up">Send voice message</button>' + act('mic', 'mic', 'Record it again'), 'Send a voice message');
    };
    x.t = setInterval(function () { n++; if ($('rt')) $('rt').textContent = mmss(n); if (n >= 120 && mr.state !== 'inactive') mr.stop(); }, 1000); mr.start(1000);
  }

  /* translate: on the phone itself where the browser can (Chrome), otherwise a link to Google Translate the reader taps */
  var LANG = [['en', 'English'], ['es', 'Spanish'], ['ar', 'Arabic'], ['zh-CN', 'Chinese'], ['fr', 'French'], ['hi', 'Hindi'], ['ja', 'Japanese'], ['ko', 'Korean'], ['pl', 'Polish'], ['pt', 'Portuguese'], ['ru', 'Russian'], ['sq', 'Albanian'], ['uk', 'Ukrainian'], ['vi', 'Vietnamese']];
  function translate(m) {
    var my = ls('bp-chat-lang') || (navigator.language || 'en').split('-')[0]; if (my === 'zh') my = 'zh-CN'; if (!LANG.some(function (l) { return l[0] === my; })) my = 'en';
    sheet('<h2>Translate</h2><p class="nt">' + esc(m.body) + '</p><label>Into<select id="tl">' + LANG.map(function (l) { return '<option value="' + l[0] + '"' + (l[0] === my ? ' selected' : '') + '>' + l[1] + '</option>'; }).join('') + '</select></label><p id="tt" aria-live="polite" hidden></p><a class="big" id="tg" target="_blank" rel="noopener">Open in Google Translate</a><p class="fs">Google Translate gets the words of this message, not who sent it.</p>', 'Translate this message');
    sheet.tr = m.body; into();
  }
  async function into() {
    var to = $('tl').value, t = sheet.tr, o = $('tt'); $('tg').href = 'https://translate.google.com/?sl=auto&op=translate&tl=' + to + '&text=' + encodeURIComponent(t); o.hidden = true;
    if (!('Translator' in window) || !('LanguageDetector' in window)) return;
    try {
      var from = (await (await LanguageDetector.create()).detect(t))[0].detectedLanguage, k = to.split('-')[0]; if (from === k) { o.hidden = false; o.textContent = 'This already looks like ' + $('tl').selectedOptions[0].textContent + '.'; return; }
      if (await Translator.availability({ sourceLanguage: from, targetLanguage: k }) === 'unavailable') return;
      o.hidden = false; o.textContent = 'Translating\u2026'; var out = await (await Translator.create({ sourceLanguage: from, targetLanguage: k })).translate(t); if ($('tl') && $('tl').value === to) o.textContent = out;
    } catch (e) { if ($('tt')) $('tt').hidden = true; }
  }
  sh.addEventListener('change', function (e) { if (e.target.id === 'tl') { put('bp-chat-lang', e.target.value); into(); } });

  /* @mentions */
  async function at() {
    var b = $('at'), q = /(?:^|\s)@([^@\n]{0,24})$/.exec(tx.value.slice(0, tx.selectionStart)); if (!q || !NEW || editing || room === 'ann') { b.hidden = true; return; }
    var r0 = room; if (!WH[r0]) { WH[r0] = []; try { WH[r0] = (await rpc('dz_chat2_who', { p_room: r0 })).who; } catch (e) { delete WH[r0]; return; } if (r0 !== room) return; return at(); }
    var w = q[1].toLowerCase(), L = WH[r0].filter(function (x) { var n = nm(x.n).n.toLowerCase(); return n.indexOf(w) === 0 || (w && n.split(' ').some(function (y) { return y.indexOf(w) === 0; })); }).slice(0, 4);
    b.hidden = !L.length; b.innerHTML = L.map(function (x) { return '<button type="button" class="act pr" data-at="' + x.u + '">' + av(x.n, x.u) + '<span>' + esc(nm(x.n).n) + (nm(x.n).r ? '<small>' + esc(nm(x.n).r) + '</small>' : '') + '</span></button>'; }).join('');
  }
  tx.addEventListener('input', at);
  $('at').addEventListener('mousedown', function (e) { e.preventDefault(); });
  $('at').addEventListener('click', function (e) {
    var b = e.target.closest('[data-at]'); if (!b) return; var x = WH[room].filter(function (y) { return y.u === b.dataset.at; })[0], c = tx.selectionStart, a = tx.value.slice(0, c).replace(/@[^@\n]*$/, '@' + nm(x.n).n + ' ');
    tx.value = a + tx.value.slice(c); TG.push(x); $('at').hidden = true; tx.focus(); tx.setSelectionRange(a.length, a.length);
  });
  function words(m) { var h = esc(m.body); (m.tags || []).slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (n) { h = h.split('@' + esc(n)).join('<b class="tg">@' + esc(n) + '</b>'); }); return h; }

  $('info').addEventListener('click', about);

  /* ---- one chat ---- */
  /* reading a chat takes its alerts off the lock screen, and the number off the app icon */
  function tidy(r) {
    if (DEMO) return; try { if (navigator.clearAppBadge) navigator.clearAppBadge().catch(function () {}); } catch (e) {}
    try { navigator.serviceWorker.getRegistration('../app/').then(function (g) { return g && g.getNotifications ? g.getNotifications() : []; }).then(function (L) { L.forEach(function (n) { var t = (n.data && n.data.tag) || n.tag || ''; if (t === 'chat-' + r || (r === 'ann' && /^ann-/.test(t))) n.close(); }); }).catch(function () {}); } catch (e) {}
  }
  function open(r, at) {
    tidy(r);
    room = r; AT = at || null; editing = null; TG = []; PN = []; MU = false; pinBar(); laterBar(0); $('at').hidden = true; $('gc').hidden = true; delete WH[r]; $('info').hidden = true; $('newest').hidden = true; M = []; last = 0; busy = false; reply = null; sig = ''; draw.first = true; me = null; tx.value = ''; tx.style.height = '';
    H.classList.add('inroom'); H.classList.toggle('annroom', r === 'ann'); $('list').hidden = true; $('room').hidden = false; $('rules').hidden = r === 'ann'; $('reb').hidden = true; flag.hidden = rev.hidden = hid.hidden = true;
    $('rav').innerHTML = rav(r); $('rname').textContent = rn(r); tx.placeholder = ph(r); tx.setAttribute('aria-label', ph(r)); sub(); foot.hidden = true;
    box.innerHTML = '<p class="empty">Loading\u2026</p>'; pull(true);
  }
  function close() { room = ''; PN = []; pinBar(); H.classList.remove('inroom', 'annroom', 'readroom'); $('list').hidden = false; $('room').hidden = true; foot.hidden = true; shut(); drawList(); loadList(); window.scrollTo(0, 0); }
  function sub() { var g = GI[room]; if (isG(room)) { $('sub').textContent = !g ? '' : g.ev ? evLine(g.ev) : g.direct ? 'Just the two of you.' : 'You, ' + others(g).map(function (x) { return f1(nm(x.n).n); }).join(', '); return; } $('sub').textContent = (people > 1 ? people + ' people. ' : '') + { ann: 'Only coaches post here.', cp: 'Players can\u2019t see this.', all: 'The whole team.' }[room]; }
  function route() { var h = location.hash.slice(1); if (isG(h) || NAME[h] && mineRooms().indexOf(h) >= 0) { if (h !== room) open(h); } else if (room) close(); }
  window.addEventListener('popstate', route);
  $('newest').addEventListener('click', function () { AT = null; $('newest').hidden = true; draw.first = true; pull(true); });
  $('back').addEventListener('click', function () { if (history.state && history.state.r) history.back(); else { history.replaceState(null, '', location.pathname); close(); } });
  function hidden() { return J('bp-chat-hide') || {}; }
  /* the top of a game's chat: when, where, and who's out */
  function card(g) {
    var e = g && g.ev, c = $('gc'); c.hidden = !e; if (!e) return; var o = g.out || [];
    c.innerHTML = '<b>' + esc(e.off ? 'Canceled: ' + e.t : evDay(e) + (e.time ? ' at ' + e.time : '')) + '</b>' + (e.at ? '<span>' + esc(e.at) + '</span>' : '') + '<span>' + (o.length ? 'Can\u2019t make it: ' + esc(o.join(', ')) : 'Nobody has said they can\u2019t make it.') + '</span>' +
      '<div>' + (e.at || e.addr ? '<a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(e.addr || e.at) + '">Directions</a>' : '') + '<a href="../app/#go=' + (role === 'coach' ? 'team&a=ct:cal' : 'sched') + '">Schedule</a></div>';
  }
  function draw() {
    var HL = hidden(), S = M.filter(function (m) { return m.mine || !HL[m.u || m.by]; }), nh = M.length - S.length, h = '', cur = '', ann = room === 'ann', mineLast = S.filter(function (m) { return m.mine; }).pop();
    hid.hidden = !nh; if (nh) hid.textContent = nh + (nh === 1 ? ' message' : ' messages') + ' hidden from people you chose to hide. Tap to show them again.';
    if (!S.length) { box.innerHTML = '<p class="empty">' + (ann ? 'No announcements yet. When your coach posts one, it shows up here.' : 'No messages yet. Say hi 👋') + '</p>'; return; }
    var near = draw.first || innerHeight + scrollY >= document.body.scrollHeight - 140;
    S.forEach(function (m, i) {
      var p = S[i - 1], q = S[i + 1], d = dayOf(m.at), gap = function (a, b) { return !a || !b || a.by !== b.by || a.mine !== b.mine || dayOf(a.at) !== dayOf(b.at) || Math.abs(new Date(b.at) - new Date(a.at)) > 3e5; }, top = gap(p, m) || ann, end = gap(m, q) || ann, w = nm(m.by), own = m.mine && !ann;
      if (d !== cur) { cur = d; h += '<div class="day">' + d + '</div>'; }
      h += '<div class="m' + (own ? ' me' : '') + (top ? ' top' : '') + (end ? ' end' : '') + '" data-id="' + m.id + '">';
      if (top && !own) h += '<span class="by">' + esc(w.n) + (w.r && w.r !== w.n ? ' <span>' + esc(w.r) + '</span>' : '') + '</span>';
      h += '<div class="bub" role="button" tabindex="0" data-open="' + m.id + '">' + (m.re ? '<span class="qt">' + (m.re.id ? '<b>' + esc(m.re.u && HL[m.re.u] ? 'Hidden' : nm(m.re.by).n) + '</b>' + esc(m.re.u && HL[m.re.u] ? 'You chose to hide this person' : m.re.body) : 'Deleted message') + '</span>' : '') +
        (m.photo ? '<img data-pic="' + m.id + '" alt="Photo from ' + esc(w.n) + '"' + (IMG[m.id] ? ' src="' + IMG[m.id] + '"' : '') + '>' : '') + (m.file ? fileH(m) : '') + ((m.photo || m.file) && AUTO.test(m.body) ? '' : '<span class="tx">' + words(m) + '</span>') + (m.poll ? poll(m) : '') + (m.list ? signs(m) : '') + '</div>';
      if (m.reacts && m.reacts.length) h += '<div class="re">' + m.reacts.map(function (r) { return '<button type="button" data-re="' + m.id + ':' + r.e + '" aria-pressed="' + r.me + '" aria-label="' + r.e + ' ' + r.n + '">' + r.e + ' ' + r.n + '</button>'; }).join('') + '</div>';
      if (end || m.edited || m.pin) h += '<span class="tm">' + clock(m.at) + (m.edited ? ' \u00B7 Edited' : '') + (m.pin ? ' \u00B7 Pinned' : '') + (m === mineLast && m.seen != null && people > 1 ? ' \u00B7 ' + (m.seen ? 'Seen by ' + m.seen + ' of ' + (people - 1) : 'Sent') : '') + '</span>';
      if (end && !own) h += av(m.by, m.u);
      h += '</div>';
    });
    box.innerHTML = h; pics();
    var hit = AT && box.querySelector('.m[data-id="' + AT + '"]');
    if (hit) { hit.classList.add('hit'); if (draw.first) hit.scrollIntoView({ block: 'center' }); } else if (near) scrollTo(0, document.body.scrollHeight); draw.first = false;
  }
  function signs(m) {
    return '<span class="poll sg">' + m.list.map(function (x, i) { var full = x.who.length >= x.n, left = x.n - x.who.length; return '<button type="button" data-sign="' + m.id + ':' + i + '" aria-pressed="' + x.me + '"' + (full && !x.me ? ' disabled' : '') + '><span>' + esc(x.t) + '<small>' + (x.who.length ? esc(x.who.join(', ')) + (left > 0 ? ', ' + left + ' more needed' : '') : x.n > 1 ? x.n + ' needed' : 'Nobody yet') + '</small></span><i>' + (x.me ? svg(IC.ok) : full ? 'Taken' : 'I\u2019ll do it') + '</i></button>'; }).join('') + '</span>';
  }
  function mb(n) { return n > 1048576 ? (n / 1048576).toFixed(n > 1e7 ? 0 : 1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function fresh(id) { var u = FU[id]; return u && Date.now() - u.at < 3e6 ? u.url : ''; }
  function fileH(m) {
    var f = m.file, u = fresh(m.id);
    if (f.t === 'image/gif') return '<img data-gif="' + m.id + '" alt="GIF from ' + esc(nm(m.by).n) + '"' + (u ? ' src="' + esc(u) + '"' : '') + '>';
    if (/^audio/.test(f.t)) return u ? '<audio controls preload="metadata" src="' + esc(u) + '"></audio>' : '<button type="button" class="vp au" data-play="' + m.id + '">' + svg('<path d="M8 5l12 7-12 7z" fill="currentColor"/>') + esc(f.n) + '</button>';
    if (/^video/.test(f.t)) return (u ? '<video controls playsinline preload="metadata" src="' + esc(u) + '"></video>' : '<button type="button" class="vp" data-play="' + m.id + '" aria-label="Play video">' + svg('<path d="M8 5l12 7-12 7z" fill="currentColor"/>') + '</button>') + '<span class="fs">Video, ' + mb(f.s) + '</span>';
    return '<span class="pd">' + svg(IC.pdf) + '<span><b>' + esc(f.n) + '</b><small>PDF, ' + mb(f.s) + '</small></span></span>';
  }
  async function link(id) { if (fresh(id)) return fresh(id); var r = await links({ action: 'open', room: room, msg: id }); FU[id] = { url: r.url, at: Date.now() }; return r.url; }
  async function play(id, b) {
    b.disabled = true;
    try { var u = await link(id), v = document.createElement(b.classList.contains('au') ? 'audio' : 'video'); v.controls = true; v.playsInline = true; v.src = u; v.onerror = function () { say('This phone can\u2019t play that.'); }; b.replaceWith(v); v.play().catch(function () {}); } catch (e) { b.disabled = false; say(why(e)); }
  }
  function poll(m) {
    var t = m.poll.n.reduce(function (a, b) { return a + b; }, 0);
    return '<span class="poll">' + m.poll.o.map(function (o, i) { return '<button type="button" data-vote="' + m.id + ':' + i + '" aria-pressed="' + (m.poll.me === i) + '"><u style="width:' + (t ? Math.round(m.poll.n[i] / t * 100) : 0) + '%"></u><span>' + esc(o) + '</span><i>' + m.poll.n[i] + '</i></button>'; }).join('') + '<small>' + t + (t === 1 ? ' vote' : ' votes') + '. Tap to vote or change it.</small></span>';
  }
  function pics() {
    [].forEach.call(box.querySelectorAll('img[data-gif]:not([src])'), function (i) { var id = +i.dataset.gif; if (FU[id] === 0) return; FU[id] = 0; link(id).then(function (u) { var x = box.querySelector('img[data-gif="' + id + '"]'); if (x) x.src = u; }, function () { var x = box.querySelector('img[data-gif="' + id + '"]'); if (x) x.alt = 'This GIF can\u2019t be opened right now'; }); });
    [].forEach.call(box.querySelectorAll('img[data-pic]:not([src])'), function (i) {
      var id = +i.dataset.pic; if (IMG[id] === '') return; IMG[id] = '';
      rpc('dz_chat2_photo', { p_room: room, p_id: id }).then(function (r) { IMG[id] = r.img; var x = box.querySelector('img[data-pic="' + id + '"]'), near = innerHeight + scrollY >= document.body.scrollHeight - 200; if (x) { x.onload = function () { if (near) scrollTo(0, document.body.scrollHeight); }; x.src = r.img; } }, function () { delete IMG[id]; });
    });
  }
  // Announcements for readers keeps the app's tab bar, so the note under it sits on top of the bar
  function lift() { var z = document.getElementById('zbar'), on = z && window.innerWidth < 1024; H.style.setProperty('--zb', (on ? z.offsetHeight : 0) + 'px'); }
  window.addEventListener('resize', lift); window.addEventListener('load', function () { setTimeout(lift, 300); });
  function gate() { var no = room === 'ann' && !(me && me.coach); H.classList.toggle('readroom', no); lift(); foot.hidden = false; bar.hidden = no; $('annro').hidden = !no; $('info').hidden = !NEW; $('add').hidden = !NEW || (room === 'ann' && !me.coach) || !me || me.role === 'player'; }
  async function pull(full) {
    if (busy || !room || stop.on || AT && M.length && !full) return; busy = true; var r0 = room;
    try {
      var r;
      try { r = await rpc(NEW ? 'dz_chat2_get' : 'dz_pchat_get', Object.assign({ p_after: full ? 0 : last, p_room: r0 }, NEW && AT ? { p_around: AT } : {})); }
      catch (e) { if (!NEW || !missing(e)) throw e; NEW = false; full = true; r = await rpc('dz_pchat_get', { p_after: 0, p_room: r0 }); }
      if (r0 !== room) return;
      if (r.info) { GI[r0] = r.info; $('rname').textContent = rn(r0); $('rav').innerHTML = rav(r0); if (!tx.disabled) tx.placeholder = ph(r0); }
      MU = !!r.quiet; PN = r.pins || []; pinBar(); laterBar(r.later || 0); card(r.info);
      $('newest').hidden = !r.more;
      me = r.me; people = r.people || 0; SAFE = !!r.safety; gate(); sub(); flagSet(r.reports || 0);
      if (me && me.muted) { tx.disabled = true; tx.placeholder = 'A coach paused your chat for now'; } else if (tx.disabled) { tx.disabled = false; tx.placeholder = ph(room); }
      M = full ? r.msgs || [] : M.concat((r.msgs || []).filter(function (m) { return m.id > last; }));
      if (M.length) last = Math.max(last, M[M.length - 1].id);
      var s = JSON.stringify(M); var vid = [].some.call(box.querySelectorAll('video,audio'), function (v) { return !v.paused && !v.ended; });
      if ((s !== sig && !vid) || draw.first) { sig = s; draw(); }
      if (room === 'ann') put('bp-ann-seen', String(Math.max(last, +ls('bp-ann-seen') || 0))); else { put('bp-chat-seen-' + room, String(last)); put('bd_pchat_seen', String(Math.max(last, +ls('bd_pchat_seen') || 0))); }
    } catch (e) {
      if (r0 !== room) return;
      if (/not_in_chat/.test(e.message)) { say(why(e)); R = R.filter(function (x) { return x.room !== r0; }); history.replaceState(null, '', location.pathname); busy = false; close(); }
      else if (/parents_only|signed_out|no_team|not_on_team/.test(e.message)) listErr(e);
      else if (/bad_room/.test(e.message)) box.innerHTML = '<p class="empty">This chat isn\u2019t switched on yet.</p>';
      else if (!M.length) box.innerHTML = '<p class="empty">Can\u2019t reach the chat right now. Check your connection.</p>';
    } finally { if (r0 === room) busy = false; }
  }
  async function send(a) {
    a = Object.assign({ p_room: room, p_body: '' }, a); if (reply && NEW) a.p_reply = reply.id;
    $('send').disabled = true;
    try { if (NEW) await rpc('dz_chat2_send', a); else await rpc('dz_pchat_send', { p_room: a.p_room, p_body: a.p_body }); ping(); setReply(null); AT = null; draw.first = true; busy = false; await pull(true); return true; }
    catch (x) { say(why(x)); return false; } finally { $('send').disabled = false; }
  }
  bar.addEventListener('submit', async function (e) { e.preventDefault(); var v = tx.value.trim(); if (!v || $('send').disabled) return; if (editing) return saveEdit(v); var T0 = TG.filter(function (x) { return v.indexOf('@' + nm(x.n).n) >= 0; }).map(function (x) { return x.u; }); if (await send(T0.length ? { p_body: v, p_tags: T0 } : { p_body: v })) { TG = []; $('at').hidden = true; tx.value = ''; tx.style.height = ''; } });
  tx.addEventListener('input', function () { tx.style.height = 'auto'; tx.style.height = Math.min(140, tx.scrollHeight) + 'px'; });
  function setEdit(m) { setReply(null); editing = m; $('reb').hidden = !m; tx.value = m && !AUTO.test(m.body) ? m.body : ''; tx.dispatchEvent(new Event('input')); if (m) { $('reb').firstElementChild.innerHTML = '<b>Editing your message</b>'; $('rebx').setAttribute('aria-label', 'Cancel editing'); tx.focus(); } }
  async function saveEdit(v) { $('send').disabled = true; try { if (v !== editing.body) await rpc('dz_chat2_edit', { p_room: room, p_id: editing.id, p_body: v }); var k = editing.id; M.forEach(function (m) { if (m.id === k && m.body !== v) { m.body = v; m.edited = true; } }); setEdit(null); sig = ''; draw(); } catch (x) { say(why(x)); } finally { $('send').disabled = false; } }
  function setReply(m) { if (editing) { editing = null; tx.value = ''; } $('rebx').setAttribute('aria-label', 'Cancel reply'); reply = m; $('reb').hidden = !m; if (m) { $('reb').firstElementChild.innerHTML = 'Replying to <b>' + esc(m.mine ? 'yourself' : nm(m.by).n) + '</b>: ' + esc(m.body); tx.focus(); } }
  $('rebx').addEventListener('click', function () { if (editing) setEdit(null); else setReply(null); });
  $('ask').addEventListener('click', function () { var r = role === 'player' ? 'all' : 'cp'; history.replaceState(history.state, '', '#' + r); open(r); });

  /* ---- the sheet ---- */
  function sheet(h, label) { $('toast').classList.remove('on'); if (sh.hidden) opener = document.activeElement; sh.innerHTML = '<button type="button" data-x="1" aria-label="Close"></button><div role="dialog" aria-modal="true" aria-label="' + label + '">' + h + '</div>'; sh.hidden = false; var f = sh.querySelector('div input,div button'); if (f) f.focus({ preventScroll: true }); }
  function shut() { recStop(); if (sh.hidden) return; sh.hidden = true; sh.innerHTML = ''; if (opener && opener.isConnected) opener.focus({ preventScroll: true }); }
  function act(k, ic, t, warn) { return '<button type="button" class="act' + (warn ? ' warn' : '') + '" data-do="' + k + '">' + svg(IC[ic]) + esc(t) + '</button>'; }
  function srow(p) { return '<div class="sr"><input name="o" maxlength="60" aria-label="What you need"' + (p ? ' placeholder="' + p + '"' : '') + '><input name="c" type="number" inputmode="numeric" min="1" max="30" value="1" aria-label="How many people"></div>'; }
  function menu(id) {
    var m = M.filter(function (x) { return x.id === id; })[0], ann = room === 'ann'; if (!m) return;
    var mineE = (m.reacts || []).filter(function (r) { return r.me; }).map(function (r) { return r.e; })[0], coach = me && me.coach;
    sheet((m.file && /pdf/.test(m.file.t) ? '<a class="big" id="pdfa" target="_blank" rel="noopener">Opening\u2026</a>' : '') + (NEW ? '<div class="em">' + EMO.map(function (e) { return '<button type="button" data-do="re:' + id + ':' + e + '" aria-pressed="' + (mineE === e) + '" aria-label="React ' + e + '">' + e + '</button>'; }).join('') + '</div>' : '') +
      (NEW && (!ann || coach) ? act('reply:' + id, 'reply', 'Reply') : '') +
      (canPin() ? act((m.pin ? 'unpin:' : 'pin:') + id, 'pin', m.pin ? 'Unpin' : 'Pin to the top') : '') +
      (NEW && !m.mine && !AUTO.test(m.body) ? act('tr:' + id, 'lang', 'Translate') : '') +
      (NEW && m.mine && !m.poll && !m.list && Date.now() - new Date(m.at) < 864e5 ? act('edit:' + id, 'edit', 'Edit') : '') +
      (!m.mine && SAFE && !ann ? act('report:' + id, 'flag', 'Report to the coaches') + (nm(m.by).r === 'Coach' ? '' : act('hide:' + id, 'hide', 'Hide messages from ' + nm(m.by).n)) : '') +
      (m.mine || coach ? act('del:' + id, 'del', 'Delete', true) : '') + (!NEW && ann && !coach ? '<p>Nothing to do with this one.</p>' : ''), 'Message options');
    if ($('pdfa')) link(id).then(function (u) { var a = $('pdfa'); if (a) { a.href = u; a.textContent = 'Open PDF'; } }, function (x) { var a = $('pdfa'); if (a) a.textContent = why(x); });
  }
  async function react(id, e) { try { await rpc('dz_chat2_react', { p_room: room, p_id: id, p_emoji: e }); await pull(true); } catch (x) { say(why(x)); } }
  box.addEventListener('click', function (e) {
    var v = e.target.closest('[data-vote]'), r = e.target.closest('[data-re]'), a;
    if (v) { a = v.dataset.vote.split(':'); rpc('dz_chat2_vote', { p_room: room, p_id: +a[0], p_opt: +a[1] }).then(function () { return pull(true); }, function (x) { say(why(x)); }); return; }
    if (r) { a = r.dataset.re.split(':'); react(+a[0], a[1]); return; }
    var pv = e.target.closest('[data-play]'); if (pv) return play(+pv.dataset.play, pv); if (e.target.closest('video,audio')) return;
    var sn = e.target.closest('[data-sign]'); if (sn) { a = sn.dataset.sign.split(':'); rpc('dz_chat2_sign', { p_room: room, p_id: +a[0], p_item: +a[1] }).then(function () { return pull(true); }, function (x) { say(why(x)); pull(true); }); return; }
    var o = e.target.closest('[data-open]'); if (o && !String(getSelection())) menu(+o.dataset.open);
  });
  box.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.open) { e.preventDefault(); menu(+e.target.dataset.open); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
  $('add').addEventListener('click', function () { sheet(act('pic', 'pic', 'Photo or GIF') + act('vid', 'vid', 'Video') + act('mic', 'mic', 'Voice message') + act('pdf', 'pdf', 'PDF') + act('poll', 'poll', 'Poll') + act('list', 'list', 'Sign-up list') + act('later', 'later', 'Send later'), 'Add to this chat'); });
  sh.addEventListener('click', async function (e) {
    if (sh.dataset.busy) return; if (e.target.closest('[data-x]')) return shut();
    var pk = e.target.closest('[data-pk]'); if (pk) { if (PK.on[pk.dataset.pk]) delete PK.on[pk.dataset.pk]; else PK.on[pk.dataset.pk] = 1; var pu = pk.dataset.pk, pt = $('pl').scrollTop; people2(); $('pl').scrollTop = pt; pu = sh.querySelector('[data-pk="' + pu + '"]'); if (pu) pu.focus({ preventScroll: true }); return; }
    var b = e.target.closest('[data-do]'); if (!b) return; var a = b.dataset.do.split(':'), k = a[0], id = +a[1], m = M.filter(function (x) { return x.id === id; })[0];
    if (k === 'del' && !b.dataset.sure) { b.dataset.sure = '1'; b.lastChild.textContent = 'Tap again to delete'; return; }
    if (k === 'start') { b.disabled = true; await start(); b.disabled = false; return; }
    if (k === 'addp') return pick(room);
    if (k === 'media') return media();
    if (k === 'mute') return mute();
    if (k === 'see') return jump(id);
    if (k === 'mic') return voice();
    if (k === 'recdone') { if (REC && REC.m.state !== 'inactive') REC.m.stop(); return; }
    if (k === 'later') return laterForm();
    if (k === 'unlater') { try { await rpc('dz_chat2_later', { p_room: room, p_do: 'cancel', p_id: a[1] }); say('It won\u2019t be sent'); await pull(true); return laterList(); } catch (x) { return say(why(x)); } }
    if (k === 'tr' && m) return translate(m);
    if (k === 'pin' || k === 'unpin') { shut(); try { await rpc('dz_chat2_pin', { p_room: room, p_id: id, p_on: k === 'pin' }); await pull(true); say(k === 'pin' ? 'Pinned for everyone in this chat' : 'Unpinned'); } catch (x) { say(why(x)); } return; }
    if (k === 'list') return sheet('<h2>New sign-up list</h2><form id="sf"><label>What\u2019s it for?<input name="q" maxlength="200" required placeholder="Snacks for Saturday"></label><div class="sh2"><span>What you need</span><span>People</span></div><div id="sl">' + srow('Water') + srow('Oranges') + srow('') + '</div><button type="button" class="act" data-do="srow">' + svg('<path d="M12 5v14M5 12h14"/>') + 'Add another</button><button class="big">Post list</button></form>', 'New sign-up list');
    if (k === 'srow') { if ($('sl').children.length < 20) { $('sl').insertAdjacentHTML('beforeend', srow('')); $('sl').lastElementChild.querySelector('input').focus(); } return; }
    if (k === 'name') return sheet('<h2>Rename this chat</h2><form id="rf"><label>Name<input name="n" maxlength="40" value="' + esc(GI[room].name) + '" placeholder="Saturday carpool"></label><button class="big">Save</button></form>', 'Rename this chat');
    if (k === 'leave' || k === 'kick') {
      if (!b.dataset.sure) { b.dataset.sure = '1'; if (k === 'leave') b.lastChild.textContent = 'Tap again to leave'; else { b.classList.add('sure'); say('Tap again to take them out'); } return; }
      try { await rpc('dz_chat2_room_set', { p_room: room, p_do: k === 'kick' ? 'remove' : 'leave', p_who: k === 'kick' ? [a[1]] : [] }); shut(); if (k === 'kick') { say('Taken out'); return pull(true); } say('You left the chat'); R = R.filter(function (x) { return x.room !== room; }); $('back').click(); } catch (x) { say(why(x)); } return;
    }
    if (k === 'up') { b.disabled = true; sh.dataset.busy = '1'; try { if (await upload(sheet.file, (sh.querySelector('input') || {}).value || '', function (n) { b.textContent = n < 100 ? 'Sending\u2026 ' + n + '%' : 'Almost done\u2026'; })) { delete sh.dataset.busy; shut(); } } catch (x) { say(why(x)); b.textContent = 'Try again'; } delete sh.dataset.busy; b.disabled = false; return; }
    if (k === 'poll') return sheet('<h2>New poll</h2><form id="pf"><label>Question<input name="q" maxlength="200" required placeholder="Food after practice?"></label><label>Choices<input name="o" maxlength="60" required placeholder="Tacos"><input name="o" maxlength="60" required placeholder="Pizza"><input name="o" maxlength="60" placeholder="Another choice (optional)"><input name="o" maxlength="60" placeholder="Another choice (optional)"></label><button class="big">Post poll</button></form>', 'New poll');
    if (k === 'send') { b.disabled = true; var c = (sh.querySelector('input') || {}).value || ''; if (await send({ p_body: c.trim(), p_photo: sheet.pic })) shut(); else b.disabled = false; return; }
    shut();
    if (k === 'pic') { $('pic').value = ''; $('pic').click(); }
    if (k === 'vid' || k === 'pdf') { $(k).value = ''; $(k).click(); }
    if (k === 'edit' && m) setEdit(m);
    if (k === 're') react(id, a[2]);
    if (k === 'reply' && m) setReply(m);
    if (k === 'report') rpc('dz_pchat_report', { p_id: id, p_why: '', p_room: room }).then(function () { say('Reported. The coaches will take a look.'); pull(true); }, function (x) { say(/gone/.test(x.message) ? 'That message was already deleted' : 'Not reported. Try again.'); });
    if (k === 'hide' && m) { var L = hidden(); L[m.u || m.by] = 1; put('bp-chat-hide', JSON.stringify(L)); draw(); say('Hidden on this phone'); }
    if (k === 'del') rpc('dz_pchat_del', { p_id: id, p_room: room }).then(function () { M = M.filter(function (x) { return x.id !== id; }); draw(); say('Deleted'); if (m && m.file && !DEMO) links({ action: 'tidy' }).catch(function () {}); }, function () { say('Not deleted. Try again.'); });
  });
  sh.addEventListener('submit', async function (e) {
    e.preventDefault(); if (e.target.id === 'rf') { try { await rpc('dz_chat2_room_set', { p_room: room, p_do: 'name', p_name: e.target.n.value.trim() }); shut(); await pull(true); } catch (x) { say(why(x)); } return; }
    if (e.target.id === 'lf') { var lf = e.target, lb = lf.querySelector('.big'), dt = new Date(lf.w.value); if (!(dt > new Date())) return say('Pick a time that hasn\u2019t passed'); lb.disabled = true; try { await rpc('dz_chat2_later', { p_room: room, p_do: 'add', p_body: lf.t.value.trim(), p_at: dt.toISOString(), p_site: /\/bigdawgz-dugout-next\//.test(location.pathname) ? 'test' : 'live' }); if (tx.value.trim() === lf.t.value.trim()) { tx.value = ''; tx.style.height = ''; } shut(); say('It goes out ' + dt.toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })); await pull(true); } catch (x) { lb.disabled = false; say(why(x)); } return; }
    if (e.target.id === 'sf') { var sf = e.target, it = [].map.call(sf.querySelectorAll('.sr'), function (d) { var i = d.querySelectorAll('input'); return { t: i[0].value.trim(), n: Math.max(1, Math.min(30, +i[1].value || 1)) }; }).filter(function (x) { return x.t; }), sb = sf.querySelector('.big'); if (!it.length) return say('Add at least one thing to sign up for.'); sb.disabled = true; if (await send({ p_body: sf.q.value.trim(), p_list: it })) shut(); else sb.disabled = false; return; }
    var f = e.target, o = [].map.call(f.querySelectorAll('[name=o]'), function (i) { return i.value.trim(); }).filter(Boolean), q = f.q.value.trim(), b = f.querySelector('.big');
    if (!q || o.length < 2) return say('Add a question and at least two choices'); b.disabled = true;
    if (await send({ p_body: q, p_poll: o })) shut(); else b.disabled = false;
  });
  /* PDFs, GIFs, videos */
  var MAX = { 'application/pdf': 20, 'image/gif': 10 };
  function picked(f) {
    if (!f) return; var t = f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : /\.mov$/i.test(f.name) ? 'video/quicktime' : /\.(mp4|m4v)$/i.test(f.name) ? 'video/mp4' : ''); if (t === 'video/x-m4v') t = 'video/mp4';
    if (!/^(application\/pdf|image\/gif|video\/(mp4|quicktime|webm))$/.test(t)) return say('That kind of file doesn\u2019t work here. Try a PDF, GIF or video.');
    var mx = MAX[t] || 50; if (f.size > mx * 1048576) return say('That\u2019s ' + mb(f.size) + '. The most is ' + mx + ' MB' + (mx === 50 ? ', so trim the video first.' : '.'));
    var u = URL.createObjectURL(f), k = /pdf/.test(t) ? 'PDF' : /gif/.test(t) ? 'GIF' : 'video'; sheet.file = { f: f, t: t, n: f.name || k, url: u };
    sheet('<h2>Send this ' + k + '?</h2>' + (k === 'GIF' ? '<img src="' + u + '" alt="The GIF you picked">' : k === 'video' ? '<video controls playsinline src="' + u + '"></video>' : '<p class="pd">' + svg(IC.pdf) + '<span><b>' + esc(f.name) + '</b><small>PDF, ' + mb(f.size) + '</small></span></p>') + '<label>Add a few words (optional)<input maxlength="300"></label><button type="button" class="big" data-do="up">Send ' + k + '</button>', 'Send a ' + k);
  }
  async function upload(x, words, step) {
    var r0 = room, f = /^video/.test(x.t) ? await noPlace(x.f) : x.f, L = await links({ action: 'up', room: r0, name: x.n, type: x.t, size: f.size });
    if (DEMO) UP[L.id].url = URL.createObjectURL(f); else await putFile(L.url, new Blob([f], { type: x.t }), step);
    return send({ p_room: r0, p_body: words.trim(), p_file: L.id });
  }
  ['vid', 'pdf'].forEach(function (k) { $(k).addEventListener('change', function () { picked(this.files && this.files[0]); }); });
  /* a photo is made smaller on the phone first. Redrawing it also drops where it was taken. */
  $('pic').addEventListener('change', function () {
    var f = this.files && this.files[0]; if (!f) return; if (f.type === 'image/gif') return picked(f); var u = URL.createObjectURL(f), i = new Image();
    i.onerror = function () { URL.revokeObjectURL(u); say('That photo didn\u2019t work. Try another one.'); };
    i.onload = function () {
      var out = '', W = 1280, q = .8; URL.revokeObjectURL(u);
      do { var s = Math.min(1, W / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * s)); c.height = Math.max(1, Math.round(i.naturalHeight * s)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', q); W *= .8; q = Math.max(.6, q - .05); } while (out.length > 390000 && W > 300);
      sheet.pic = out; sheet('<h2>Send this photo?</h2><img src="' + out + '" alt="The photo you picked"><label>Add a few words (optional)<input maxlength="300"></label><button type="button" class="big" data-do="send">Send photo</button>', 'Send a photo');
    };
    i.src = u;
  });

  /* ---- reported messages (coaches) ---- */
  hid.addEventListener('click', function () { try { localStorage.removeItem('bp-chat-hide'); } catch (e) {} draw(); say('Showing everyone again'); });
  function flagSet(n) { flag.hidden = !(me && me.coach && n > 0); if (n > 0) flag.textContent = n + (n === 1 ? ' reported message' : ' reported messages') + ' to review \u203A'; if (!n) rev.hidden = true; }
  async function review() {
    try {
      var L = (await rpc('dz_pchat_reports')).reports || []; flagSet(L.length); if (!L.length) { rev.hidden = true; return; }
      rev.hidden = false; rev.innerHTML = '<h2>Reported messages</h2>' + L.map(function (x) {
        return '<div class="r"><b>' + esc(x.by) + ' \u00B7 ' + esc(NAME[x.room] || 'A chat someone started') + '</b><p>' + esc(x.body) + '</p><small>Reported by ' + esc(x.who || 'someone') + (x.why ? ': ' + esc(x.why) : '') + (x.there ? '' : ' \u00B7 already deleted') + '</small><div><button type="button" data-rv="keep:' + x.msg + '">' + (x.there ? 'Keep it' : 'Clear') + '</button>' + (x.there ? '<button type="button" class="warn" data-rv="delete:' + x.msg + '">Delete it</button><button type="button" class="warn" data-rv="mute:' + x.msg + '">Delete and pause them for a day</button>' : '') + '</div></div>';
      }).join(''); scrollTo(0, 0);
    } catch (e) { say('Can\u2019t load the reports right now'); }
  }
  flag.addEventListener('click', function () { if (rev.hidden) review(); else rev.hidden = true; });
  rev.addEventListener('click', async function (e) {
    var b = e.target.closest('[data-rv]'); if (!b) return; var a = b.dataset.rv.split(':'); b.disabled = true;
    try { await rpc('dz_pchat_report_done', { p_msg: +a[1], p_action: a[0] }); if (a[0] !== 'keep') { M = M.filter(function (m) { return m.id !== +a[1]; }); draw(); } say(a[0] === 'keep' ? 'Kept' : a[0] === 'mute' ? 'Deleted. They can\u2019t post for a day.' : 'Deleted'); await review(); }
    catch (x) { b.disabled = false; say('That didn\u2019t work. Try again.'); }
  });

  /* ---- start ---- */
  if (!DEMO && (!tok || location.protocol === 'file:')) return stop('Sign in to Basepaths, then open the chat from the app.');
  if (DEMO && !role) return stop('Pick Player, Parent or Coach in the gold tag first.');
  $('demo').hidden = !DEMO; loadList(); route();
  var n = 0; setInterval(function () { if (document.hidden || DEMO) return; n++; if (room) { pull(n % 4 === 0); if (n % 3 === 0) tidy(room); } else if (n % 3 === 0) loadList(); }, 5000);   /* new messages every 5 seconds; reactions, votes and deletes every 20 */
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !DEMO) { if (room) { tidy(room); pull(true); } else loadList(); } });
})();

/* Basepaths Team Finance: dues, fundraising and sponsors (Dec 18, 2026). Coaches keep the books; parents see only their own family.
   Data: Supabase dg_fin (supabase/basepaths-finance.sql). With sample data it saves on this phone. */
(function(){

/* =====================================================================
   DATA. In the app this comes from the team save / Supabase.
   Sample numbers only.
   ===================================================================== */
const TODAY = (d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10))(new Date());
const KINDS = {drive:['','Drive'],sponsor:['','Sponsors'],raffle:['','Raffle'],sale:['','Sale'],event:['','Event'],donate:['','Donations']};   // icons: KICON
// LEVELS() comes from the sponsor page settings (S.page.levels) plus In-kind
const LEVELS = () => S.page.levels.map(l => [l.n, l.a]).concat([['In-kind', 0]]);
const lvAmt = l => (LEVELS().find(x => x[0] === l) || [0, 0])[1];
const METHODS = ['Venmo','Cash','Check','Card'];

/* A team starts blank: no goal, no families, no campaigns, no business list. Every option is still there.
   (A team that kept its books somewhere else brings them in once from a private file: Families → Bring in books from a file.) */
const LEVELS0 = [['Home Run', 1000, true], ['Triple', 500], ['Double', 250], ['Single', 100], ['Grand Slam', 0]];
function newTeam(){
  return {team:'team', teamName:'Your team', list:false,
    trip:{name:'', fee:0, due:''}, credit:'family', split:50,
    players:[], duesLog:[], entries:[], camps:[], pending:[], biz:{}, seenV:{}, found:[], near:{place:'', short:''}, payHow:'', pickOn:true, spend:[], hist:[],
    page:{title:'Sponsor our team', tag:'', intro:'', where:'', email:'', showWall:true, showTotal:true,
      levels:LEVELS0.map(l => ({n:l[0], a:l[1], top:!!l[2], perks:[]}))}};
}
const SAVE_KEYS = ['team','teamName','list','trip','credit','split','players','duesLog','entries','camps','pending','biz','seenV','page','found','near','payHow','pickOn','fixes','spend','hist','reqSeen'];
const S = Object.assign({
  view:'coach', tab:'home', me:'', sheet:null,
  bf:{st:'ask',cat:'All',sort:'Closest',q:''},
  stab:'over',
  pick:'',  // level a business tapped on the public page
}, newTeam());
function saveTeam(){ tfSave(); }
const WHO_TO_ASK = ['Your employer (ask HR about community giving or matching gifts)','Your dentist, doctor, chiropractor or orthodontist','Restaurants, pizza and ice cream places your family goes to','Your realtor, insurance agent, lender or car dealer','Friends and relatives who own a business'];

/* =====================================================================
   THE APP. Who's here, where the books live, and what each family may see.
   - Coach: the full books, loaded from and saved to the team's database row.
   - Parent: only their own family's view (the coach's app writes one per family on every save).
     What a parent does here (pick a schedule, report a payment, pitch a fundraiser, claim a
     business) is sent to the coach's app as a request; it shows on the parent's phone right away.
   - Sample data (no sign-in): everything saves on this phone.
   ===================================================================== */
const ROOT = '../';
const TFJ = (s, k) => { try { return JSON.parse(s.getItem(k) || 'null'); } catch (e) { return null; } };
const TEAM = TFJ(localStorage, 'dugout12u-v3') || {};
const TFX = {
  pub: window.TF_PUBLIC || null,
  role: TEAM.who === 'coach' && !TEAM.peek ? 'coach' : TEAM.who === 'parent' ? 'parent' : '',
  cfg: window.BP_REALNET || window.TF_CFG || null,
  tok: (t => /^[0-9a-f]{24,}$/i.test(t || '') ? t : null)((() => { try { return localStorage.getItem('dz-token'); } catch (e) { return null; } })()),
  org: ((TFJ(localStorage, 'bp-last') || {}).org) || '',
  wait: true, v: 0, last: '', busy: false, again: false, state: '', mine: []
};
TFX.net = !!(TFX.cfg && TFX.tok);
const SAMPLE_KEY = 'bp-fin-sample-v1';

async function tfRpc(fn, args, keep){
  const r = await fetch(TFX.cfg.url + '/rest/v1/rpc/' + fn, {method: 'POST', keepalive: !!keep, headers: {apikey: TFX.cfg.key, 'Content-Type': 'application/json'}, body: JSON.stringify(Object.assign(fn === 'dz_fin_page' ? {} : {p_tok: TFX.tok}, args || {}))});
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && (j.message || j.code)) || 'net');
  return j;
}
const tfTeamName = () => String(TEAM.team || '').trim();
const tfDoc = () => { const o = {}; SAVE_KEYS.forEach(k => o[k] = S[k]); return o; };
const tfPubUrl = () => new URL(ROOT + 'sponsor/' + (TFX.org ? '?t=' + TFX.org : ''), location.href).href;

/* ---- header: back to the app, the title, Team settings, and whether the books are saved ---- */
function tfHead(coach){
  const back = TFX.role === 'coach' ? ROOT + 'app/#go=zteam' : ROOT + 'app/#go=zpm';   /* Dec 20: back to Team management / Player management */
  const st = TFX.state === 'saving' ? 'Saving…' : TFX.state === 'saved' ? 'Saved' : TFX.state === 'fail' ? 'Not saved' : !TFX.net && !TFX.pub && !TFX.wait ? 'Sample team' : '';
  return `<div class="tf-title"><a class="tf-back" href="${back}" aria-label="Back">${ic('back', 20)}</a><div style="flex:1;min-width:0"><h1>Team Finance</h1><small>${esc(S.teamName)}${S.trip.name ? ' · ' + esc(S.trip.name) : ''}${st ? ` · <span class="tf-saved ${TFX.state}" id="tfst">${st}</span>` : ''}</small></div>${coach ? `<button class="tf-gear" data-a="goal">${ic('edit', 15)} Team settings</button>` : ''}</div>`;
}
const tfHead0 = tfHead;
tfHead = function (coach){ return tfHead0(coach) + (TFX.preview ? `<div class="tf-card tf-prev" role="note"><b>Preview: what ${esc(TFX.preview)}’s parent sees</b><p class="tf-mu" style="margin:4px 0 0">A parent only ever sees their own family’s dues, schedule and fundraising. Nothing you tap here is saved.</p></div>` : ''); };
function tfState(s){ TFX.state = s; const el = document.getElementById('tfst'); if (el){ el.textContent = s === 'saving' ? 'Saving…' : s === 'saved' ? 'Saved' : 'Not saved'; el.className = 'tf-saved ' + s; } }

/* ---- families ↔ the team's roster: a family is linked to its players by name, so their parents can see it ---- */
const tfNorm = s => String(s || '').toLowerCase().replace(/[^a-z ]/g, ' ').trim().split(/\s+/).filter(Boolean);
function tfRoster(){ return (TEAM.players || []).filter(p => p && !p.tmp && p.n).map(p => ({id: String(p.id), n: String(p.n)})); }
function tfMatch(kid, R){
  const k = tfNorm(kid); if (!k.length) return null;
  const hits = R.filter(r => { const n = tfNorm(r.n); return n[0] === k[0] && (n.length < 2 || k.length < 2 || n[n.length - 1][0] === k[k.length - 1][0]); });
  return hits.length === 1 ? hits[0] : null;
}
function tfLink(){
  const R = tfRoster(), ok = new Set(R.map(r => r.id));
  S.players.forEach(p => { const have = (p.pids || []).filter(id => ok.has(id)); const add = p.kids.map(k => tfMatch(k, R)).filter(Boolean).map(r => r.id);
    p.pids = [...new Set(have.concat(add))]; });
}
const tfUnlinked = () => TFX.net ? S.players.filter(p => !(p.pids || []).length) : [];
const tfFree = () => { const used = new Set(S.players.flatMap(p => p.pids || [])); const names = new Set(S.players.flatMap(p => p.kids.map(k => tfNorm(k).join(' ')))); return tfRoster().filter(r => !used.has(r.id) && !names.has(tfNorm(r.n).join(' '))); };
function tfFamTop(){
  const free = tfFree(), un = tfUnlinked();
  return (free.length ? `<button class="tf-cta alt" data-a="tfroster" style="margin-bottom:10px">${ic('users', 16)} Add ${free.length} player${free.length === 1 ? '' : 's'} from your roster</button>` : '')
    + (un.length ? `<p class="tf-note">Not matched to a roster player yet: <b>${un.map(p => esc(famShort(p))).join(', ')}</b>. Their parents can’t see their family here until the player’s name matches the roster.</p>` : '')
    + `<button class="tf-linkbtn" data-a="tfimport">Bring in books from a file</button>`;
}
function tfFromRoster(){
  const free = tfFree(); if (!free.length) return;
  free.forEach(r => S.players.push({id: 'p' + nid++, kids: [r.n], payers: [], pids: [r.id]}));
  render(); toast(`Added ${free.length} famil${free.length === 1 ? 'y' : 'ies'} from your roster`);
}
/* a private books file (made outside the app) for a team that kept its money somewhere else before */
let tfArm = 0;
function tfImportPick(){
  const has = S.duesLog.length + S.entries.length + S.players.length;
  if (has && Date.now() - tfArm > 5000){ tfArm = Date.now(); toast('This replaces the books here. Tap again to choose the file.'); return; }
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = () => { const f = i.files[0]; if (!f) return; const rd = new FileReader();
    rd.onload = () => { try { const j = JSON.parse(rd.result); if (!j || j.kind !== 'basepaths-team-finance' || !j.books || !Array.isArray(j.books.players)) throw 0;
        const keepName = S.teamName; Object.assign(S, newTeam(), Object.fromEntries(SAVE_KEYS.filter(k => k in j.books).map(k => [k, j.books[k]]))); S.teamName = tfTeamName() || keepName; S.team = 'team';
        fixIds(); tfLink(); closeSheet(); S.tab = 'fams'; render(); toast(`Brought in ${S.players.length} families`);
      } catch (e) { toast('That isn’t a Team Finance books file'); } };
    rd.readAsText(f); };
  i.click();
}

/* ---- what one family may see ---- */
function tfView(p){
  const agg = {raised: {'': raisedIn('')}, team: teamRaised(), spon: sponTotal(), boards: {}}, names = {};
  S.players.forEach(q => names[q.id] = fam(q.id));
  S.camps.forEach(c => { agg.raised[c.id] = raisedIn(c.id);
    if (c.board){ const rows = S.players.map(q => ({q, a: famIn(c.id, q.id)})).filter(x => x.a > 0).sort((a, b) => b.a - a.a);
      agg.boards[c.id] = {n: rows.length, me: rows.findIndex(x => x.q.id === p.id), top: rows.slice(0, 3).map(x => ({n: fam(x.q.id), i: initials(x.q.id)}))}; } });
  /* Dec 19: the top five families by total raised, with amounts (Keegan asked for amounts on Dec 19), for the parents' leaderboard */
  agg.top5 = S.players.map(q => ({q, a: famRaised(q.id)})).filter(x => x.a > 0).sort((x, y) => y.a - x.a).slice(0, 5).map(x => ({n: fam(x.q.id), i: initials(x.q.id), a: x.a}));
  return {teamName: S.teamName, trip: S.trip, payHow: S.payHow, list: S.list, near: S.near, page: S.page, found: S.found || [], pickOn: true,
    camps: S.camps.filter(c => !c.internal && (c.ok !== false || c.lead === p.id)),
    players: [p], duesLog: S.duesLog.filter(x => x.f === p.id), entries: S.entries.filter(e => e.p === p.id), pending: S.pending.filter(q => q.p === p.id),
    biz: S.biz, agg, names};
}
function tfViews(){ const V = {}; S.players.forEach(p => (p.pids || []).forEach(id => { V[id] = tfView(p); })); return V; }
function tfPage(){
  const won = Object.values(S.biz).filter(s => s.st === 'won').map(s => ({n: s.n, lv: s.lv})), camp = S.camps.find(c => c.kind === 'sponsor' && status(c) !== 'done');
  return Object.assign({}, S.page, {_team: S.teamName, _wall: won, _total: sponTotal(), _goal: camp ? camp.goal || 0 : 0});
}

/* ---- saving ---- */
function tfSave(){
  if (TFX.wait || TFX.pub || TFX.preview) return;
  if (!TFX.net){ try { localStorage.setItem(SAMPLE_KEY, JSON.stringify(Object.assign(tfDoc(), {view: S.view, me: S.me}))); } catch (e) {} return; }
  if (TFX.role !== 'coach') return;
  const snap = JSON.stringify(tfDoc()); if (snap === TFX.last) return;
  TFX.dirty = true; tfState('saving'); clearTimeout(TFX.t); TFX.t = setTimeout(tfPush, 600);
}
async function tfPush(keep){
  if (!TFX.dirty || TFX.role !== 'coach' || !TFX.net) return;
  if (TFX.busy){ TFX.again = true; return; }
  TFX.busy = true; clearTimeout(TFX.t);
  tfLink(); const d = tfDoc(), snap = JSON.stringify(d);
  try { const r = await tfRpc('dz_fin_save', {p_doc: d, p_views: tfViews(), p_page: tfPage(), p_v: TFX.v}, keep);
    TFX.v = r.v; TFX.last = snap; TFX.dirty = JSON.stringify(tfDoc()) !== snap; if (!TFX.dirty) tfState('saved');
  } catch (e) {
    if (/stale/.test(e.message)){ TFX.dirty = false; toast('Another coach changed the books. Loading the newest…'); setTimeout(tfBoot, 900); }
    else { tfState('fail'); toast('Not saved. Check your connection.'); clearTimeout(TFX.t); TFX.t = setTimeout(tfPush, 5000); }
  }
  TFX.busy = false; if (TFX.again || TFX.dirty){ TFX.again = false; if (TFX.dirty) setTimeout(tfPush, 50); }
}
addEventListener('pagehide', () => { if (TFX.dirty) tfPush(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && TFX.dirty) tfPush(true); });

/* ---- what parents ask for: worked out by comparing their family's view before and after each tap ---- */
const tfSnap = () => JSON.stringify({s: (P(S.me) || {}).sched || null, q: S.pending, c: S.camps.filter(c => c.ok === false), b: S.biz, f: S.found || []});
function tfOps(b0, a0){
  const b = JSON.parse(b0), a = JSON.parse(a0), ops = [], fid = S.me, ids = L => new Set(L.map(x => x.id));
  if (JSON.stringify(b.s) !== JSON.stringify(a.s)) ops.push({op: 'sched', fam: fid, sched: a.s});
  const bq = ids(b.q), aq = ids(a.q); a.q.filter(x => !bq.has(x.id)).forEach(x => ops.push({op: 'pend', fam: fid, item: x})); b.q.filter(x => !aq.has(x.id)).forEach(x => ops.push({op: 'pendx', fam: fid, id: x.id}));
  const bc = ids(b.c); a.c.filter(x => !bc.has(x.id)).forEach(x => ops.push({op: 'camp', fam: fid, camp: x}));
  Object.keys(a.b).forEach(k => { if (JSON.stringify(a.b[k]) !== JSON.stringify(b.b[k])) ops.push({op: 'biz', fam: fid, key: k, val: a.b[k]}); });
  const bf = new Set(b.f.map(x => x.n)); a.f.filter(x => !bf.has(x.n)).forEach(x => ops.push({op: 'found', fam: fid, item: x}));
  return ops;
}
/* applies one request. On the coach's app `strict` checks it against the books; on the parent's own phone it just shows their change again. */
function tfApply(o, strict){
  const p = P(o.fam); if (!p) return false;
  if (o.op === 'sched'){ if (o.sched) p.sched = Object.assign({}, o.sched, {by: 'family'}); else delete p.sched; return true; }
  if (o.op === 'pend'){ if (!o.item || typeof o.item !== 'object') return false; const it = Object.assign({}, o.item, {p: o.fam}); it.amt = Math.abs(+it.amt || 0); if (!it.amt && it.k) return false;
    if (S.pending.some(x => x.id === it.id)){ if (!strict) return true; it.id = 'q' + nid++; } S.pending.push(it); return true; }
  if (o.op === 'pendx'){ const n = S.pending.length; S.pending = S.pending.filter(x => !(x.id === o.id && x.p === o.fam)); return S.pending.length !== n || !strict; }
  if (o.op === 'camp'){ if (!o.camp || !o.camp.name) return false; const c = Object.assign({}, o.camp, {ok: false, lead: o.fam, internal: false});
    if (S.camps.some(x => x.id === c.id)){ if (!strict) return true; c.id = 'c' + nid++; } S.camps.push(c); return true; }
  if (o.op === 'biz'){ const cur = S.biz[o.key] || {}, v = o.val; if (!v || typeof v !== 'object') return false;
    if (strict && cur.st && cur.p && cur.p !== o.fam) return false;                       // someone else already has this business
    const nv = Object.assign({}, cur, v); nv.paid = cur.paid; if (cur.hid != null) nv.hid = cur.hid; else delete nv.hid;   // only the coach marks paid or hides
    if (nv.st) nv.p = o.fam; S.biz[o.key] = nv; return true; }
  if (o.op === 'found'){ if (!o.item || !o.item.n) return false; S.found = S.found || []; if (!S.found.some(x => x.n.toLowerCase() === String(o.item.n).toLowerCase())) S.found.push(o.item); return true; }
  return false;
}
async function tfSend(ops){
  if (TFX.preview){ toast('This is a preview. Nothing is saved.'); return; }
  for (const o of ops){ TFX.mine.push(o);
    try { await tfRpc('dz_fin_req', {p_body: o}); }
    catch (e) { toast(/slow_down/.test(e.message) ? 'That’s a lot of changes waiting for your coach. Try again later.' : 'Not sent. Check your connection and try again.'); return; } }
}
/* the coach's app takes in what families asked for, saves, then clears the requests */
async function tfTakeReqs(reqs){
  if (!reqs || !reqs.length) return;
  let n = 0; const done = [];
  S.reqSeen = S.reqSeen || [];   // requests already taken in, so one is never applied twice if clearing it failed
  reqs.forEach(r => { done.push(r.id); if (S.reqSeen.includes(r.id)) return;
    const o = r.body || {}, p = P(o.fam), okFam = p && (p.pids || []).some(id => (r.pids || []).includes(id));
    if (okFam && tfApply(o, true)){ n++; S.reqSeen.push(r.id); } });
  S.reqSeen = S.reqSeen.slice(-300);
  if (n){ fixIds(); TFX.dirty = true; await tfPush(); }
  if (!TFX.dirty) try { await tfRpc('dz_fin_req_done', {p_ids: done}); } catch (e) {}
  if (n) toast(`${n} update${n === 1 ? '' : 's'} from families came in`);
}

/* ---- start-up ---- */
async function tfBoot(){
  TFX.wait = true; render();
  try {
    if (TFX.pub) return await tfBootPublic();
    if (!TFX.role){ location.replace(ROOT + 'app/'); return; }
    if (!TFX.net){   // sample team: saved on this phone
      const j = TFJ(localStorage, SAMPLE_KEY);
      if (j && j.players) Object.assign(S, j); else { S.teamName = tfTeamName() || 'Sample team'; tfRoster().slice(0, 12).forEach(r => S.players.push({id: 'p' + nid++, kids: [r.n], payers: []})); }
      S.view = TFX.role; S.teamName = tfTeamName() || S.teamName; fixIds(); if (S.view === 'parent') S.me = (S.players[0] || {}).id || '';
      TFX.wait = false; render(); return;
    }
    const r = await tfRpc('dz_fin_get');
    if (r.role === 'coach'){
      Object.assign(S, newTeam(), r.doc && r.doc.players ? Object.fromEntries(SAVE_KEYS.filter(k => k in r.doc).map(k => [k, r.doc[k]])) : {});
      S.view = 'coach'; S.teamName = tfTeamName() || S.teamName; TFX.v = r.v || 0;
      if (!S.payHow && TEAM.venmo) S.payHow = 'Venmo @' + String(TEAM.venmo).replace(/^@/, '') + ' with your player’s name in the note.';
      const tfPre = JSON.stringify(tfDoc()); fixIds(); tfLink();
      /* the roster changed since the last save (a new player matched a family), or the books were brought up to date from outside: save once so each family's page follows */
      const tfStale = !!(r.doc && r.doc.players) && (JSON.stringify(tfDoc()) !== tfPre || !!r.doc._resave);
      /* A coach looking at "Parent view": show exactly what that one family's parent gets (the same cut the server hands a parent),
         never the coach's books. Nothing can be changed from here. */
      const pv = (() => { try { return sessionStorage.getItem('tf-preview'); } catch (e) { return null; } })();
      if (pv){
        const kid = tfRoster().find(x => String(x.id) === pv), f = S.players.find(p => (p.pids || []).some(id => String(id) === pv));
        const v = f ? tfView(f) : null; Object.assign(S, newTeam()); if (v) Object.assign(S, JSON.parse(JSON.stringify(v)));
        S.view = 'parent'; S.teamName = tfTeamName() || S.teamName; S.me = f ? f.id : ''; TFX.role = 'parent'; TFX.preview = kid ? String(kid.n).split(' ')[0] : 'a parent'; TFX.state = '';
        fixIds(); TFX.wait = false; render(); return;
      }
      TFX.last = r.doc && r.doc.players ? JSON.stringify(tfDoc()) : ''; TFX.dirty = false; TFX.state = r.doc && r.doc.players ? 'saved' : '';
      TFX.wait = false; render();
      if (tfStale){ TFX.dirty = true; await tfPush(); }
      await tfTakeReqs(r.reqs); render();
    } else {
      const V = r.views || []; Object.assign(S, newTeam()); S.view = 'parent';
      if (V.length){ Object.assign(S, V[0]);
        V.slice(1).forEach(v => { ['players', 'duesLog', 'entries', 'pending'].forEach(k => { const have = new Set(S[k].map(x => x.id)); (v[k] || []).forEach(x => { if (!have.has(x.id)) S[k].push(x); }); }); }); }
      S.teamName = tfTeamName() || S.teamName; S.me = (S.players[0] || {}).id || ''; fixIds();
      TFX.mine = (r.mine || []).map(x => x.body); TFX.mine.forEach(o => tfApply(o, false));
      TFX.wait = false; render();
    }
  } catch (e) {
    const off = /dz_fin_get|schema cache|PGRST202|does not exist/i.test(e.message);
    TFX.wait = (/no_money/.test(e.message) ? 'Your head coach hasn’t given you access to Team Finance. They can turn it on in Team management → Coaches and roles.' : off ? 'Team Finance isn’t turned on for this team yet. Your coach needs to finish one setup step.' : /signed_out|no_team|not_on_team/.test(e.message) ? 'Sign in to Basepaths and open your team, then come back.' : 'Couldn’t load the books. Check your connection.')
      + ` <button class="tf-cta sm alt" data-a="tfretry" style="margin-top:12px">Try again</button>`;
    render();
  }
}
/* the sponsor page a business opens from a shared link: no sign-in, only what the coach put on the page */
async function tfBootPublic(){
  S.view = 'public';
  if (TFX.cfg && /^[0-9a-f-]{36}$/i.test(TFX.pub)){
    const r = await tfRpc('dz_fin_page', {p_org: TFX.pub}); const pg = (r && r.page) || {};
    if (r && pg.levels){ S.page = pg; S.teamName = pg._team || r.team || ''; S.biz = {}; (pg._wall || []).forEach(w => { S.biz[String(w.n).toLowerCase()] = {n: w.n, lv: w.lv, st: 'won'}; });
      S.agg = {raised: {}, team: 0, spon: pg._total || 0, boards: {}}; S.camps = pg._goal ? [{id: 'c1', kind: 'sponsor', name: 'Sponsors', goal: pg._goal, start: '2000-01-01', end: '2999-01-01'}] : [];
      const H = document.documentElement, c = r.colors || {}, bd = r.preset === 'bigdawgz', hx = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '';
      H.style.setProperty('--tp', bd ? '#6A3BD6' : hx(c.primary) || '#2F6FD6'); H.style.setProperty('--ta', bd ? '#FFC93D' : hx(c.accent) || '#FF8A3D'); H.classList.add('ztc-team');
      document.title = (pg.title || 'Sponsor our team') + ' · Basepaths'; TFX.wait = false; render(); return; }
  } else if (!TFX.cfg && TFJ(localStorage, SAMPLE_KEY)){ const j = TFJ(localStorage, SAMPLE_KEY); Object.assign(S, j); S.view = 'public'; TFX.wait = false; render(); return; }
  TFX.wait = 'This sponsor page isn’t set up yet. Ask the team for their sponsor link.'; render();
}


/* =====================================================================
   HELPERS
   ===================================================================== */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => { const c = Math.round((+n || 0) * 100); return (c < 0 ? '−$' : '$') + (c % 100 ? (Math.abs(c) / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) : Math.abs(c / 100).toLocaleString('en-US')); };
const fmt2 = n => '$' + (+n).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const P = id => S.players.find(p => p.id === id);
const NOCAMP = {id: '', kind: 'donate', name: 'General fundraising'};
const C = id => (id && S.camps.find(c => c.id === id)) || NOCAMP;   // no campaign = general fundraising
const first = n => String(n).trim().split(/\s+/)[0];
const famShort = p => p ? p.kids.map(first).join(' & ') : '';
const fam = id => id === 'p0' ? 'Coach' : id ? (P(id) ? famShort(P(id)) + '’s family' : (S.names && S.names[id]) || 'Removed family') : 'Team (no family)';
const kidsOf = id => P(id) ? P(id).kids.join(', ') : '';
const kidFee = (p, i) => p && p.fee && p.fee[i] != null && p.fee[i] !== '' ? +p.fee[i] : (+S.trip.fee || 0);
const kidGoal = (p, i) => p && p.fg && p.fg[i] != null && p.fg[i] !== '' ? +p.fg[i] : (+S.trip.fgoal || 0);
const famFee = id => { const p = P(id); return p ? p.kids.reduce((a, k, i) => a + kidFee(p, i), 0) : (+S.trip.fee || 0); };
const famGoal = id => { const p = P(id); return p ? p.kids.reduce((a, k, i) => a + kidGoal(p, i), 0) : 0; };
const isOwn = (p, i, k) => p && p[k] && p[k][i] != null && p[k][i] !== '';
const day = d => new Date(d + 'T12:00').toLocaleDateString('en-US', {month:'short', day:'numeric'});
const daysTo = d => Math.round((new Date(d + 'T12:00') - new Date(TODAY + 'T12:00')) / 864e5);
const initials = id => { const p = P(id); return p ? p.kids[0].split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase() : 'C'; };
const pct = (a, b) => b ? Math.max(0, Math.min(100, a / b * 100)) : 0;

const raisedIn = c => S.agg ? (S.agg.raised[c] || 0) : S.entries.filter(e => (e.c || '') === c).reduce((a, e) => a + e.amt, 0);
const famIn = (c, p) => S.entries.filter(e => (e.c || '') === c && e.p === p).reduce((a, e) => a + e.amt, 0);
const famRaised = p => S.entries.filter(e => e.p === p).reduce((a, e) => a + e.amt, 0);
const teamRaised = () => S.agg ? S.agg.team : S.entries.reduce((a, e) => a + e.amt, 0);
/* balance due: a team date, or TBD = each family's own schedule sets when they finish */
const dueTBD = () => !!(S.trip && S.trip.tbd);
const endOf = sc => dueTBD() ? (sc && sc.end) || '' : S.trip.due;
function famDue(fid){
  if (!dueTBD()) return S.trip.due || '';
  const sc = P(fid) && P(fid).sched; if (!sc || !sc.type) return '';
  if (sc.type === 'custom') return (sc.steps || []).reduce((a, x) => x.due > a ? x.due : a, '');
  return sc.end || '';
}
const paid = p => S.duesLog.filter(x => x.f === p).reduce((a, x) => a + x.amt, 0);
const left = p => Math.max(0, famFee(p) - paid(p));   // dues only; fundraising is separate
const status = c => c.ok === false ? 'pend' : c.start > TODAY ? 'soon' : c.end < TODAY ? 'done' : 'live';
const pitches = () => S.camps.filter(c => c.ok === false);

let tt;
function toast(t){ const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 2200); }

/* =====================================================================
   SHARED PIECES
   ===================================================================== */
function campCard(c, forParent){
  const r = raisedIn(c.id), st = status(c), k = KINDS[c.kind];
  const mine = forParent ? famIn(c.id, S.me) : 0;
  const pill = st === 'pend' ? `<span class="tf-pill wait">Needs coach OK</span>` : st === 'live' ? `<span class="tf-pill live">Live · ${daysTo(c.end)}d left</span>` : st === 'soon' ? `<span class="tf-pill soon">Starts ${day(c.start)}</span>` : `<span class="tf-pill">Ended ${day(c.end)}</span>`;
  return `<button class="tf-camp" data-a="camp:${c.id}">
    <div class="hd"><span class="tf-ico">${KI(c.kind)}</span><span class="tx"><b>${esc(c.name)}</b><small>Led by ${esc(fam(c.lead))}</small></span>${pill}</div>
    ${c.goal ? `<div class="tf-bar" style="margin:12px 0 0"><i class="a" style="width:${pct(r, c.goal)}%"></i></div>` : ''}
    <div class="nums"><span><b>${fmt(r)}</b> <span class="tf-mu">${c.goal ? 'of ' + fmt(c.goal) : 'raised · no goal set'}</span></span>${forParent ? `<span class="tf-mu">Your family: <b style="color:var(--tx)">${fmt(mine)}</b></span>` : c.goal ? `<span class="tf-mu">${Math.round(pct(r, c.goal))}%</span>` : ''}</div>
    ${c.prize ? `<div class="tf-note" style="margin:8px 0 0">${ic('trophy', 15)} ${esc(c.prize)}</div>` : ''}
  </button>`;
}

function board(c, forParent){
  if (forParent && S.agg){   // a parent's phone only has places and names, worked out by the coach's app
    const B = (S.agg.boards || {})[c.id]; if (!B || !B.n) return `<div class="tf-empty">No money logged yet.</div>`;
    return B.top.map((x, i) => `<div class="tf-row"><span class="tf-rank ${i ? '' : 'g'}">${i + 1}</span><span class="tf-av">${esc(x.i)}</span><span class="tx"><b>${esc(x.n)}</b></span>${i === 0 ? ic('trophy', 16) : ''}</div>`).join('')
      + `<p class="tf-note">${B.me >= 0 ? `Your family is <b style="color:var(--tx)">#${B.me + 1}</b> of ${B.n}.` : 'Your family hasn’t logged anything yet.'} Families only see places, not other families’ amounts.</p>`;
  }
  const rows = S.players.map(p => ({p, a: famIn(c.id, p.id)})).filter(x => x.a > 0).sort((a, b) => b.a - a.a);
  if (!rows.length) return `<div class="tf-empty">No money logged yet.</div>`;
  if (forParent){
    const top = rows.slice(0, 3), me = rows.findIndex(x => x.p.id === S.me);
    return top.map((x, i) => `<div class="tf-row"><span class="tf-rank ${i ? '' : 'g'}">${i + 1}</span><span class="tf-av">${initials(x.p.id)}</span><span class="tx"><b>${esc(fam(x.p.id))}</b></span>${i === 0 ? ic('trophy', 16) : ''}</div>`).join('')
      + `<p class="tf-note">${me >= 0 ? `Your family is <b style="color:var(--tx)">#${me + 1}</b> of ${rows.length}.` : 'Your family hasn’t logged anything yet.'} Families only see places, not other families’ amounts.</p>`;
  }
  return rows.map((x, i) => `<button class="tf-row" data-a="fam:${x.p.id}"><span class="tf-rank ${i ? '' : 'g'}">${i + 1}</span><span class="tf-av">${initials(x.p.id)}</span><span class="tx"><b>${esc(fam(x.p.id))}</b></span><span class="amt">${fmt(x.a)}</span></button>`).join('');
}

function entryRows(list, edit){
  if (!list.length) return `<div class="tf-empty">Nothing yet.</div>`;
  return `<div class="tf-hist">${list.slice().sort((a, b) => a.d < b.d ? 1 : -1).map(e =>
    `<div class="r"><span style="flex:1;min-width:0">${edit ? `<select class="tf-mini-sel" data-in="ecamp:${e.id}" aria-label="Campaign"><option value="" ${e.c ? '' : 'selected'}>No campaign</option>${S.camps.map(c => `<option value="${c.id}" ${c.id === e.c ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : `<b>${esc(e.c ? (C(e.c).internal && S.view !== 'coach' ? 'Fundraising' : C(e.c).name) : 'General fundraising')}</b>`}
      <small>${day(e.d)} · ${esc(e.m)}${e.note ? ' · ' + esc(e.note) : ''}${S.view === 'coach' && !edit && e.p !== undefined ? ' · ' + esc(fam(e.p)) : ''}</small>${e.chk && S.view === 'coach' ? `<small class="tf-flag">Moved over: check which campaign</small>` : ''}</span>
      <span style="text-align:right"><b>${fmt(e.amt)}</b>${edit ? `<button class="tf-del" data-a="delent:${e.id}" aria-label="Delete">✕</button>` : ''}</span></div>`).join('')}</div>`;
}
function duesRows(list, edit){
  if (!list.length) return `<div class="tf-empty">No dues recorded.</div>`;
  return `<div class="tf-hist">${list.slice().sort((a, b) => a.d < b.d ? 1 : -1).map(x =>
    `<div class="r"><span><b>Dues</b><small>${day(x.d)} · ${esc(x.m)}${x.note ? ' · ' + esc(x.note) : ''}</small></span><span style="text-align:right"><b>${fmt(x.amt)}</b>${edit ? `<button class="tf-del" data-a="deldues:${x.id}" aria-label="Delete">✕</button>` : ''}</span></div>`).join('')}</div>`;
}
function pendCards(k){
  const L = S.pending.filter(q => (q.k === 'dues') === (k === 'dues'));
  return L.length ? `<div class="tf-sec">To confirm <span>${L.length} from families</span></div>` + L.map(q => `
    <div class="tf-card tf-conf"><div style="display:flex;gap:12px;align-items:center"><span class="tf-av">${initials(q.p)}</span><span style="flex:1"><b>${esc(fam(q.p))}</b> <span class="tf-mu">says</span> <b>${fmt(q.amt)}</b><br><small class="tf-mu">${q.k === 'dues' ? 'Dues' : esc(C(q.c).name)} · ${esc(q.m)} · ${day(q.d)}</small></span></div>
    ${q.note ? `<div class="tf-note" style="color:var(--tx)">“${esc(q.note)}”</div>` : ''}
    <div class="btns"><button class="tf-cta sm" data-a="ok:${q.id}">✓ Got it</button><button class="tf-cta sm alt" data-a="no:${q.id}">Not right</button></div></div>`).join('') : '';
}
function coachHome(){
  const n = S.players.length, raised = teamRaised();
  const byFam = S.entries.filter(e => e.p).reduce((a, e) => a + e.amt, 0), byTeam = raised - byFam;
  const withGoal = S.players.filter(p => famGoal(p.id) > 0), atGoal = withGoal.filter(p => famRaised(p.id) >= famGoal(p.id)).length;
  const live = S.camps.filter(c => !['done', 'pend'].includes(status(c)));
  const top = S.players.map(p => ({p, a: famRaised(p.id)})).sort((a, b) => b.a - a.a);   /* Dec 19: every family, not only the top five */
  return `
  <div class="tf-card tf-hero">
    <div style="display:flex;justify-content:space-between;align-items:center"><div class="tf-kick">Fundraising${S.trip.name ? ' · ' + esc(S.trip.name) : ''}</div><button class="tf-edit" data-a="goal">Edit goals</button></div>
    <div class="tf-big">${fmt(raised)}</div>
    <div class="tf-mu">raised · ${S.camps.length - pitches().length} campaign${S.camps.length - pitches().length === 1 ? '' : 's'}</div>
    ${S.trip.tgoal ? `<div class="tf-tgoal"><div class="tf-tgl"><span>Team goal</span><b>${fmt(raised)} of ${fmt(S.trip.tgoal)} · ${Math.round(pct(raised, S.trip.tgoal))}%</b></div><div class="tf-bar"><i class="b" style="width:${pct(raised, S.trip.tgoal)}%"></i></div></div>` : `<button class="tf-link" style="margin:10px 0 0" data-a="goal">Set a team fundraising goal</button>`}
    <div class="tf-tiles"><div><b>${fmt(byFam)}</b><small>Raised by families</small></div><div><b>${fmt(byTeam)}</b><small>Team money</small></div><div><b>${withGoal.length ? atGoal + '/' + withGoal.length : '—'}</b><small>${withGoal.length ? 'Families at goal' : 'No player goal'}</small></div></div>
  </div>
  <div class="tf-two"><button class="tf-cta sm" data-a="log">${ic('plus', 16)} Record fundraising</button><button class="tf-cta alt sm" data-a="venmo">${ic('plus', 16)} Import Venmo</button></div>
  ${pendCards('fund')}
  ${pitches().map(c => `<div class="tf-sec">Fundraiser idea <span>from ${esc(fam(c.lead))}</span></div>
    <div class="tf-card tf-conf"><div style="display:flex;gap:12px;align-items:center"><span class="tf-ico">${KI(c.kind)}</span><span style="flex:1"><b>${esc(c.name)}</b><br><small class="tf-mu">${day(c.start)}${c.end !== c.start ? ' – ' + day(c.end) : ''} · Goal ${fmt(c.goal)}</small></span></div>
    ${c.how ? `<div class="tf-note" style="color:var(--tx)">“${esc(c.how)}”</div>` : ''}
    <div class="btns"><button class="tf-cta sm" data-a="campok:${c.id}">✓ Approve</button><button class="tf-cta sm alt" data-a="editcamp:${c.id}">Edit</button><button class="tf-cta sm alt" data-a="campno:${c.id}">Not now</button></div></div>`).join('')}
  <div class="tf-sec">Campaigns <button data-a="tab:camps">See all</button></div>
  ${live.map(c => campCard(c)).join('') || `<div class="tf-empty">No live campaigns. <button class="tf-link" style="display:inline;margin:0" data-a="newcamp">Start one</button></div>`}
  <div class="tf-sec">Raised by each family <span>all campaigns</span></div>
  ${top.some(x => x.a > 0) ? '' : `<div class="tf-empty">No fundraising recorded yet.</div>`}
  ${top.map((x, i) => `<button class="tf-row" data-a="fam:${x.p.id}"><span class="tf-rank ${i ? '' : 'g'}">${i + 1}</span><span class="tf-av">${initials(x.p.id)}</span><span class="tx"><b>${esc(fam(x.p.id))}</b></span><span class="amt">${fmt(x.a)}</span></button>`).join('')}
  ${moneyCard()}
  <div class="tf-sec">Recent fundraising <button data-a="ledger:fund">See all &amp; edit</button></div>
  ${S.entries.length ? `<div class="tf-card" style="padding:4px 14px">${entryRows(S.entries.slice().sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 6))}</div>` : `<div class="tf-empty">No fundraising recorded yet.</div>`}
  <p class="tf-note">Only coaches see each family’s amounts.</p>`;
}

function coachCamps(){
  const g = s => S.camps.filter(c => status(c) === s);
  return `<button class="tf-cta alt" data-a="newcamp">＋ New campaign</button>
  ${g('pend').length ? `<div class="tf-sec">Ideas from families <span>need your OK</span></div>${g('pend').map(c => campCard(c)).join('')}` : ''}
  ${g('live').length ? `<div class="tf-sec">Live</div>${g('live').map(c => campCard(c)).join('')}` : ''}
  ${g('soon').length ? `<div class="tf-sec">Coming up</div>${g('soon').map(c => campCard(c)).join('')}` : ''}
  ${g('done').length ? `<div class="tf-sec">Finished</div>${g('done').map(c => campCard(c)).join('')}` : ''}`;
}

/* ---------- dues: schedule, on track / behind ---------- */
// a family's payments come from its schedule (see stepsOf); 'rest' = whatever is left of the fee
/* a family's schedule: p.sched = {type:'monthly'|'biweekly'|'weekly', start, base, by} or {type:'custom', steps:[family totals]}.
   No schedule = the whole balance is due on the team's due date. */
const STYPES = [['monthly', 'Monthly', 'One payment a month'], ['biweekly', 'Every 2 weeks', 'One payment every other week'], ['weekly', 'Weekly', 'One payment a week'], ['custom', 'Custom', 'Pick your own dates and amounts']];
const stypeName = t => (STYPES.find(x => x[0] === t) || [0, 'No schedule'])[1];
function genDates(type, start, due){
  const out = []; if (!start || !due || start > due) return out;
  let d = new Date(start + 'T12:00'); const end = new Date(due + 'T12:00');
  while (d <= end && out.length < 60){ out.push(d.toISOString().slice(0, 10));
    d = type === 'monthly' ? new Date(d.getFullYear(), d.getMonth() + 1, d.getDate(), 12) : new Date(d.getTime() + (type === 'weekly' ? 7 : 14) * 864e5); }
  return out;
}
// payments for a repeating schedule: what was left when it was set, split evenly; base = what already counted then
function genSteps(fid, sc){
  const fee = famFee(fid), base = Math.min(fee, sc.base || 0), dates = genDates(sc.type, sc.start, endOf(sc));
  if (!dates.length) return [];
  const n = dates.length, each = Math.floor((fee - base) / n * 100) / 100; let cum = base;
  return dates.map((d, i) => { const amt = i === n - 1 ? Math.round((fee - cum) * 100) / 100 : each; cum = Math.round((cum + amt) * 100) / 100;
    return {id: 'g' + i, name: `Payment ${i + 1} of ${n}`, amt, due: d, cum}; });
}
function calcSteps(fid, steps){
  const fee = famFee(fid); let cum = 0;
  return (steps || []).slice().sort((a, b) => a.due < b.due ? -1 : 1).map(st => {
    const amt = st.rest ? Math.max(0, fee - cum) : Math.min(fee - cum, +st.amt || 0);
    cum += Math.max(0, amt); return Object.assign({}, st, {amt: Math.max(0, amt), cum});
  });
}
function stepsOf(fid){
  const p = P(fid), sc = p && p.sched;
  if (sc && sc.type === 'custom') return calcSteps(fid, sc.steps);
  if (sc && sc.type) return genSteps(fid, sc);
  return S.trip.due && !dueTBD() ? [{id: 'full', name: 'Rest of the balance', amt: Math.max(0, famFee(fid) - toward(fid)), due: S.trip.due, cum: famFee(fid)}] : [];
}
function planLabel(fid){ const p = P(fid), sc = p && p.sched; return sc && sc.type ? stypeName(sc.type) + (sc.by === 'family' ? ' · their pick' : '') : 'No schedule picked'; }
const addDays = n => { const d = new Date(TODAY + 'T12:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
function startFor(p, t){ if (p && p.sched && p.sched.type === t && p.sched.start) return p.sched.start; return t === 'monthly' ? nextMonth1() : addDays(t === 'weekly' ? 7 : 14); }
const nextMonth1 = () => { const d = new Date(TODAY + 'T12:00'); return new Date(d.getFullYear(), d.getMonth() + 1, 1, 12).toISOString().slice(0, 10); };
const toward = fid => paid(fid);           // what counts toward the schedule: dues payments only
function duesState(fid){
  const st = stepsOf(fid), got = toward(fid), fee = famFee(fid);
  if (fee && got >= fee - .005) return {k: 'paid', st};
  const dueNow = st.filter(x => x.due < TODAY).reduce((a, x) => Math.max(a, x.cum), 0);
  const behind = Math.max(0, dueNow - got);
  const next = st.find(x => x.cum > got + .005 && x.due >= TODAY) || null;
  const late = behind > .005 ? st.find(x => x.due < TODAY && x.cum > got + .005) : null;
  const p = P(fid), picked = p && p.sched && p.sched.type;
  const k = behind > .005 ? 'behind' : picked ? 'ok' : 'none';   // no schedule picked yet (and nothing overdue)
  return {k, behind, late, next, nextAmt: next ? next.cum - Math.max(got, dueNow) : 0, st};
}
const DST = {paid: ['Paid in full', '#3ddc97'], ok: ['On track', '#7fb6ff'], behind: ['Behind', '#ff8f85'], none: ['No schedule', '#a59fba']};
const duesPill = (d) => `<span class="tf-ph" style="--pc:${DST[d.k][1]}">${d.k === 'behind' ? 'Behind ' + fmt(d.behind) : DST[d.k][0]}</span>`;
const nextLine = d => d.k === 'paid' ? 'Nothing left to pay' : d.k === 'behind' ? `${fmt(d.behind)} was due ${day(d.late.due)}` : d.k === 'none' ? (d.next ? `No schedule · all due ${day(d.next.due)}` : 'No schedule picked yet') : d.next ? `Next: ${fmt(d.nextAmt)} by ${day(d.next.due)}` : 'No payment due yet';
function reminderText(fid){
  const d = duesState(fid), name = famShort(P(fid)), lf = left(fid), how = S.payHow ? ' ' + S.payHow : '';
  let ask;
  if (d.k === 'behind') ask = `${name}’s payment of ${fmt(d.behind)} was due ${day(d.late.due)}.`;
  else if (d.next) ask = `${name}’s next payment of ${fmt(d.nextAmt)} is due ${day(d.next.due)}.`;
  else if (d.k === 'none') ask = `${name} still has ${fmt(lf)} left in dues and no payment schedule yet. Please pick one in the app.`;
  else ask = `${name} has ${fmt(lf)} left in dues.`;
  return `Hi! Quick reminder from ${S.teamName}: ${ask} Balance left: ${fmt(lf)}.${how} Thank you!`;
}

function coachDues(){
  if (!S.players.length) return `<div class="tf-empty">Add your families first (Families tab), then set a payment schedule here.</div>`;
  const D = S.players.map(p => ({p, d: duesState(p.id)}));
  const dues = S.duesLog.reduce((a, x) => a + x.amt, 0), owed = S.players.reduce((a, p) => a + famFee(p.id), 0);
  const cnt = k => D.filter(x => x.d.k === k).length;
  const behind = D.filter(x => x.d.k === 'behind').sort((a, b) => b.d.behind - a.d.behind);
  const recent = S.duesLog.slice().sort((a, b) => a.d < b.d ? 1 : -1).slice(0, 6);
  return `<div class="tf-card tf-hero"><div class="tf-kick">Dues${S.trip.name ? ' · ' + esc(S.trip.name) : ''}</div><div class="tf-big">${fmt(dues)}</div><div class="tf-mu">collected of ${fmt(owed)} · ${fmt(S.players.reduce((a, p) => a + left(p.id), 0))} still owed</div>
    <div class="tf-bar"><i class="a" style="width:${pct(dues, owed)}%"></i></div>
    <div class="tf-tiles" style="grid-template-columns:repeat(4,1fr)">${['behind', 'ok', 'none', 'paid'].map(k => `<div class="tf-dt" style="--pc:${DST[k][1]}"><b>${cnt(k)}</b><small><i class="tf-pdot"></i>${DST[k][0]}</small></div>`).join('')}</div></div>
  <button class="tf-cta" data-a="logdues:">＋ Record a dues payment</button>
  ${pendCards('dues')}
  ${behind.length ? `<div class="tf-sec">Behind <span>${behind.length} famil${behind.length === 1 ? 'y' : 'ies'}</span></div>` + behind.map(({p, d}) => `<div class="tf-card tf-due-c">
    <div style="display:flex;gap:12px;align-items:center"><span class="tf-av">${initials(p.id)}</span><span style="flex:1;min-width:0"><b>${esc(fam(p.id))}</b><br><small class="tf-mu">${nextLine(d)} · ${fmt(left(p.id))} left</small></span>${duesPill(d)}</div>
    <div class="btns"><button class="tf-cta sm" data-a="logdues:${p.id}">Record payment</button><button class="tf-cta sm alt" data-a="remind:${p.id}">Copy reminder</button></div></div>`).join('') : ''}
  <div class="tf-sec">All families</div>
  ${D.sort((a, b) => ({behind: 0, ok: 1, none: 2, paid: 3}[a.d.k] - {behind: 0, ok: 1, none: 2, paid: 3}[b.d.k]) || left(b.p.id) - left(a.p.id)).map(({p, d}) => `<button class="tf-row tf-frow" data-a="fam:${p.id}"><span class="tf-av">${initials(p.id)}</span><span class="tx"><span class="hd"><b>${esc(fam(p.id))}</b>${duesPill(d)}</span><span class="bl"><small>Paid</small><span class="tf-mini"><i style="width:${pct(paid(p.id), famFee(p.id))}%;background:var(--ta)"></i></span><small class="v">${fmt(left(p.id))} left</small></span><small class="tf-mu nl">${nextLine(d)}</small></span></button>`).join('')}
  <div class="tf-sec">Recent dues payments <button data-a="ledger:dues">See all &amp; edit</button></div>
  ${recent.length ? `<div class="tf-card" style="padding:4px 14px"><div class="tf-hist">${recent.map(x => `<div class="r"><span><b>${esc(fam(x.f))}</b><small>${day(x.d)} · ${esc(x.m)}</small></span><b>${fmt(x.amt)}</b></div>`).join('')}</div></div>` : `<div class="tf-empty">No dues recorded yet.</div>`}
  ${moneyCard()}
  <details class="tf-more"><summary>Team defaults and payment schedules</summary>
  ${defaultsCard('dues')}
  <div class="tf-sec" style="margin-top:6px">Payment schedules <span>families pick their own</span></div>
    <div class="tf-card"><div class="tf-schg">${STYPES.concat([['', 'No schedule yet']]).map(([k, n]) => `<div><b>${S.players.filter(p => (p.sched && p.sched.type || '') === k).length}</b><small>${n}</small></div>`).join('')}</div>
    <p class="tf-note" style="margin-top:10px">Monthly, every 2 weeks and weekly split what a family has left into equal payments until ${dueTBD() ? 'the pay-off date the family picks' : S.trip.due ? day(S.trip.due) : 'the balance due date'}. Custom is their own dates and amounts. ${dueTBD() ? 'The balance due date is TBD, so a family with no schedule has nothing due yet.' : `With no schedule, the whole balance is due ${S.trip.due ? day(S.trip.due) : 'on the due date'}.`}</p></div>
  </details>
  <p class="tf-note">On track means a family’s dues payments cover every payment due so far. No schedule means they haven’t picked one yet. Fundraising doesn’t count toward dues.</p>`;
}
function stepsPreview(plan, perPlayer){
  return `<div class="tf-hist">${plan.slice().sort((a, b) => a.due < b.due ? -1 : 1).map(st => `<div class="r"><span><b>${esc(st.name || 'Payment')}</b><small>Due ${st.due ? day(st.due) : '—'}${st.due && st.due < TODAY ? ' · passed' : ''}</small></span><b>${st.rest ? 'Rest of balance' : fmt(st.amt || 0) + (perPlayer ? ' <small class="tf-mu" style="font-weight:500">/ player</small>' : '')}</b></div>`).join('')}</div>`;
}
function parentDues(){
  const me = S.me, d = duesState(me), st = d.st, got = toward(me);
  return `<div class="tf-card tf-hero"><div class="tf-kick">${esc(famShort(P(me)))}’s dues</div>
    <div class="tf-big">${d.k === 'paid' ? 'Paid in full' : d.k === 'behind' ? fmt(d.behind) + ' due now' : d.next ? fmt(d.nextAmt) : fmt(left(me))}</div>
    <div class="tf-mu">${d.k === 'paid' ? 'Nothing left to pay. Thank you!' : d.k === 'behind' ? `It was due ${day(d.late.due)}. Please pay as soon as you can.` : d.next ? `next payment, due ${day(d.next.due)} · ${daysTo(d.next.due)} days` : 'left to pay'}</div>
    <div style="margin-top:10px">${duesPill(d)}</div></div>
  <div class="tf-two"><button class="tf-cta" data-a="reportdues">＋ I paid dues</button><button class="tf-cta alt" data-a="tab:home">My balance</button></div>
  ${S.payHow ? `<div class="tf-card" style="margin-top:12px"><div class="tf-kick" style="margin-bottom:4px">How to pay</div>${esc(S.payHow)}</div>` : ''}
  <div class="tf-sec">Payment schedule <span>${esc(planLabel(me).replace(' · their pick', ''))}</span></div>
  ${`<button class="tf-row" data-a="pick"><span class="tf-ico">${ic('cal', 20)}</span><span class="tx"><b>${P(me).sched && P(me).sched.type ? 'Change your payment schedule' : 'Pick a payment schedule'}</b><small>Monthly, every 2 weeks, weekly or custom</small></span><span class="tf-chev">›</span></button>`}
  ${st.length ? `<div class="tf-card" style="padding:4px 14px"><div class="tf-hist">${st.map(x => { const done = got >= x.cum - .005, late = !done && x.due < TODAY;
    return `<div class="r"><span><b>${done ? '✓ ' : ''}${esc(x.name || 'Payment')}</b><small>${late ? 'Past due · ' : ''}Due ${day(x.due)}</small></span><b style="${done ? 'color:var(--ok)' : late ? 'color:#ff8f85' : ''}">${fmt(x.amt)}</b></div>`; }).join('')}</div></div>
` : `<div class="tf-empty">${dueTBD() ? 'Pick a payment schedule to set your dates.' : 'The coach hasn’t set a due date yet.'}</div>`}
  <div class="tf-sec">Dues you’ve paid <span>${fmt(paid(me))}</span></div>
  ${duesRows(S.duesLog.filter(x => x.f === me), false)}`;
}
function sheetPlan(){
  if (!F.steps) return '';
  const fid = F.fid, own = !!fid;
  const isOpt = false;
  return `<h2>Custom payments</h2>
  <p class="tf-mu tf-sm" style="margin:0">${own ? `Amounts are for the whole family (${fmt(famFee(fid))} total). Add their own dates and amounts; the last one can be the rest of the balance.` : 'Amounts are per player. A family with 2 players owes double.'}</p>
  ${F.steps.map((x, i) => `<div class="tf-card tf-step-e"><div class="tf-two"><input class="tf-in" placeholder="Payment name" value="${esc(x.name || '')}" data-st="${i}:name"><input class="tf-in" type="date" value="${esc(x.due || '')}" data-st="${i}:due"></div>
    <div class="tf-two" style="margin-top:8px;align-items:center">${x.rest ? `<div class="tf-in" style="color:var(--mu)">Rest of the balance</div>` : `<input class="tf-in" inputmode="decimal" placeholder="Amount${own ? '' : ' per player'}" value="${x.amt || ''}" data-st="${i}:amt">`}
    <label class="tf-sm" style="display:flex;gap:8px;align-items:center"><input type="checkbox" ${x.rest ? 'checked' : ''} data-st="${i}:rest" style="width:18px;height:18px;accent-color:var(--ta)"> Rest of balance</label></div>
    <button class="tf-link" style="margin:8px 0 0" data-a="stdel:${i}">Remove</button></div>`).join('')}
  <button class="tf-cta sm alt" style="margin-top:10px" data-a="stadd">＋ Add a payment</button>

  <button class="tf-cta" data-a="saveplan">Save</button>

`;
}
function sheetPick(){
  const fid = F.fid || S.me, p = P(fid); if (!p) return '';
  const got = toward(fid), lf = left(fid), cur = p.sched && p.sched.type, coach = S.view === 'coach';
  const t = F.type || cur || 'monthly', start = F.start || startFor(p, t);
  const tbd = dueTBD(), end = tbd ? (F.end != null ? F.end : (p.sched && p.sched.end) || '') : S.trip.due;
  const prev = t === 'custom' ? null : genDates(t, start, end);
  return `<h2>${coach ? esc(fam(fid)) + '’s schedule' : 'Choose your schedule'}</h2><p class="tf-mu tf-sm" style="margin:0">${fmt(lf)} left to pay${!tbd && S.trip.due ? ' by ' + day(S.trip.due) : ''}.</p>
  ${!S.trip.due && !tbd ? `<p class="tf-warn">${coach ? 'Set the balance due date in Team settings first.' : 'The coach hasn’t set a due date yet.'}</p>` : `
  <div class="tf-phlist">${STYPES.map(([k, n, d]) => `<button class="tf-phopt ${t === k ? 'on' : ''}" style="--pc:var(--ta)" data-a="ptype:${k}"><span class="tx"><b>${n}</b><small>${d}</small></span>${cur === k ? '<span class="now">Now</span>' : ''}</button>`).join('')}</div>
  ${t === 'custom' ? `<p class="tf-note">${(p.sched && p.sched.type === 'custom') ? 'Edit your payments next.' : 'You’ll add your own payment dates and amounts next.'}</p><button class="tf-cta" data-a="pcustom">${p.sched && p.sched.type === 'custom' ? 'Edit custom payments' : 'Set up custom payments'}</button>` : `
  ${tbd ? `<div class="tf-two"><div><label class="tf-lbl">First payment</label><input class="tf-in" type="date" value="${esc(start)}" data-f="start" data-redraw="1"></div><div><label class="tf-lbl">Paid off by</label><input class="tf-in" type="date" value="${esc(end)}" data-f="end" data-redraw="1"></div></div>` : `<label class="tf-lbl">First payment</label><input class="tf-in" type="date" value="${esc(start)}" data-f="start">`}
  ${prev.length ? `<div class="tf-card tf-prevc"><b>${prev.length} payment${prev.length === 1 ? '' : 's'} of about ${fmt(lf / prev.length)}</b><small class="tf-mu">${day(prev[0])}${prev.length > 1 ? ' → ' + day(prev[prev.length - 1]) : ''}, ${stypeName(t).toLowerCase()}</small></div>` : `<p class="tf-warn">${tbd ? (end ? 'Pick a first payment on or before ' + day(end) + '.' : 'Pick the date you’ll have it paid off by.') : 'Pick a first payment on or before ' + day(S.trip.due) + '.'}</p>`}
  <button class="tf-cta" data-a="psave" ${prev.length ? '' : 'disabled'}>${coach ? 'Save their schedule' : 'Use this schedule'}</button>`}
  ${cur ? `<button class="tf-link" data-a="pnone">${coach ? 'Take them off a schedule' : 'Stop using a schedule'} ${tbd ? '' : `(full balance due ${day(S.trip.due)})`}</button>` : ''}`}
  ${!coach ? '<p class="tf-note">You can change this any time. The coach sees which one you picked.</p>' : ''}`;
}

/* all transactions: Fundraising | Dues, filter by family / campaign / search; tap one to edit */
/* money out: S.spend = [{id, amt, d, m, to, note}] */
const moneyIn = () => S.duesLog.reduce((a, x) => a + x.amt, 0) + S.entries.reduce((a, x) => a + x.amt, 0);
const moneyOut = () => (S.spend || []).reduce((a, x) => a + x.amt, 0);
function moneyCard(){
  return `<button class="tf-card tf-mcard" data-a="ledger:out"><div class="tf-kick">Team money</div>
    <div class="tf-mgrid"><div><small>In</small><b>${fmt(moneyIn())}</b></div><div><small>Out</small><b>${fmt(moneyOut())}</b></div><div class="on"><small>On hand</small><b>${fmt(moneyIn() - moneyOut())}</b></div></div>
    <span class="tf-mu tf-sm">Dues and fundraising in, minus what the team has paid out · See all</span></button>`;
}
function txList(k){
  const q = (F.q || '').toLowerCase().trim();
  const L = k === 'out'
    ? (S.spend || []).map(x => ({k, id: x.id, f: '', to: x.to || '', c: '', amt: x.amt, d: x.d, m: x.m, note: x.note || ''}))
    : k === 'dues'
    ? S.duesLog.map(x => ({k, id: x.id, f: x.f, c: '', amt: x.amt, d: x.d, m: x.m, note: x.note || ''}))
    : S.entries.map(x => ({k, id: x.id, f: x.p, c: x.c || '', amt: x.amt, d: x.d, m: x.m, note: x.note || ''}));
  if (k === 'out') return L.filter(x => !q || (x.to + ' ' + x.note + ' ' + x.m).toLowerCase().includes(q)).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
  return L.filter(x => (!F.ff || (F.ff === 'team' ? !x.f : x.f === F.ff)) && (k === 'dues' || F.fc == null || F.fc === 'all' || x.c === F.fc)
    && (!q || (fam(x.f) + ' ' + kidsOf(x.f) + ' ' + x.note + ' ' + x.m + ' ' + (k === 'fund' ? C(x.c).name : '')).toLowerCase().includes(q)))
    .sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
}
/* split a payment between families: shares = [{f, a}] where a is the dollar amount; they must add up to the payment */
const cents = n => Math.round((+String(n ?? '').replace(/[$,]/g, '') || 0) * 100);
const splitSum = sh => sh.reduce((a, x) => a + cents(x.a), 0);
function evenSplit(sh, total){ const T = cents(total), n = sh.length, each = Math.floor(T / n); sh.forEach((x, i) => x.a = ((i === n - 1 ? T - each * (n - 1) : each) / 100).toFixed(2)); }
function splitEditor(sh, total, key, need){
  const left = cents(total) - splitSum(sh);
  return `<div class="tf-split">${sh.map((x, i) => `<div class="tf-splitr"><select class="tf-in tf-vcsel" data-in="${key}f:${i}" aria-label="Family ${i + 1}">${need ? `<option value="" ${x.f ? '' : 'selected'} disabled>Pick a family</option>` : `<option value="" ${x.f ? '' : 'selected'}>Team (no family)</option>`}${S.players.map(p => `<option value="${p.id}" ${x.f === p.id ? 'selected' : ''}>${esc(fam(p.id))}</option>`).join('')}</select>
    <div class="tf-splita"><span>$</span><input inputmode="decimal" value="${esc(x.a ?? '')}" placeholder="0.00" data-in="${key}a:${i}"></div><button class="tf-del" data-a="${key}del:${i}" aria-label="Remove">✕</button></div>`).join('')}
    <div class="tf-splitb"><button class="tf-link" data-a="${key}add">＋ Add a family</button><button class="tf-link" data-a="${key}even">Split evenly</button></div>
    <small class="${left ? 'tf-flag' : 'tf-mu'}" style="display:block">${left ? (left > 0 ? fmt2(left / 100) + ' left to assign' : fmt2(-left / 100) + ' too much') + ` · shares must add up to ${fmt2(total)}` : 'Adds up to ' + fmt2(total)}</small></div>`;
}
/* a family's statement and the season report; "Save as PDF" prints just that sheet */
function stmtBody(pid){
  const p = P(pid); if (!p) return '<div class="tf-empty">Family removed.</div>';
  const fee = famFee(pid), dues = paid(pid), lf = left(pid), d = duesState(pid), g = famGoal(pid), r = famRaised(pid);
  const DL = S.duesLog.filter(x => x.f === pid).sort((a, b) => a.d < b.d ? -1 : 1), FL = S.entries.filter(e => e.p === pid).sort((a, b) => a.d < b.d ? -1 : 1);
  const tbl = (rows, cols) => rows.length ? `<table class="tf-tbl"><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>` : '<div class="tf-mu tf-sm" style="padding:6px 0">None yet.</div>';
  return `<div class="tf-st-hd"><div><div class="tf-kick">${esc(S.teamName)}${S.trip.name ? ' · ' + esc(S.trip.name) : ''}</div><h2 style="margin:4px 0 0">${esc(fam(pid))}</h2><small class="tf-mu">${esc(p.kids.join(', '))} · Statement as of ${day(TODAY)}</small></div></div>
  <div class="tf-st-sec"><div class="tf-kick">Dues</div>
    <div class="tf-mgrid"><div><small>Dues</small><b>${fmt(fee)}</b></div><div><small>Paid</small><b>${fmt(dues)}</b></div><div class="on"><small>Left</small><b>${fmt(lf)}</b></div></div>
    <div class="tf-sm" style="margin:8px 0">${d.k === 'none' ? esc(nextLine(d)) : esc(planLabel(pid).replace(' · their pick', '')) + ' · ' + esc(nextLine(d))}${famDue(pid) && lf ? ' · Balance due ' + day(famDue(pid)) : ''}</div>
    ${tbl(DL.map(x => `<tr><td>${day(x.d)}</td><td>${esc(x.m)}</td><td>${esc(x.note || '')}</td><td class="n">${fmt(x.amt)}</td></tr>`), ['Date', 'How', 'Note', 'Amount'])}</div>
  <div class="tf-st-sec"><div class="tf-kick">Fundraising</div>
    <div class="tf-mgrid"><div><small>Raised</small><b>${fmt(r)}</b></div><div><small>Goal</small><b>${g ? fmt(g) : '—'}</b></div><div class="on"><small>${g ? (r >= g ? 'Goal reached' : 'To go') : 'Entries'}</small><b>${g ? (r >= g ? '✓' : fmt(g - r)) : FL.length}</b></div></div>
    ${tbl(FL.map(e => `<tr><td>${day(e.d)}</td><td>${esc(e.c ? C(e.c).name : 'General fundraising')}</td><td>${esc(e.m)}</td><td class="n">${fmt(e.amt)}</td></tr>`), ['Date', 'For', 'How', 'Amount'])}
    <p class="tf-note">Fundraising is tracked separately and doesn’t change what’s owed in dues.</p></div>`;
}
function sheetStmt(pid){
  return `<div class="tf-print">${stmtBody(pid)}</div>
  <button class="tf-cta" data-a="print">${ic('doc', 16)} Save as PDF or print</button>
  ${S.view === 'coach' ? `<button class="tf-link" data-a="fam:${pid}">Back to the family</button>` : ''}`;
}
function sheetSeason(){
  const owed = S.players.reduce((a, p) => a + famFee(p.id), 0), dues = S.players.reduce((a, p) => a + paid(p.id), 0);
  const cnt = k => S.players.filter(p => duesState(p.id).k === k).length, fund = teamRaised();
  const byCamp = S.camps.filter(c => c.ok !== false).map(c => [c.name, raisedIn(c.id)]).concat([['General fundraising', raisedIn('')]]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const fams = S.players.map(p => ({p, fee: famFee(p.id), pd: paid(p.id), r: famRaised(p.id), g: famGoal(p.id)}));
  const row = cells => `<tr>${cells.map((c, i) => `<td class="${i && typeof c === 'number' ? 'n' : ''}">${typeof c === 'number' ? fmt(c) : esc(c)}</td>`).join('')}</tr>`;
  return `<div class="tf-print"><div class="tf-st-hd"><div><div class="tf-kick">${esc(S.teamName)}</div><h2 style="margin:4px 0 0">Season report${S.trip.name ? ' · ' + esc(S.trip.name) : ''}</h2><small class="tf-mu">As of ${day(TODAY)}</small></div></div>
  <div class="tf-st-sec"><div class="tf-kick">Team money</div><div class="tf-mgrid"><div><small>In</small><b>${fmt(moneyIn())}</b></div><div><small>Out</small><b>${fmt(moneyOut())}</b></div><div class="on"><small>On hand</small><b>${fmt(moneyIn() - moneyOut())}</b></div></div></div>
  <div class="tf-st-sec"><div class="tf-kick">Dues</div><div class="tf-mgrid"><div><small>Owed</small><b>${fmt(owed)}</b></div><div><small>Collected</small><b>${fmt(dues)}</b></div><div class="on"><small>Still owed</small><b>${fmt(owed - dues)}</b></div></div>
    <div class="tf-sm" style="margin-top:8px">${cnt('paid')} paid in full · ${cnt('ok')} on track · ${cnt('behind')} behind · ${cnt('none')} no schedule</div></div>
  <div class="tf-st-sec"><div class="tf-kick">Fundraising</div><div class="tf-mgrid"><div><small>Raised</small><b>${fmt(fund)}</b></div><div><small>Team goal</small><b>${S.trip.tgoal ? fmt(S.trip.tgoal) : '—'}</b></div><div class="on"><small>${S.trip.tgoal ? 'Of goal' : 'Campaigns'}</small><b>${S.trip.tgoal ? Math.round(pct(fund, S.trip.tgoal)) + '%' : S.camps.length}</b></div></div>
    ${byCamp.length ? `<table class="tf-tbl"><thead><tr><th>Campaign</th><th class="n">Raised</th></tr></thead><tbody>${byCamp.map(x => row(x)).join('')}</tbody></table>` : ''}</div>
  <div class="tf-st-sec"><div class="tf-kick">By family</div><table class="tf-tbl"><thead><tr><th>Family</th><th class="n">Dues paid</th><th class="n">Dues left</th><th class="n">Raised</th></tr></thead><tbody>${fams.map(x => row([fam(x.p.id), x.pd, Math.max(0, x.fee - x.pd), x.r])).join('')}</tbody></table></div>
  ${(S.spend || []).length ? `<div class="tf-st-sec"><div class="tf-kick">Money out</div><table class="tf-tbl"><thead><tr><th>Date</th><th>Paid to</th><th>For</th><th class="n">Amount</th></tr></thead><tbody>${S.spend.slice().sort((a, b) => a.d < b.d ? -1 : 1).map(x => `<tr><td>${day(x.d)}</td><td>${esc(x.to)}</td><td>${esc(x.note || '')}</td><td class="n">${fmt(x.amt)}</td></tr>`).join('')}</tbody></table></div>` : ''}
  </div><button class="tf-cta" data-a="print">${ic('doc', 16)} Save as PDF or print</button>`;
}
function printSheet(){
  const src = document.querySelector('#sheet .tf-print'); if (!src) return;
  let el = document.getElementById('tf-printout'); if (!el){ el = document.createElement('div'); el.id = 'tf-printout'; document.body.appendChild(el); }
  el.innerHTML = src.innerHTML; document.body.classList.add('tf-printing');
  const done = () => { document.body.classList.remove('tf-printing'); el.innerHTML = ''; removeEventListener('afterprint', done); };
  addEventListener('afterprint', done); setTimeout(() => { try { window.print(); } catch (e) { done(); toast('Printing isn’t available here'); } }, 50);
}
function sheetHist(){
  const H = S.hist || [], last = H.find(x => !x.undone && x.before);
  const when = iso => new Date(iso).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});
  return `<h2>Change history</h2><p class="tf-mu tf-sm" style="margin:0">Every change to dues, fundraising and money out: when, who and what.</p>
  ${last ? `<button class="tf-cta sm alt" style="margin-top:12px" data-a="undo">${ic('undo', 16)} Undo the last change</button><p class="tf-note" style="margin:4px 2px 0">That’s “${esc(last.what.replace(/^Undid: /, 'undoing '))}” below.</p>` : ''}
  <div class="tf-hlist">${H.map(h => `<div class="tf-hrow ${h.undone ? 'off' : ''}"><div class="hd"><b>${esc(h.what)}</b><small>${when(h.at)} · ${esc(h.who)}${h.undone ? ' · undone' : ''}</small></div>
    ${(h.items || []).slice(0, 6).map(t => `<div class="it">${esc(t)}</div>`).join('')}${(h.items || []).length > 6 ? `<div class="it tf-mu">and ${h.items.length - 6} more</div>` : ''}</div>`).join('') || '<div class="tf-empty">No changes yet.</div>'}</div>
  <button class="tf-link" data-a="ledger:fund">Back to all transactions</button>`;
}
function sheetLedger(){
  const k = F.tk || 'fund', L = txList(k), tot = L.reduce((a, x) => a + x.amt, 0), out = k === 'out';
  const label = x => out ? esc(x.to || 'Money out') : esc(fam(x.f));
  const sub = x => `${day(x.d)} · ${esc(x.m)}${k === 'fund' ? ' · ' + esc(C(x.c).name) : ''}${x.note ? ' · ' + esc(x.note) : ''}`;
  return `<h2>All transactions</h2>
  <div class="tf-mgrid tf-mgrid2"><div><small>In</small><b>${fmt(moneyIn())}</b></div><div><small>Out</small><b>${fmt(moneyOut())}</b></div><div class="on"><small>On hand</small><b>${fmt(moneyIn() - moneyOut())}</b></div></div>
  <div class="tf-linkrow"><button class="tf-link" data-a="hist">${ic('clock', 14)} Change history</button><button class="tf-link" data-a="season">${ic('doc', 14)} Season report</button></div>
  <div class="tf-seg" style="margin-top:6px"><button class="${k === 'fund' ? 'on' : ''}" data-a="tk:fund">Fundraising</button><button class="${k === 'dues' ? 'on' : ''}" data-a="tk:dues">Dues</button><button class="${out ? 'on' : ''}" data-a="tk:out">Money out</button></div>
  ${out ? `<input class="tf-in" style="margin-top:10px" placeholder="Search who it went to, notes" value="${esc(F.q || '')}" data-in="txq">` : `<div class="tf-two" style="margin-top:10px">
    <select class="tf-in" style="padding:9px" data-in="txf" aria-label="Family"><option value="">All families</option>${S.players.map(p => `<option value="${p.id}" ${F.ff === p.id ? 'selected' : ''}>${esc(fam(p.id))}</option>`).join('')}${k === 'fund' ? `<option value="team" ${F.ff === 'team' ? 'selected' : ''}>Team (no family)</option>` : ''}</select>
    ${k === 'fund' ? `<select class="tf-in" style="padding:9px" data-in="txc" aria-label="Campaign"><option value="all">All campaigns</option><option value="" ${F.fc === '' ? 'selected' : ''}>No campaign</option>${S.camps.filter(c => status(c) !== 'pend').map(c => `<option value="${c.id}" ${F.fc === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : `<input class="tf-in" placeholder="Search" value="${esc(F.q || '')}" data-in="txq">`}
  </div>
  ${k === 'fund' ? `<input class="tf-in" style="margin-top:8px" placeholder="Search names, notes" value="${esc(F.q || '')}" data-in="txq">` : ''}`}
  <div class="tf-txsum"><span>${L.length} payment${L.length === 1 ? '' : 's'}</span><b>${out && tot ? '−' : ''}${fmt(tot)}</b></div>
  <div class="tf-two"><button class="tf-cta sm" data-a="txadd">${ic('plus', 16)} Add ${out ? 'money out' : k === 'dues' ? 'a dues payment' : 'fundraising'}</button><button class="tf-cta sm alt" data-a="copyledger">Copy for Google Sheets</button></div>
  <div class="tf-hist tf-tx">${L.map(x => `<button class="r" data-a="etx:${k}:${x.id}"><span style="min-width:0"><b>${label(x)}</b><small>${sub(x)}</small></span><span class="tf-txr"><b>${out ? '−' : ''}${fmt(x.amt)}</b><span class="tf-edit">Edit</span></span></button>`).join('') || `<div class="tf-empty">${(out ? S.spend || [] : S[k === 'dues' ? 'duesLog' : 'entries']).length ? 'Nothing matches.' : out ? 'Nothing paid out yet. Add tournament fees, gear, field rentals and anything else the team pays for.' : 'No ' + (k === 'dues' ? 'dues payments' : 'fundraising') + ' yet.'}</div>`}</div>`;
}
function sheetTx(){
  const k = F.k, isNew = !F.id;
  if (k === 'out') return `<h2>${isNew ? 'Add' : 'Edit'} money out</h2><p class="tf-mu tf-sm" style="margin:0">Anything the team pays for: tournament fees, gear, field time, travel.</p>
  <label class="tf-lbl">Amount</label><div class="tf-money"><span>$</span><input inputmode="decimal" placeholder="0" value="${F.amt ?? ''}" data-f="amt"></div>
  <label class="tf-lbl">Paid to</label><input class="tf-in" placeholder="Who got the money" value="${esc(F.to || '')}" data-f="to">
  <label class="tf-lbl">What it was for</label><input class="tf-in" placeholder="e.g. Tournament entry fee" value="${esc(F.note || '')}" data-f="note">
  <label class="tf-lbl">How</label>${pick('txm', METHODS.concat(METHODS.includes(F.m) || !F.m ? [] : [F.m]).map(m => [m, m]), F.m, {label: 'How they paid'})}
  <label class="tf-lbl">Date</label><input class="tf-in" type="date" value="${esc(F.d || '')}" data-f="d">
  <button class="tf-cta" data-a="txsave">${isNew ? 'Add' : 'Save changes'}</button>
  ${isNew ? '' : `<button class="tf-link" style="color:#ff8f85" data-a="txdel">${F.sure ? 'Tap again to delete for good' : 'Delete this'}</button>`}
  <button class="tf-link" data-a="txback">Back to all transactions</button>`;
  return `<h2>${isNew ? 'Add' : 'Edit'} ${k === 'dues' ? 'dues payment' : 'fundraising'}</h2>
  <div class="tf-seg" style="margin-top:10px"><button class="${k === 'fund' ? 'on' : ''}" data-a="txk:fund">Fundraising</button><button class="${k === 'dues' ? 'on' : ''}" data-a="txk:dues">Dues</button></div>
  <label class="tf-lbl">Amount</label><div class="tf-money"><span>$</span><input inputmode="decimal" placeholder="0" value="${F.amt ?? ''}" data-f="amt"></div>
  <label class="tf-lbl">Family</label>
  ${F.s ? `${splitEditor(F.s, cents(F.amt) / 100, 'txs', k === 'dues')}<button class="tf-link" data-a="txsoff">One family instead</button>` : `<select class="tf-in" data-f="f">${k === 'dues' ? `<option value="" ${F.f ? '' : 'selected'} disabled>Pick a family</option>` : `<option value="" ${F.f ? '' : 'selected'}>Team (no family)</option>`}${S.players.map(p => `<option value="${p.id}" ${F.f === p.id ? 'selected' : ''}>${esc(fam(p.id))}</option>`).join('')}</select>
  <button class="tf-link" style="margin:6px 0 0" data-a="txson">Split between families</button>`}
  ${k === 'fund' ? `<label class="tf-lbl">Campaign <span style="text-transform:none;letter-spacing:0;font-weight:500">· optional</span></label>
  <select class="tf-in" data-f="c"><option value="" ${F.c ? '' : 'selected'}>No campaign</option>${S.camps.filter(c => status(c) !== 'pend').map(c => `<option value="${c.id}" ${F.c === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : ''}
  <label class="tf-lbl">How</label>${pick('txm', METHODS.concat(METHODS.includes(F.m) || !F.m ? [] : [F.m]).map(m => [m, m]), F.m, {label: 'How they paid'})}
  <div class="tf-two"><div><label class="tf-lbl">Date</label><input class="tf-in" type="date" value="${esc(F.d || '')}" data-f="d"></div><div><label class="tf-lbl">Note</label><input class="tf-in" placeholder="Optional" value="${esc(F.note || '')}" data-f="note"></div></div>
  <button class="tf-cta" data-a="txsave">${isNew ? 'Add' : 'Save changes'}</button>
  ${isNew ? '' : `<button class="tf-link" style="color:#ff8f85" data-a="txdel">${F.sure ? 'Tap again to delete for good' : 'Delete this payment'}</button>`}
  <button class="tf-link" data-a="txback">Back to all transactions</button>`;
}

function famRow(pid){
  const p = P(pid), f = famFee(pid), pd = paid(pid), r = famRaised(pid), g = famGoal(pid), d = duesState(pid);
  return `<button class="tf-row tf-frow" data-a="fam:${pid}"><span class="tf-av">${initials(pid)}</span><span class="tx">
    <span class="hd"><b>${esc(fam(pid))}</b>${duesPill(d)}</span>
    <span class="bl"><small>Dues</small><span class="tf-mini"><i style="width:${pct(pd, f)}%;background:var(--ta)"></i></span><small class="v">${fmt(pd)} / ${fmt(f)}</small></span>
    <span class="bl"><small>Raised</small><span class="tf-mini"><i style="width:${g ? pct(r, g) : 0}%;background:color-mix(in srgb,var(--tp) 75%,#fff)"></i></span><small class="v">${fmt(r)}${g ? ' / ' + fmt(g) : ''}</small></span>
  </span></button>`;
}
function coachFams(){
  const rows = S.players.slice().sort((a, b) => left(b.id) - left(a.id));
  return `<button class="tf-cta sm" data-a="addfam">${ic('plus', 16)} Add a family</button>
  <div class="tf-sec">Families <span>${S.players.length ? S.players.length + ' · most dues left first' : ''}</span></div>
  ${S.players.length ? '' : `<div class="tf-empty">No families yet. Add each family, with up to 3 players.</div>`}
  ${rows.map(p => famRow(p.id)).join('')}
  ${defaultsCard()}`;
}

/* ---------- Sponsors: Overview · Businesses · Sponsor page ---------- */
/* no suggested levels: drop the level hint (x.t) and any sentence that recommends a level or type */
const CATNAME = {'In-kind':'Print & photo'};
const cleanWhy = w => (w || '').split(/(?<=\.)\s+/).filter(t => !/(single|double|triple|home run)[- ]level|in-kind|sign-up|sponsor (deal|shout-out)/i.test(t)).join(' ');
const D = (window.BD_PROSPECTS || []).map(x => Object.assign({}, x, {t: '', c: CATNAME[x.c] || x.c, why: cleanWhy(x.why)}));
/* line icons (stroke = currentColor) */
const IC = {
  back:'<path d="M15 18l-6-6 6-6"/>',
  phone:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  pin:'<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  share:'<path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  chat:'<path d="M4 5h16v11H9l-5 4z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
  coin:'<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1.1 0-2-.5-2.5-1.5M12 6.5V8m0 8v1.5"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  doc:'<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  wallet:'<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18M16 15h2"/>',
  flag:'<path d="M5 21V4h12l-2.5 4L17 12H5"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.5a5 5 0 0 1 5 5"/>',
  hand:'<path d="m11 7-3-2-5 5 4 4"/><path d="m13 7 3-2 5 5-7 7-1.5-1.5M9 16l1.5 1.5M11 14l2.5 2.5M13 12l2.5 2.5M8 9l3-2 4 4"/>',
  home:'<path d="M4 11 12 4l8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
  trend:'<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  trophy:'<path d="M8 4h8v6a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8"/>',
  bulb:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  can:'<path d="M7 5h10l-1 16H8z"/><path d="M6 5h12M9 3h6"/>',
  ticket:'<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 7v2M14 11v2M14 15v2"/>',
  bag:'<path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
  star:'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  heart:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',

};
const KICON = {drive: 'can', sponsor: 'hand', raffle: 'ticket', sale: 'bag', event: 'star', donate: 'heart'};
const KI = (k, sz = 20) => ic(KICON[k] || 'coin', sz);
const ic = (k, sz = 18) => `<svg class="tf-i" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
/* Dec 20: one way to pick from a set. Up to 4 short choices = a segmented bar; anything longer = a dropdown.
   act = the data-a prefix the old pill buttons used, so the same handlers run. opts = [[value, label], …] */
function pick(act, opts, cur, o = {}){
  const has = opts.some(([v]) => v === cur || (cur === null && v === ''));
  const short = !o.dd && opts.length <= 4 && opts.every(([, l]) => String(l).length <= 13);
  if (short) return `<div class="tf-seg tf-pk"${o.label ? ` role="group" aria-label="${esc(o.label)}"` : ''}${o.style ? ` style="${o.style}"` : ''}>${opts.map(([v, l]) => { const on = v === cur || (cur === null && v === ''); return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-a="${act}:${esc(v)}">${esc(l)}</button>`; }).join('')}</div>`;
  return `<div class="tf-dd"${o.style ? ` style="${o.style}"` : ''}><select data-pick="${act}" aria-label="${esc(o.label || 'Pick one')}">${has ? '' : `<option value="" selected disabled>${esc(o.ph || 'Pick one')}</option>`}${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === cur || (cur === null && v === '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${ic('down', 16)}</div>`;
}
const mono = n => { const w = n.replace(/[^A-Za-z0-9 &]/g, '').split(/\s+/).filter(t => t && !/^(the|of|and|&)$/i.test(t)); return ((w[0] || '?')[0] + ((w[1] || '')[0] || '')).toUpperCase(); };
const logo = n => `<span class="tf-logo" aria-hidden="true">${esc(mono(n))}</span>`;
const stDot = r => r.st === 'won' ? (r.paid ? 'paid' : 'yes') : r.st || 'ask';
const PR = {'Home Run':'$1,000','Triple':'$500','Double':'$250','Single':'$100','Grand Slam':'Custom','In-kind':'Gear or services'};
const ST = [['ask','To ask'],['work','Asking'],['won','Said yes'],['no','Not now'],['hid','Removed']];
const PH = {
  ask:  {l:'To ask',   c:'#a59fba', i:'target', d:'Nobody is asking them yet.'},
  work: {l:'Asking',   c:'#f5c451', i:'chat',   d:'A family is talking to them.'},
  yes:  {l:'Said yes', c:'#7fb6ff', i:'check',  d:'They agreed to sponsor. Waiting on payment.'},
  paid: {l:'Paid',     c:'#3ddc97', i:'coin',   d:'Money is in and counted toward the family’s fundraising.'},
  no:   {l:'Not now',  c:'#ff8f85', i:'x',      d:'Not interested right now.'},
  hid:  {l:'Removed',  c:'#6f6a80', i:'x',      d:'Taken off the list by the coach.'},
};
const phaseOf = r => r.hid ? 'hid' : r.st === 'won' ? (r.paid ? 'paid' : 'yes') : r.st || 'ask';
const phasePill = r => { const k = phaseOf(r), P0 = PH[k]; return `<span class="tf-ph" style="--pc:${P0.c}">${ic(P0.i, 13)}${P0.l}${k === 'yes' || k === 'paid' ? ' · ' + esc(r.lv) : ''}</span>`; };
/* one business row, the same on every screen: name, phase, and Update progress */
function bizRow(x, sub){
  const r = bz(x.n), k = phaseOf(r), lock = locked(r), n = esc(x.n);
  return `<div class="tf-row tf-biz" style="--pc:${PH[k].c}"><button class="tf-bizmain" data-a="biz:${n}">${logo(x.n)}<span class="tx"><b>${n}</b><small>${sub}</small></span>${phasePill(r)}</button>
    <div class="tf-bizbar"><button class="tf-bb" data-a="biz:${n}">${ic('eye', 15)} View details</button>${lock ? `<span class="tf-bb taken">${ic('lock', 14)} Taken by ${esc(fam(r.p))}</span>` : `<button class="tf-bb up" data-a="prog:${n}">${ic('edit', 15)} Update progress</button>`}</div></div>`;
}
const meId = () => S.view === 'coach' ? 'p0' : S.me;
const bz = n => S.biz[n.toLowerCase()] || {};
const bizAll = () => { const k = {}; const L = (S.list ? D : []).concat(S.found || []).filter(x => !k[x.n.toLowerCase()]).map(x => (k[x.n.toLowerCase()] = 1, x));
  Object.values(S.biz).forEach(r => { if (r.add && !k[r.n.toLowerCase()]) L.push({n: r.n, c: 'Added by families', t: '', mi: 99, added: true, addBy: r.addBy}); });
  return L; };
const where = x => { const r = bz(x.n); return r.hid ? 'hid' : r.st || 'ask'; };
const locked = r => r.st && r.p !== meId() && S.view !== 'coach';
const sponTotal = () => S.agg ? S.agg.spon : S.entries.filter(e => e.c && C(e.c).kind === 'sponsor').reduce((a, e) => a + e.amt, 0);
const stCount = k => bizAll().filter(x => where(x) === k).length;
function setBiz(n, patch){ const k = n.toLowerCase(); S.biz[k] = Object.assign({n}, S.biz[k] || {}, patch); }
function payBiz(n){
  const r = bz(n); if (r.paid) return 0; setBiz(n, {paid: true});
  const a = lvAmt(r.lv);
  if (a) S.entries.push({id: 'e' + nid++, c: sponCamp(true).id, p: r.p === 'p0' ? null : r.p, amt: a, d: TODAY, m: 'Check', note: n + ' · ' + r.lv, bz: n});
  return a;
}
const sponCamp = (make) => { let c = S.camps.find(x => x.kind === 'sponsor' && x.ok !== false);
  if (!c && make){ c = {id: 'c' + nid++, kind: 'sponsor', name: 'Sponsors', goal: 0, lead: 'p0', start: TODAY, end: S.trip.due || addDays(90), prize: '', board: false, how: 'Ask a business you know and send them the sponsor page.'}; S.camps.push(c); }
  return c; };

function sponTab(forParent){
  const sub = [['over', 'Overview'], ['biz', 'Businesses'], ['page', 'Sponsor page']];
  const body = S.stab === 'biz' ? bizTab() : S.stab === 'page' ? pageTab(forParent) : forParent ? sponOverParent() : sponOverCoach();
  return `<div class="tf-seg tf-sub">${sub.map(([k, n]) => `<button class="${S.stab === k ? 'on' : ''}" data-a="stab:${k}">${n}</button>`).join('')}</div>${body}`;
}
function sponTiles(){
  const won = bizAll().filter(x => where(x) === 'won');
  return `<div class="tf-card tf-hero"><div class="tf-kick">Sponsors${S.trip.name ? ' · ' + esc(S.trip.name) : ''}</div><div class="tf-big">${fmt(sponTotal())}</div><div class="tf-mu">collected from ${won.filter(x => bz(x.n).paid).length} sponsors · ${won.length} said yes</div>
    <div class="tf-tiles" style="grid-template-columns:repeat(4,1fr)">${ST.slice(0, 4).map(([k, n]) => `<button class="tf-tile" style="--pc:${PH[k === 'won' ? 'yes' : k].c}" data-a="bst:${k}"><b>${stCount(k)}</b><small><i class="tf-pdot"></i>${n}</small></button>`).join('')}</div></div>`;
}
function sponOverCoach(){
  const all = bizAll(), won = all.filter(x => where(x) === 'won'), wk = all.filter(x => where(x) === 'work');
  const unpaid = won.filter(x => !bz(x.n).paid);
  return sponTiles() + findCard() + `
    <div class="tf-two"><button class="tf-cta sm" data-a="stab:biz">${ic('search', 16)} Businesses</button><button class="tf-cta sm alt" data-a="stab:page">${ic('eye', 16)} Sponsor page</button></div>
    ${unpaid.length ? `<div class="tf-sec">Said yes, waiting on payment <span>${unpaid.length}</span></div>` + unpaid.map(x => bizRow(x, `${esc(fam(bz(x.n).p))} · ${fmt(lvAmt(bz(x.n).lv))}`)).join('') : ''}
    <div class="tf-sec">Paid <span>${won.length - unpaid.length}</span></div>
    ${won.filter(x => bz(x.n).paid).map(x => bizRow(x, `${esc(fam(bz(x.n).p))} · ${fmt(lvAmt(bz(x.n).lv))}`)).join('') || `<div class="tf-empty">No paid sponsors yet.</div>`}
    <div class="tf-sec">Families are asking <span>${wk.length}</span></div>
    ${wk.map(x => bizRow(x, esc(fam(bz(x.n).p)))).join('') || `<div class="tf-empty">Nobody is asking a business right now.</div>`}
    <button class="tf-cta alt" style="margin-top:6px" data-a="newspon">${ic('plus')} Record a new sponsor</button>
    <p class="tf-note">Marking a sponsor paid logs the money in the ${esc((sponCamp() || {name: 'Sponsors'}).name)} campaign and counts toward the fundraising of the family that brought them in.</p>`;
}
function sponOverParent(){
  const mine = bizAll().filter(x => bz(x.n).p === S.me && bz(x.n).st);
  return sponTiles() + `<button class="tf-cta" data-a="share">${ic('share')} Share the sponsor page</button>
    <div class="tf-two" style="margin-top:8px"><button class="tf-cta sm alt" data-a="stab:biz">${ic('search', 16)} Find a business</button><button class="tf-cta sm alt" data-a="stab:page">${ic('eye', 16)} Preview the page</button></div>
    <div class="tf-sec">Your family’s businesses <span>${mine.length}</span></div>
    ${mine.length ? mine.map(x => bizRow(x, esc(x.c || 'Added by a family'))).join('') : `<div class="tf-empty">You haven’t picked a business yet. Tap “Find a business”, then <b>Update progress</b> on one nobody else is asking.</div>`}
    <div class="tf-sec">How it works</div>
    <div class="tf-card">${['Find a business in <b>Businesses</b>, tap <b>Update progress</b> and pick <b>Asking</b>. Your family’s name goes on it so no one asks twice.', 'Send them the sponsor page, or stop in or call.', 'When they say yes, tap <b>Update progress</b> → <b>Said yes</b> and pick the level they chose.', 'Once they pay, the coach marks it <b>Paid</b> and it comes off your balance.'].map((t, i) => `<div style="display:flex;gap:12px;align-items:flex-start;padding:6px 0"><span class="tf-step">${i + 1}</span><span>${t}</span></div>`).join('')}</div>
    <div class="tf-sec">Who to ask</div>
    <div class="tf-card"><p style="margin:0 0 8px">Most sponsors come from someone a family already knows. Send the page to:</p>
    ${WHO_TO_ASK.map(t => `<div class="tf-li">${esc(t)}</div>`).join('')}</div>`;
}

/* the tracker (was sponsor/ask/) */
const findCard = () => S.view === 'coach' ? `<button class="tf-find" data-a="find"><span class="tf-find-i">${ic('search', 22)}</span><span class="tx"><b>Find sponsors near you</b><small>Search local businesses by distance and kind, then add them to your team’s ask list.</small></span><span class="tf-find-go">${ic('back', 18)}</span></button>` : '';
function bizTab(){
  const coach = S.view === 'coach', f = S.bf;
  const tabs = ST.filter(([k]) => k !== 'hid' || coach);
  const cats = ['All', ...new Set(bizAll().map(x => x.c))];
  if (!bizAll().length) return `<div class="tf-card tf-hero"><div class="tf-kick">Businesses to ask</div><div class="tf-big" style="font-size:26px">Build your sponsor list</div>
    <p class="tf-mu" style="margin:6px 0 14px">Add the local businesses your families could ask: restaurants, dentists, car dealers, gyms, anyone who’d want to be seen by your team’s families. Everyone on the team sees the list, so no one gets asked twice.</p>
    ${coach ? `<button class="tf-cta" data-a="find">${ic('search')} Find sponsors near you</button><button class="tf-cta alt" style="margin-top:8px" data-a="addbiz">${ic('plus')} Add a business by hand</button>` : `<button class="tf-cta" data-a="addbiz">${ic('plus')} Add a business</button>`}</div>`;
  return `${coach ? findCard() + `<button class="tf-cta sm alt" style="margin-bottom:12px" data-a="addbiz">${ic('plus', 16)} Add a business by hand</button>` : `<button class="tf-cta sm" style="margin-bottom:12px" data-a="addbiz">${ic('plus', 16)} Add a business</button>`}
  <div class="tf-seg tf-phseg">${tabs.map(([k, n]) => `<button class="${f.st === k ? 'on' : ''}" data-a="bst:${k}">${n}<small>${stCount(k)}</small></button>`).join('')}</div>
    <input class="tf-in" type="search" placeholder="Search businesses" value="${esc(f.q)}" data-in="bq" style="margin:10px 0 8px">
    ${pick('bcat', cats.map(c => [c, c === 'All' ? 'All kinds' : c]), f.cat, {label: 'Kind of business', dd: true})}
    <div style="display:flex;align-items:center;justify-content:space-between;margin:10px 2px 8px"><span class="tf-mu tf-sm" id="bcnt"></span>
      <div class="tf-seg tf-tiny">${['Closest', 'A–Z'].map(o => `<button class="${f.sort === o ? 'on' : ''}" data-a="bsort:${o}">${o}</button>`).join('')}</div></div>
    <div id="blist"></div>
    <p class="tf-note">Business info comes from each business’s website and public maps. Hours can change, so call first if you plan to stop in.</p>`;
}
/* To ask → Asking → Said yes → Paid, tappable */
function stepper(n, r, lock){
  const order = ['ask', 'work', 'yes', 'paid'], k = phaseOf(r), at = order.indexOf(k);
  return `<div class="tf-steps2 ${k === 'no' ? 'no' : ''}">${order.map((p, i) => { const P0 = PH[p];
    return `<div class="tf-s2 ${i < at ? 'past' : ''} ${i === at ? 'cur' : ''}" style="--pc:${P0.c}"><i>${i < at ? ic('check', 12) : i + 1}</i><span>${P0.l}</span></div>`; }).join('')}</div>
  ${k === 'no' ? `<div class="tf-ph" style="--pc:${PH.no.c};margin-top:8px">${ic('x', 13)}Not now</div>` : ''}`;
}
function bizList(){
  const f = S.bf, q = f.q.trim().toLowerCase();
  let L = bizAll().filter(x => where(x) === f.st && (f.cat === 'All' || x.c === f.cat) && (!q || (x.n + ' ' + x.c + ' ' + (x.a || '') + ' ' + (x.why || '')).toLowerCase().includes(q)));
  L.sort(f.sort === 'A–Z' ? (a, b) => a.n.localeCompare(b.n) : (a, b) => a.mi - b.mi);
  const el = $('#blist'), c = $('#bcnt'); if (!el) return;
  c.textContent = L.length + (L.length === 1 ? ' business' : ' businesses');
  el.innerHTML = L.length ? L.map(x => { const r = bz(x.n);
    const sub = r.st ? `${esc(fam(r.p))}${r.p === meId() ? ' (you)' : ''}` : x.added ? `Added by ${esc(fam(x.addBy))}` : `${esc(x.c)}${x.mi < 99 ? ' · ' + x.mi.toFixed(1) + ' mi' : ''}`;
    return bizRow(x, sub); }).join('')
    : `<div class="tf-empty">${f.q || f.cat !== 'All' ? 'Nothing matches. Try another search or type.' : f.st === 'ask' ? (S.view === 'coach' ? 'Nothing left to ask. Tap <b>Find sponsors near you</b> above for more businesses.' : 'Every business has been asked. Add one that isn’t listed.') : 'None here yet.'}</div>`;
}

function pageTab(forParent){
  return `<div class="tf-card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span style="flex:1 1 100%" class="tf-mu tf-sm">This is what businesses see from the link. No sign-in, no family amounts.</span>
    ${forParent ? `<button class="tf-cta sm" data-a="share">${ic('share', 16)} Share this page</button>` : `<button class="tf-cta sm" style="flex:1" data-a="editpage">${ic('edit', 16)} Edit page</button><button class="tf-cta sm alt" style="flex:1" data-a="share">${ic('share', 16)} Share link</button>`}</div>
    <div class="tf-pubwrap">${publicPage()}</div>`;
}

/* =====================================================================
   PARENT
   ===================================================================== */
function parentHome(){
  const me = S.me, f = famFee(me), l = left(me), d = duesState(me), g = famGoal(me), r = famRaised(me);
  const live = S.camps.filter(c => !['done', 'pend'].includes(status(c)) && !c.internal);
  const mine = S.entries.filter(e => e.p === me);
  const wait = S.pending.filter(q => q.p === me);
  const T5 = S.agg ? (S.agg.top5 || []) : S.players.map(q => ({q, a: famRaised(q.id)})).filter(x => x.a > 0).sort((x, y) => y.a - x.a).slice(0, 5).map(x => ({n: fam(x.q.id), i: initials(x.q.id), a: x.a}));
  return `
  <div class="tf-card tf-hero">
    <div style="display:flex;justify-content:space-between;align-items:center"><div class="tf-kick">${esc(famShort(P(me)))}’s dues</div><button class="tf-edit" data-a="tab:dues">Details</button></div>
    <div class="tf-big">${l ? fmt(l) : 'Paid in full'}</div>
    <div class="tf-mu">${l ? 'dues left to pay' : 'Nothing left to pay'}</div>
    <div class="tf-bar"><i class="a" style="width:${pct(paid(me), f)}%"></i></div>
    <div class="tf-tiles" style="grid-template-columns:repeat(2,1fr)"><div><b>${fmt(f)}</b><small>Dues${P(me).kids.length > 1 ? ' · ' + P(me).kids.length + ' players' : ''}</small></div><div><b>${fmt(paid(me))}</b><small>Paid</small></div></div>
    ${l ? `<div class="tf-mu tf-sm" style="margin-top:10px">${nextLine(d)}</div>` : ''}
    ${l && famDue(me) ? `<span class="tf-due">${ic('clock', 14)} Due ${day(famDue(me))} · ${daysTo(famDue(me))} days</span>` : l && dueTBD() ? `<span class="tf-due">${ic('clock', 14)} Due date: pick a payment schedule</span>` : ''}
  </div>
  <div class="tf-card tf-fundc">
    <div class="tf-kick" style="color:color-mix(in srgb,var(--tp) 70%,#fff)">${esc(famShort(P(me)))}’s fundraising</div>
    <div class="tf-num" style="margin-top:4px"><b>${fmt(r)}</b> <span>${g ? 'of ' + fmt(g) + ' goal' : 'raised'}</span></div>
    ${g ? `<div class="tf-bar" style="margin:8px 0"><i class="b" style="width:${pct(r, g)}%"></i></div><small class="tf-mu">${r >= g ? 'Goal reached. Thank you!' : fmt(g - r) + ' to go'}</small>` : ''}
    <div class="tf-tgoal"><div class="tf-tgl"><span>${S.trip.tgoal ? 'Team goal' : 'Team total raised'}</span><b>${fmt(teamRaised())}${S.trip.tgoal ? ' of ' + fmt(S.trip.tgoal) : ''}</b></div>${S.trip.tgoal ? `<div class="tf-bar"><i class="b" style="width:${pct(teamRaised(), S.trip.tgoal)}%"></i></div>` : ''}<small class="tf-mu" style="display:block;margin-top:6px">Everyone’s fundraising added together. Each family’s amount stays private.</small></div>
  </div>
  ${T5.length ? `<div class="tf-sec">Fundraising leaderboard <span>top 5 families</span></div>` + T5.map((x, i) => `<div class="tf-row"><span class="tf-rank ${i ? '' : 'g'}">${i + 1}</span><span class="tf-av">${esc(x.i)}</span><span class="tx"><b>${esc(x.n)}</b></span>${x.a != null ? `<span class="amt">${fmt(x.a)}</span>` : ''}</div>`).join('') + `<div style="height:12px"></div>` : ''}
  <div class="tf-two"><button class="tf-cta" data-a="report">${ic('plus', 16)} I raised money</button><button class="tf-cta alt" data-a="reportdues">${ic('plus', 16)} I paid dues</button></div>
  <button class="tf-cta sm alt" style="margin-top:10px" data-a="stmt:${me}">${ic('doc', 16)} Our statement</button>
  ${wait.length ? `<div class="tf-sec">Waiting for the coach <span>${wait.length}</span></div>` + wait.map(q => `<div class="tf-row"><span class="tf-ico">${ic('clock', 20)}</span><span class="tx"><b>${fmt(q.amt)} · ${q.k === 'dues' ? 'Dues' : esc(C(q.c).name)}</b><small>Sent ${day(q.sent)}. It counts once the coach checks it.</small></span></div>`).join('') : ''}
  <div class="tf-sec">Ways to help right now</div>
  ${live.map(c => campCard(c, true)).join('') || `<div class="tf-empty">No campaigns right now.</div>`}
  ${S.camps.filter(c => c.ok === false && c.lead === S.me).map(c => `<div class="tf-row"><span class="tf-ico">${KI(c.kind)}</span><span class="tx"><b>${esc(c.name)}</b><small>Your idea · waiting for the coach to OK it</small></span><button class="tf-cta sm alt" style="width:auto;padding:0 12px" data-a="editcamp:${c.id}">Edit</button></div>`).join('')}
  <button class="tf-lead" data-a="pitch"><span class="tf-ico">${ic('bulb', 20)}</span><span class="tx"><b>Lead a fundraiser</b><small>Car wash, bake sale, raffle, restaurant night… Set it up and the coach approves it.</small></span><span class="tf-chev">›</span></button>
  <div class="tf-sec">Your family’s fundraising <span>${fmt(r)}</span></div>
  ${entryRows(mine)}`;
}

/* =====================================================================
   PUBLIC SPONSOR PAGE (what a business sees from the shared link)
   ===================================================================== */
function publicPage(){
  const pg = S.page, won = Object.values(S.biz).filter(s => s.st === 'won');
  const total = sponTotal();
  const camp = S.camps.find(c => c.kind === 'sponsor' && status(c) !== 'done');
  const order = ['Home Run', 'Triple', 'Double', 'Single'];
  const wall = won.slice().sort((a, b) => order.indexOf(a.lv) - order.indexOf(b.lv));
  return `
  <div class="tf-card tf-hero tf-pub">
    <div class="tf-kick">${esc(pg.tag)}</div>
    <h1 class="tf-pubh">${esc(pg.title)}</h1>
    <p style="margin:0;opacity:.9">${esc(pg.intro)}</p>
    ${pg.showTotal && camp && camp.goal ? `<div class="tf-bar"><i class="a" style="width:${pct(total, camp.goal)}%"></i></div><div class="tf-mu tf-sm"><b style="color:var(--tx)">${fmt(total)}</b> from sponsors so far · goal ${fmt(camp.goal)}</div>` : ''}
  </div>
  <div class="tf-sec">Where your money goes</div>
  <div class="tf-card tf-where"><span class="tf-ring">${ic('target', 20)}</span><span>${esc(pg.where)}</span></div>
  <div class="tf-sec">Pick your spot in the lineup</div>
  ${pg.levels.map(l => `<button class="tf-lv ${l.top ? 'top' : ''} ${S.pick === l.n ? 'on' : ''}" data-a="pick:${esc(l.n)}">
    ${l.top ? '<span class="tf-feat">Featured</span>' : ''}
    <span class="hd"><b>${esc(l.n)}</b><span class="pr">${l.a ? fmt(l.a) : 'Custom'}</span></span>
    <span class="pk">${l.perks.map(x => `<span>${esc(x)}</span>`).join('')}</span>
    <span class="pickd">${S.pick === l.n ? ic('check', 14) + ' Selected' : 'Select'}</span>
  </button>`).join('')}
  <div class="tf-sec">How to sponsor</div>
  <div class="tf-card">
    ${[S.pick ? `You picked <b>${esc(S.pick)}</b>` : 'Pick a level, or ask us about a custom package', 'Email the team', 'We’ll reply with how to pay and grab your logo'].map((t, i) => `<div class="tf-stp"><span class="tf-step">${i + 1}</span><span>${t}</span></div>`).join('')}
  </div>
  <a class="tf-cta" href="${mailto()}">${ic('mail')} ${S.pick ? `Email the team about ${esc(S.pick)}` : 'Email the team to sponsor'}</a>
  ${pg.email ? `<a class="tf-mail" href="${mailto()}">${esc(pg.email)}</a>` : '<p class="tf-note" style="text-align:center">Add the team email in Edit page.</p>'}
  <button class="tf-cta alt" data-a="share">${ic('share')} Share this page</button>
  ${pg.showWall && wall.length ? `<div class="tf-sec">Thank you to our sponsors</div><div class="tf-wall">${wall.map(s => `<div>${logo(s.n)}<b>${esc(s.n)}</b><small>${esc(s.lv)}</small></div>`).join('')}</div>` : ''}
  <p class="tf-note" style="text-align:center;margin-top:22px">Thank you for supporting our players. · Basepaths</p>`;
}
function mailto(){
  const lv = S.pick, a = lv ? lvAmt(lv) : 0;
  const subj = encodeURIComponent((S.teamName || 'Team') + ' sponsorship' + (lv ? ' – ' + lv : ''));
  const body = encodeURIComponent(`Hi ${S.teamName || 'team'},\n\nWe'd like to sponsor the team${lv ? ' at the ' + lv + ' level' + (a ? ' (' + fmt(a) + ')' : '') : ''}.\n\nBusiness name:\nContact name:\nPhone:\n\nThanks!`);
  return `mailto:${S.page.email}?subject=${subj}&body=${body}`;
}
const pubUrl = () => tfPubUrl();
async function sharePage(){
  const url = pubUrl();
  const data = {title: S.page.title, text: S.page.intro ? S.page.intro.split('. ')[0] + '.' : S.page.title, url};
  try { if (navigator.share){ await navigator.share(data); return; } } catch (e) { return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch (e) { toast(url); }
}

/* =====================================================================
   SHEETS
   ===================================================================== */
const F = {}; // form state for the open sheet

function sheetLog(){
  const open = S.camps.filter(c => !['soon', 'pend'].includes(status(c)));
  const parent = S.view === 'parent';
  const dues = F.k === 'dues';
  return `<h2>${parent ? (dues ? 'I paid dues' : 'I raised money') : 'Record money'}</h2>
  <p class="tf-mu tf-sm" style="margin:0">${parent ? 'The coach checks it, then it comes off your balance.' : 'Counts right away.'}</p>
  <div class="tf-seg" style="margin-top:12px"><button class="${dues ? '' : 'on'}" data-a="fk2:fund">Fundraising</button><button class="${dues ? 'on' : ''}" data-a="fk2:dues">Dues</button></div>
  <label class="tf-lbl">Amount</label>
  <div class="tf-money"><span>$</span><input inputmode="decimal" placeholder="0" value="${F.amt || ''}" data-f="amt" autofocus></div>
  <div class="tf-quick">${[20, 50, 100, 250].map(n => `<button data-a="q:${n}">+${n}</button>`).join('')}</div>
  ${dues ? '' : `<label class="tf-lbl">Campaign <span style="text-transform:none;letter-spacing:0;font-weight:500">· optional</span></label>
  ${pick('fc', [['', 'No campaign']].concat(open.map(c => [c.id, c.name])), F.c || '', {label: 'Campaign', dd: true})}`}
  ${parent ? '' : `<label class="tf-lbl">Family</label>
  ${pick('fp', S.players.map(p => [p.id, famShort(p)]).concat(dues ? [] : [['', 'Team (no family)']]), F.p, {label: 'Family', ph: 'Pick a family', dd: true})}`}
  <label class="tf-lbl">How</label>
  ${pick('fm', METHODS.map(m => [m, m]), F.m, {label: 'How they paid'})}
  <div class="tf-two"><div><label class="tf-lbl">Date</label><input class="tf-in" type="date" value="${F.d}" data-f="d"></div><div><label class="tf-lbl">Note</label><input class="tf-in" placeholder="Optional" value="${esc(F.note || '')}" data-f="note"></div></div>
  <button class="tf-cta" data-a="save">${parent ? 'Send to coach' : 'Save'}</button>
  ${parent ? '' : `<button class="tf-cta alt" data-a="save:again">Save and log another</button>`}`;
}

function sheetCamp(c){
  const r = raisedIn(c.id), parent = S.view === 'parent', st = status(c);
  return `<h2>${KI(c.kind, 16)} ${esc(c.name)}</h2>
  <p class="tf-mu tf-sm" style="margin:0">${day(c.start)} – ${day(c.end)} · Led by ${esc(fam(c.lead))}</p>
  <div class="tf-bar"><i class="a" style="width:${c.goal ? pct(r, c.goal) : 0}%"></i></div>
  <div style="display:flex;justify-content:space-between"><span><b style="font-size:20px">${fmt(r)}</b> <span class="tf-mu">${c.goal ? 'of ' + fmt(c.goal) : 'raised'}</span></span>${parent ? `<span class="tf-mu">Your family: <b style="color:var(--tx)">${fmt(famIn(c.id, S.me))}</b></span>` : ''}</div>
  ${c.prize ? `<div class="tf-tog" style="justify-content:flex-start">${ic('trophy', 15)} ${esc(c.prize)}</div>` : ''}
  ${c.how ? `<label class="tf-lbl">How to help</label><p style="margin:0">${esc(c.how)}</p>` : ''}
  ${c.board || !parent ? `<label class="tf-lbl">Leaderboard</label>${board(c, parent)}` : ''}
  ${!parent ? `<label class="tf-lbl">Money logged</label>${entryRows(S.entries.filter(e => e.c === c.id))}` : ''}
  ${!['soon', 'pend'].includes(st) ? `<button class="tf-cta" data-a="${parent ? 'report' : 'log'}:${c.id}">${parent ? '＋ I raised money for this' : '＋ Log money to this'}</button>` : ''}
  ${!parent || c.lead === S.me ? `<button class="tf-cta alt" data-a="editcamp:${c.id}">${parent ? 'Edit your fundraiser' : 'Edit campaign'}</button>` : ''}
  ${parent && c.lead === S.me && st !== 'pend' ? `<p class="tf-note">You’re leading this one. Families’ money still goes through the coach.</p>` : ''}`;
}

function sheetFam(pid){
  const p = P(pid); if (!p) return '<h2>Family removed</h2>';
  const coach = S.view === 'coach', fee = famFee(pid), goal = famGoal(pid), d = duesState(pid);
  const dues = paid(pid), raised = famRaised(pid), lf = left(pid);
  const byCamp = S.camps.concat([NOCAMP]).map(c => ({c, a: famIn(c.id, pid)})).filter(x => x.a > 0).sort((a, b) => b.a - a.a);
  return `<h2>${esc(fam(pid))}</h2><p class="tf-mu tf-sm" style="margin:0">${esc(p.kids.join(', '))}</p>

  <div class="tf-card tf-left"><div><div class="tf-kick">Dues left to pay</div><div class="tf-big" style="font-size:34px">${lf ? fmt(lf) : 'Paid in full'}</div>
    <small class="tf-mu">${famDue(pid) && lf ? `Due ${day(famDue(pid))} · ${daysTo(famDue(pid))} days` : lf && dueTBD() ? 'Due date: set by their schedule' : ''}</small></div>${duesPill(d)}</div>

  <div class="tf-twocard">
    <div class="tf-card"><div class="tf-kick">Dues</div><div class="tf-num"><b>${fmt(dues)}</b> <span>of ${fmt(fee)}</span></div>
      <div class="tf-bar" style="margin:8px 0"><i class="a" style="width:${pct(dues, fee)}%"></i></div><small class="tf-mu">${nextLine(d)}</small></div>
    <div class="tf-card"><div class="tf-kick" style="color:color-mix(in srgb,var(--tp) 70%,#fff)">Fundraising</div><div class="tf-num"><b>${fmt(raised)}</b> <span>${goal ? 'of ' + fmt(goal) : 'raised'}</span></div>
      <div class="tf-bar" style="margin:8px 0"><i class="b" style="width:${goal ? pct(raised, goal) : 0}%"></i></div><small class="tf-mu">${goal ? (raised >= goal ? 'Goal reached' : fmt(goal - raised) + ' to go') : 'No goal set'}</small></div>
  </div>
  ${byCamp.length ? `<div class="tf-card" style="padding:4px 14px"><div class="tf-hist">${byCamp.map(x => `<div class="r"><span><b>${KI(x.c.kind, 15)} ${esc(x.c.name)}</b><small>${S.entries.filter(e => (e.c || '') === x.c.id && e.p === pid).length} payment${S.entries.filter(e => (e.c || '') === x.c.id && e.p === pid).length === 1 ? '' : 's'}</small></span><b>${fmt(x.a)}</b></div>`).join('')}</div></div>` : ''}

  <button class="tf-cta sm alt" data-a="stmt:${pid}">${ic('doc', 16)} Statement</button>
  <label class="tf-lbl">Players <span style="text-transform:none;letter-spacing:0;font-weight:500">· up to 3</span></label>
  ${p.kids.map((k, i) => `<div class="tf-kid"><span class="tf-av">${esc(k.split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase())}</span>
    <span class="tx"><b>${esc(k)}</b><small>Dues ${fmt(kidFee(p, i))}${isOwn(p, i, 'fee') ? ' · own amount' : ''} · Fundraising goal ${kidGoal(p, i) ? fmt(kidGoal(p, i)) : 'none'}${isOwn(p, i, 'fg') ? ' · own goal' : ''}</small></span>
    ${coach ? `<button class="tf-cta sm alt" style="width:auto;padding:0 14px" data-a="kid:${i}">Edit</button>` : ''}</div>`).join('')}
  ${coach && p.kids.length < 3 ? `<button class="tf-cta sm alt" data-a="kid:new">＋ Add a player</button>` : ''}

  <label class="tf-lbl">Payment schedule</label><div class="tf-row" style="padding:10px 12px"><span class="tx"><b>${esc(planLabel(pid))}</b><small>${nextLine(d)}</small></span>${duesPill(d)}</div>
  ${coach ? `${pick('cpick', STYPES.map(([k, n]) => [k, n]), p.sched ? p.sched.type : undefined, {label: 'Payment schedule', ph: 'Set a schedule', style: 'margin:-2px 0 8px'})}` : ''}
  ${coach ? `<button class="tf-cta sm alt" data-a="remind:${pid}">Copy reminder</button>` : ''}
  <label class="tf-lbl">Dues payments <span style="text-transform:none;letter-spacing:0;font-weight:500">· ${fmt(dues)}</span></label>${duesRows(S.duesLog.filter(x => x.f === pid), coach)}
  <label class="tf-lbl">Fundraising <span style="text-transform:none;letter-spacing:0;font-weight:500">· ${fmt(raised)}</span></label>${entryRows(S.entries.filter(e => e.p === pid), coach)}
  <button class="tf-cta" data-a="logfam:${pid}">＋ Record money for ${esc(famShort(p))}</button>
  ${coach ? `<label class="tf-lbl">Venmo names</label><p class="tf-note" style="margin:0 2px 8px">Payments from these names go to this family when you import from Venmo.</p>
  <div class="tf-chips">${(p.payers || []).map((n, i) => `<button data-a="delpayer:${i}" title="Remove">${esc(n)} ✕</button>`).join('')}</div>
  <div class="tf-addrow" style="margin-top:8px"><input class="tf-in" placeholder="Parent’s Venmo name" data-f="payer"><button class="tf-cta sm alt" style="width:auto;padding:0 16px" data-a="addpayer">Add</button></div>
  <button class="tf-link" data-a="delfam">Remove this family</button>` : ''}`;
}
/* edit one player: name, dues amount, fundraising goal (blank = team default) */
function sheetKid(){
  if (!F.fid || !P(F.fid)) return '';
  const p = P(F.fid), i = F.i, isNew = i === 'new';
  return `<h2>${isNew ? 'Add a player' : 'Edit ' + esc(first(p.kids[i]))}</h2><p class="tf-mu tf-sm" style="margin:0">${esc(fam(F.fid))}. Leave an amount blank to use the team default.</p>
  <label class="tf-lbl">Name</label><input class="tf-in" placeholder="First and last name" value="${esc(F.name || '')}" data-f="name">
  <div class="tf-two"><div><label class="tf-lbl">Dues</label><input class="tf-in" inputmode="numeric" placeholder="Team: ${fmt(+S.trip.fee || 0)}" value="${F.fee ?? ''}" data-f="fee"></div>
  <div><label class="tf-lbl">Fundraising goal</label><input class="tf-in" inputmode="numeric" placeholder="${S.trip.fgoal ? 'Team: ' + fmt(S.trip.fgoal) : 'None'}" value="${F.fg ?? ''}" data-f="fg"></div></div>
  <p class="tf-note">Use a different dues amount for a sibling discount, a scholarship or a player who joined late.</p>
  <button class="tf-cta" data-a="savekid">${isNew ? 'Add player' : 'Save'}</button>
  ${!isNew && p.kids.length > 1 ? `<button class="tf-link" data-a="delkid:${i}">Remove ${esc(first(p.kids[i]))} from this family</button>` : ''}`;
}
function sheetAddFam(){
  return `<h2>Add a family</h2><p class="tf-mu tf-sm" style="margin:0">Up to 3 players. Their dues are added together. You can change any player’s dues or fundraising goal after.</p>
  ${[0, 1, 2].map(i => `<label class="tf-lbl">Player ${i + 1}${i ? ' (optional)' : ''}</label><input class="tf-in" placeholder="First and last name" value="${esc(F['k' + i] || '')}" data-f="k${i}">`).join('')}
  <label class="tf-lbl">Parent’s Venmo name (optional)</label><input class="tf-in" placeholder="So Venmo payments match" value="${esc(F.payer || '')}" data-f="payer">
  <button class="tf-cta" data-a="savefam">Add family</button>`;
}
/* ---------- Venmo import (same file reading as assets/nov30.js, plus a campaign per payment) ---------- */
function csvRows(t){
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++){ const c = t[i];
    if (q){ if (c === '"'){ if (t[i + 1] === '"'){ f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ','){ row.push(f); f = ''; }
    else if (c === '\n' || c === '\r'){ if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c; }
  if (f || row.length){ row.push(f); rows.push(row); }
  return rows;
}
function parseVenmo(text){
  const rows = csvRows(text); let hi = -1;
  for (let i = 0; i < rows.length; i++){ const low = rows[i].map(x => x.trim().toLowerCase()); if (low.includes('from') && low.some(x => /^amount/.test(x))){ hi = i; break; } }
  if (hi < 0) return null;
  const H = rows[hi].map(x => x.trim().toLowerCase()), col = re => H.findIndex(h => re.test(h));
  const cId = col(/^id$/), cDt = col(/^date/), cTy = col(/^type$/), cSt = col(/^status$/), cNo = col(/^note$/), cFr = col(/^from$/);
  let cAm = col(/^amount \(total\)$/); if (cAm < 0) cAm = col(/^amount/);
  const out = [];
  rows.slice(hi + 1).forEach(r => {
    if (!r || r.length < H.length - 2) return;
    const raw = String(r[cAm] || '').replace(/[$,\s]/g, ''); if (!/^\+/.test(raw)) return;          // money coming in only
    const n = Math.round(parseFloat(raw.slice(1)) * 100) / 100; if (!(n > 0)) return;
    const st = cSt >= 0 ? String(r[cSt] || '') : 'Complete'; if (st && !/complete|issued/i.test(st)) return;
    const ty = cTy >= 0 ? String(r[cTy] || '') : ''; if (/transfer|standard|instant/i.test(ty) && !/payment|charge/i.test(ty)) return;
    let d = String(r[cDt] || '').slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)){ const dt = new Date(r[cDt]); d = isNaN(dt) ? TODAY : dt.toISOString().slice(0, 10); }
    const from = String(r[cFr] || '').trim(), note = String(r[cNo] || '').trim();
    out.push({id: String(r[cId] || (from + '|' + d + '|' + n)).replace(/^"+|"+$/g, ''), d, from, note, amt: n});
  });
  return out;
}
const normN = x => String(x || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
function guessFam(from, note){
  const k = normN(from), nn = ' ' + normN(note) + ' ';
  let m = S.players.find(p => (p.payers || []).some(x => normN(x) === k)); if (m) return m.id;
  const byKid = S.players.filter(p => p.kids.some(c => nn.includes(' ' + normN(first(c)) + ' ') && first(c).length > 2)); if (byKid.length === 1) return byKid[0].id;
  const last = k.split(' ').pop(), byLast = S.players.filter(p => p.kids.some(c => normN(c).split(' ').pop() === last && last.length > 2)); if (byLast.length === 1) return byLast[0].id;
  return '';
}
function guessKind(note){ return /fund|raffle|donat|sponsor|candy|can drive|cans|bottle|car ?wash|bake|card sale|calendar|golf/i.test(note || '') ? 'fund' : 'dues'; }
function guessCamp(note){
  const n = String(note || '').toLowerCase(), open = S.camps.filter(c => !['pend', 'soon'].includes(status(c)));
  const byName = open.find(c => c.name.length > 3 && n.includes(c.name.toLowerCase())); if (byName) return byName.id;
  const K = [['drive', /can|bottle/], ['raffle', /raffle|ticket/], ['sponsor', /sponsor/], ['sale', /sale|bake|candy|card/], ['event', /wash|night|golf|event/]];
  for (const [kind, re] of K) if (re.test(n)){ const c = open.find(x => x.kind === kind); if (c) return c.id; }
  return '';   // nothing in the note points to a campaign: general fundraising
}
function sheetVenmo(){
  if (!F.rows) return `<h2>Import from Venmo</h2>
    <p class="tf-mu tf-sm" style="margin:0">On venmo.com go to <b>Statements</b>, pick the months, and tap <b>Download CSV</b>. Then choose that file here. Only money coming in is read, and payments you already imported are skipped.</p>
    <label class="tf-cta" style="margin-top:16px;cursor:pointer">${ic('plus')} Choose the Venmo file<input type="file" accept=".csv,text/csv" data-in="vfile" hidden></label>
    ${F.err ? `<p class="tf-warn">${esc(F.err)}</p>` : ''}`;
  const R = F.rows, keep = R.filter(r => r.k !== 'skip');
  const opts = (sel) => `<option value="">Pick a family…</option>${S.players.map(p => `<option value="${p.id}" ${sel === p.id ? 'selected' : ''}>${esc(fam(p.id))}</option>`).join('')}`;
  return `<h2>Check each payment</h2><p class="tf-mu tf-sm" style="margin:0">${R.length} new payment${R.length === 1 ? '' : 's'} coming in${F.skipped ? ` · ${F.skipped} already imported` : ''}. Pick the family, dues or fundraising, and a campaign if it’s for one.</p>
  ${R.map((r, i) => `<div class="tf-card tf-vrow ${r.k === 'skip' ? 'off' : ''}">
    <div style="display:flex;justify-content:space-between;gap:10px"><span><b>${esc(r.from)}</b><br><small class="tf-mu">${day(r.d)}${r.note ? ' · “' + esc(r.note) + '”' : ''}</small></span><b style="font-size:17px">${fmt(r.amt)}</b></div>
    <select class="tf-in" style="margin-top:10px;padding:9px" data-in="vf:${i}" aria-label="Family for ${esc(r.from)}">${opts(r.f)}</select>
    <div class="tf-seg" style="margin-top:8px"><button class="${r.k === 'dues' ? 'on' : ''}" data-a="vk:${i}:dues">Dues</button><button class="${r.k === 'fund' ? 'on' : ''}" data-a="vk:${i}:fund">Fundraising</button><button class="${r.k === 'skip' ? 'on' : ''}" data-a="vk:${i}:skip">Not team money</button></div>
    ${r.k === 'fund' ? `<select class="tf-in" style="margin-top:8px;padding:9px" data-in="vc:${i}" aria-label="Campaign"><option value="" ${r.c ? '' : 'selected'}>No campaign</option>${S.camps.filter(c => status(c) !== 'pend').map(c => `<option value="${c.id}" ${r.c === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : ''}
  </div>`).join('')}
  <button class="tf-cta" data-a="vsave">Add ${keep.length} payment${keep.length === 1 ? '' : 's'}</button>`;
}
async function readVenmo(file){
  try {
    const rows = parseVenmo(await file.text());
    if (!rows) { F.err = 'That doesn’t look like a Venmo statement. Download the CSV from venmo.com → Statements.'; drawSheet(); return; }
    const near = (a, b) => Math.abs(new Date(a + 'T12:00') - new Date(b + 'T12:00')) <= 864e5;   // Venmo dates can be a day off
    const isDup = r => { const rows = S.duesLog.concat(S.entries.map(e => ({f: e.p, amt: e.amt, d: e.d, note: e.note})));
      const sameFam = rows.some(x => x.f === guessFam(r.from, r.note) && Math.abs(x.amt - r.amt) < .005 && x.d === r.d);
      const samePayer = normN(r.from) && rows.some(x => near(x.d, r.d) && normN(x.note || '').includes(normN(r.from)) && (Math.abs(x.amt - r.amt) < .005 || /\(split\)/.test(x.note || '')));
      return sameFam || samePayer; };
    const fresh = rows.filter(r => !S.seenV[r.id] && !isDup(r));
    F.skipped = rows.length - fresh.length;
    F.rows = fresh.map(r => { const f = guessFam(r.from, r.note), k = f ? guessKind(r.note) : 'skip'; return Object.assign(r, {f, k, c: guessCamp(r.note)}); });
    if (!F.rows.length){ F.rows = null; F.err = `Nothing new in that file${F.skipped ? ` (${F.skipped} payments were already imported)` : ''}.`; }
    drawSheet();
  } catch (e) { F.err = 'Couldn’t read that file.'; drawSheet(); }
}

function sheetGoal(){
  const tbd = !!F.tbd;
  return `<h2>Team settings</h2><p class="tf-mu tf-sm" style="margin:0">The defaults for every family. You can still change any one player’s dues or fundraising goal from their family.</p>
  <div class="tf-card tf-set"><div class="tf-kick">Team</div>
    <label class="tf-lbl">Team name</label><input class="tf-in" value="${esc(F.teamName || '')}" placeholder="Your team" data-f="teamName">
    <label class="tf-lbl">What you’re raising money for</label><input class="tf-in" value="${esc(F.name || '')}" placeholder="2027 season, summer tournament trip, new uniforms…" data-f="name">
    <label class="tf-lbl">How families pay</label><textarea class="tf-in" rows="2" placeholder="Venmo @… with your player’s name in the note" data-f="payHow">${esc(F.payHow || '')}</textarea></div>
  <div class="tf-card tf-set"><div class="tf-kick">Dues</div>
    <label class="tf-lbl">Dues per player</label><input class="tf-in" inputmode="numeric" value="${F.fee || ''}" placeholder="3000" data-f="fee">
    <label class="tf-lbl">Balance due</label>
    <div class="tf-seg"><button class="${tbd ? '' : 'on'}" data-a="sdue:date">Set a date</button><button class="${tbd ? 'on' : ''}" data-a="sdue:tbd">TBD</button></div>
    ${tbd ? `<p class="tf-note">Each family’s balance is due when their own payment schedule ends. They pick the schedule and the date they’ll have it paid off by.</p>` : `<input class="tf-in" type="date" value="${F.due || ''}" data-f="due" style="margin-top:8px">`}
    <p class="tf-note">Families always pick their own payment schedule: monthly, every 2 weeks, weekly or custom.</p></div>
  <div class="tf-card tf-set"><div class="tf-kick">Fundraising</div>
    <div class="tf-two"><div><label class="tf-lbl">Team goal (total)</label><input class="tf-in" inputmode="numeric" value="${F.tgoal || ''}" placeholder="Optional, e.g. 10000" data-f="tgoal"></div><div><label class="tf-lbl">Goal per player</label><input class="tf-in" inputmode="numeric" value="${F.fgoal || ''}" placeholder="Optional, e.g. 500" data-f="fgoal"></div></div>
    <p class="tf-note">Fundraising is separate from dues. It never lowers what a family owes.</p></div>
  <button class="tf-cta" data-a="savegoal">Save team settings</button>`;
}
/* a summary of the team defaults; tap to change */
function defaultsCard(which){
  const due = dueTBD() ? 'TBD (by schedule)' : S.trip.due ? day(S.trip.due) : '—';
  const dues = `<div class="tf-defh">Dues</div><div class="tf-defg"><span>Dues per player</span><b>${S.trip.fee ? fmt(S.trip.fee) : '—'}</b><span>Balance due</span><b>${due}</b></div>`;
  const fund = `<div class="tf-defh">Fundraising</div><div class="tf-defg"><span>Team goal</span><b>${S.trip.tgoal ? fmt(S.trip.tgoal) : 'None'}</b><span>Goal per player</span><b>${S.trip.fgoal ? fmt(S.trip.fgoal) : 'None'}</b></div>`;
  return `<button class="tf-card tf-defs" data-a="goal"><div style="display:flex;justify-content:space-between;align-items:center"><div class="tf-kick">Team defaults</div><span class="tf-edit">Change</span></div>
    ${which === 'fund' ? fund : which === 'dues' ? dues : dues + fund}</button>`;
}
function sheetNewCamp(){
  const c = F, parent = S.view === 'parent';
  return `<h2>${parent ? (c.id ? 'Edit your fundraiser' : 'Lead a fundraiser') : c.id ? 'Edit campaign' : 'New campaign'}</h2>
  ${parent ? `<p class="tf-mu tf-sm" style="margin:0">${c.id && c.ok !== false ? 'Changes show for every family right away.' : 'Tell everyone what it is and how to help. The coach gets it first and approves it before families see it.'}</p>` : c.ok === false ? `<p class="tf-mu tf-sm" style="margin:0">Idea from ${esc(fam(c.lead))}. Edit anything, then approve it from Home.</p>` : ''}
  <label class="tf-lbl">Type</label>
  ${pick('fk', Object.entries(KINDS).map(([k, v]) => [k, v[1]]), c.kind, {label: 'Kind of fundraiser'})}
  <label class="tf-lbl">Name</label><input class="tf-in" placeholder="Spring car wash at Hometown Tire" value="${esc(c.name || '')}" data-f="name">
  <div class="tf-two"><div><label class="tf-lbl">Goal</label><input class="tf-in" inputmode="numeric" placeholder="Optional" value="${c.goal || ''}" data-f="goal"></div>
  <div>${parent ? `<label class="tf-lbl">Led by</label><div class="tf-in" style="color:var(--mu)">${esc(fam(S.me))}</div>` : `<label class="tf-lbl">Led by</label><select class="tf-in" data-f="lead"><option value="p0">Coach</option>${S.players.map(p => `<option value="${p.id}" ${c.lead === p.id ? 'selected' : ''}>${esc(fam(p.id))}</option>`).join('')}</select>`}</div></div>
  <div class="tf-two"><div><label class="tf-lbl">Starts</label><input class="tf-in" type="date" value="${c.start || TODAY}" data-f="start"></div><div><label class="tf-lbl">Ends</label><input class="tf-in" type="date" value="${c.end || ''}" data-f="end"></div></div>
  <label class="tf-lbl">How families help</label><textarea class="tf-in" rows="3" placeholder="What to do, where to drop off, how to pay" data-f="how">${esc(c.how || '')}</textarea>
  <label class="tf-lbl">Prize (optional)</label><input class="tf-in" placeholder="Top seller picks a signed card" value="${esc(c.prize || '')}" data-f="prize">
  <label class="tf-tog">Show families a leaderboard (places only, no amounts)<input type="checkbox" ${c.board ? 'checked' : ''} data-f="board"></label>
  <button class="tf-cta" data-a="savecamp">${parent ? (c.id ? 'Save changes' : 'Send to coach') : c.id ? 'Save changes' : 'Start campaign'}</button>`;
}

function sheetNewSpon(){
  return `<h2>Sponsor said yes</h2>
  <label class="tf-lbl">Business</label><input class="tf-in" list="bizlist" placeholder="Start typing a business" value="${esc(F.n || '')}" data-f="n"><datalist id="bizlist">${bizAll().map(x => `<option value="${esc(x.n)}">`).join('')}</datalist>
  <label class="tf-lbl">Level</label>
  ${pick('fl', LEVELS().map(([n, a]) => [n, n + (a ? ' · ' + fmt(a) : '')]), F.lv, {label: 'Sponsor level', ph: 'Pick a level', dd: true})}
  <label class="tf-lbl">Brought in by</label>
  ${pick('fp', S.players.map(p => [p.id, famShort(p)]).concat([['p0', 'Coach']]), F.p, {label: 'Brought in by', ph: 'Pick a family', dd: true})}
  <label class="tf-tog">They’ve paid already<input type="checkbox" ${F.paid ? 'checked' : ''} data-f="paid"></label>
  <button class="tf-cta" data-a="savespon">Add sponsor</button>`;
}

function sheetBiz(n){
  const x = bizAll().find(b => b.n === n) || {n}, r = bz(n), coach = S.view === 'coach', lock = locked(r);
  const tel = (x.p || '').replace(/[^0-9]/g, '');
  const maps = x.a ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(x.n + ', ' + x.a) : '';
  let host = ''; try { host = new URL(x.w).hostname.replace(/^www\./, ''); } catch (e) {}
  const mail = x.e ? `mailto:${esc(x.e)}?subject=${encodeURIComponent('Sponsoring ' + (S.teamName || 'our team'))}&body=${encodeURIComponent(`Hi,\n\nMy child plays for ${S.teamName}, and our team is raising money for the season. Would you consider sponsoring the team? Levels start at $100, and sponsors get their name or logo on our banner, TV rotation and Instagram.\n\nHere's our sponsor page: ${pubUrl()}\n\nThank you!`)}` : '';
  const row = (k, v) => v ? `<div class="tf-kv"><b>${k}</b><span>${v}</span></div>` : '';
  const soc = [x.fb && `<a href="${esc(x.fb)}" target="_blank" rel="noopener">Facebook</a>`, x.ig && `<a href="${esc(x.ig)}" target="_blank" rel="noopener">Instagram</a>`, x.ct && `<a href="${esc(x.ct)}" target="_blank" rel="noopener">Contact form</a>`, x.g && `<a href="${esc(x.g)}" target="_blank" rel="noopener">Giving page</a>`].filter(Boolean).join(' · ');
  const stTxt = r.st === 'won' ? `Said yes · ${esc(r.lv)} · ${esc(fam(r.p))}${r.paid ? ' · paid' : ''}` : r.st === 'work' ? `Being asked by ${esc(fam(r.p))}` : r.st === 'no' ? `Not now · asked by ${esc(fam(r.p))}` : r.hid ? 'Removed by the coach' : 'Nobody is asking yet';
  return `<div class="tf-bizhd">${logo(x.n)}<div><h2>${esc(x.n)}</h2>
  <p class="tf-mu tf-sm" style="margin:0">${x.added ? esc(x.c && x.c !== 'Added by families' ? x.c + ' · ' : '') + 'Added by ' + esc(fam(x.addBy)) : `${esc(x.c)}${x.mi < 99 ? ` · ${x.mi.toFixed(1)} mi from ${esc(x.from || (S.near && S.near.short) || 'your field')}` : ''}`}</p></div></div>
  ${stepper(n, r, lock)}
  <p class="tf-note" style="margin-top:8px">${stTxt}</p>
  ${x.why ? `<p style="margin:12px 0 0">${esc(x.why)}</p>` : ''}
  ${x.note ? `<p class="tf-warn">${esc(x.note)}</p>` : ''}
  ${x.added && !x.a && !x.p && !x.e && !x.w ? '' : `<div class="tf-actrow">${tel ? `<a class="tf-cta sm alt" href="tel:${tel}">${ic('phone', 16)} Call</a>` : ''}${mail ? `<a class="tf-cta sm alt" href="${mail}">${ic('mail', 16)} Email</a>` : ''}${maps ? `<a class="tf-cta sm alt" href="${maps}" target="_blank" rel="noopener">${ic('pin', 16)} Directions</a>` : ''}</div>
  <div class="tf-card" style="padding:4px 14px;margin-top:10px">${row('Address', x.a && `<a href="${maps}" target="_blank" rel="noopener">${esc(x.a)}</a>`)}${row('Hours', esc(x.h || 'Not posted. Call or check their website.'))}${row('Phone', x.p && `<a href="tel:${tel}">${esc(x.p)}</a>`)}${row('Email', x.e && `<a href="mailto:${esc(x.e)}">${esc(x.e)}</a>`)}${row('Website', x.w && `<a href="${esc(x.w)}" target="_blank" rel="noopener">${esc(host)}</a>`)}${row('Online', soc)}</div>`}
  <button class="tf-cta sm" style="margin-top:10px" data-a="share">${ic('share', 16)} Send them our sponsor page</button>
  ${r.hid ? (coach ? `<button class="tf-cta" data-a="bset:show">Put back on the list</button>` : '')
   : lock ? `<p class="tf-lock">${ic('lock', 16)} ${esc(fam(r.p))} has this one. Only they or the coach can change it.</p>`
   : `<button class="tf-cta" style="margin-top:14px" data-a="prog:${esc(n)}">Update progress</button>`}
  ${coach && !r.hid && !x.added ? `<button class="tf-link" data-a="bset:hide">Remove from the list (coach)</button>` : ''}
  ${x.added && (coach || x.addBy === meId()) ? `<button class="tf-link" data-a="bset:drop">Delete this business</button>` : ''}
`;
}
function sheetProg(n){
  const r = bz(n), cur = phaseOf(r), coach = S.view === 'coach', lock = locked(r);
  if (lock) return `<h2>${esc(n)}</h2><p class="tf-lock">${ic('lock', 16)} ${esc(fam(r.p))} has this one. Only they or the coach can change it.</p>`;
  const order = ['ask', 'work', 'yes', 'paid', 'no'];
  return `<div class="tf-bizhd">${logo(n)}<div><h2>Update progress</h2><p class="tf-mu tf-sm" style="margin:0">${esc(n)}</p></div></div>
  <div class="tf-phlist">${order.map((k, i) => { const P0 = PH[k], on = cur === k, off = k === 'paid' && !coach;
    return `<button class="tf-phopt ${on ? 'on' : ''}" style="--pc:${P0.c}" ${off ? 'disabled' : `data-a="setph:${k}"`}>
      <span class="ring">${k === 'no' ? ic('x', 16) : `<b>${i + 1}</b>`}</span>
      <span class="tx"><b>${P0.l}</b><small>${off ? 'The coach marks this when the money comes in.' : P0.d}</small></span>${on ? `<span class="now">Now</span>` : ''}</button>
      ${k === 'yes' && (F.pickLv || (on && F.lvOpen)) ? `<div class="tf-lvpick"><b>Which level did they choose?</b>${pick('blv', LEVELS().map(([l, a]) => [l, l + (a ? ' · ' + fmt(a) : '')]), r.lv, {label: 'Level they chose', ph: 'Pick a level', dd: true})}</div>` : ''}`; }).join('')}</div>
  ${coach && r.st ? `<label class="tf-lbl">Brought in by</label>${pick('bfam', S.players.map(p => [p.id, famShort(p)]).concat([['p0', 'Coach']]), r.p, {label: 'Brought in by', ph: 'Pick a family', dd: true})}` : ''}
  <button class="tf-cta alt" style="margin-top:16px" data-a="biz:${esc(n)}">Business details</button>`;
}

const ADD_TYPES = ['Food','Health','Auto','Finance','Sports & fitness','Home services','Retail','Print & photo','Employers','Other'];
function sheetAddBiz(){
  return `<h2>Add a business</h2><p class="tf-mu tf-sm" style="margin:0">Only the name is needed. The rest helps the family who asks them.</p>
  <label class="tf-lbl">Business name</label><input class="tf-in" placeholder="Business name" value="${esc(F.n || '')}" data-f="n" autofocus>
  <label class="tf-lbl">Kind</label>${pick('addc', ADD_TYPES.map(t => [t, t]), F.c, {label: 'Kind of business', ph: 'Pick a kind', dd: true})}
  <label class="tf-lbl">Address</label><input class="tf-in" placeholder="Street, town" value="${esc(F.a || '')}" data-f="a">
  <div class="tf-two"><div><label class="tf-lbl">Phone</label><input class="tf-in" inputmode="tel" placeholder="Optional" value="${esc(F.p || '')}" data-f="p"></div><div><label class="tf-lbl">Email</label><input class="tf-in" type="email" placeholder="Optional" value="${esc(F.e || '')}" data-f="e"></div></div>
  <label class="tf-lbl">Website</label><input class="tf-in" inputmode="url" placeholder="Optional" value="${esc(F.w || '')}" data-f="w">
  <label class="tf-lbl">Note for families</label><input class="tf-in" placeholder="Who to ask, a connection, best time to stop in…" value="${esc(F.why || '')}" data-f="why">
  <label class="tf-tog">I’m asking them<input type="checkbox" ${F.ask ? 'checked' : ''} data-f="ask"></label>
  <button class="tf-cta" data-a="saveaddbiz">Add business</button>`;
}

/* ---- Find businesses near you: searches the business list in the team database (dz_biz_near) ---- */
const FG = [['food', 'Restaurants & treats', 'Food'], ['health', 'Kid & sports health', 'Health'], ['sports', 'Sports & fitness', 'Sports & fitness'], ['auto', 'Auto', 'Auto'],
  ['home', 'Home services', 'Home services'], ['realty', 'Real estate', 'Real estate'], ['insure', 'Insurance', 'Insurance'], ['bank', 'Banks & credit unions', 'Finance'], ['fun', 'Family fun', 'Family fun']];
const fgName = g => (FG.find(x => x[0] === g) || [g, g, 'Other'])[1];
const fgType = g => (FG.find(x => x[0] === g) || [g, g, 'Other'])[2];
const FIND_KEY = 'bp-find-zip';
const onList = n => bizAll().some(x => x.n.toLowerCase() === String(n).toLowerCase() && !bz(x.n).hid);
function sheetFind(){
  if (!TFX.net) return `<h2>Find sponsors near you</h2><p class="tf-mu" style="margin:8px 0 0">This searches the team database, so it needs a real sign-in. Open Team Finance from the app while signed in as a coach.</p>`;
  const R = F.by ? F.by[F.fg] : null, N = F.cnt || {}, total = Object.values(N).reduce((a, b) => a + b, 0);
  const all = F.fg === 'all' ? total : (N[F.fg] || 0), L = (R || []).slice(0, F.show || 40);
  return `<h2>Find sponsors near you</h2><p class="tf-mu tf-sm" style="margin:0">Local businesses that often sponsor youth teams. Tap <b>Add</b> to put one on your team’s list.</p>
  <label class="tf-lbl" style="margin-top:12px" for="tf-where">Where</label>
  <div class="tf-whr"><input id="tf-where" class="tf-in" autocomplete="off" placeholder="Zip, city, address or place" value="${esc(F.where || '')}" data-f="where" role="combobox" aria-autocomplete="list" aria-controls="tf-sug" aria-expanded="${F.sug && F.sug.length ? 'true' : 'false'}">
    <div id="tf-sug" class="tf-sug" role="listbox">${sugHTML()}</div></div>
  <label class="tf-lbl">Search (optional)</label><input class="tf-in" placeholder="pizza, dentist…" value="${esc(F.q || '')}" data-f="q">
  <label class="tf-lbl">How far</label>${pick('fmi', [5, 10, 15, 25].map(m => [String(m), m + ' mi']), String(F.mi), {label: 'How far'})}
  <button class="tf-cta" style="margin-top:14px" data-a="fgo" ${F.busy ? 'disabled' : ''}>${F.busy ? 'Searching…' : `${ic('search')} Search`}</button>
  ${F.err ? `<div class="tf-empty" style="margin-top:12px">${esc(F.err)}</div>` : ''}
  ${F.by ? `${pick('ffg', [['all', 'All kinds · ' + num(total)]].concat(FG.filter(g => N[g[0]]).map(g => [g[0], g[1] + ' · ' + num(N[g[0]])])), F.fg, {label: 'Kind of business', dd: true, style: 'margin-top:14px'})}
    <p class="tf-mu tf-sm" style="margin:10px 2px">${num(all)} ${F.fg === 'all' ? '' : esc(fgName(F.fg).toLowerCase()) + ' '}${all === 1 ? 'business' : 'businesses'} within ${F.lastMi} mi of ${esc(F.lastWhere || F.lastZip)}, closest first${R && all > R.length ? `. Showing the closest ${num(R.length)}: ${F.fg === 'all' ? 'pick a kind above or search a name' : 'search a name or pick a smaller distance'} to see the rest.` : ''}</p>
    ${!R ? `<div class="tf-empty">Loading…</div>` : L.map(x => { const has = onList(x.name);
      return `<div class="tf-row tf-frow"><span class="tx"><b>${esc(x.name)}</b><small>${esc(x.kind || fgName(x.grp))} · ${esc(x.city || '')} · ${(+x.miles).toFixed(1)} mi</small>
        <small class="tf-fhas">${[x.phone ? 'Phone' : '', x.email ? 'Email' : '', x.web ? 'Website' : ''].filter(Boolean).join(' · ') || 'No contact info listed'}</small></span>
        <span class="tf-facts"><a class="tf-fmap" href="${esc(mapUrl(x))}" target="_blank" rel="noopener">Map</a>${has ? `<span class="tf-fon">${ic('check', 14)} On list</span>` : `<button class="tf-fadd" data-a="fadd:${esc(x.id)}">${ic('plus', 15)} Add</button>`}</span></div>`; }).join('') || `<div class="tf-empty">Nothing here. Try a bigger distance or another search.</div>`}
    ${R && R.length > L.length ? `<button class="tf-cta alt" style="margin-top:10px" data-a="fmore">Show more (${num(R.length - L.length)} left)</button>` : ''}
    <p class="tf-note">From Overture Maps, a free public map of businesses. Some listings are out of date, so check before you stop in.</p>` : ''}`;
}
const num = n => Number(n || 0).toLocaleString('en-US');
const findErr = e => { const m = String(e && e.message || '');
  return /unknown_zip/.test(m) ? 'We don’t have businesses for that zip yet. Michigan is loaded so far.' : /no_place/.test(m) ? 'Couldn’t find that place. Try a city, a full address, or a zip.' : /dz_biz_near_pt|dz_biz_count_pt|dz_biz_city/.test(m) ? 'Searching by city or address isn’t switched on yet. Use a zip for now.' : /bad_place/.test(m) ? 'Couldn’t find that place. Try another one.' : /coaches_only|signed_out/.test(m) ? 'Only a signed-in coach can search. Try signing in again.' : /dz_biz_count|schema cache|PGRST202/.test(m) ? 'The business finder isn’t finished setting up. Try again in a bit.' : 'Couldn’t reach the team database. Check your connection and try again.'; };
/* Where: a zip (as before), or any city, address or place, looked up like a maps search. Suggestions come from
   Photon (komoot's free OpenStreetMap search) as you type; Search without picking one uses the top match, then
   Nominatim, then the team database's own city list (dz_biz_city). Then dz_biz_near_pt / dz_biz_count_pt search around that spot. */
const WHERE_KEY = 'bp-find-where';
const MAPC = {lat: 42.6, lon: -83.6};   /* Michigan, so nearby places come first */
const placeLabel = p => { const x = p.properties || {};
  const line1 = x.housenumber && x.street ? x.housenumber + ' ' + x.street : x.name || x.street || '';
  return [line1, x.city && x.city !== line1 ? x.city : (x.county || ''), x.state === 'Michigan' ? 'MI' : x.state, x.postcode].filter(Boolean).join(', '); };
async function photon(q, n){
  const u = 'https://photon.komoot.io/api/?q=' + encodeURIComponent(q) + '&limit=' + (n || 6) + '&lang=en&lat=' + MAPC.lat + '&lon=' + MAPC.lon;
  const r = await fetch(u); if (!r.ok) throw new Error('lookup');
  const j = await r.json();
  return (j.features || []).filter(f => (f.properties || {}).countrycode === 'US' && f.geometry).map(f => ({label: placeLabel(f), lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0]})).filter(x => x.label);
}
async function nominatim(q){
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&q=' + encodeURIComponent(q)); if (!r.ok) throw new Error('lookup');
  const j = await r.json(); return j && j[0] ? {label: String(j[0].display_name || q).split(', ').slice(0, 3).join(', '), lat: +j[0].lat, lon: +j[0].lon} : null;
}
const isZip = w => /^\d{5}$/.test(String(w || '').trim());
function sugHTML(){ return (F.sug || []).map((x, i) => `<button type="button" role="option" class="tf-sugr" data-a="fpt:${i}">${ic('pin', 15)}<span>${esc(x.label)}</span></button>`).join(''); }
function drawSug(){ const b = document.getElementById('tf-sug'), i = document.getElementById('tf-where'); if (b) b.innerHTML = sugHTML(); if (i) i.setAttribute('aria-expanded', F.sug && F.sug.length ? 'true' : 'false'); }
let sugT = 0, sugN = 0;
function whereTyped(){
  F.pt = null; clearTimeout(sugT);
  const w = String(F.where || '').trim();
  if (w.length < 3 || isZip(w)) { F.sug = []; drawSug(); return; }
  const n = ++sugN;
  sugT = setTimeout(() => photon(w).then(L => { if (n === sugN) { F.sug = L.slice(0, 6); drawSug(); } }).catch(() => {}), 350);
}
const mapUrl = x => { const q = [x.name, x.addr, x.city, 'MI', x.zip].filter(Boolean).join(', ');
  return /iPhone|iPad|Macintosh/.test(navigator.userAgent) ? 'https://maps.apple.com/?q=' + encodeURIComponent(x.name) + '&address=' + encodeURIComponent([x.addr, x.city, 'MI', x.zip].filter(Boolean).join(', ')) : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q); };
async function findPlace(w){
  try { const L = await photon(w, 1); if (L[0]) return L[0]; } catch (e) {}
  try { const x = await nominatim(w); if (x) return x; } catch (e) {}
  const c = await tfRpc('dz_biz_city', {p_city: w}); if (c && c[0]) return {label: c[0].city + ', MI', lat: +c[0].lat, lon: +c[0].lon};
  throw new Error('no_place');
}
async function findGo(){
  const w = String(F.where || '').trim();
  if (!w) return toast('Type a zip, city or address');
  F.busy = true; F.err = ''; F.sug = []; drawSheet();
  const q = (F.q || '').trim() || null;
  try {
    let cnt, res, pt = null;
    if (isZip(w) && !F.pt) {
      [cnt, res] = await Promise.all([tfRpc('dz_biz_count', {p_zip: w, p_miles: F.mi, p_q: q}), tfRpc('dz_biz_near', {p_zip: w, p_miles: F.mi, p_groups: null, p_q: q, p_limit: 1000})]);
    } else {
      pt = F.pt || await findPlace(w);
      [cnt, res] = await Promise.all([tfRpc('dz_biz_count_pt', {p_lat: pt.lat, p_lon: pt.lon, p_miles: F.mi, p_q: q}), tfRpc('dz_biz_near_pt', {p_lat: pt.lat, p_lon: pt.lon, p_miles: F.mi, p_groups: null, p_q: q, p_limit: 1000})]);
      F.pt = pt; F.where = pt.label;
    }
    F.cnt = {}; (cnt || []).forEach(r => F.cnt[r.grp] = +r.n);
    F.by = {all: Array.isArray(res) ? res : []}; F.fg = 'all'; F.show = 40; F.lastMi = F.mi; F.lastQ = q;
    F.lastPt = pt; F.lastZip = pt ? '' : w; F.lastWhere = pt ? pt.label : w;
    try { localStorage.setItem(WHERE_KEY, JSON.stringify({w: F.where, pt: pt})); if (!pt) localStorage.setItem(FIND_KEY, w); } catch (e) {}
  } catch (e) { F.err = findErr(e); F.by = null; F.cnt = null; }
  F.busy = false; if (S.sheet && S.sheet.kind === 'find') drawSheet();
}
async function findGroup(g){
  F.fg = g; F.show = 40; drawSheet();
  if (!F.by || F.by[g]) return;
  try {
    const r = F.lastPt ? await tfRpc('dz_biz_near_pt', {p_lat: F.lastPt.lat, p_lon: F.lastPt.lon, p_miles: F.lastMi, p_groups: [g], p_q: F.lastQ, p_limit: 1000})
      : await tfRpc('dz_biz_near', {p_zip: F.lastZip, p_miles: F.lastMi, p_groups: [g], p_q: F.lastQ, p_limit: 1000});
    F.by[g] = Array.isArray(r) ? r : [];
  } catch (e) { F.err = findErr(e); F.by[g] = []; }
  if (S.sheet && S.sheet.kind === 'find') drawSheet();
}
function findAdd(id){
  const x = Object.values(F.by || {}).flat().find(r => r.id === id); if (!x) return;
  if (onList(x.name)) return toast('Already on your list');
  const w = String(x.web || '').trim(), a = [x.addr, x.city].filter(Boolean).join(', ');
  const known = bizAll().find(b => b.n.toLowerCase() === x.name.toLowerCase());
  if (!known) S.found = (S.found || []).concat([{n: x.name, c: fgType(x.grp), t: '', mi: +x.miles || 99, from: F.lastWhere || F.lastZip, a, p: x.phone || '', e: /@/.test(x.email || '') ? x.email : '', w: w ? (/^https?:\/\//i.test(w) ? w : 'https://' + w) : '', h: '', fb: '', ig: '', ct: '', g: '', note: '', why: x.kind ? x.kind.charAt(0).toUpperCase() + x.kind.slice(1) : '', src: 'overture:' + x.id}]);
  setBiz(known ? known.n : x.name, {hid: false});
  drawSheet(); render(); toast(x.name + ' added to To ask');
}

function sheetPage(){
  const pg = F;
  return `<h2>Edit sponsor page</h2><p class="tf-mu tf-sm" style="margin:0">Changes show on the public link right away.</p>
  <label class="tf-lbl">Title</label><input class="tf-in" value="${esc(pg.title)}" data-f="title">
  <label class="tf-lbl">Tag line</label><input class="tf-in" value="${esc(pg.tag)}" data-f="tag">
  <label class="tf-lbl">Intro</label><textarea class="tf-in" rows="4" data-f="intro">${esc(pg.intro)}</textarea>
  <label class="tf-lbl">Where the money goes</label><textarea class="tf-in" rows="2" data-f="where">${esc(pg.where)}</textarea>
  <label class="tf-lbl">Team email</label><input class="tf-in" type="email" value="${esc(pg.email)}" data-f="email">
  <label class="tf-tog">Show the sponsor total and goal<input type="checkbox" ${pg.showTotal ? 'checked' : ''} data-f="showTotal"></label>
  <label class="tf-tog">Show “Thank you to our sponsors”<input type="checkbox" ${pg.showWall ? 'checked' : ''} data-f="showWall"></label>
  <label class="tf-lbl">Levels</label>
  ${pg.levels.map((l, i) => `<div class="tf-card" style="padding:12px;margin-bottom:8px">
    <div class="tf-two"><input class="tf-in" value="${esc(l.n)}" data-lv="${i}:n" aria-label="Level name"><input class="tf-in" inputmode="numeric" placeholder="Custom" value="${l.a || ''}" data-lv="${i}:a" aria-label="Price"></div>
    <textarea class="tf-in" rows="${Math.max(2, l.perks.length)}" style="margin-top:8px" data-lv="${i}:perks" aria-label="Perks, one per line">${esc(l.perks.join('\n'))}</textarea>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px"><label class="tf-sm"><input type="radio" name="top" ${l.top ? 'checked' : ''} data-lv="${i}:top" style="accent-color:var(--ta)"> Featured</label><button class="tf-cta sm alt" style="width:auto;padding:0 12px" data-a="lvdel:${i}">Remove</button></div>
  </div>`).join('')}
  <button class="tf-cta sm alt" data-a="lvadd">＋ Add a level</button>
  <button class="tf-cta" data-a="savepage">Save page</button>`;
}

let resetArm = 0;
function confirmReset(){ if (Date.now() - resetArm < 4000) return true; resetArm = Date.now(); toast('Tap Reset again to undo all your changes'); return false; }
function openSheet(kind, arg){
  S.sheet = {kind, arg};
  for (const k in F) delete F[k];
  if (kind === 'log'){
    const live = S.camps.find(c => status(c) === 'live');
    Object.assign(F, {c: arg?.c || '', p: arg && 'p' in arg ? arg.p : undefined, m: 'Venmo', d: TODAY});
  }
  if (kind === 'newcamp') Object.assign(F, arg ? JSON.parse(JSON.stringify(C(arg))) : {kind: 'event', lead: S.view === 'parent' ? S.me : 'p0', board: S.view !== 'parent'});
  if (kind === 'newspon') Object.assign(F, {lv: 'Single', paid: true});
  if (kind === 'addbiz') F.ask = true;
  if (kind === 'find'){ let z = '', l = null; try { z = localStorage.getItem(FIND_KEY) || ''; l = JSON.parse(localStorage.getItem(WHERE_KEY) || 'null'); } catch (e) {}
    Object.assign(F, {where: (l && l.w) || z, pt: (l && l.pt) || null, mi: 10, fg: 'all', show: 40, sug: []}); }
  if (kind === 'goal') Object.assign(F, {teamName: S.teamName, payHow: S.payHow || ''}, S.trip, {tbd: !!S.trip.tbd});
  if (kind === 'log' && !F.k) F.k = 'fund';
  if (kind === 'page') Object.assign(F, JSON.parse(JSON.stringify(S.page)));
  drawSheet();
}
function drawSheet(){
  const s = S.sheet, el = $('#sheet');
  if (!s){ el.innerHTML = ''; return; }
  const body = s.kind === 'log' ? sheetLog() : s.kind === 'camp' ? sheetCamp(C(s.arg)) : s.kind === 'fam' ? sheetFam(s.arg) : s.kind === 'newcamp' ? sheetNewCamp() : s.kind === 'page' ? sheetPage() : s.kind === 'biz' ? sheetBiz(s.arg) : s.kind === 'prog' ? sheetProg(s.arg) : s.kind === 'addfam' ? sheetAddFam() : s.kind === 'goal' ? sheetGoal() : s.kind === 'plan' ? sheetPlan() : s.kind === 'kid' ? sheetKid() : s.kind === 'ledger' ? sheetLedger() : s.kind === 'hist' ? sheetHist() : s.kind === 'season' ? sheetSeason() : s.kind === 'stmt' ? sheetStmt(s.arg) :  s.kind === 'tx' ? sheetTx() : s.kind === 'pick' ? sheetPick() : s.kind === 'venmo' ? sheetVenmo() : s.kind === 'addbiz' ? sheetAddBiz() : s.kind === 'find' ? sheetFind() : sheetNewSpon();
  const old = el.querySelector('.tf-sheet'), keep = old?.scrollTop || 0;
  el.innerHTML = `<div class="tf-scrim${old ? ' still' : ''}" data-a="close"><div class="tf-sheet" role="dialog" aria-modal="true"><div class="tf-grab"></div><button class="tf-x" data-a="close" aria-label="Close">✕</button>${body}</div></div>`;
  el.querySelector('.tf-sheet').scrollTop = keep;
}
function closeSheet(){ S.sheet = null; drawSheet(); }

/* =====================================================================
   RENDER
   ===================================================================== */
function viewSeg(){
  return `<div class="tf-seg">${[['coach', 'Coach'], ['parent', 'Parent']].map(([k, n]) => `<button class="${S.view === k ? 'on' : ''}" data-a="view:${k}">${n}</button>`).join('')}</div>`;
}
function render(){
  if (TFX.wait){ $('#app').innerHTML = tfHead() + `<div class="tf-card tf-load" role="status">${TFX.wait === true ? 'Opening the team’s books…' : TFX.wait}</div>`; return; }
  if (S.view === 'parent' && !P(S.me)) S.me = (S.players[0] || {}).id || '';
  if (!TFX.hd){ TFX.hd = 1; const h = (location.hash || '').slice(1);   /* Dec 20: the management pages open a tab directly */
    if (['home', 'dues', 'camps', 'fams', 'spons'].includes(h)) S.tab = h;
    if (h === 'biz' || h === 'find'){ S.tab = 'spons'; S.stab = 'biz'; if (h === 'find' && S.view === 'coach') setTimeout(() => openSheet('find')); } }
  saveTeam();
  const coach = S.view === 'coach', pub = S.view === 'public';
  if (pub){   // the shared link: businesses see only the sponsor page
    $('#app').innerHTML = `<div style="height:18px"></div>${publicPage()}`;
    return;
  }
  if (!coach && !S.players.length){ $('#app').innerHTML = tfHead() + `<div class="tf-card"><b>Your family isn’t set up here yet</b><p class="tf-mu" style="margin:6px 0 0">Once your coach adds your player to Team Finance, your dues and fundraising show up here.</p></div>`; return; }
  const tabs = coach ? [['home', 'Fundraising', 'trend'], ['dues', 'Dues', 'wallet'], ['camps', 'Campaigns', 'flag'], ['fams', 'Families', 'users'], ['spons', 'Sponsors', 'hand']] : [['home', 'My family', 'home'], ['dues', 'Dues', 'wallet'], ['spons', 'Sponsors', 'hand']];
  if (!tabs.some(t => t[0] === S.tab)) S.tab = 'home';
  const body = coach ? ({home: coachHome, dues: coachDues, camps: coachCamps, fams: () => tfFamTop() + coachFams(), spons: () => sponTab(false)})[S.tab]() : ({home: parentHome, dues: parentDues, spons: () => sponTab(true)})[S.tab]();
  $('#app').innerHTML = tfHead(coach) + `
  ${!coach && S.players.length > 1 ? `<label class="tf-mepick">Family<select data-in="me" aria-label="Family">${S.players.map(p => `<option value="${p.id}" ${p.id === S.me ? 'selected' : ''}>${esc(fam(p.id))}</option>`).join('')}</select></label>` : ''}
  <nav class="tf-nav" aria-label="Sections">${tabs.map(([k, n, i]) => `<button class="${S.tab === k ? 'on' : ''}" data-a="tab:${k}" aria-current="${S.tab === k ? 'page' : 'false'}">${ic(i, 18)}<span>${n}</span>${k === 'home' && coach && (S.pending.length + pitches().length) ? `<em class="bdg">${S.pending.length + pitches().length}</em>` : ''}</button>`).join('')}</nav>
  ${body}`;
  bizList();
}

/* =====================================================================
   ACTIONS
   ===================================================================== */
let nid = 100;
// ids are a letter plus a number; start numbering above every id already saved, and repair any duplicates from before this fix
function fixIds(){
  const all = [].concat(S.duesLog, S.entries, S.spend || [], S.pending, S.camps, S.players, S.found || []);
  all.forEach(x => { const m = String(x && x.id || '').match(/(\d+)(?:-\d+)?$/); if (m) nid = Math.max(nid, +m[1] + 1); });
  const seen = new Set();
  [S.duesLog, S.entries, S.spend || []].forEach(L => L.forEach(x => { if (seen.has(x.id)) x.id = x.id.replace(/\d*$/, '') + nid++; seen.add(x.id); }));
}
fixIds();
/* every change to money is logged: when, who, what; the most recent one can be undone */
const moneySnap = () => JSON.stringify({d: S.duesLog, e: S.entries, o: S.spend || []});
function moneyDiff(before, after){
  const B = JSON.parse(before), A = JSON.parse(after), out = [];
  const lab = (t, x) => t === 'o' ? `${fmt(x.amt)} money out · ${x.to || ''}` : `${fmt(x.amt)} ${t === 'd' ? 'dues' : 'fundraising'} · ${fam(t === 'd' ? x.f : x.p)}`;
  ['d', 'e', 'o'].forEach(t => { const bm = new Map(B[t].map(x => [x.id, x])), am = new Map(A[t].map(x => [x.id, x]));
    am.forEach((x, id) => { if (!bm.has(id)) out.push('Added ' + lab(t, x)); else if (JSON.stringify(bm.get(id)) !== JSON.stringify(x)) out.push('Changed ' + (bm.get(id).amt !== x.amt ? fmt(bm.get(id).amt) + ' → ' : '') + lab(t, x)); });
    bm.forEach((x, id) => { if (!am.has(id)) out.push('Deleted ' + lab(t, x)); }); });
  return out;
}
const HLABEL = {save: 'Recorded money', txsave: '', txdel: 'Deleted a payment', delent: 'Deleted fundraising', deldues: 'Deleted a dues payment', ok: 'Confirmed a family’s report', vsave: 'Imported Venmo', paid: 'Marked a sponsor paid', bph: 'Updated a sponsor', delcamp: 'Deleted a campaign', delfam: 'Removed a family'};
function logChange(before, label){
  const after = moneySnap(); if (after === before) return;
  S.hist = S.hist || [];
  const items = moneyDiff(before, after), verbs = [...new Set(items.map(t => t.split(' ')[0]))];
  if (!label) label = verbs.length === 1 ? ({Added: 'Added', Changed: 'Edited', Deleted: 'Deleted'}[verbs[0]] + (items.length === 1 ? ' a payment' : ' ' + items.length + ' payments')) : 'Edited transactions';
  S.hist.unshift({id: 'h' + nid++, at: new Date().toISOString(), who: S.view === 'parent' ? fam(S.me) : 'Coach', what: label, items, before});
  S.hist.slice(15).forEach(h => delete h.before);   // keep undo data for the last 15 changes only
  S.hist = S.hist.slice(0, 60); saveTeam();
}
let actDepth = 0;
function act(a, el){
  const k0 = a.split(':')[0], before = actDepth ? null : moneySnap();
  const pb = !actDepth && TFX.net && TFX.role === 'parent' && !TFX.wait ? tfSnap() : null;   // a parent's changes go to the coach as requests
  actDepth++;
  try { act0(a, el); } finally { actDepth--; }
  if (pb !== null){ const ops = tfOps(pb, tfSnap()); if (ops.length) tfSend(ops); }
  if (before !== null && k0 !== 'undo') logChange(before, k0 in HLABEL ? HLABEL[k0] : 'Changed money');
}
function act0(a, el){
  const [k, v] = a.split(/:(.*)/s);
  switch (k){
    case 'tab': if (v === 'spons' && S.tab !== 'spons') S.stab = 'over'; S.tab = v; render(); scrollTo(0, 0); break;
    case 'close': if (!el || el.classList.contains('tf-scrim') || el.classList.contains('tf-x')) closeSheet(); break;
    case 'camp': openSheet('camp', v); break;
    case 'fam': openSheet('fam', v); break;
    case 'log': openSheet('log', v ? {c: v} : null); break;
    case 'logfam': openSheet('log', {p: v}); break;
    case 'report': openSheet('log', v ? {c: v} : null); break;
    case 'reportdues': openSheet('log'); F.k = 'dues'; drawSheet(); break;
    case 'newcamp': openSheet('newcamp'); break;
    case 'fk2': F.k = v; drawSheet(); break;
    case 'goal': openSheet('goal'); break;
    case 'pick': openSheet('pick'); F.fid = S.me; drawSheet(); break;
    case 'cpick': { const fid = S.sheet.arg; openSheet('pick'); F.fid = fid; F.type = v; drawSheet(); break; }
    case 'ptype': F.type = v; F.start = ''; drawSheet(); break;
    case 'sdue': F.tbd = v === 'tbd'; drawSheet(); break;
    case 'psave': { const fid = F.fid, p = P(fid), t = F.type || (p.sched && p.sched.type !== 'custom' && p.sched.type) || 'monthly', start = F.start || startFor(p, t);
      const end = dueTBD() ? (F.end != null ? F.end : (p.sched && p.sched.end) || '') : '';
      if (dueTBD() && (!end || end < start)) { toast('Pick a paid-off-by date after the first payment'); break; }
      p.sched = {type: t, start, base: toward(fid), by: S.view === 'coach' ? 'coach' : 'family', at: TODAY}; if (end) p.sched.end = end;
      closeSheet(); render(); if (S.view === 'coach') openSheet('fam', fid); toast(`${stypeName(t)} schedule saved`); break; }
    case 'pnone': { const fid = F.fid; delete P(fid).sched; closeSheet(); render(); if (S.view === 'coach') openSheet('fam', fid); toast(dueTBD() ? 'Schedule removed' : 'No schedule. The full balance is due ' + day(S.trip.due)); break; }
    case 'pcustom': { const fid = F.fid, p = P(fid), old = p.sched && p.sched.type === 'custom' ? p.sched.steps : null;
      openSheet('plan'); F.fid = fid; F.steps = old ? JSON.parse(JSON.stringify(old)) : [{id: 's' + nid++, name: 'First payment', amt: '', due: ''}, {id: 's' + nid++, name: 'Last payment', rest: true, due: S.trip.due || ''}]; drawSheet(); break; }
    case 'stadd': F.steps.push({id: 's' + nid++, name: '', amt: '', due: ''}); drawSheet(); break;
    case 'stdel': F.steps.splice(+v, 1); drawSheet(); break;
    case 'saveplan': {
      const steps = F.steps.map(x => ({id: x.id || 's' + nid++, name: (x.name || '').trim() || (x.rest ? 'Rest of the balance' : 'Payment'), amt: x.rest ? 0 : Math.max(0, Math.round((+x.amt || 0) * 100) / 100), rest: !!x.rest, due: x.due || ''}));
      if (steps.some(x => !x.due)) return toast('Give every payment a due date');
      if (steps.some(x => !x.rest && !x.amt)) return toast('Give every payment an amount, or check Rest of balance');
      if (steps.filter(x => x.rest).length > 1) return toast('Only one payment can be the rest of the balance');
      if (steps.some(x => S.trip.due && x.due > S.trip.due)) return toast('Every payment has to be on or before ' + day(S.trip.due));
      { const fid = F.fid, p = P(fid); p.sched = {type: 'custom', steps, by: S.view === 'coach' ? 'coach' : 'family', at: TODAY}; closeSheet(); render(); if (S.view === 'coach') openSheet('fam', fid); toast('Custom payments saved'); }
      break; }
    case 'logdues': openSheet('log', v ? {p: v} : null); F.k = 'dues'; drawSheet(); break;
    case 'remind': { const t = reminderText(v); try { navigator.clipboard.writeText(t).then(() => toast('Reminder copied. Paste it in a text or the team chat'), () => toast(t)); } catch (e) { toast(t); } break; }
    case 'hist': openSheet('hist'); break;
    case 'undo': { const h = (S.hist || []).find(x => !x.undone && x.before); if (!h) break;
      const cur = moneySnap(), b = JSON.parse(h.before); S.duesLog = b.d; S.entries = b.e; S.spend = b.o; h.undone = true;
      S.hist.unshift({id: 'h' + nid++, at: new Date().toISOString(), who: 'Coach', what: 'Undid: ' + h.what, items: moneyDiff(cur, moneySnap()), before: cur, isUndo: true});
      drawSheet(); render(); toast('Undone'); break; }
    case 'season': openSheet('season'); break;
    case 'stmt': openSheet('stmt', v || S.me); break;
    case 'print': printSheet(); break;
    case 'ledger': openSheet('ledger'); F.tk = ['dues', 'out'].includes(v) ? v : 'fund'; drawSheet(); break;
    case 'tk': F.tk = v; delete F.ff; delete F.fc; drawSheet(); break;
    case 'etx': case 'txadd': {
      const back = {tk: F.tk || 'fund', ff: F.ff, fc: F.fc, q: F.q};
      const [tk, id] = k === 'txadd' ? [back.tk, ''] : v.split(':');
      const x = !id ? null : tk === 'dues' ? S.duesLog.find(y => y.id === id) : tk === 'out' ? (S.spend || []).find(y => y.id === id) : S.entries.find(y => y.id === id);
      S.sheet = {kind: 'tx'}; for (const z in F) delete F[z];
      Object.assign(F, {back, k: tk, id: x ? x.id : '', amt: x ? x.amt : '', f: x ? (tk === 'dues' ? x.f : x.p || '') : '', c: x ? x.c || '' : '', m: x ? x.m : 'Venmo', d: x ? x.d : TODAY, note: x ? x.note || '' : '', to: x ? x.to || '' : ''});
      drawSheet(); break; }
    case 'txk': F.k = v; if (v === 'dues') F.c = ''; drawSheet(); break;
    case 'txm': F.m = v; drawSheet(); break;
    case 'txson': F.s = [{f: F.f || '', a: ''}, {f: '', a: ''}]; evenSplit(F.s, cents(F.amt) / 100); drawSheet(); break;
    case 'txsoff': F.f = (F.s[0] && F.s[0].f) || ''; delete F.s; drawSheet(); break;
    case 'txsadd': F.s.push({f: '', a: ''}); drawSheet(); break;
    case 'txseven': evenSplit(F.s, cents(F.amt) / 100); drawSheet(); break;
    case 'txsdel': F.s.splice(+v, 1); if (F.s.length < 2){ F.f = (F.s[0] && F.s[0].f) || ''; delete F.s; } drawSheet(); break;
    case 'txback': { const b = F.back || {}; S.sheet = {kind: 'ledger'}; for (const z in F) delete F[z]; Object.assign(F, b); drawSheet(); break; }
    case 'txsave': {
      const amt = Math.round((+String(F.amt).replace(/[$,]/g, '') || 0) * 100) / 100;
      if (amt <= 0) return toast('Enter an amount');
      if (F.k === 'out'){
        if (!(F.to || '').trim()) return toast('Who was it paid to?');
        if (!F.d) return toast('Pick a date');
        S.spend = S.spend || []; let row = F.id && S.spend.find(y => y.id === F.id); const isOld = !!row;
        if (!row){ row = {id: 'o' + nid++}; S.spend.push(row); }
        Object.assign(row, {amt, d: F.d, m: F.m || 'Venmo', to: F.to.trim(), note: (F.note || '').trim()});
        const b = F.back || {}; S.sheet = {kind: 'ledger'}; for (const z in F) delete F[z]; Object.assign(F, b, {tk: 'out'});
        drawSheet(); render(); toast(isOld ? 'Updated' : 'Money out added'); break;
      }
      if (F.s && F.s.length > 1){
        if (splitSum(F.s) !== cents(amt)) return toast('The family shares have to add up to ' + fmt2(amt));
        if (F.k === 'dues' && F.s.some(x => !x.f)) return toast('Pick a family for every share');
      } else if (F.k === 'dues' && !F.f) return toast('Pick the family');
      if (!F.d) return toast('Pick a date');
      const was = F.id && (S.duesLog.find(y => y.id === F.id) ? 'dues' : 'fund');
      const old = was === 'dues' ? S.duesLog.find(y => y.id === F.id) : was === 'fund' ? S.entries.find(y => y.id === F.id) : null;
      if (old && was !== F.k){ if (was === 'dues') S.duesLog = S.duesLog.filter(y => y !== old); else S.entries = S.entries.filter(y => y !== old); }   // switched dues <-> fundraising
      const id = F.id || (F.k === 'dues' ? 'd' : 'e') + nid++, m = F.m || 'Venmo', note = (F.note || '').trim();
      if (F.s && F.s.length > 1){   // one row per family share; the first keeps this payment's id
        if (old){ S.duesLog = S.duesLog.filter(y => y !== old); S.entries = S.entries.filter(y => y !== old); }
        F.s.forEach((x, i) => { const row = {id: i ? id + '-' + nid++ : id, amt: cents(x.a) / 100, d: F.d, m, note: note ? note + ' (split)' : 'Split payment'};
          if (F.k === 'dues') S.duesLog.push(Object.assign(row, {f: x.f})); else S.entries.push(Object.assign(row, {c: F.c || '', p: x.f || null})); });
        const b = F.back || {}; S.sheet = {kind: 'ledger'}; for (const z in F) delete F[z]; Object.assign(F, b, {tk: b.tk || 'fund'});
        drawSheet(); render(); toast('Payment split between families'); break;
      }
      if (F.k === 'dues'){ const row = old && was === 'dues' ? old : (S.duesLog.push({id}), S.duesLog[S.duesLog.length - 1]); Object.assign(row, {id, f: F.f, amt, d: F.d, m, note}); }
      else { const row = old && was === 'fund' ? old : (S.entries.push({id}), S.entries[S.entries.length - 1]); Object.assign(row, {id, c: F.c || '', p: F.f || null, amt, d: F.d, m, note}); delete row.chk; }
      const b = F.back || {}; S.sheet = {kind: 'ledger'}; for (const z in F) delete F[z]; Object.assign(F, b, {tk: b.tk || 'fund'});
      drawSheet(); render(); toast(old ? 'Payment updated' : 'Payment added'); break; }
    case 'txdel': {
      if (!F.sure){ F.sure = true; drawSheet(); break; }   // tap twice: no browser pop-up
      S.duesLog = S.duesLog.filter(y => y.id !== F.id); S.entries = S.entries.filter(y => y.id !== F.id); S.spend = (S.spend || []).filter(y => y.id !== F.id);
      const b = F.back || {}; S.sheet = {kind: 'ledger'}; for (const z in F) delete F[z]; Object.assign(F, b);
      drawSheet(); render(); toast('Payment deleted'); break; }
    case 'copyledger': { const k = F.tk || 'dues', L = txList(k).slice().reverse();
      if (k === 'out'){ const t = [['Date', 'Paid to', 'Amount', 'How', 'For']].concat(L.map(x => [x.d, x.to, x.amt.toFixed(2), x.m, x.note])).map(r => r.map(c => String(c).replace(/[\t\n]/g, ' ')).join('\t')).join('\n');
        try { navigator.clipboard.writeText(t).then(() => toast('Copied. Paste into cell A1 of a Google Sheet'), () => toast('Copy was blocked')); } catch (e) { toast('Copy was blocked'); } break; }
      const rows = [['Date', 'Type', 'Family', 'Players', k === 'fund' ? 'Campaign' : '', 'Amount', 'How', 'Note'].filter((x, i) => k === 'fund' || i !== 4)].concat(L.map(x => [x.d, k === 'dues' ? 'Dues' : 'Fundraising', fam(x.f), kidsOf(x.f)].concat(k === 'fund' ? [C(x.c).name] : []).concat([x.amt.toFixed(2), x.m, x.note])));
      const t = rows.map(r => r.map(c => String(c).replace(/[\t\n]/g, ' ')).join('\t')).join('\n');
      try { navigator.clipboard.writeText(t).then(() => toast('Copied. Paste into cell A1 of a Google Sheet'), () => toast('Copy was blocked')); } catch (e) { toast('Copy was blocked'); } break; }
    case 'venmo': openSheet('venmo'); break;
    case 'vk': { const [i, k] = v.split(':'); F.rows[+i].k = k; drawSheet(); break; }
    case 'vsave': {
      const keep = F.rows.filter(r => r.k !== 'skip');
      if (keep.some(r => !r.f)) return toast('Pick a family for each payment, or mark it Not team money');
      let nd = 0, nf = 0;
      F.rows.forEach(r => {
        S.seenV[r.id] = 1; if (r.k === 'skip') return;
        const p = P(r.f); p.payers = p.payers || []; if (!p.payers.some(x => normN(x) === normN(r.from))) p.payers.push(r.from);   // remember who pays for this family
        const note = 'From ' + r.from + (r.note ? ' · ' + r.note : '');
        if (r.k === 'dues'){ S.duesLog.push({id: 'v' + nid++, f: r.f, amt: r.amt, d: r.d, m: 'Venmo', note}); nd++; }
        else { S.entries.push({id: 'v' + nid++, c: r.c, p: r.f, amt: r.amt, d: r.d, m: 'Venmo', note}); nf++; }
      });
      closeSheet(); render(); toast(`Added ${nd} dues and ${nf} fundraising payments`); break;
    }
    case 'savegoal': if (F.tbd && !S.trip.tbd && S.trip.due) S.players.forEach(p => { if (p.sched && p.sched.type && p.sched.type !== 'custom' && !p.sched.end) p.sched.end = S.trip.due; });   // keep their pay-off date
      S.teamName = (F.teamName || '').trim() || S.teamName; S.trip = {name: (F.name || '').trim(), fee: Math.max(0, Math.round(+F.fee || 0)), due: F.tbd ? '' : F.due || '', tbd: !!F.tbd, fgoal: Math.max(0, Math.round(+F.fgoal || 0)), tgoal: Math.max(0, Math.round(+F.tgoal || 0))};
      S.payHow = (F.payHow || '').trim(); S.pickOn = true; closeSheet(); render(); toast('Team settings saved'); break;
    case 'scr': F.credit = v; drawSheet(); break;
    case 'addfam': openSheet('addfam'); break;
    case 'savefam': {
      const kids = [F.k0, F.k1, F.k2].map(x => (x || '').trim()).filter(Boolean);
      if (!kids.length) return toast('Add at least one player');
      const id = 'p' + (Date.now() % 1e8).toString(36); S.players.push({id, kids, payers: F.payer && F.payer.trim() ? [F.payer.trim()] : []});
      closeSheet(); render(); openSheet('fam', id); toast('Family added'); break;
    }
    case 'kid': { const fid = S.sheet.arg, p = P(fid); if (v === 'new' && p.kids.length >= 3) return toast('3 players max');
      openSheet('kid'); Object.assign(F, {fid, i: v === 'new' ? 'new' : +v, name: v === 'new' ? '' : p.kids[+v], fee: v !== 'new' && isOwn(p, +v, 'fee') ? p.fee[+v] : '', fg: v !== 'new' && isOwn(p, +v, 'fg') ? p.fg[+v] : ''}); drawSheet(); break; }
    case 'savekid': { const p = P(F.fid), name = (F.name || '').trim(); if (!name) return toast('Type the player’s name');
      const num = x => (x === '' || x == null) ? null : Math.max(0, Math.round(+String(x).replace(/[$,]/g, '') || 0));
      p.fee = p.fee || []; p.fg = p.fg || [];
      const i = F.i === 'new' ? p.kids.length : F.i;
      if (F.i === 'new'){ if (p.kids.length >= 3) return toast('3 players max'); p.kids.push(name); } else p.kids[i] = name;
      p.fee[i] = num(F.fee); p.fg[i] = num(F.fg);
      const fid = F.fid, isNew = F.i === 'new'; closeSheet(); render(); openSheet('fam', fid); toast(isNew ? `${first(name)} added` : 'Saved'); break; }
    case 'delkid': { const fid = F.fid || S.sheet.arg, p = P(fid); if (p.kids.length < 2) return; p.kids.splice(+v, 1); (p.fee || []).splice(+v, 1); (p.fg || []).splice(+v, 1); closeSheet(); render(); openSheet('fam', fid); break; }
    case 'addpayer': { const p = P(S.sheet.arg), k = (F.payer || '').trim(); if (!k) return; p.payers = p.payers || []; if (!p.payers.includes(k)) p.payers.push(k); F.payer = ''; drawSheet(); break; }
    case 'delpayer': P(S.sheet.arg).payers.splice(+v, 1); drawSheet(); break;
    case 'delfam': { const id = S.sheet.arg, n = fam(id); if (S.duesLog.some(x => x.f === id) || S.entries.some(e => e.p === id)) return toast('Delete or move this family’s money first'); S.players = S.players.filter(p => p.id !== id); closeSheet(); render(); toast(n + ' removed'); break; }
    case 'deldues': S.duesLog = S.duesLog.filter(x => x.id !== v); drawSheet(); render(); toast('Dues payment deleted'); break;
    case 'delent': S.entries = S.entries.filter(x => x.id !== v); drawSheet(); render(); toast('Fundraising entry deleted'); break;
    case 'tfroster': tfFromRoster(); break;
    case 'tfimport': tfImportPick(); break;
    case 'tfretry': tfBoot(); break;
    case 'pitch': openSheet('newcamp'); break;
    case 'campok': { const c = C(v); delete c.ok; render(); toast(`${c.name} is live. ${fam(c.lead)} is leading it`); break; }
    case 'campno': { const c = C(v); S.camps.splice(S.camps.indexOf(c), 1); render(); toast(`Not now. ${fam(c.lead)} gets a note`); break; }
    case 'editcamp': openSheet('newcamp', v); break;
    case 'newspon': openSheet('newspon'); break;
    case 'q': F.amt = (+F.amt || 0) + +v; drawSheet(); break;
    case 'fc': F.c = v; drawSheet(); break;
    case 'fp': F.p = v || null; drawSheet(); break;
    case 'fm': F.m = v; drawSheet(); break;
    case 'fk': F.kind = v; drawSheet(); break;
    case 'fl': F.lv = v; drawSheet(); break;
    case 'cr': S.credit = v; render(); break;
    case 'save': {
      const amt = cents(F.amt) / 100, dues = F.k === 'dues';
      if (!(amt > 0)) return toast('Type an amount');
      if (S.view === 'parent'){
        S.pending.push({id: 'q' + nid++, k: dues ? 'dues' : 'fund', c: dues ? null : F.c, p: S.me, amt, d: F.d, m: F.m, note: F.note || '', sent: TODAY});
        closeSheet(); render(); toast('Sent to the coach to check'); break;
      }
      if (F.p === undefined || (dues && !F.p)) return toast(dues ? 'Pick a family' : 'Pick a family, or Team');
      if (dues) S.duesLog.push({id: 'd' + nid++, f: F.p, amt, d: F.d, m: F.m, note: F.note || ''});
      else S.entries.push({id: 'e' + nid++, c: F.c, p: F.p, amt, d: F.d, m: F.m, note: F.note || ''});
      toast(`Recorded ${fmt(amt)} ${dues ? 'dues' : 'fundraising'} · ${F.p ? famShort(P(F.p)) : 'Team'}`);
      if (v === 'again'){ const keep = {k: F.k, c: F.c, m: F.m, d: F.d}; for (const x in F) delete F[x]; Object.assign(F, keep); drawSheet(); render(); }
      else { closeSheet(); render(); }
      break;
    }
    case 'ok': { const i = S.pending.findIndex(q => q.id === v), q = S.pending[i]; S.pending.splice(i, 1);
      if (q.k === 'dues') S.duesLog.push({id: 'd' + nid++, f: q.p, amt: q.amt, d: q.d, m: q.m, note: q.note}); else S.entries.push({...q, id: 'e' + nid++}); render(); toast(`Added ${fmt(q.amt)} for ${famShort(P(q.p))}`); break; }
    case 'no': { const i = S.pending.findIndex(q => q.id === v); S.pending.splice(i, 1); render(); toast('Sent back. The family gets a note to fix it'); break; }
    case 'savecamp': {
      if (!F.name || !F.end) return toast('Add a name and end date');
      const parent = S.view === 'parent';
      const c = {id: F.id || 'c' + nid++, kind: F.kind, name: F.name, goal: +F.goal, lead: parent ? S.me : F.lead, start: F.start || TODAY, end: F.end, how: F.how || '', prize: F.prize || '', board: !!F.board};
      if (F.ok === false || (parent && !F.id)) { c.ok = false; c.pitched = F.pitched || TODAY; }
      const i = S.camps.findIndex(x => x.id === c.id); i >= 0 ? S.camps[i] = c : S.camps.unshift(c);
      closeSheet(); if (!parent) S.tab = c.ok === false ? 'home' : 'camps'; render();
      toast(parent ? (F.id ? 'Saved' : 'Sent to the coach to approve') : F.id ? 'Saved' : 'Campaign started. Families can see it now'); break;
    }
    case 'savespon': {
      const n = (F.n || '').trim();
      if (!n || !F.p) return toast('Add the business and who brought them in');
      const known = bizAll().find(x => x.n.toLowerCase() === n.toLowerCase());
      setBiz(known ? known.n : n, {st: 'won', lv: F.lv, p: F.p, hid: false, add: !known || undefined, addBy: known ? undefined : F.p, paid: false});
      const a = F.paid ? payBiz(known ? known.n : n) : 0;
      closeSheet(); render(); toast(a ? `Sponsor added · ${fmt(a)} logged` : 'Sponsor added'); break;
    }
    case 'pick': S.pick = S.pick === v ? '' : v; render(); break;
    case 'share': sharePage(); break;
    case 'editpage': openSheet('page'); break;
    case 'lvadd': F.levels.push({n: 'New level', a: 0, perks: []}); drawSheet(); break;
    case 'lvdel': F.levels.splice(+v, 1); drawSheet(); break;
    case 'savepage': {
      if (!F.levels.length) return toast('Keep at least one level');
      F.levels.forEach(l => { l.n = l.n.trim() || 'Level'; l.a = Math.max(0, Math.round(+l.a || 0)); l.perks = (Array.isArray(l.perks) ? l.perks : String(l.perks).split('\n')).map(x => x.trim()).filter(Boolean); });
      S.page = JSON.parse(JSON.stringify(F)); closeSheet(); render(); toast('Sponsor page saved'); break;
    }
    case 'paid': { const r = bz(v), a = payBiz(v); if (S.sheet) drawSheet(); render(); toast(a ? `${fmt(a)} logged for ${fam(r.p)}` : 'Marked paid'); break; }
    case 'stab': S.stab = v; render(); scrollTo(0, 0); break;
    case 'bst': S.tab = 'spons'; S.stab = 'biz'; S.bf.st = v; render(); break;
    case 'bcat': S.bf.cat = v; render(); break;
    case 'bsort': S.bf.sort = v; render(); break;
    case 'biz': openSheet('biz', v); break;
    case 'addbiz': openSheet('addbiz'); break;
    case 'find': openSheet('find'); break;
    case 'fmi': F.mi = +v; drawSheet(); break;
    case 'fgo': findGo(); break;
    case 'ffg': findGroup(v); break;
    case 'fmore': F.show = (F.show || 40) + 60; drawSheet(); break;
    case 'fadd': findAdd(v); break;
    case 'fpt': { const x = (F.sug || [])[+v]; if (x) { F.pt = x; F.where = x.label; F.sug = []; findGo(); } break; }
    case 'addc': F.c = v; drawSheet(); break;
    case 'saveaddbiz': {
      const n = (F.n || '').trim(); if (!n) return toast('Type the business name');
      const known = bizAll().find(x => x.n.toLowerCase() === n.toLowerCase());
      if (known && !bz(known.n).hid){ closeSheet(); openSheet('biz', known.n); return toast('That one’s already on the list'); }
      if (!known){ const w = (F.w || '').trim(); S.found = (S.found || []).concat([{n, c: F.c || 'Other', t: '', mi: 99, a: (F.a || '').trim(), p: (F.p || '').trim(), e: /@/.test(F.e || '') ? F.e.trim() : '', w: w ? (/^https?:\/\//i.test(w) ? w : 'https://' + w) : '', h: '', fb: '', ig: '', ct: '', g: '', note: '', why: (F.why || '').trim(), added: true, addBy: meId()}]); }
      setBiz(known ? known.n : n, Object.assign({hid: false}, F.ask ? {st: 'work', p: meId()} : {}));
      S.bf.st = F.ask ? 'work' : 'ask'; closeSheet(); render(); toast('Added'); break;
    }
    case 'bset': {
      const n = S.sheet.arg, r = bz(n);
      if (v === 'won'){ F.pickLv = true; drawSheet(); break; }
      if (v === 'work' || v === 'no') setBiz(n, {st: v, p: r.st ? r.p : meId(), lv: undefined, paid: false});
      if (v === 'clear') setBiz(n, {st: undefined, p: undefined, lv: undefined, paid: false});
      if (v === 'hide' || v === 'show') setBiz(n, {hid: v === 'hide'});
      if (v === 'drop'){ delete S.biz[n.toLowerCase()]; S.found = (S.found || []).filter(x => x.n !== n); closeSheet(); render(); toast('Deleted'); break; }
      drawSheet(); render();
      toast(v === 'work' ? 'It’s yours. Other families will see you’re asking' : v === 'no' ? 'Marked not now' : v === 'hide' ? 'Removed from the list' : v === 'show' ? 'Back on the list' : 'Moved back to To ask');
      break;
    }
    case 'blv': {
      const n = S.sheet.arg, r = bz(n);
      setBiz(n, {st: 'won', lv: v, p: r.st ? r.p : meId()}); F.pickLv = false;
      if (F.thenPaid){ F.thenPaid = false; act('paid:' + n); return; }
      drawSheet(); render();
      toast(S.view === 'coach' ? `${v} · tap Mark paid once they pay` : 'Nice! The coach will mark it paid once they pay'); break;
    }
    case 'qset': { const [st, ...rest] = v.split(':'), n = rest.join(':'), r = bz(n);
      setBiz(n, {st, p: r.st ? r.p : meId(), lv: undefined, paid: false}); render();
      toast(st === 'work' ? `${n}: you’re asking` : `${n}: not now`); break; }
    case 'prog': openSheet('prog', v); break;
    case 'setph': { const n = S.sheet.arg, r = bz(n);
      if (v === 'ask') setBiz(n, {st: undefined, p: undefined, lv: undefined, paid: false});
      else if (v === 'work' || v === 'no') setBiz(n, {st: v, p: r.st ? r.p : meId(), lv: undefined, paid: false});
      else if (v === 'yes'){ if (r.st === 'won' && r.paid){ S.entries = S.entries.filter(x => x.bz !== n); setBiz(n, {paid: false}); toast('Back to Said yes. The payment was taken off'); } else { F.pickLv = true; drawSheet(); break; } }
      else if (v === 'paid'){ if (r.st !== 'won'){ F.pickLv = true; F.thenPaid = true; drawSheet(); toast('Pick their level first'); break; } act('paid:' + n); return; }
      F.pickLv = false; drawSheet(); render(); if (v !== 'yes') toast(`${n}: ${PH[v].l}`); break; }
    case 'qyes': openSheet('biz', v); F.pickLv = true; drawSheet(); break;
    case 'step': { const n = S.sheet.arg, r = bz(n);
      if (v === 'ask'){ setBiz(n, {st: undefined, p: undefined, lv: undefined, paid: false}); }
      else if (v === 'work'){ setBiz(n, {st: 'work', p: r.st ? r.p : meId(), lv: undefined, paid: false}); }
      else if (v === 'won'){ if (r.st === 'won' && r.paid){ const e = S.entries.find(x => x.bz === n); if (e) S.entries = S.entries.filter(x => x !== e); setBiz(n, {paid: false}); } else { F.pickLv = true; } }
      else if (v === 'paid'){ act('paid:' + n); return; }
      drawSheet(); render(); break; }
    case 'bfam': setBiz(S.sheet.arg, {p: v}); drawSheet(); render(); break;
  }
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  if (el.dataset.a === 'close' && el.classList.contains('tf-scrim') && e.target !== el) return;
  act(el.dataset.a, el);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.f){ F[t.dataset.f] = t.type === 'checkbox' ? t.checked : t.value; if (t.dataset.f === 'split') drawSheet(); if (t.dataset.f === 'where') whereTyped(); return; }
  if (t.dataset.st){ const [i, k] = t.dataset.st.split(':'), x = F.steps[+i]; if (k === 'rest'){ x.rest = t.checked; drawSheet(); } else x[k] = t.value; return; }
  if (t.dataset.lv){ const [i, k] = t.dataset.lv.split(':'), l = F.levels[+i];
    if (k === 'top') F.levels.forEach((x, j) => x.top = j === +i); else if (k === 'perks') l.perks = t.value.split('\n'); else l[k] = t.value; return; }
  if (t.dataset.in === 'bq'){ S.bf.q = t.value; bizList(); return; }
  if (t.dataset.in === 'txq'){ F.q = t.value; clearTimeout(window._txq); window._txq = setTimeout(() => { drawSheet(); const i = document.querySelector('[data-in="txq"]'); if (i){ i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); return; }
  if (t.dataset.in === 'split'){ S.split = +t.value; render(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.pick){ act(t.dataset.pick + ':' + t.value, t); return; }
  if (t.dataset.f && t.type === 'checkbox') F[t.dataset.f] = t.checked;
  if (t.dataset.redraw){ F[t.dataset.f] = t.value; drawSheet(); return; }
  if (t.dataset.in === 'me'){ S.me = t.value; render(); }
  if (t.dataset.in === 'txf'){ F.ff = t.value; drawSheet(); return; }
  if (t.dataset.in && /^txs[fa]:\d+$/.test(t.dataset.in)){ F.s[+t.dataset.in.slice(5)][t.dataset.in[3]] = t.value; drawSheet(); return; }
  if (t.dataset.in === 'txc'){ F.fc = t.value; drawSheet(); return; }
  if (t.dataset.f && t.tagName === 'SELECT' && S.sheet && S.sheet.kind === 'tx'){ F[t.dataset.f] = t.value; return; }
  if (t.dataset.f === 'amt' && S.sheet && S.sheet.kind === 'tx' && F.s){ drawSheet(); return; }
  if (t.dataset.in === 'pickon'){ S.pickOn = t.checked; render(); toast(t.checked ? 'Families can pick their schedule' : 'Families can’t pick; you assign schedules'); return; }
  if (t.dataset.in === 'vfile' && t.files[0]){ F.err = ''; readVenmo(t.files[0]); return; }
  if (t.dataset.in && /^v[fc]:/.test(t.dataset.in)){ const [k, i] = t.dataset.in.split(':'); F.rows[+i][k === 'vf' ? 'f' : 'c'] = t.value; if (k === 'vf' && t.value && F.rows[+i].k === 'skip') F.rows[+i].k = guessKind(F.rows[+i].note); drawSheet(); return; }
  if (t.dataset.in && t.dataset.in.startsWith('ecamp:')){ const hb = moneySnap(); setTimeout(() => logChange(hb, 'Moved a payment to another campaign')); const e = S.entries.find(x => x.id === t.dataset.in.slice(6)); if (e){ e.c = t.value; delete e.chk; drawSheet(); render(); toast(t.value ? 'Moved to ' + C(t.value).name : 'Moved to General fundraising'); } }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.sheet) closeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && S.sheet && S.sheet.kind === 'find' && /^(where|q)$/.test(e.target.dataset.f || '')){ e.preventDefault(); e.target.blur(); findGo(); } });

tfBoot();

})();

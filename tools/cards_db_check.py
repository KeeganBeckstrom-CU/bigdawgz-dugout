"""Checks for the card game's database file (supabase/basepaths-team-cards.sql) on a local Postgres called bp with
every other supabase/*.sql file loaded (see HANDOFF, Testing). Run: python3 tools/cards_db_check.py"""
import json, sys, threading, collections
import psycopg2, psycopg2.extras
def conn(): c = psycopg2.connect(host='localhost', dbname='bp', user='postgres', password='pg'); c.autocommit = True; return c
DB = conn(); ok = 0; bad = []
def T(n, c):
    global ok
    if c: ok += 1
    else: bad.append(n)
    print('PASS' if c else 'FAIL', n)
def sql(q, a=None, c=None):
    cur = (c or DB).cursor(); cur.execute(q, a); r = cur.fetchall() if cur.description else None; cur.close(); return r
def call(fn, c=None, **k):
    cur = (c or DB).cursor()
    try:
        cur.execute('set role anon'); vals = []; parts = []
        for n, v in k.items():
            cast = '::uuid[]' if n in ('p_u', 'p_give', 'p_want') and isinstance(v, list) else '::uuid' if n in ('p_u', 'p_to', 'p_player', 'p_org', 'p_uid') or n == 'p_id' and fn == 'dz_tc_answer' else ''
            parts.append('%s => %%s%s' % (n, cast)); vals.append(psycopg2.extras.Json(v) if isinstance(v, dict) else v)
        cur.execute('select to_jsonb(%s(%s))' % (fn, ', '.join(parts)), vals); return cur.fetchone()[0]
    except psycopg2.Error as e: return 'ERR ' + (e.pgerror or str(e)).split('\n')[0].replace('ERROR:  ', '')
    finally: cur.execute('reset role'); cur.close()
sql("delete from dg_orgs where name like 'Card Check%'"); sql("delete from dg_users where email like '%@cards.test'")
def user(n, role): r = call('dz_signup', p_email=n + '@cards.test', p_pw='secret1', p_name=n.title(), p_role=role); return r['token']
co = user('coach', 'coach'); a = user('alex', 'player'); b = user('ben', 'player'); pa = user('pat', 'parent'); fan = user('gran', 'parent'); out = user('olly', 'coach')
org = call('dz_org_create', p_tok=co, p_name='Card Check', p_age='12U', p_year=2027)['id']; call('dz_org_open', p_tok=co, p_org=org)
org2 = call('dz_org_create', p_tok=out, p_name='Card Check Two', p_age='12U', p_year=2027)['id']; call('dz_org_open', p_tok=out, p_org=org2)
uid = lambda e: sql('select id::text from dg_users where email=%s', (e + '@cards.test',))[0][0]
P = {}
for n in ('alex', 'ben'):
    P[n] = sql("insert into dg_players_all(org_id,name,num,claimed_by,doc) values (%s,%s,7,%s,%s) returning id::text", (org, n.title(), uid(n), json.dumps({'bank': 1000})))[0][0]
for n, r in (('alex', 'player'), ('ben', 'player'), ('pat', 'parent'), ('gran', 'fan')):
    sql("insert into dg_members(org_id,account_id,role,status) values (%s,%s,%s,'active') on conflict (org_id,account_id) do update set role=excluded.role,status='active'", (org, uid(n), r))
for t in (a, b, pa, fan): call('dz_org_open', p_tok=t, p_org=org)
sql("insert into dg_links_all(org_id,parent_id,player_id,status) values (%s,%s,%s,'active')", (org, uid('pat'), P['alex']))
IMG = 'data:image/webp;base64,AAAA'; PKALL = ['flagship', 'stickers', 'trails', 'stamp', 'print', 'panels', 'synth', 'cover', 'select', 'blueprint', 'closer', 'tagged', 'dogtag']
put = lambda t, i, who, img=IMG: call('dz_tcard_put', p_tok=t, p_id=i, p_who=who, p_meta={'n': 'X', 'pk': PKALL}, p_img=img)
T('no photo of a player before his parent says yes', 'need_parent_ok' in put(a, 'photoalex1', 'p:' + P['alex'])); call('dz_photo_ok', p_tok=pa, p_player=P['alex'], p_yes=True)
T('player adds his own photo, and it waits', put(a, 'photoalex1', 'p:' + P['alex']) == {'ok': True, 'wait': True}); call('dz_tcard_ok', p_tok=pa, p_id='photoalex1', p_yes=True); put(a, 'photoalex1', 'p:' + P['alex'], None)
T('player cannot add a photo of a teammate', 'not_yours' in put(a, 'photobad01', 'p:' + P['ben']))
T('parent adds for his player', put(pa, 'photopat01', 'p:' + P['alex']) == {'ok': True, 'wait': False})
T('family member cannot add', 'not_yours' in put(fan, 'photofan01', 'u:' + uid('gran')))
T('packs are off until the coach turns them on', 'packs_off' in call('dz_tc_open', p_tok=a))
def team(tc): sql("insert into dg_team_all(org_id,doc) values (%s,%s) on conflict (org_id) do update set doc=excluded.doc", (org, json.dumps({'tc': tc})))
team({'pub': True})
S = lambda t: call('dz_tc_state', p_tok=t)
s = S(a); T('state: first pack free, bank 1000', s['free'] and s['bank'] == 1000 and s['pub'] and s['mkt'] and s['own'] == [])
r = call('dz_tc_open', p_tok=a); T('first pack: 4 cards, free', len(r['cards']) == 4 and not r['pay'] and S(a)['bank'] == 1000)
r = call('dz_tc_open', p_tok=a); T('second pack: 4 cards, 300 XP', len(r['cards']) == 4 and r['pay']['n'] == -300 and S(a)['bank'] == 700)
aid = r['pay']['aid']; sql("update dg_players_all set doc=%s where id=%s", (json.dumps({'bank': 700, 'tcg': {aid: '2026-12-22'}}), P['alex']))
T('XP the phone already counted is not counted twice', S(a)['bank'] == 700)
call('dz_tc_open', p_tok=a); call('dz_tc_open', p_tok=a); T('no pack without the XP', S(a)['bank'] == 100 and 'not_enough' in call('dz_tc_open', p_tok=a))
T('coach and parent cannot open player packs', 'players_only' in call('dz_tc_open', p_tok=co) and 'players_only' in call('dz_tc_open', p_tok=pa))
own = S(a)['own']; T('16 cards in the binder', len(own) == 16)
W = lambda c: sql('select dg_tc_worth(split_part(substr(%s,4),%s,1),%s)', (c['id'], '-', c['par']))[0][0]
c0 = own[0]; w = W(c0)
T('price too low or too high is refused', 'bad_price' in call('dz_tc_list', p_tok=a, p_u=c0['u'], p_price=w - 1) and 'bad_price' in call('dz_tc_list', p_tok=a, p_u=c0['u'], p_price=w * 25 + 1))
T("can't list a teammate's card", 'not_yours' in call('dz_tc_list', p_tok=b, p_u=c0['u'], p_price=w))
T('list a card', call('dz_tc_list', p_tok=a, p_u=c0['u'], p_price=w * 2) == {'ok': True} and [x['price'] for x in S(b)['sale']] == [w * 2])
T("can't buy your own card", 'own_card' in call('dz_tc_buy', p_tok=a, p_u=c0['u'], p_price=w * 2))
T('a changed price stops the sale', 'price_changed' in call('dz_tc_buy', p_tok=b, p_u=c0['u'], p_price=w))
T('another team sees nothing and cannot touch it', S(out)['sale'] == [] and 'ERR' in str(call('dz_tc_buy', p_tok=out, p_u=c0['u'], p_price=w * 2)) and S(b)['sale'])
r = call('dz_tc_buy', p_tok=b, p_u=c0['u'], p_price=w * 2)
T('buying moves the card and the XP', r['card']['u'] == c0['u'] and S(b)['bank'] == 1000 - w * 2 and S(a)['bank'] == 100 + w * 2 and len(S(a)['own']) == 15 and S(b)['own'][0]['u'] == c0['u'] and S(b)['sale'] == [])
T('the sale is in the log', S(co)['log'][0]['k'] == 'sale' and S(co)['log'][0]['who'] == 'Ben' and S(co)['log'][0]['from'] == 'Alex')
T('a sold card cannot be bought again', 'gone' in call('dz_tc_buy', p_tok=b, p_u=c0['u'], p_price=w * 2))
c1 = S(a)['own'][3]; call('dz_tc_list', p_tok=a, p_u=c1['u'], p_price=W(c1) * 25)
sql("update dg_players_all set doc='{\"bank\":0}' where id=%s", (P['ben'],)); sql("delete from dg_inbox_all where player_id=%s", (P['ben'],))
T('cannot buy without the XP', 'not_enough' in call('dz_tc_buy', p_tok=b, p_u=c1['u'], p_price=W(c1) * 25))
T('a teammate cannot take my card off the market, a coach can', 'not_yours' in call('dz_tc_unlist', p_tok=b, p_u=c1['u']) and call('dz_tc_unlist', p_tok=co, p_u=c1['u']) == {'ok': True} and S(a)['sale'] == [])
# two phones buy the same card at once
sql("update dg_players_all set doc='{\"bank\":5000}' where id=%s", (P['ben'],)); c2 = S(a)['own'][4]; call('dz_tc_list', p_tok=a, p_u=c2['u'], p_price=W(c2)); res = []
def go(): c = conn(); res.append(call('dz_tc_buy', c, p_tok=b, p_u=c2['u'], p_price=W(c2))); c.close()
th = [threading.Thread(target=go) for _ in range(6)]; [t.start() for t in th]; [t.join() for t in th]
T('six taps at once buy it once', sum(isinstance(x, dict) for x in res) == 1 and S(b)['bank'] == 5000 - W(c2))
# trades
mine = S(a)['own']; his = S(b)['own']
T("can't offer cards you don't have", 'not_yours' in call('dz_tc_offer', p_tok=a, p_to=P['ben'], p_give=[his[0]['u']], p_want=[his[1]['u']]))
T('offer a trade', call('dz_tc_offer', p_tok=a, p_to=P['ben'], p_give=[mine[0]['u'], mine[1]['u']], p_want=[his[0]['u']]).get('ok'))
of = S(b)['offers'][0]; T('the teammate sees both sides', len(of['give']) == 2 and len(of['want']) == 1 and of['fn'] == 'Alex')
T('only the teammate can accept', 'not_yours' in call('dz_tc_answer', p_tok=a, p_id=of['id'], p_act='accept') and 'not_yours' in call('dz_tc_answer', p_tok=co, p_id=of['id'], p_act='accept'))
T('accept swaps the cards', call('dz_tc_answer', p_tok=b, p_id=of['id'], p_act='accept') == {'ok': True} and {mine[0]['u'], mine[1]['u']} <= {x['u'] for x in S(b)['own']} and his[0]['u'] in {x['u'] for x in S(a)['own']})
T('cannot accept twice', 'gone' in call('dz_tc_answer', p_tok=b, p_id=of['id'], p_act='accept'))
m = S(a)['own'][0]; h = S(b)['own'][0]; call('dz_tc_offer', p_tok=a, p_to=P['ben'], p_give=[m['u']], p_want=[h['u']]); call('dz_tc_list', p_tok=a, p_u=m['u'], p_price=W(m))
T('listing a card cancels the offer it was in', all(o['status'] != 'open' for o in S(b)['offers']))
# sell back
m = S(a)['own'][0]; bk = S(a)['bank']; r = call('dz_tc_back', p_tok=a, p_u=[m['u']]); T('sell back pays its worth and removes it', r['xp'] == W(m) and S(a)['bank'] == bk + W(m) and m['u'] not in [x['u'] for x in S(a)['own']])
T('cannot sell it back twice', 'not_yours' in call('dz_tc_back', p_tok=a, p_u=[m['u']]))
# switches
team({'pub': True, 'mkt': False}); x = S(a)['own'][0]
T('market off: no listing, buying or trading, packs still on', 'market_off' in call('dz_tc_list', p_tok=a, p_u=x['u'], p_price=W(x)) and S(a)['mkt'] is False and S(a)['pub'] is True); team({'pub': True})
# odds over many packs
sql("update dg_players_all set doc='{\"bank\":100000000}' where id=%s", (P['alex'],)); K = collections.Counter(); PR = collections.Counter(); two = 0; dry = worst = 0; dup = 0
for i in range(900):
    if i % 35 == 0: sql("update dg_tc_log set at = at - interval '2 days' where player_id=%s", (P['alex'],))
    r = call('dz_tc_open', p_tok=a); ks = [sql('select dg_tc_kind(split_part(substr(%s,4),%s,1))', (c['id'], '-'))[0][0] for c in r['cards']]
    K.update(ks); PR.update(c['par'] for c in r['cards']); two += ks.count('base') > 1; dup += len({c['id'] for c in r['cards']}) < 4; dry = 0 if 'case' in ks else dry + 1; worst = max(worst, dry)
n = sum(K.values()); print('   ', {k: round(v / n * 100, 1) for k, v in K.items()}, {k: round(v / n * 100, 1) for k, v in PR.items()}, 'longest dry spell', worst, 'packs with a double', dup)
T('never two base cards in a pack, mostly inserts', two == 0 and K['insert'] > K['rare'] > K['case'] and K['base'] / n < .2)
T('a case hit at least every 10 packs', worst <= 9)
T('numbered cards never repeat a number, never pass their run', sql("select count(*) from (select d,photo,par,sn from dg_tc_own where sn>0 and org_id=%s group by 1,2,3,4 having count(*)>1) x", (org,))[0][0] == 0 and sql("select count(*) from dg_tc_own where sn>dg_tc_run(par) and org_id=%s", (org,))[0][0] == 0 and sql("select max(n) from (select count(*) n from dg_tc_own where par='black' and org_id=%s group by d,photo) x", (org,))[0][0] == 1)
T('forty packs a day at most', 'slow_down' in [call('dz_tc_open', p_tok=a) for _ in range(41)][-1])
# ---- Dec 26: Add to packs, five kinds of pack, homework, doubles, gifts ----
sql("update dg_tc_log set at = at - interval '2 days'"); meta = lambda i, pk: call('dz_tcard_put', p_tok=a, p_id=i, p_who='p:' + P['alex'], p_meta={'n': 'X', 'pk': pk})
ids = lambda t: [x['id'] for x in call('dz_tcard_list', p_tok=t)['ph']]; imgs = lambda t, i: list(call('dz_tcard_get', p_tok=t, p_ids=[i])['imgs'])
put_ = lambda i, who, t: call('dz_tcard_put', p_tok=t, p_id=i, p_who=who, p_meta={'n': 'New'}, p_img=IMG); put_('photonew01', 'p:' + P['alex'], pa)
T('a new photo is not in packs: teammates cannot see it, the player, parent and coach can', 'photonew01' not in ids(b) and imgs(b, 'photonew01') == [] and all('photonew01' in ids(t) and imgs(t, 'photonew01') for t in (a, pa, co)))
op = lambda k, t=a, w=None: call('dz_tc_open', p_tok=t, p_kind=k, p_who=w); fr = lambda k, n, w=None: [c for i in range(n) for c in op(k, a, w)['cards']]; dk = lambda c: sql('select dg_tc_kind(split_part(substr(%s,4),%s,1))', (c['id'], '-'))[0][0]
bk = S(a)['bank']; L = [op(k, a, 'p:' + P['alex'] if k == 'mate' else None) for k in ('starter', 'team', 'mate', 'color', 'hit')]
T('five packs: right size and price', [len(r['cards']) for r in L] == [2, 4, 3, 3, 4] and [r['pay']['n'] for r in L] == [-150, -300, -400, -500, -750] and S(a)['bank'] == bk - 2100)
T('...an unknown pack, or no player picked, is refused and costs nothing', 'bad_pack' in op('gold') and 'pick_who' in op('mate') and 'no_cards' in op('mate', a, 'u:' + uid('gran')) and S(a)['bank'] == bk - 2100)
x = fr('color', 6); T('Color Pack: every card is numbered', all(c['par'] != 'base' and c['sn'] for c in x))
sql("update dg_tc_log set at = at - interval '2 days'"); T('Case Hit Pack: always one', all('case' in [dk(c) for c in op('hit')['cards']] for _ in range(12)))
T('no pack ever has a card that was not added', not any(c['id'].endswith('photonew01') for c in S(a)['own']))
sql("update dg_tc_log set at = at - interval '2 days'"); meta('photonew01', ['stamp']); x = fr('mate', 25, 'p:' + P['alex']); y = {c['id'] for c in x if c['id'].endswith('photonew01')}; T('add one design: only that one comes out, and teammates see the photo', y == {'tc:stamp-photonew01'} and 'photonew01' in ids(b))
meta('photonew01', []); T('taken out of packs: copies stay in the binder', any(c['id'] == 'tc:stamp-photonew01' for c in S(a)['own'])); x = fr('mate', 10, 'p:' + P['alex']); T('...and no more come out', not any(c['id'].endswith('photonew01') for c in x))
hw = lambda t: call('dz_tc_hw', p_tok=t); day_ = lambda d: sql("update dg_players_all set doc = doc || %s where id=%s", (json.dumps({'dayPack': d}), P['alex'])); td = sql('select current_date::text, (current_date-1)::text, (current_date-9)::text')[0]
T('homework pack: none without finished homework', S(a)['hw'] is None and 'had_it' in hw(a)); day_(td[0]); bk = S(a)['bank']; r = hw(a); T('homework pack: free, once a day', S(a)['hw'] is None and len(r['cards']) == 4 and S(a)['bank'] == bk and 'had_it' in hw(a)); day_(td[2]); T('...old days do not count', S(a)['hw'] is None and 'had_it' in hw(a)); day_('x'); T('...nor made-up ones', S(a)['hw'] is None)
own = S(a)['own']; g_ = collections.defaultdict(list); [g_[c['id']].append(c['u']) for c in own if c['par'] == 'base']; five = [u for v in g_.values() for u in v[1:]][:5]; one = next(v for v in g_.values() if len(v) > 5)
sw = lambda u, t=a: call('dz_tc_swap', p_tok=t, p_u=u); nm = next((c['u'] for c in own if c['par'] != 'base'))
T('doubles: five different, mine, plain, and never the last copy', 'need_five' in sw(five[:4]) and 'need_five' in sw(five[:4] + five[:1]) and 'not_yours' in sw(five, b) and 'not_double' in sw(five[:4] + [nm]) and len(S(a)['own']) == len(own))
bk = S(a)['bank']; r = sw(five); T('five doubles make a pack', len(r['cards']) == 4 and len(S(a)['own']) == len(own) - 1 and S(a)['bank'] == bk and 'not_yours' in sw(five))
one = next(v for v in [[c["u"] for c in S(a)["own"] if c["par"] == "base" and c["id"] == i] for i in {c["id"] for c in S(a)["own"]}] if len(v) >= 5); sql("delete from dg_tc_own where player_id=%s and photo||d in (select photo||d from dg_tc_own where u=%s) and not u=any(%s::uuid[])", (P['alex'], one[0], one[:5])); T('...not when it would take every copy', 'not_double' in sw(one[:5]))
gv = lambda t, who=None: call('dz_tc_give', p_tok=t, p_player=who); T('gift: only a coach, only his own team', 'coach_only' in gv(a) and 'coach_only' in gv(pa) and 'ERR' in str(gv(out, P['alex'])))
T('gift: the whole team gets one', gv(co)['n'] == 2 and len(S(a)['gifts']) == 1 and len(S(b)['gifts']) == 1); gid = S(a)['gifts'][0]['id']; T('...opens once, only for him', 'bad_gift' in call('dz_tc_gift', p_tok=b, p_aid=gid) and len(call('dz_tc_gift', p_tok=a, p_aid=gid)['cards']) == 4 and 'had_it' in call('dz_tc_gift', p_tok=a, p_aid=gid) and S(a)['gifts'] == [])
team({'pub': False}); T('packs off: homework, doubles and gifts wait too', 'packs_off' in hw(a) and 'packs_off' in sw(five) and 'packs_off' in gv(co)); team({'pub': True})
# the photo goes away
hb = S(b); lose = [x for x in hb['own'] if x['id'].endswith('photoalex1')]; pay = sum(W(x) for x in lose); keep = len(hb['own']) - len(lose)
T('a teammate cannot remove my photo', 'not_yours' in call('dz_tcard_del', p_tok=b, p_id='photoalex1'))
T('removing a photo retires its cards and pays the holders', call('dz_tcard_del', p_tok=a, p_id='photoalex1') == {'ok': True} and len(S(b)['own']) == keep and S(b)['bank'] == hb['bank'] + pay and not [x for x in S(a)['own'] if x['id'].endswith('photoalex1')])
T('family members get no card game', 'not_active' in str(S(fan))); T('parents can look, not play', S(pa)['me'] is None and 'own' not in S(pa))
T('phones cannot read the tables or the inner functions', 'ERR' in str(call('dg_tc_pay', p_player=P['alex'], p_n=5, p_t='x')) and all(not sql("select has_table_privilege('anon',%s,'select')", (t,))[0][0] for t in ('dg_tcard', 'dg_tc_own', 'dg_tc_mkt', 'dg_tc_offer', 'dg_tc_log')))
# ---- season pass (Dec 24) ----
import datetime
def team(tc): sql("insert into dg_team_all(org_id,doc) values(%s,%s) on conflict (org_id) do update set doc=excluded.doc", (org, json.dumps({'tc': tc})))
def stops(who, n, y): sql("update dg_players_all set doc = doc || %s where id=%s", (json.dumps({'sp': {'y': y, 'n': n}}), P[who]))
if not sql("select 1 from dg_tcard where org_id=%s", (org,)): put(co, 'photopass1', 'p:' + P['alex'])
day = (datetime.date.today() - datetime.timedelta(days=70)).isoformat(); gp = lambda t, w: call('dz_tc_pass', p_tok=t, p_what=w)
team({'pub': False, 'mkt': False}); stops('alex', 20, day); T('pass: no packs while it is off', 'pass_off' in str(gp(a, 's1')))
team({'pub': False, 'mkt': False, 'sp': {'on': True, 'start': day, 'goal': 25}}); T('pass: buying a pack with XP stays off', 'packs_off' in str(call('dz_tc_open', p_tok=a)))
r = gp(a, 's1'); T('pass: a pack stop gives 4 cards', isinstance(r, dict) and len(r.get('cards', [])) == 4); T('pass: only once', 'had_it' in str(gp(a, 's1'))); T('pass: not before he gets there', 'not_yet' in str(gp(a, 's24')))
T('pass: an ordinary stop has no pack to claim', 'bad_stop' in str(gp(a, 's2')) and 'bad_stop' in str(gp(a, 'm3')) and 'bad_stop' in str(gp(a, 'x1')))
T('pass: two mystery packs a base at most', isinstance(gp(a, 'm2'), dict) and isinstance(gp(a, 'm4'), dict) and 'bad_stop' in str(gp(a, 'm7')))
T('pass: the team pack waits for the team', 'not_yet' in str(gp(a, 't1'))); stops('ben', 6, day); T('...and opens for everyone when it gets there', isinstance(gp(a, 't1'), dict) and isinstance(gp(b, 't1'), dict) and 'not_yet' in str(gp(b, 't2')))
stx = call('dz_tc_state', p_tok=a); T('pass: the phone hears the team total and what he opened', stx['sp']['team'] == 26 and stx['sp']['goal'] == 25 and sorted(stx['sp']['had']) == ['m2', 'm4', 's1', 't1'] and stx['mkt'] is False)
new_ = datetime.date.today().isoformat(); team({'sp': {'on': True, 'start': new_, 'goal': 25}}); T('pass: a new season starts at zero', 'not_yet' in str(gp(a, 's1'))); stops('alex', 72, new_); T('pass: a made-up save can\'t jump ahead of the calendar', isinstance(gp(a, 's6'), dict) and 'not_yet' in str(gp(a, 's12')))
T('pass: parents and coaches can\'t claim', 'players_only' in str(gp(pa, 's1')) and 'players_only' in str(gp(co, 's1')))
team({'sp': {'on': True, 'start': new_, 'goal': 25}}); sql("insert into dg_inbox_all(aid,player_id,item,org_id) values ('live-t1',%s,'{\"kind\":\"pack\"}',%s),('note-t1',%s,'{\"kind\":\"shout\"}',%s)", (P['alex'], org, P['alex'], org)); gi = lambda t, i: call('dz_tc_gift', p_tok=t, p_aid=i)
T('Live prize: opens once, only for the winner, only from a real prize note', isinstance(gi(a, 'live-t1'), dict) and 'had_it' in str(gi(a, 'live-t1')) and 'bad_gift' in str(gi(b, 'live-t1')) and 'bad_gift' in str(gi(a, 'note-t1')) and 'bad_gift' in str(gi(a, 'nope')))
aw = lambda t, w='Hustle', who='alex': call('dz_tc_award', p_tok=t, p_player=P[who], p_why=w); r = aw(co); T('award: a coach gives one', r.get('ok') and sql("select item->>'why' from dg_inbox_all where aid=%s", (r['aid'],))[0][0] == 'Hustle')
T('award: nobody else can, only for his own team, and only from the list', 'coach_only' in str(aw(a)) and 'coach_only' in str(aw(pa)) and 'bad_player' in str(aw(out)) and 'bad_why' in str(aw(co, 'Mean words')))
put(b, 'photoben01', 'p:' + P['ben']); put(co, 'photocoach', 'u:' + uid('coach')); sql('delete from dg_players_all where id=%s', (P['ben'],)); sql('delete from dg_users where id=%s', (uid('coach'),)); T('a deleted player or account takes its photos along', sql("select count(*) from dg_tcard where id in ('photoben01','photocoach')")[0][0] == 0)
sql("delete from dg_orgs where name like 'Card Check%'"); T('deleting a team cleans everything up', sql('select count(*) from dg_tc_own')[0][0] == 0)
sql("delete from dg_users where email like '%@cards.test'")
print('\nPASSED', ok, 'FAILED', bad); sys.exit(1 if bad else 0)

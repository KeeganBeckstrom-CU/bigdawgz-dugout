"""Two devices on one player (Dec 27, 2026), with real sign-in on a local database. Run like cards_signin_check.py."""
import re, sys, os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cards_signin_check.py')).read()
cut = src.index("    L = phone('lucas')"); exec(compile(src[:cut] + '''
    LIVE_ = 'BP_B' in os.environ
    doc = lambda: sql("select doc from dg_players_all where id=%s", (PID['lucas'],))[0][0] or {}
    go = lambda q, n=1: q.evaluate("n=>{for(let i=0;i<n;i++)doDrill(me(),'field1' in DR?'field1':Object.keys(DR)[0])}", n)
    sql("update dg_players_all set doc = jsonb_build_object('xp',0,'bank',0) where id=%s", (PID['lucas'],))
    A = phone('lucas'); Bb = phone('lucas'); go(A); W(A, 1800); x1 = doc()['xp']; T('first device saves', x1 > 0 and doc()['_r'] >= 1)
    go(Bb, 2); W(Bb, 2500); d = doc(); print('  ', x1, d.get('xp'), len(d.get('log', [])), d.get('_r'), Bb.evaluate('me().xp')); T('second, older device: nothing lost, both add up', d['xp'] == x1 * 3 and len(d['log']) == 3 and Bb.evaluate('me().xp') == x1 * 3)
    Bb.evaluate("save()"); A.evaluate("netFlush()"); W(A, 2500); T('...the first one catches up without undoing it', doc()['xp'] == x1 * 3 and A.evaluate('me().xp') == x1 * 3)
    go(A, 3); go(Bb, 2); W(A, 3500); W(Bb, 1500); T('both at the same moment', doc()['xp'] == x1 * 8 and len(doc()['log']) == 8)
    A.evaluate("netPull(false)"); W(A, 2000); print('  ', x1, doc()['xp'], A.evaluate('me().xp'), Bb.evaluate('me().xp')); T('...and it settles there', doc()['xp'] == x1 * 8 and A.evaluate('me().xp') == x1 * 8)
    # the answer gets lost after the save went through
    hit = [0]
    def lose(r):
        hit[0] += 1; st, b_ = call(re.search(r'rpc/(\\w+)', r.request.url).group(1), json.loads(r.request.post_data or '{}'))
        return r.abort() if hit[0] == 1 else r.fulfill(status=st, content_type='application/json', body=json.dumps(b_))
    A.route(re.compile('rpc/dz_sync'), lose); go(A); W(A, 11000); print('  ', hit, doc()['xp'], A.evaluate('me().xp')); T('save arrived but the answer was lost: counted once', hit[0] >= 2 and doc()['xp'] == x1 * 9 and A.evaluate('me().xp') == x1 * 9); A.unroute(re.compile('rpc/dz_sync'))
    # XP from the same note on both devices
    Bb.evaluate("netPull(false)"); W(Bb, 1500); b0 = doc()['bank']; sql("insert into dg_inbox_all(aid,player_id,org_id,item) values('dv-coins',%s,%s,%s)", (PID['lucas'], org, json.dumps({'kind': 'coins', 'n': 500, 't': 'Hustle', 'at': '2026-12-27'})))
    for q in (A, Bb): q.evaluate("rpc('dz_sync',{p_tok:TOK}).then(r=>{mergeInbox(me(),r.inbox);save()})")
    W(A, 3000); W(Bb, 1500); print('  ', b0, doc()['bank'], doc()['xp']); T('a 500 XP bonus seen on both devices pays once', doc()['bank'] == b0 + 500 and doc()['xp'] == x1 * 9 + 500)
    # a reset in the database beats copies that are still open
    sql("update dg_players_all set doc = doc || jsonb_build_object('xp',0,'bank',0,'_r',(doc->>'_r')::int+1) where id=%s", (PID['lucas'],))
    A.evaluate("save()"); W(A, 2500); go(Bb); W(Bb, 2500); print('  ', doc()['xp'], Bb.evaluate('me().xp')); T('XP reset: open copies cannot bring the old XP back', doc()['xp'] == x1 and Bb.evaluate('me().xp') == x1)
    # an app from before Dec 27 sends no number
    old = doc(); tok = A.evaluate('TOK'); st, r = call('dz_sync', {'p_tok': tok, 'p_doc': {k: v for k, v in dict(old, xp=99999).items() if k not in ('_r', '_s')}}); T('an old app version cannot overwrite it', r['stale'] and doc()['xp'] == x1)
    # a drill or game page on the second device
    A.evaluate("netPull(false)"); W(A, 1500); A.goto(B + 'play/'); W(A, 2500); go(Bb); W(Bb, 2000)
    A.evaluate("(()=>{const k='dugout12u-v3',s=JSON.parse(localStorage.getItem(k)),p=s.players.find(x=>x.id===s.who);p.xp+=40;p.bank+=40;localStorage.setItem(k,JSON.stringify(s))})()"); W(A, 4000); LIVE_ and T('a game page on one, the app on the other: both count', doc()['xp'] == x1 * 2 + 40)
    LIVE_ and T('...and he stays signed in', bool(A.evaluate("localStorage.getItem('dz-token')")))
    A.goto(B + 'app/'); W(A, 6000); T('...and back in the app, still once', doc()['xp'] == x1 * 2 + 40 and A.evaluate('me().xp') == x1 * 2 + 40)
    print('page errors', ERRS)
print('PASSED', ok, 'FAILED', bad)
'''.replace('\\\\\\\\','\\\\'), 'devices', 'exec'))

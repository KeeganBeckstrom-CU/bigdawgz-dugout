"""The card game with REAL sign-in: a coach, a parent and two players on their own phones, against the local Postgres
(database bp, every supabase/*.sql file loaded; see HANDOFF, Testing). Run from test/ with the web server on 8765:
python3 tools/cards_signin_check.py     (BP_B=<address> checks a built copy of the live app instead)"""
import json, os, re, base64, sys
import psycopg2, psycopg2.extras
from playwright.sync_api import sync_playwright
B = os.environ.get('BP_B', 'http://localhost:8765/'); LIVE = 'BP_B' in os.environ; HERE = os.path.dirname(os.path.abspath(__file__))
DB = psycopg2.connect(host='localhost', dbname='bp', user='postgres', password='pg'); DB.autocommit = True
ok = 0; bad = []; ERRS = []; CALLS = []; LAG = {}
def T(n, c):
    global ok
    if c: ok += 1
    else: bad.append(n)
    print('PASS' if c else 'FAIL', n, flush=True)
def sql(q, a=None): cur = DB.cursor(); cur.execute(q, a); r = cur.fetchall() if cur.description else None; cur.close(); return r
TYPES = {}
def types(fn):
    if fn not in TYPES: TYPES[fn] = {n: t for r in sql("select p.proargnames, (select array_agg(format_type(t, null) order by o) from unnest(p.proargtypes) with ordinality x(t, o)) from pg_proc p where proname=%s", (fn,)) for n, t in zip(r[0] or [], r[1] or [])}
    return TYPES[fn]
def call(fn, args):
    cur = DB.cursor(); ty = types(fn)
    try:
        cur.execute('set role anon'); vals = [psycopg2.extras.Json(v) if ty.get(k) == 'jsonb' else v for k, v in args.items()]
        cur.execute('select to_jsonb(%s(%s))' % (fn, ', '.join('%s => %%s::%s' % (k, ty.get(k, 'text')) for k in args)), vals); r = cur.fetchone()[0]; return (400 if isinstance(r, dict) and r.get('code') == 'P0001' else 200), r   # a refused password is a reply marked 400 (basepaths-protect.sql)
    except psycopg2.Error as e:
        m = (e.pgerror or str(e)).split('\n')[0].replace('ERROR:  ', ''); return (404, {'message': 'Could not find the function ' + fn, 'code': 'PGRST202'}) if 'does not exist' in m else (400, {'message': m})
    finally: cur.execute('reset role'); cur.close()
def route(r):
    m = re.search(r'/rest/v1/rpc/(\w+)', r.request.url)
    if not m: return r.fulfill(status=404, content_type='application/json', body='{}')
    CALLS.append(m[1]); st, b = call(m[1], json.loads(r.request.post_data or '{}')); r.fulfill(status=st, content_type='application/json', body=json.dumps(b, default=str))
sql("delete from dg_orgs where name='Big Dawgz'"); sql("delete from dg_users where email like '%@shop.test'")
def user(n, name, role): return call('dz_signup', {'p_email': n + '@shop.test', 'p_pw': 'secret1', 'p_name': name, 'p_role': role})[1]['token']
co = user('coach', 'Coach K', 'coach'); org = call('dz_org_create', {'p_tok': co, 'p_name': 'Big Dawgz', 'p_age': '12U', 'p_year': 2027})[1]['id']; PID = {}
sql("update dg_orgs set brand=%s, brand_v=1 where id=%s", (json.dumps({'primary': '#6A3BD6', 'accent': '#FFC93D'}), org))
for n, nm, num in (('leo', 'Leo Carter', 7), ('max', 'Max Reed', 22)):
    user(n, nm, 'player'); u = sql('select id::text from dg_users where email=%s', (n + '@shop.test',))[0][0]; sql("insert into dg_members(org_id,account_id,role,status) values(%s,%s,'player','active')", (org, u))
    PID[n] = sql("insert into dg_players_all(org_id,name,num,pos,claimed_by,doc) values(%s,%s,%s,'SS',%s,%s) returning id::text", (org, nm, num, u, json.dumps({'bank': 1500, 'xp': 1500})))[0][0]
user('pat', 'Pat Reed', 'parent'); u = sql("select id::text from dg_users where email='pat@shop.test'")[0][0]; sql("insert into dg_members(org_id,account_id,role,status) values(%s,%s,'parent','active')", (org, u)); sql("insert into dg_links_all(org_id,parent_id,player_id,status) values(%s,%s,%s,'active')", (org, u, PID['max']))
sql("insert into dg_team_all(org_id,doc) values(%s,'{}') on conflict (org_id) do nothing", (org,))
# photos need a parent's OK (basepaths-protect.sql; protect_check.py tests the asking). Here it's already given, and okd() is the parent tapping Yes.
for k in PID.values(): sql('insert into dg_photo_ok(player_id,parent_id) values(%s,%s)', (k, u))
def okd(): sql('update dg_tcard set ok_at=now() where ok_at is null')
bank = lambda n: sql("select (doc->>'bank')::int from dg_players_all where id=%s", (PID[n],))[0][0]; nown = lambda n: sql('select count(*) from dg_tc_own where player_id=%s', (PID[n],))[0][0]
with sync_playwright() as p:
    kw = {'executable_path': '/usr/bin/google-chrome', 'args': ['--no-sandbox']} if os.path.exists('/usr/bin/google-chrome') else {}
    br = p.chromium.launch(**kw); W = lambda g, t=600: g.wait_for_timeout(t)
    def phone(who, note=False):
        c = br.new_context(**{k: v for k, v in p.devices['iPhone 13'].items() if k != 'default_browser_type'}); c.route(re.compile(r'https://xyteghqsegpbywmylmdz\.supabase\.co/.*'), route); c.route(re.compile(r'https?://(?!localhost)(?!xyteghqsegpbywmylmdz)'), lambda r: r.abort())
        if not note: c.add_init_script("try{localStorage.setItem('bp-cardnote-1-off','1');localStorage.setItem('test:bp-cardnote-1-off','1');localStorage.setItem('testreal:bp-cardnote-1-off','1')}catch(e){}"); 
        c.add_init_script("try{localStorage.setItem('test:bp-real','1');for(const k of ['bp-push-ask','test:bp-push-ask','testreal:bp-push-ask'])localStorage.setItem(k,String(Date.now()))}catch(e){}"); g = c.new_page(); g.set_default_timeout(9000); g.on('pageerror', lambda e: ERRS.append(who + ' ' + str(e)[:200])); g.on('dialog', lambda d: d.dismiss())
        g.goto(B + 'app/'); W(g, 2000); g.fill('#si-em', who + '@shop.test'); g.fill('#si-pw', 'secret1'); g.press('#si-pw', 'Enter'); W(g, 2200)
        if g.evaluate('view') == 'bphome': g.locator('.bpoopen').first.click(); W(g, 4000)
        return g
    def cards(g, tab=None):
        g.evaluate("go('zcards')"); W(g, 900)
        if tab: g.locator('.tc-tabs [data-tc="tab:%s"]' % tab).click(); W(g, 900)
    def wait(g, js, n=40):
        for _ in range(n):
            if g.evaluate(js): return True
            W(g, 250)
        return False
    ADD = "async u=>{const bl=await (await fetch(u)).blob();await zTeamCards.add([new File([bl],'me.jpg',{type:'image/jpeg'})])}"
    pic = lambda n: 'data:image/jpeg;base64,' + base64.b64encode(open(os.path.join(HERE, 'fixtures', 'card-photo-%d.jpg' % n), 'rb').read()).decode()
    L = phone('leo'); T('Leo is signed in on the team', L.evaluate("!!NET && me() && me().n") == 'Leo Carter'); cards(L)
    L.evaluate(ADD, pic(1)); W(L, 1500); okd(); L.evaluate('zTeamCards.refresh()'); W(L, 600); T('Leo\' photo is saved to the team', sql('select count(*) from dg_tcard where org_id=%s', (org,))[0][0] == 1 and L.locator('.tc-warn').count() == 0 and L.locator('.tc-set .tcd').count() == 13)
    T('drawn in the Big Dawgz purple and gold, not a guess', L.evaluate("zTeamCards.look().then(t=>t.a+t.place)") == '#d9b44aMICHIGAN')
    T('...but not in packs yet', sql("select meta->'pk' from dg_tcard where org_id=%s", (org,))[0][0] is None); L.evaluate("go('zcards');zTeamCards.V.tab='make';render()"); W(L, 500); L.locator('[data-tc^="pk:"]').first.click(); W(L, 500); L.locator('[data-tc="pkgo"]').click(); W(L, 1500); T('Leo taps Add to packs: all 13 are in, in the database', len(sql("select meta->'pk' from dg_tcard where org_id=%s", (org,))[0][0] or []) == 13)
    T('packs wait for the coach', L.locator('[data-tc="tab:packs"]').count() == 0)
    C = phone('coach'); cards(C, 'make'); T('the coach sees Leo\' cards, made on another phone', wait(C, "document.querySelectorAll('.tc-set .t-art[data-ok]').length>1"))
    C.locator('[data-tc="tab:packs"]').click(); W(C, 800); C.locator('[data-ts="pub:1"]').click(); W(C, 1800); C.evaluate("S.tc.mkt=true;save()"); W(C, 900); T('the coach turns packs on for the team', sql("select doc->'tc'->>'pub' from dg_team_all where org_id=%s", (org,))[0][0] == 'true')
    M = phone('max'); cards(M, 'make'); M.evaluate(ADD, pic(2)); W(M, 1500); okd(); M.evaluate('zTeamCards.refresh()'); W(M, 600); T('Max adds his', sql('select count(*) from dg_tcard where org_id=%s', (org,))[0][0] == 2)
    L.evaluate('zTeamCards.refresh()'); W(L, 900); T('Leo can\'t see Max\'s photo until it is added', L.evaluate('zTeamCards.photos().length') == 1)
    P = phone('pat'); P.evaluate("go('zcards');zTeamCards.V.tab='make';render()"); W(P, 500); P.locator('[data-tc^="pk:"]').first.click(); W(P, 500); P.locator('[data-tc="pkgo"]').click(); W(P, 1500); T('Max\'s parent adds his cards to packs', sql("select count(*) from dg_tcard where org_id=%s and jsonb_array_length(meta->'pk')=13", (org,))[0][0] == 2); cards(P); W(P, 800); T('a parent sees the kid\'s cards and the set, no packs', P.locator('[data-ts="open"]').count() == 0 and P.locator('.tc-set').count() == 1 and 'The team' in P.inner_text('#app main'))
    L.evaluate('netPull(false)'); W(L, 1500); L.evaluate('zCardShop.fresh()'); cards(L, 'packs'); T('Leo can open his free pack', 'Your first Team Pack' in L.inner_text('.ts-wait'))
    L.locator('.ts-wait [data-ts="buy1:team"]').click(); W(L, 2500); L.locator('.cp-pack').click(); W(L, 1800); L.locator('.cp-stack').click(); T('...the pack opens and the first card flips with its picture', wait(L, "(document.querySelector('.cp-card.cur.flip .cp-front img')||{}).naturalWidth>300")); L.locator('.cp-skip').click(); W(L, 1500); T('...4 cards, saved in the database', nown('leo') == 4 and L.locator('#cpack figure').count() == 4)
    L.locator('.cp-again').click(); W(L, 2600); L.locator('.cp-skip').click(); W(L, 900); L.locator('.cp-done').click(); W(L, 1500); T('...Open another: 300 XP, once', nown('leo') == 8 and L.evaluate('me().bank') == 1200); L.evaluate('netPull(false)'); W(L, 1500); L.evaluate('netPull(false)'); W(L, 1500); T('...still 1,200 XP after two syncs, here and in the database', L.evaluate('me().bank') == 1200 and bank('leo') == 1200)
    sql("update dg_tc_own set par='gold', sn=7 where u=(select u from dg_tc_own where player_id=%s order by at limit 1)", (PID['leo'],)); u = sql("select u::text, 'tc:'||d||'-'||photo from dg_tc_own where player_id=%s and par='gold' and sn=7", (PID['leo'],))[0]
    L.evaluate('zCardShop.load(true)'); W(L, 1200); L.locator('[data-tc="tab:binder"]').click(); W(L, 800); L.locator('.ts-grid [data-ts="card:%s"]' % u[1]).click(); W(L, 700); L.locator('[data-ts="sell:%s"]' % u[0]).click(); W(L, 300); price = int(L.get_attribute('#ts-price', 'min')) * 2; L.fill('#ts-price', str(price)); L.locator('[data-ts="list:%s"]' % u[0]).click(); W(L, 1500); T('Leo puts a Gold 7/50 up for sale', sql('select price from dg_tc_mkt where u=%s', (u[0],)) == [(price,)]); L.locator('.ts-close').click()
    M.evaluate('netPull(false)'); W(M, 1500); M.evaluate('zCardShop.fresh()'); cards(M, 'market'); T('Max sees it, from Leo Carter', 'from Leo Carter' in M.inner_text('.ts-shop')); M.locator('[data-ts="buy:%s"]' % u[0]).click(); W(M, 1200); M.locator('[data-ts^="pay:"]').click(); W(M, 2200)
    T('Max buys it and it\'s his', nown('max') == 1 and M.evaluate('me().bank') == 1500 - price and M.locator('#cpack').count() == 1); M.keyboard.press('Escape'); W(M, 300); M.keyboard.press('Escape'); W(M, 600)
    L.evaluate('netPull(false)'); W(L, 2000); T('Leo gets paid on his next sync, and a note about it', L.evaluate('me().bank') == 1200 + price and L.evaluate("me().shouts.some(s=>/Max Reed bought your card/.test(s.t))")); L.evaluate('netFlush()'); W(L, 900); T('...and it is saved', bank('leo') == 1200 + price)
    L.evaluate("rpc('dz_tc_list',{p_tok:TOK,p_u:zCardShop.state().own.filter(c=>c.par=='base')[0].u,p_price:200})"); W(L, 700)
    M.locator('[data-tc="tab:trades"]').click(); W(M, 700); M.locator('.ts-team button:not([disabled])').first.click(); W(M, 1500); M.locator('[data-ts^="want:"]').first.click(); M.locator('[data-ts^="give:"]').first.click(); M.locator('[data-ts="send"]').click(); W(M, 1500); T('Max offers a trade', sql("select count(*) from dg_tc_offer where status='open' and org_id=%s", (org,))[0][0] == 1)
    L.evaluate('zCardShop.load(true)'); W(L, 1200); L.evaluate("go('me')"); W(L, 600); T('Leo sees "1 trade offer waiting" on Me', '1 trade offer waiting' in L.inner_text('#app')); cards(L, 'trades'); L.locator('[data-ts^="yes:"]').click(); W(L, 300); L.locator('[data-ts^="yes:"]').click(); W(L, 1800); T('...accepts, and the Gold comes back to him', sql('select player_id::text from dg_tc_own where u=%s', (u[0],))[0][0] == PID['leo'] and nown('max') == 1)
    C.evaluate('zCardShop.load(true)'); W(C, 1200); C.locator('[data-tc="tab:market"]').click(); W(C, 900); T('the coach sees the sale in the log', 'Max Reed bought it from Leo Carter' in C.inner_text('#app main')); C.locator('[data-ts="mkt:0"]').click(); W(C, 1800); T('the coach closes the market', sql("select doc->'tc'->>'mkt' from dg_team_all where org_id=%s", (org,))[0][0] == 'false')
    n1 = nown('leo'); C.evaluate("setWho(S.players.find(p=>p.n=='Leo Carter').id,1)"); W(C, 1200); cards(C, 'binder'); W(C, 1500); T('the coach looks through Leo\' eyes: his real binder', C.locator('.ts-prog').count() == 1 and str(n1) + ' card' in C.inner_text('.ts-prog')); C.locator('.tc-tabs [data-tc="tab:packs"]').click(); W(C, 500); C.evaluate("zCardShop.waiting()"); C.locator('[data-ts="pack:team"]').click(); W(C, 400); C.locator('[data-ts="buy1:team"]').click(force=True); W(C, 700); C.locator('.ts-close').click(); T('...and a preview can\'t open his packs', nown('leo') == n1 and C.locator('#cpack').count() == 0)
    r = L.evaluate("rpc('dz_tc_list',{p_tok:TOK,p_u:zCardShop.state().own[0].u,p_price:50}).then(()=>'ok',e=>e.message)"); T('...and the database holds to it', r == 'market_off')
    if 1:
        C = phone('coach'); cards(C, 'packs'); C.locator('#ts-gv').select_option(PID['leo']); C.locator('[data-ts="hand"]').click(); W(C, 300); C.locator('[data-ts="hand"]').click(); W(C, 1500); T('the coach gives Leo a pack', sql("select count(*) from dg_inbox_all where player_id=%s and item->>'kind'='tcgift'", (PID['leo'],))[0][0] == 1)
        n2 = nown('leo'); L.evaluate('netPull(false)'); W(L, 2500); L.evaluate("go('home')"); W(L, 700); T('...Leo hears about it on Today', L.locator('.lvgift').count() == 1 and L.evaluate("me().shouts.some(s=>/coach gave you/.test(s.t))")); L.locator('.lvgift').click(); W(L, 2500); L.locator('.cp-skip').click(); W(L, 900); L.locator('.cp-done').click(); W(L, 1200); T('...and opens it', nown('leo') == n2 + 4 and L.locator('.ts-wait').count() == 0)
        L.evaluate("me().hw=[{id:'h1',aid:'hwx',on:today(),due:today()}];me().dayPack='';doDrill(me(),'h1',0)"); W(L, 3000); cards(L, 'packs'); W(L, 800); L.locator('[data-ts="hw"]').click(); W(L, 2500); L.locator('.cp-skip').click(); W(L, 900); L.locator('.cp-done').click(); W(L, 1200); T('a finished homework day opens one real pack', nown('leo') == n2 + 8 and L.evaluate("rpc('dz_tc_hw',{p_tok:TOK}).then(()=>'ok',e=>e.message)") == 'had_it')
        cards(L, 'packs'); b1 = L.evaluate('me().bank'); L.locator('[data-ts="pack:mate"]').click(); W(L, 600); L.locator('#ts-mate').select_option('p:' + PID['max']); L.locator('[data-ts="buy1:mate"]').click(); W(L, 2500); L.locator('.cp-skip').click(); W(L, 900); L.locator('.cp-done').click(); W(L, 1200); T('Pick a Player: three of Max, 400 XP', nown('leo') == n2 + 11 and L.evaluate('me().bank') == b1 - 400 and L.evaluate("zCardShop.state().own.slice(0,3).every(c=>zTeamCards.get(c.id).n==='Max Reed')"))
    n0 = nown('leo') + nown('max'); cards(M, 'make'); M.locator('[data-tc^="rm:"]').click(); W(M, 300); M.locator('[data-tc^="rm:"]').click(); W(M, 1500); T('Max removes his photo: every card made from it is gone', sql("select count(*) from dg_tcard where org_id=%s", (org,))[0][0] == 1 and sql("select count(*) from dg_tc_own where org_id=%s and photo not in (select id from dg_tcard)", (org,))[0][0] == 0)
    L.evaluate('netPull(false)'); W(L, 1500); L.evaluate('zTeamCards.refresh()'); W(L, 600); L.evaluate('zCardShop.load(true)'); cards(L, 'binder'); W(L, 900); T('...and Leo\' binder still works', L.locator('.ts-prog').count() == 1 and L.locator('.ts-grid .tc-cell').count() == 13)
    # the one-time note about pictures and new cards (Dec 26)
    for w_ in ('leo', 'pat', 'coach'):
        q_ = phone(w_, True); T('note: ' + w_ + ' sees it after opening the app', wait(q_, "/Upload pictures and see new cards/.test((document.querySelector('#ts-sheet')||{}).innerText||'')"))
        if w_ == 'leo': q_.locator('.ts-later').click()
        else: q_.locator('[data-ts="noteadd"]').click(); W(q_, 700); T('...the button goes to Add a photo', q_.evaluate('view') == 'zcards' and q_.locator('#tc-files').count() == 1)
        q_.goto('about:blank'); q_.goto(B + 'app/'); W(q_, 7000); T('...and not a second time', q_.locator('#ts-sheet').count() == 0); q_.context.close()
    # the season pass, for real: coach's phone -> database -> players' phones
    for q_ in {id(x): x for x in (L, M, P, C)}.values(): q_.context.close()   # a second phone left open saves its whole copy every 15 seconds and would undo the first one's
    C = phone('coach'); HASPASS = C.evaluate('!!window.zPass')   # the live copy goes out without it (Dec 26)
    if not HASPASS:
        cards(C); T('no season pass anywhere: coach', 'eason pass' not in C.inner_text('#app main')); C.evaluate("go('zteam')"); W(C, 500); T('...not on Team management', 'eason pass' not in C.inner_text('#app main'))
        for w_, v_ in [('leo', 'home'), ('leo', 'me'), ('pat', 'fam'), ('pat', 'zpm')]:
            q_ = phone(w_); q_.evaluate("v=>go(v)", v_); W(q_, 700); T('...nor for ' + w_ + ' on ' + v_, 'eason pass' not in q_.inner_text('#app main'))
    if HASPASS:
        C = phone('coach'); cards(C, 'pass'); C.locator('[data-sp="on:1"]').click(); W(C, 1800); D0 = lambda: sql("select doc->'tc'->'sp' from dg_team_all where org_id=%s", (org,))[0][0]; T('pass: the coach turns it on for the team', (D0() or {}).get('on') is True)
        C.evaluate("S.tc.sp.goal=2;save()"); W(C, 1500); L = phone('leo'); cards(L); L.evaluate("zTeamCards.V.tab='pass';render()"); W(L, 700); T('pass: Leo sees it', L.locator('.sp-path li').count() == 18)
        L.evaluate("(()=>{const a=Object.values(DR).filter(d=>d.c==='hit').slice(0,2);a.forEach(d=>doDrill(me(),d.id))})()"); wait(L, "me().sp.n===1"); W(L, 1800); T('pass: two drills save a stop to the database', sql("select doc->'sp'->>'n' from dg_players_all where id=%s", (PID['leo'],))[0][0] == '1')
        n0 = nown('leo'); L.evaluate("render()"); W(L, 500); L.locator('.sp-hero [data-sp="stop:1"]').click(); W(L, 400); L.locator('[data-sp="pack:s1"]').click(); W(L, 2500); T('pass: his pack opens, 4 cards in the database', L.locator('#cpack').count() == 1 and nown('leo') == n0 + 4); L.locator('.cp-skip').click(); W(L, 500); L.locator('.cp-done').click(); W(L, 1200)
        T('pass: the same stop can\'t pay twice, even from another phone', call('dz_tc_pass', {'p_tok': L.evaluate('TOK'), 'p_what': 's1'})[1]['message'] == 'had_it')
        M = phone('max'); cards(M); M.evaluate("(()=>{const a=Object.values(DR).filter(d=>d.c==='field').slice(0,2);a.forEach(d=>doDrill(me(),d.id))})()"); W(M, 1800); M.evaluate("zTeamCards.V.tab='pass';zCardShop.load(true);render()"); T('pass: with both boys\' stops the team reaches first', wait(M, "!!document.querySelector('[data-sp=\"team:1\"]')"))
        n1 = nown('max'); M.locator('[data-sp="team:1"]').click(); W(M, 2500); T('pass: the team pack pays Max', nown('max') == n1 + (4 if sql('select count(*) from dg_tcard where org_id=%s', (org,))[0][0] else 0)); M.locator('.cp-skip').click(); W(M, 400); M.locator('.cp-done').click()
        cards(C, 'pass'); C.locator('#sp-who').select_option(PID['leo']); C.locator('#sp-why').select_option('Great teammate'); C.locator('[data-sp="give"]').click(); W(C, 300); C.locator('[data-sp="give"]').click(); W(C, 1500); L.evaluate("netPull(false)"); T('award: from coach\'s phone to Leo\'', wait(L, "zPass.st(me()).aw.some(a=>a.w==='Great teammate')"))
        L.evaluate("zTeamCards.V.tab='pass';go('zcards')"); T('award: drawn with his photo', wait(L, "!!document.querySelector('img[data-aw][src]')"))
        L.locator('.sp-path').scroll_into_view_if_needed(); L.evaluate("zTeamCards.photos()[0]&&0"); P = phone('pat'); cards(P); P.locator('[data-tc="tab:pass"]').click(); W(P, 900); T('pass: a parent sees his own player\'s pass, look only', '1' == P.inner_text('.sp-mid b') and P.locator('.sp-hero .cta').count() == 0)
        r = call('dz_tc_award', {'p_tok': P.evaluate('TOK'), 'p_player': PID['leo'], 'p_why': 'Hustle'}); T('award: a parent can\'t give one', r[0] != 200)
    T('no page errors', not ERRS); print(ERRS)
sql("delete from dg_orgs where name='Big Dawgz'"); sql("delete from dg_users where email like '%@shop.test'")
print('\nPASSED', ok, 'FAILED', bad); sys.exit(1 if bad else 0)

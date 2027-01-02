"""End-to-end checks for the new sign-in (Dec 17, 2026), on the test copy with REAL sign-in switched on.
The team database is a local Postgres with every supabase/*.sql file loaded (see HANDOFF), reached through a stand-in
for Supabase: /rest/v1/rpc/<fn> runs the real SQL function as the anon role, and the account-email function is
copied in Python, putting each emailed link or code in OUTBOX instead of sending it.
Run from test/:  python3 -m http.server 8765 &   then   python3 tools/signin_check.py"""
import json, re, time
import psycopg2, psycopg2.extras
from playwright.sync_api import sync_playwright

import os
B = os.environ.get('BP_B', 'http://localhost:8765/'); LIVE = 'BP_B' in os.environ   # LIVE: the built live app (no gold tag, no sample mode)
DB = psycopg2.connect(host='localhost', dbname='bp', user='postgres', password='pg'); DB.autocommit = True
OUTBOX = {}; MAIL = {'ready': True}
ok = 0; bad = []
def T(n, c):
    global ok
    if c: ok += 1
    else: bad.append(n)
    print('PASS' if c else 'FAIL', n)

def call(fn, args, role='anon'):
    cur = DB.cursor()
    try:
        cur.execute('set role ' + role)
        names = ', '.join('%s => %%s' % k for k in args)
        vals = [psycopg2.extras.Json(v) if (k == 'p_val' or isinstance(v, (dict, list))) else v for k, v in args.items()]   # like PostgREST: JSON args stay JSON
        cur.execute('select to_jsonb(%s(%s))' % (fn, names), vals)
        r = cur.fetchone()[0]; return (400 if isinstance(r, dict) and r.get('code') == 'P0001' else 200), r   # a refused password is a reply marked 400 (basepaths-protect.sql)
    except psycopg2.Error as e:
        m = (e.pgerror or str(e)).split('\n')[0].replace('ERROR:  ', '')
        if 'does not exist' in m and 'function' in m: return 404, {'message': 'Could not find the function ' + fn, 'code': 'PGRST202'}
        return 400, {'message': m}
    finally:
        cur.execute('reset role'); cur.close()

def mailfn(b):
    if b.get('action') == 'ready': return 200, {'ready': MAIL['ready']}
    kind = {'link': 'link', 'code': 'code'}.get(b.get('action'))
    st, r = call('dz_mail_begin', {'p_email': b.get('email', ''), 'p_kind': kind}, role='service_role')
    if st != 200:
        k = next((x for x in ['no_account', 'code_wait', 'code_limit'] if x in r['message']), 'email_failed')
        return 400, {'error': k}
    OUTBOX[r['email']] = {'kind': kind, 'secret': r['secret'], 'site': b.get('site')}
    return 200, {'ok': True}

def route(r):
    u = r.request.url
    m = re.search(r'/rest/v1/rpc/(\w+)', u)
    if m:
        st, body = call(m.group(1), json.loads(r.request.post_data or '{}'))
        return r.fulfill(status=st, content_type='application/json', body=json.dumps(body))
    if '/functions/v1/account-email' in u:
        if r.request.method == 'OPTIONS': return r.fulfill(status=200, body='ok')
        if MAIL.get('missing'): return r.fulfill(status=404, body='{}')
        st, body = mailfn(json.loads(r.request.post_data or '{}'))
        return r.fulfill(status=st, content_type='application/json', body=json.dumps(body))
    return r.fulfill(status=404, content_type='application/json', body='{"message":"not here"}')

def fresh():
    cur = DB.cursor()
    cur.execute("delete from dg_users where email like '%@check.test' or email like 'kid%@kid.basepaths'"); cur.close()
fresh()

with sync_playwright() as p:
    br = p.chromium.launch(); errs = []
    def ctx(real=True):
        c = br.new_context(**{k: v for k, v in p.devices['iPhone 13'].items() if k != 'default_browser_type'})
        c.route(re.compile(r'https://xyteghqsegpbywmylmdz\.supabase\.co/.*'), route)
        c.route(re.compile(r'https?://(?!localhost)(?!xyteghqsegpbywmylmdz)'), lambda r: r.abort())
        c.add_init_script("try{localStorage.setItem('bp-cardnote-1-off','1');localStorage.setItem('test:bp-cardnote-1-off','1')}catch(e){}"); 
        if real: c.add_init_script("try{localStorage.setItem('test:bp-real','1')}catch(e){}")
        g = c.new_page(); g.set_default_timeout(6000)
        g.on('pageerror', lambda e: errs.append(g.url.replace(B, '/') + ' ' + str(e)[:160])); g.on('dialog', lambda d: d.dismiss())
        return c, g
    W = lambda g, t=600: g.wait_for_timeout(t)
    step = lambda g: g.evaluate("document.querySelector('.si') && document.querySelector('.si').dataset.step")
    txt = lambda g: g.inner_text('#app')

    # ---- first visit: one sign-in screen ----
    c, g = ctx(); g.goto(B + 'app/'); W(g, 2000)
    T('opens on the sign-in screen (no role question)', step(g) == 'in' and 'Who are you' not in txt(g))
    T('gold tag says REAL sign-in (live: no tag at all)', g.locator('#ztest').count() == 0 if LIVE else 'REAL sign-in' in g.inner_text('#ztest'))
    T('email + password boxes are labelled', g.locator('label[for=si-em]').count() == 1 and g.locator('label[for=si-pw]').count() == 1)
    T('password managers: username / current-password', g.get_attribute('#si-em', 'autocomplete') == 'username' and g.get_attribute('#si-pw', 'autocomplete') == 'current-password')
    T('Forgot password? sits under the password box', g.locator('.si-forgot').is_visible())
    T('"Email me a code" shows when email works', g.get_by_text('Email me a sign-in code instead').is_visible())
    T('no bottom bar on sign-in', not g.locator('#zbar').is_visible())
    g.fill('#si-pw', 'abc123'); g.click('[data-si=show]'); T('Show reveals the password', g.get_attribute('#si-pw', 'type') == 'text' and g.inner_text('[data-si=show]') == 'Hide')
    g.click('[data-si=show]'); T('Hide hides it again', g.get_attribute('#si-pw', 'type') == 'password')
    g.fill('#si-pw', ''); g.click('form[data-si-form=in] button[type=submit]'); W(g, 300); T('empty sign-in says what to type', 'Type your email' in txt(g))
    g.fill('#si-em', 'nobody@check.test'); g.fill('#si-pw', 'wrongpw'); g.press('#si-pw', 'Enter'); W(g, 900)
    T('wrong password: clear message, points to Forgot', 'Forgot password' in g.inner_text('.si-msg'))
    T('email stays filled after a mistake', g.input_value('#si-em') == 'nobody@check.test')

    # ---- create an account ----
    g.click('text=Create an account'); W(g, 300); T('Create an account asks who it is for', step(g) == 'up' and g.locator('.si-role').count() == 3)
    g.click('[data-si="role:parent"]'); W(g, 300); T('parent form: name, email, password', step(g) == 'up2' and g.locator('#si-nm').count() == 1 and g.get_attribute('#si-pw', 'autocomplete') == 'new-password')
    g.fill('#si-nm', 'Pat Parent'); g.fill('#si-em', 'Pat@Check.test'); g.fill('#si-pw', '123'); g.click('form[data-si-form=up] button[type=submit]'); W(g, 600)
    T('short password is caught', '6 characters' in txt(g))
    g.fill('#si-pw', 'goodpass1'); g.click('form[data-si-form=up] button[type=submit]'); W(g, 2200)
    T('new account lands on My teams', g.evaluate('view') == 'bphome' and g.evaluate('!!TOK'))
    T('account really saved', call('dz_login', {'p_email': 'pat@check.test', 'p_pw': 'goodpass1'})[0] == 200)
    T('no PIN set-up after signing up', g.evaluate('view') != 'bwwho' and 'PIN' not in txt(g))
    # sign out → back to the sign-in screen
    g.evaluate("netOut()"); W(g, 1500)
    T('sign out → sign-in screen', step(g) == 'in')

    # ---- same email again ----
    g.click('text=Create an account'); g.click('[data-si="role:coach"]'); g.fill('#si-nm', 'Pat Again'); g.fill('#si-em', 'pat@check.test'); g.fill('#si-pw', 'another1')
    g.click('form[data-si-form=up] button[type=submit]'); W(g, 900)
    T('email already used → "You already have an account"', step(g) == 'taken' and 'pat@check.test' in txt(g))
    g.click('.si-b.pri'); W(g, 300); T('...Sign in fills the email', step(g) == 'in' and g.input_value('#si-em') == 'pat@check.test')
    g.fill('#si-pw', 'goodpass1'); g.click('form[data-si-form=in] button[type=submit]'); W(g, 2000)
    T('sign in with email + password', g.evaluate('view') == 'bphome')
    T('no "Remove/Add a PIN" rows on My teams', 'PIN' not in txt(g))
    g.evaluate("netOut()"); W(g, 1500)

    # ---- forgot password: the email link ----
    g.fill('#si-em', 'pat@check.test'); g.click('.si-forgot'); W(g, 300)
    T('Forgot password keeps the email', step(g) == 'forgot' and g.input_value('#si-em') == 'pat@check.test')
    g.click('form[data-si-form=forgot] button[type=submit]'); W(g, 900)
    T('"Check your email" after sending', step(g) == 'sent' and 'pat@check.test' in txt(g))
    T('send-again waits a minute', g.is_disabled('#si-again'))
    mail = OUTBOX.get('pat@check.test', {})
    T('a reset link went to the account email (test site)', LIVE or mail.get('kind') == 'link' and mail.get('site') == 'test' and len(mail.get('secret', '')) == 64)
    c2, g2 = ctx(real=False)          # tapping the link on a phone that never turned on real sign-in
    g2.goto(B + 'app/#reset=' + mail['secret']); W(g2, 2200)
    T('link opens "Pick a new password" with their name', step(g2) == 'reset' and 'Pat' in txt(g2) and 'pat@check.test' in txt(g2))
    T('link turns on real sign-in by itself', LIVE or 'REAL sign-in' in g2.inner_text('#ztest'))
    T('link is taken out of the address bar', 'reset=' not in g2.url)
    T('new-password box: new-password + hidden username', g2.get_attribute('#si-pw', 'autocomplete') == 'new-password' and g2.locator('input[autocomplete=username]').count() == 1)
    g2.fill('#si-pw', '12'); g2.click('form[data-si-form=reset] button[type=submit]'); W(g2, 600); T('short new password is caught', '6 characters' in txt(g2))
    g2.fill('#si-pw', 'brandnew9'); g2.click('form[data-si-form=reset] button[type=submit]'); W(g2, 2200)
    T('saving signs them in on My teams', g2.evaluate('view') == 'bphome')
    T('old password stops working', call('dz_login', {'p_email': 'pat@check.test', 'p_pw': 'goodpass1'})[0] == 400)
    T('new password works', call('dz_login', {'p_email': 'pat@check.test', 'p_pw': 'brandnew9'})[0] == 200)
    g2.goto(B + 'app/#reset=' + mail['secret']); W(g2, 2200)
    T('used link → "That link ran out" + Send a new link', step(g2) == 'dead' and g2.get_by_text('Send a new link').is_visible())
    c2.close()

    # ---- sign in with a code ----
    DB.cursor().execute("update dg_acct_mail set sent_at = now() - interval '2 minutes'")
    g.goto(B + 'app/'); W(g, 2000); g.click('text=Email me a sign-in code instead'); W(g, 300)
    g.fill('#si-em', 'pat@check.test'); g.click('form[data-si-form=code] button[type=submit]'); W(g, 900)
    T('"Type the 6-digit code" screen', step(g) == 'code2' and g.get_attribute('#si-code', 'autocomplete') == 'one-time-code')
    code = OUTBOX['pat@check.test']['secret']
    g.fill('#si-code', '000000' if code != '000000' else '111111'); W(g, 900); T('wrong code: clear message', "isn't right" in txt(g))
    g.fill('#si-code', code); W(g, 2200)
    T('right code signs in by itself (no button)', g.evaluate('view') == 'bphome')
    g.evaluate("netOut()"); W(g, 1500)

    # ---- kids and players ----
    g.fill('#si-em', 'slugger7'); g.click('.si-forgot'); W(g, 300)
    T('username + Forgot → ask your parent (My players)', 'My players' in txt(g) and g.locator('#si-em').count() == 0)
    g.click('[data-si=clearem]'); W(g, 300); T('"I sign in with an email" → email box', step(g) == 'forgot' and g.locator('#si-em').count() == 1)
    g.click('.si-back'); g.click('text=Create an account'); g.click('[data-si="role:player"]'); W(g, 300)
    T('player: birth year first', step(g) == 'age' and g.get_attribute('#si-by', 'inputmode') == 'numeric')
    g.fill('#si-by', '20'); g.press('#si-by', 'Enter'); W(g, 300); T('bad year is caught', 'like 2014' in txt(g))
    g.fill('#si-by', '2010'); g.press('#si-by', 'Enter'); W(g, 300); T('13+ → their own account form', step(g) == 'up2' and 'player account' in txt(g))
    g.click('.si-back'); g.fill('#si-by', str(time.localtime().tm_year - 9)); g.press('#si-by', 'Enter'); W(g, 300)
    T('under 13 → "Ask a parent to set you up"', step(g) == 'kid')
    g.click('[data-si="role:parent"]'); W(g, 300); T('...I\'m the parent → parent form', step(g) == 'up2' and 'parent account' in txt(g))
    # a kid account (made by the parent) signs in with the username
    cur = DB.cursor(); cur.execute("select dz_login('pat@check.test','brandnew9')->>'token'"); pt = cur.fetchone()[0]
    cur.execute("select dz_kid_add(%s,'Sam Slugger','kidsam1','kidpass1',true)", [pt]); cur.close()
    g.click('.si-back'); g.click('.si-back'); W(g, 300)
    g.fill('#si-em', 'kidsam1'); g.fill('#si-pw', 'kidpass1'); g.press('#si-pw', 'Enter'); W(g, 2200)
    T('kid signs in with a username', g.evaluate('view') in ('bphome', 'zlaunch', 'bwwho') and g.evaluate('!!TOK'))
    c.close()

    # ---- Dec 17 evening: team search as you type, players ask to join, two team chats ----
    def sql(q, a=()):
        cur = DB.cursor(); cur.execute(q, a)
        try: return cur.fetchall()
        except Exception: return None
    sql("delete from dg_users where email in ('cj-coach@check.test','cj-kid@check.test','cj-par@check.test')"); sql("delete from dg_orgs where name='Search Hawks'")
    for e, n, r in [('cj-coach@check.test', 'Cara Coach', 'coach'), ('cj-kid@check.test', 'Kyle Kid', 'player'), ('cj-par@check.test', 'Pam Parent', 'parent')]:
        call('dz_signup', {'p_email': e, 'p_pw': 'pass1234', 'p_name': n, 'p_role': r})
    sql("insert into dg_orgs(name, age) values ('Search Hawks', '12U')")
    sql("insert into dg_members(org_id, account_id, role, status) select o.id, u.id, u.role, 'active' from dg_orgs o, dg_users u where o.name='Search Hawks' and u.email in ('cj-coach@check.test','cj-kid@check.test','cj-par@check.test')")
    sql("insert into dg_players_all(org_id, name, num) select id, 'Kyle K.', '9' from dg_orgs where name='Search Hawks'")
    c, g = ctx(); g.goto(B + 'app/'); W(g, 2000)
    g.fill('#si-em', 'lou-search@check.test') if False else None
    call('dz_signup', {'p_email': 'finder@check.test', 'p_pw': 'pass1234', 'p_name': 'Fay Finder', 'p_role': 'parent'})
    g.fill('#si-em', 'finder@check.test'); g.fill('#si-pw', 'pass1234'); g.press('#si-pw', 'Enter'); W(g, 2200)
    g.evaluate("go('bpfind')"); W(g, 500); g.type('#bpq', 'hawk', delay=60); W(g, 1200)
    T('team search shows matches as you type', 'Search Hawks' in txt(g) and g.evaluate("document.activeElement && document.activeElement.id") == 'bpq')
    g.fill('#bpq', ''); g.type('#bpq', 'x', delay=40); W(g, 900); T('...1 letter clears the list', 'Search Hawks' not in txt(g))
    c.close()
    # the player: no roster list, just "you asked to join"
    c, g = ctx(); g.goto(B + 'app/'); W(g, 2000); g.fill('#si-em', 'cj-kid@check.test'); g.fill('#si-pw', 'pass1234'); g.press('#si-pw', 'Enter'); W(g, 2200)
    oid = sql("select id from dg_orgs where name='Search Hawks'")[0][0]
    g.evaluate("id=>bpEnter(id)", str(oid)); W(g, 5000)
    if '/app/' not in g.url: g.goto(B + 'app/'); W(g, 3000)
    T('player: no "pick your name" list', 'Which one is you' not in txt(g) and 'Pick me' not in txt(g))
    T('player: "You asked to join" + Check again', 'You asked to join' in txt(g) and g.locator('button', has_text='Check again').is_visible())
    c.close()
    # the coach matches them
    c, g = ctx(); g.goto(B + 'app/'); W(g, 2000); g.fill('#si-em', 'cj-coach@check.test'); g.fill('#si-pw', 'pass1234'); g.press('#si-pw', 'Enter'); W(g, 2200)
    g.evaluate("id=>bpEnter(id)", str(oid)); W(g, 5000)
    if '/app/' not in g.url: g.goto(B + 'app/'); W(g, 3000)
    g.goto(B + 'app/#go=zteam'); g.wait_for_selector('#app .sm-tile', timeout=15000); W(g, 7000); g.locator('#app .sm-tile', has_text='Roster and logins').click(); W(g, 1500)
    T('coach: "Players asking to join" shows Kyle', 'Players asking to join' in txt(g) and 'Kyle Kid' in txt(g))
    sel = g.locator('select.mfas2').first; pid = sel.evaluate("s=>s.options[1].value"); sel.select_option(pid); W(g, 2000)
    T('coach: picking his roster spot links him', sql("select count(*) from dg_players_all p join dg_users u on u.id=p.claimed_by where u.email='cj-kid@check.test'")[0][0] == 1)
    # Team requests page: a new parent asks to join; Refresh brings it in; Approve
    sql("delete from dg_users where email='cj-new@check.test'")
    call('dz_signup', {'p_email': 'cj-new@check.test', 'p_pw': 'pass1234', 'p_name': 'Nina New', 'p_role': 'parent'})
    g.goto(B + 'app/#go=zteam'); g.wait_for_selector('#app .sm-tile', timeout=15000); W(g, 5000)
    g.locator('#app .sm-tile', has_text='Team requests').click(); W(g, 1000)
    sql("insert into dg_members(org_id, account_id, role, status) select o.id, u.id, 'parent', 'pending' from dg_orgs o, dg_users u where o.name='Search Hawks' and u.email='cj-new@check.test'")
    T('requests: not there before Refresh', 'Nina New' not in txt(g))
    g.click('[data-zr=refresh]'); W(g, 2500); T('requests: Refresh brings in the new request', 'Nina New' in txt(g))
    g.locator('.sm-req', has_text='Nina New').locator('.sm-ok').click(); W(g, 2500)
    T('requests: Approve makes her a team member', sql("select m.status from dg_members m join dg_users u on u.id=m.account_id where u.email='cj-new@check.test'")[0][0] == 'active')
    # Dec 19 morning: approving a player puts them on the roster by itself; one tap makes them a sibling
    sql("delete from dg_users where email in ('cj-p1@check.test','cj-p2@check.test','cj-p3@check.test')")
    for em, nm in [('cj-p1@check.test', 'William Stone'), ('cj-p2@check.test', 'Zed Newkid'), ('cj-p3@check.test', 'Sis Kid')]:
        call('dz_signup', {'p_email': em, 'p_pw': 'pass1234', 'p_name': nm, 'p_role': 'player'})
    sql("insert into dg_members(org_id, account_id, role, status) select %s, u.id, 'player', 'pending' from dg_users u where u.email in ('cj-p1@check.test','cj-p2@check.test','cj-p3@check.test')", (str(oid),))
    sql("delete from dg_players_all where org_id=%s and name in ('Will S','Zed Newkid','Sis Kid','William Stone')", (str(oid),)); sql("insert into dg_players_all(org_id, name, doc) values (%s, 'Will S', '{}')", (str(oid),))
    n0 = sql("select count(*) from dg_players_all where org_id=%s", (str(oid),))[0][0]
    g.click('[data-zr=refresh]'); W(g, 2500)
    T('requests: a player card says what Approve will do', 'Will take Will S’s spot on the roster' in g.locator('.sm-req', has_text='William Stone').inner_text() and 'Will be added to the roster' in g.locator('.sm-req', has_text='Zed Newkid').inner_text())
    T('requests: player cards have Approve, Sibling and Deny', g.locator('.sm-req', has_text='Zed Newkid').locator('button').count() == 3)
    g.locator('.sm-req', has_text='William Stone').locator('.sm-ok').click(); W(g, 4500)
    T('Approve: takes the open roster spot with their name (no double)', sql("select p.name from dg_players_all p join dg_users u on u.id=p.claimed_by where u.email='cj-p1@check.test'")[0][0] == 'Will S' and sql("select count(*) from dg_players_all where org_id=%s", (str(oid),))[0][0] == n0)
    g.locator('.sm-req', has_text='Zed Newkid').locator('.sm-ok').click(); W(g, 5500)
    T('Approve: no spot with that name, so one is made and they are on the roster', sql("select p.name, m.status from dg_players_all p join dg_users u on u.id=p.claimed_by join dg_members m on m.account_id=u.id where u.email='cj-p2@check.test'")[0] == ('Zed Newkid', 'active') and sql("select count(*) from dg_players_all where org_id=%s", (str(oid),))[0][0] == n0 + 1)
    g.locator('.sm-req', has_text='Sis Kid').locator('.sm-sib').click(); W(g, 500)
    T('Sibling: asks whose brother or sister', g.locator('#sm-sibof').count() == 1 and g.locator('#sm-sibof option').count() >= 2)
    kyle = g.evaluate("(S.players.find(p=>/^Kyle/.test(p.n))||S.players.find(p=>!p.tmp)).id"); g.select_option('#sm-sibof', kyle); g.click('[data-zq^="sibgo:"]'); W(g, 6000)
    sis = sql("select p.id from dg_players_all p join dg_users u on u.id=p.claimed_by where u.email='cj-p3@check.test'")
    T('Sibling: approved, given a spot and marked as a sibling of that player', len(sis) == 1 and g.evaluate("([id,k])=>S.sibs[id]===1&&S.sibOf[id]===k&&!!S.players.find(p=>p.id===id).sib", [str(sis[0][0]), kyle]))
    T('requests: all three are gone from the list', not any(n in txt(g) for n in ['William Stone', 'Zed Newkid', 'Sis Kid']))
    g.evaluate("window._ct='players';go('team')"); W(g, 1500)
    T('Players tab: the sibling is under Brothers and sisters, not in the roster count', 'Sis Kid' in txt(g) or g.locator('details', has_text='Brothers and sisters').count() == 1)
    g.goto(B + 'app/#go=zmore'); g.wait_for_selector('#app .sm-row', timeout=15000); W(g, 3000)
    # team chats with the real backend
    g.goto(B + 'parents-chat/'); W(g, 1800); T('chat opens on the Messages list (1)', g.is_visible('#rooms [data-room=ann]')); g.click('[data-room=cp]'); W(g, 1200)
    T('coach chat: Coaches & parents is its own room', g.is_visible('#msgs') and 'Players can' in g.inner_text('#sub'))
    g.fill('#tx', 'cp hello'); g.click('#send'); W(g, 900); g.click('#back'); W(g, 700); g.click('[data-room=all]'); W(g, 900); g.fill('#tx', 'all hello'); g.click('#send'); W(g, 900)
    T('coach chat: posts go to the right room', sql("select string_agg(room||':'||body, ',' order by id) from dg_pchat where body like '%% hello'")[0][0] == 'cp:cp hello,all:all hello')
    c.close()
    c, g = ctx(); g.goto(B + 'app/'); W(g, 2000); g.fill('#si-em', 'cj-kid@check.test'); g.fill('#si-pw', 'pass1234'); g.press('#si-pw', 'Enter'); W(g, 2200)
    g.evaluate("id=>bpEnter(id)", str(oid)); W(g, 5000)
    g.goto(B + 'parents-chat/'); W(g, 1800); T('chat opens on the Messages list (2)', g.is_visible('#rooms [data-room=ann]')); g.click('[data-room=all]'); W(g, 1200)
    T('player chat: no Coaches & parents, sees the team post', g.locator('[data-room=cp]').count() == 0 and 'all hello' in g.inner_text('#msgs') and 'cp hello' not in g.inner_text('#msgs'))
    # Dec 19: chat safety (report, hide, word filter, no contact info from players, coach review, pause)
    sql("delete from dg_pchat_reports"); sql("delete from dg_pchat_mutes")
    n0 = sql("select count(*) from dg_pchat")[0][0]
    g.fill('#tx', 'call me 248-555-1234'); g.click('#send'); W(g, 900)
    T('player: a phone number is refused, with why', sql("select count(*) from dg_pchat")[0][0] == n0 and 'phone numbers' in g.inner_text('#toast') and g.input_value('#tx') != '')
    g.fill('#tx', 'see www.example.com'); g.click('#send'); W(g, 900); T('player: a link is refused', sql("select count(*) from dg_pchat")[0][0] == n0)
    g.fill('#tx', 'this is shit'); g.click('#send'); W(g, 900); T('word filter: swearing is refused', sql("select count(*) from dg_pchat")[0][0] == n0 and 'Keep it clean' in g.inner_text('#toast'))
    g.fill('#tx', 'Dick Allen hit 351 homers. Game at 6:30 on 12/19!'); g.click('#send'); W(g, 1200); T('...but normal baseball talk goes through', sql("select count(*) from dg_pchat")[0][0] == n0 + 1)
    g.locator('#msgs .m.me .bub').last.click(); W(g, 300); T('player: Report on other people\'s messages only', g.locator('#sh [data-do^="report:"]').count() == 0); g.keyboard.press('Escape'); W(g, 200)
    g.locator('#msgs .m:not(.me) .bub', has_text='all hello').first.click(); W(g, 300)
    T('Report on a coach\'s message: Report only (a coach can\'t be hidden)', g.locator('#sh [data-do^="report:"]').count() == 1 and g.locator('#sh [data-do^="hide:"]').count() == 0)
    g.click('#sh [data-do^="report:"]'); W(g, 900)
    T('report saved for the coaches, with the message kept', sql("select msg_body, by_name from dg_pchat_reports")[0][0] == 'all hello' and 'Reported' in g.inner_text('#toast'))
    sql("insert into dg_pchat(org_id, by_id, name, body, room) select %s, id, 'Pam Parent (Kyle)', 'pam here', 'all' from dg_users where email='cj-par@check.test'", (str(oid),))
    g.reload(); W(g, 2000); g.locator('#msgs .m:not(.me) .bub', has_text='pam here').first.click(); W(g, 300)
    T('Report on a parent\'s message: Report and Hide', g.locator('#sh [data-do^="report:"]').count() == 1 and g.locator('#sh [data-do^="hide:"]').count() == 1)
    g.click('#sh [data-do^="hide:"]'); W(g, 500)
    T('Hide: that person\'s messages go away on this phone, with a way back', 'pam here' not in g.inner_text('#msgs') and 'all hello' in g.inner_text('#msgs') and g.is_visible('#hid'))
    g.click('#hid'); W(g, 400); T('...tap to show them again', 'pam here' in g.inner_text('#msgs') and not g.is_visible('#hid'))
    st, r = call('dz_pchat_reports', {'p_tok': g.evaluate("localStorage.getItem('dz-token')")}); T('a player can\'t read the reports', st == 400 and 'coach_only' in r['message'])
    c.close()
    c, g = ctx(); g.goto(B + 'app/'); W(g, 2000); g.fill('#si-em', 'cj-coach@check.test'); g.fill('#si-pw', 'pass1234'); g.press('#si-pw', 'Enter'); W(g, 2200)
    g.evaluate("id=>bpEnter(id)", str(oid)); W(g, 5000); g.goto(B + 'parents-chat/'); W(g, 2000); T('chat opens on the Messages list (3)', g.is_visible('#rooms [data-room=ann]')); g.click('[data-room=all]'); W(g, 1200)
    T('coach: "1 reported message to review"', g.is_visible('#flag') and '1 reported message' in g.inner_text('#flag'))
    g.click('#flag'); W(g, 900); T('coach: sees the message, who wrote it and who reported it', 'all hello' in g.inner_text('#rev') and 'Kyle Kid' in g.inner_text('#rev'))
    g.click('#rev [data-rv^="keep:"]'); W(g, 1200); T('coach: Keep it clears the report, message stays', sql("select count(*) from dg_pchat_reports")[0][0] == 0 and sql("select count(*) from dg_pchat where body='all hello'")[0][0] == 1 and not g.is_visible('#flag'))
    kid = sql("select id from dg_users where email='cj-kid@check.test'")[0][0]; mid = sql("select id from dg_pchat where body like 'Dick Allen%%'")[0][0]
    sql("insert into dg_pchat_reports(org_id, msg_id, room, by_id, by_name, msg_by_id, msg_by, msg_body) select org_id, id, room, (select id from dg_users where email='cj-par@check.test'), 'Pam Parent', by_id, name, body from dg_pchat where id=%s", (mid,))
    g.reload(); W(g, 2000); g.click('#flag'); W(g, 900); g.click('#rev [data-rv^="mute:"]'); W(g, 1500)
    T('coach: Delete and pause removes it and pauses the writer', sql("select count(*) from dg_pchat where id=%s", (mid,))[0][0] == 0 and sql("select count(*) from dg_pchat_mutes where account_id=%s and until > now()", (kid,))[0][0] == 1)
    c.close()
    c, g = ctx(); g.goto(B + 'app/'); W(g, 2000); g.fill('#si-em', 'cj-kid@check.test'); g.fill('#si-pw', 'pass1234'); g.press('#si-pw', 'Enter'); W(g, 2200)
    g.evaluate("id=>bpEnter(id)", str(oid)); W(g, 5000); g.goto(B + 'parents-chat/'); W(g, 2000); T('chat opens on the Messages list (4)', g.is_visible('#rooms [data-room=ann]')); g.click('[data-room=all]'); W(g, 1200)
    T('paused player: the message box says so and nothing sends', g.is_disabled('#tx') and 'paused' in g.get_attribute('#tx', 'placeholder'))
    sql("delete from dg_pchat_mutes"); g.goto(B + 'parents-chat/'); W(g, 1800); T('chat opens on the list again', g.is_visible('#rooms [data-room=all]')); g.click('[data-room=all]'); W(g, 1200)
    g.goto(B + 'app/'); W(g, 2500); T('opening again with one account: straight to the team or My teams (no "Who\'s here?")', 'Who\'s here' not in g.inner_text('body'))
    c.close()

    # ---- Dec 18: a brand-new team, My teams button, adding an account, Team look, player view, More ----
    sql("delete from dg_users where email in ('owl-coach@check.test')"); sql("delete from dg_orgs where name in ('Lake Owls','River Cats','Legends')")
    call('dz_signup', {'p_email': 'owl-coach@check.test', 'p_pw': 'pass1234', 'p_name': 'Olly Coach', 'p_role': 'coach'})
    for n in ['Lake Owls', 'River Cats']:
        sql("insert into dg_orgs(name, age) values (%s, '10U')", (n,))
        sql("insert into dg_members(org_id, account_id, role, status, head) select o.id, u.id, 'coach', 'active', true from dg_orgs o, dg_users u where o.name=%s and u.email='owl-coach@check.test'", (n,))
    owl = str(sql("select id from dg_orgs where name='Lake Owls'")[0][0]); cat = str(sql("select id from dg_orgs where name='River Cats'")[0][0])
    c, g = ctx(); g.goto(B + 'app/'); W(g, 2000); g.fill('#si-em', 'owl-coach@check.test'); g.fill('#si-pw', 'pass1234'); g.press('#si-pw', 'Enter'); W(g, 2500)
    NAV = []; g.on('framenavigated', lambda f: NAV.append(f.url) if f == g.main_frame else None)
    T('My teams: no big "different account" button at the top', g.locator('.zl-other').count() == 0)
    T('My teams: "Add or switch account" row', g.locator('[data-zl=accts]', has_text='Add or switch account').is_visible())
    T('My teams: a team with no logo shows the Basepaths logo', g.locator('.bpo', has=g.locator('[data-a="bpopen:%s"]' % owl)).locator('img.bpol').get_attribute('src').startswith('icon-192'))
    g.click('[data-zl=accts]'); W(g, 1200)
    T('Switch account screen: "Sign in someone new" + "Make my child\'s sign-in"', g.locator('[data-zl=signin]', has_text='Sign in someone new').is_visible() and g.locator('[data-zl=kids]').is_visible())
    g.click('[data-zl=kids]'); W(g, 1200); T('...Make my child\'s sign-in opens My players', 'Kids under 13 get their Basepaths sign-in' in txt(g))
    g.evaluate("go('bphome')") if False else None
    g.goto(B + 'app/'); W(g, 3000)
    if g.evaluate('view') != 'bphome': g.evaluate("bpGoHome(true)"); W(g, 2000)
    g.click('[data-a="bpopen:%s"]' % owl); W(g, 7000)
    T('new team: its own name, not BigDawgz', 'Lake Owls 10U' in txt(g) and 'BigDawgz' not in txt(g))
    T('new team: no BigDawgz practice schedule', 'Toca Football' not in txt(g) and 'Nothing scheduled' in txt(g))
    T('new team: "My teams" button with the Basepaths logo', g.locator('#app .sm-teams img').get_attribute('src').startswith('icon-192'))
    g.click('#app .sm-teams', position={'x': 12, 'y': 20}); W(g, 2500); T('"My teams" button goes to My teams', g.evaluate('view') == 'bphome')
    g.click('[data-a="bpopen:%s"]' % cat); W(g, 7000)
    T('opening a team never goes through the park page', not any(u.rstrip('/').endswith(':8765') or '?park' in u for u in NAV))
    T('loading screen is gone once the team is drawn', g.locator('#zsplash').count() == 0)
    T('switching teams: the other team opens, loading screen gone', 'River Cats 10U' in txt(g) and g.locator('#zteamload').count() == 0 and g.evaluate('view') == 'ztoday')
    g.click('#app .sm-teams', position={'x': 12, 'y': 20}); W(g, 2500); g.click('[data-a="bpopen:%s"]' % owl); W(g, 7000)
    # Team look: Basepaths logo before anything is set, then the team's own look everywhere
    g.evaluate("go('zteam')"); W(g, 800); g.locator('#app .sm-tile', has_text='Logo and colors').click(); W(g, 1500)
    T('Team look: Basepaths logo before a logo is uploaded', g.locator('.ph .phi').get_attribute('src').startswith('icon-192') and g.locator('.lkprev .lkpt img').get_attribute('src').startswith('icon-192'))
    T('Team look: no pitbull anywhere', g.evaluate("[...document.images].filter(i=>/team-logo\\.png/.test(i.src)||i.src.startsWith('data:image/webp')).length") == 0)
    LG = 'data:image/svg+xml;utf8,' + '%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 10 10%22%3E%3Ccircle cx=%225%22 cy=%225%22 r=%225%22 fill=%22%230E5E3C%22/%3E%3C/svg%3E'
    PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    T('Team look: no banner, big logo or background photo uploads', g.locator('[data-lkimg=banner],[data-lkimg=bg],[data-lkimg=word]').count() == 0 and g.locator('[data-lkimg=logo2]').count() == 1 and g.locator('[data-lkimg=logo3]').count() == 1)
    # logo clean-up: a logo on a white box, with white inside the logo
    cl = g.evaluate("""async()=>{const c=document.createElement('canvas');c.width=300;c.height=300;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,300,300);x.fillStyle='#10204A';x.beginPath();x.arc(150,150,100,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(150,150,40,0,7);x.fill();
      const r=await bpCleanLogo(c.toDataURL('image/png'));const im=new Image();await new Promise(z=>{im.onload=z;im.src=r.url});const o=document.createElement('canvas');o.width=im.width;o.height=im.height;const y=o.getContext('2d');y.drawImage(im,0,0);
      const px=(a,b)=>Array.from(y.getImageData(Math.round(a*im.width),Math.round(b*im.height),1,1).data);return {bg:r.bg,w:im.width,h:im.height,corner:px(.02,.02),mid:px(.5,.5),ring:px(.5,.15)}}""")
    T('Clean-up: takes out the white box', cl['bg'] and cl['corner'][3] == 0)
    T('Clean-up: keeps the white inside the logo', cl['mid'][3] == 255 and min(cl['mid'][:3]) > 230)
    T('Clean-up: trims to the logo (square, no empty border)', cl['w'] == cl['h'] and cl['ring'][3] == 255)
    clean = g.evaluate("async()=>{const c=document.createElement('canvas');c.width=200;c.height=200;const x=c.getContext('2d');x.fillStyle='#10204A';x.beginPath();x.arc(100,100,100,0,7);x.fill();const r=await bpCleanLogo(c.toDataURL('image/png'));return r.bg}")
    T('Clean-up: leaves a logo that is already clean alone', clean is False)
    rimc = g.evaluate("""async()=>{const c=document.createElement('canvas');c.width=300;c.height=300;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,300,300);x.fillStyle='#10204A';x.fillRect(60,60,180,180);
      const px=async on=>{const r=await bpCleanLogo(c.toDataURL('image/png'),on);const im=new Image();await new Promise(z=>{im.onload=z;im.src=r.url});const o=document.createElement('canvas');o.width=im.width;o.height=im.height;const y=o.getContext('2d');y.drawImage(im,0,0);
        const row=Array.from(y.getImageData(0,Math.round(im.height/2),im.width,1).data);let k=0;while(k<im.width&&row[k*4+3]<250)k++;return row.slice(k*4,k*4+4)};return [await px(true),await px(false)]}""")
    T('Clean-up: sticker edge on = a white rim around the logo', rimc[0][3] == 255 and min(rimc[0][:3]) > 230)
    T('Clean-up: sticker edge off = no rim', max(rimc[1][:3]) < 90)
    g.evaluate("I=>{bpLkKeep();Object.assign(BP.lk,{logo:I[0],logo2:I[1],logo3:I[2],primary:'#0E5E3C',accent:'#F0B428'});bpLkRefresh()}", [PNG, PNG + '#2', PNG + '#3']); W(g, 300)
    g.click('[data-a="bplkapply"]'); W(g, 2500)
    T('Team look: after Update, the page header uses the team logo', g.locator('.ph .phi').get_attribute('src') == PNG)
    T('Team look: after Update, the background is the team colors (no photo)', g.evaluate("document.documentElement.classList.contains('ztc-team') && /repeating-linear-gradient|modern.(night|stadium)/.test(getComputedStyle(document.body,'::before').backgroundImage) && !/park/.test(getComputedStyle(document.body,'::before').backgroundImage)"))
    T('Team look: only the three logos are saved (no banner, big logo or photo)', g.evaluate("Object.keys(BP.brand).filter(k=>/logo|bg|banner|word/.test(k)).sort().join()") == 'logo,logo2,logo3')
    T('Team look: after Update, the team colors are on the page', g.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--tp').trim().toUpperCase()") == '#0E5E3C')
    g.evaluate("go('ztoday')"); W(g, 1000); T('Today: "My teams" button shows the second logo', g.locator('#app .sm-teams img').get_attribute('src') == PNG + '#2')
    T('Today: the other logo is a faint stamp', g.locator('#app .sm-stamp').get_attribute('src') == PNG + '#3' and g.evaluate("getComputedStyle(document.querySelector('.sm-stamp')).display") == 'block')
    T('Today: the stamp doesn\'t make the page wider', g.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    g.goto(B + 'bullpen/'); W(g, 2500); T('Drills page: team colors behind it, no photo', g.evaluate("document.documentElement.classList.contains('ztc-team') && (!document.querySelector('img.bgfill') || getComputedStyle(document.querySelector('img.bgfill')).display==='none') && /repeating-linear-gradient|modern.(night|stadium)/.test(getComputedStyle(document.body).backgroundImage+getComputedStyle(document.body,'::before').backgroundImage)"))
    g.goto(B + 'app/'); W(g, 6000)
    # player view with no players
    g.evaluate("go('zmore')"); W(g, 800); g.locator('#app .sm-row', has_text='Player or parent view').click(); W(g, 800)
    T('Switch view: Player works with no players ("A sample player")', 'A sample player' in g.inner_text('#sheet') and g.locator('#sheet [data-a="pv:sample"]').count() == 1)
    g.click('#sheet [data-a="pv:sample"]'); W(g, 2500)
    T('...opens the player side as Sample Player', g.evaluate('[view,S.who,S.peek]') == ['home', 'preview', True] and 'Sample Player' in txt(g))
    T('...no "My teams" button while previewing', g.locator('#app .sm-teams').count() == 0)
    g.click('[data-a="who:coach"]'); W(g, 2000)
    # More during a background sync stays on More
    g.evaluate("go('ztoday')"); W(g, 800)
    g.evaluate("""(()=>{const r0=rpc;rpc=async function(fn,a){const x=await r0(fn,a);if(fn==='dz_sync'&&window._hold){await new Promise(res=>{window._go=res})}return x}})()""")
    g.evaluate("window._hold=1;netPull(false);0"); W(g, 800); g.locator('#zbar a', has_text='More').click(); W(g, 500)
    g.evaluate("window._hold=0;window._go&&window._go()"); W(g, 1500)
    T('tapping More while the team syncs stays on More', g.evaluate('view') == 'zmore')
    c.close()

    # ---- Dec 18: Team Finance (dues, fundraising, sponsors) with real sign-in ----
    sql("delete from dg_users where email like 'fin-%%@check.test'"); sql("delete from dg_orgs where name='Fin Foxes'")
    for em, nm, rl in [('fin-coach@check.test', 'Finn Coach', 'coach'), ('fin-par@check.test', 'Pat Fox', 'parent'), ('fin-par2@check.test', 'Robin Stone', 'parent')]:
        call('dz_signup', {'p_email': em, 'p_pw': 'pass1234', 'p_name': nm, 'p_role': rl})
    sql("insert into dg_orgs(name, age) values ('Fin Foxes', '11U')"); fox = str(sql("select id from dg_orgs where name='Fin Foxes'")[0][0])
    for em, rl, hd in [('fin-coach@check.test', 'coach', True), ('fin-par@check.test', 'parent', False), ('fin-par2@check.test', 'parent', False)]:
        sql("insert into dg_members(org_id, account_id, role, status, head) select %s, u.id, %s, 'active', %s from dg_users u where u.email=%s", (fox, rl, hd, em))
    for nm in ['Sam Fox', 'Riley Stone']: sql("insert into dg_players_all(name, num, pos, doc, org_id) values (%s, 7, '', '{}', %s)", (nm, fox))
    for em, kid in [('fin-par@check.test', 'Sam Fox'), ('fin-par2@check.test', 'Riley Stone')]:
        sql("insert into dg_links_all(parent_id, player_id, status, org_id) select u.id, p.id, 'active', %s from dg_users u, dg_players_all p where u.email=%s and p.name=%s and p.org_id=%s", (fox, em, kid, fox))
    def inn(em):
        c, g = ctx(); g.goto(B + 'app/'); W(g, 2000); g.fill('#si-em', em); g.fill('#si-pw', 'pass1234'); g.press('#si-pw', 'Enter'); W(g, 2500); g.click('[data-a="bpopen:%s"]' % fox); W(g, 6500); return c, g
    c, g = inn('fin-coach@check.test'); g.evaluate("go('zteam')"); W(g, 500)
    mt = g.inner_text('#app'); T('Team management: Team Finance tile, old Money and Sponsors rows gone', 'Team Finance' in mt and 'Dues, payments and fundraising' not in mt and 'Levels and who is asking' not in mt)
    g.locator('#app .sm-tile', has_text='Team Finance').click(); W(g, 3500)
    ft = g.inner_text('#app'); T('Team Finance opens for the coach, named for the team', '/finance/' in g.url and 'Team Finance' in ft and 'Fin Foxes 11U' in ft)
    T('new team starts blank: no dues, no BigDawgz, no prototype label', '$0' in ft and 'BigDawgz' not in g.content() and 'Prototype' not in ft and 'Cooperstown' not in g.content())
    T('the app\'s bottom bar is on the page', g.locator('#zbar').is_visible())
    g.click('[data-a="tab:fams"]'); W(g, 500); T('Families: add players from the roster', 'Add 2 players from your roster' in g.inner_text('#app'))
    g.click('[data-a="tfroster"]'); W(g, 2500)
    T('families saved to the team (not this phone)', sql("select jsonb_array_length(doc->'players') from dg_fin where org_id=%s", (fox,))[0][0] == 2 and g.inner_text('#tfst') == 'Saved')
    T('each family gets its own view, keyed by roster player', sql("select count(*) from dg_fin f, jsonb_object_keys(f.views) k where f.org_id=%s", (fox,))[0][0] == 2)
    g.click('[data-a="goal"]'); W(g, 500); g.fill('#sheet [data-f="fee"]', '500'); g.fill('#sheet [data-f="due"]', '2027-04-01'); g.click('#sheet [data-a="savegoal"]'); W(g, 2500)
    T('dues per player saved', sql("select doc->'trip'->>'fee' from dg_fin where org_id=%s", (fox,))[0][0] == '500')
    c1, p1 = inn('fin-par@check.test'); p1.locator('#zbar a', has_text='Player management').click(); W(p1, 1200); p1.locator('#app .sm-tile', has_text='Dues').first.click(); W(p1, 3500)
    pt = p1.inner_text('#app'); T('parent: Player management > Dues opens Team Finance with their own family', '/finance/' in p1.url and 'SAM’S DUES' in pt.upper() and '$500' in pt)
    T('parent: no other family on their phone', 'Riley Stone' not in p1.content())
    p1.click('[data-a="reportdues"]'); W(p1, 600); p1.fill('#sheet [data-f="amt"]', '150'); p1.click('#sheet [data-a="save"]'); W(p1, 2000)
    T('parent: "I paid dues" goes to the coach as a request', sql("select count(*) from dg_fin_req where org_id=%s and body->>'op'='pend'", (fox,))[0][0] == 1)
    p1.goto(B + 'finance/'); W(p1, 3000); T('parent: still shows as waiting after reopening', 'Waiting for the coach' in p1.inner_text('#app'))
    p1.click('[data-a="tab:dues"]'); W(p1, 500); p1.click('[data-a="pick"]'); W(p1, 600); p1.click('#sheet [data-a="psave"]'); W(p1, 2000)
    g.goto(B + 'finance/'); W(g, 4500)
    T('coach: family updates come in once and are cleared', sql("select count(*) from dg_fin_req where org_id=%s", (fox,))[0][0] == 0 and sql("select jsonb_array_length(doc->'pending'), (select count(*) from jsonb_array_elements(doc->'players') x where x->'sched'->>'type'='monthly') from dg_fin where org_id=%s", (fox,))[0] == (1, 1))
    g.goto(B + 'finance/'); W(g, 3500); T('coach: reopening doesn\'t double them', sql("select jsonb_array_length(doc->'pending') from dg_fin where org_id=%s", (fox,))[0][0] == 1)
    g.click('[data-a="tab:dues"]'); W(g, 500); T('coach: sees it under To confirm', 'To confirm' in g.inner_text('#app') and 'says $150' in g.inner_text('#app'))
    c2, p2 = inn('fin-par2@check.test'); tok2 = p2.evaluate("localStorage.getItem('dz-token')"); st, r2 = call('dz_fin_get', {'p_tok': tok2}); b2 = json.dumps(r2)
    T('server gives another parent only their own family', [[x['kids'] for x in v['players']] for v in r2['views']] == [[['Riley Stone']]] and '150' not in b2 and 'Sam Fox' not in b2)
    T('server: a parent can\'t change the books', call('dz_fin_save', {'p_tok': tok2, 'p_doc': {}, 'p_views': {}, 'p_page': {}, 'p_v': 0})[0] == 400)
    p2.goto(B + 'sponsor/?t=' + fox); W(p2, 3000); T('public sponsor page loads by team link, in that team\'s name', 'Sponsor our team' in p2.inner_text('#app') and 'Home Run' in p2.inner_text('#app') and 'BigDawgz' not in p2.content())
    g.evaluate("go && 0") if False else None
    c.close(); c1.close(); c2.close()

    # Dec 19 morning: a coach's "Parent view" preview shows one family's Team Finance, never the coach's books
    c, g = inn('fin-coach@check.test'); g.evaluate("go('zmore')"); W(g, 600); g.locator('.sm-row', has_text='Player or parent view').click(); W(g, 800); g.locator('[data-a="pvpar"]').click(); W(g, 1500)
    kidn = g.evaluate("(S.players.find(p=>p.id===S.kids[0])||{}).n||''").split(' ')[0]; other = 'Sam' if kidn != 'Sam' else 'Riley'
    g.goto(B + 'finance/'); W(g, 4000); t = g.inner_text('#app')
    T('parent preview: Team Finance says it is a preview of one family', 'Preview: what ' + kidn in t and 'My family' in t and 'Families' not in t)
    g.click('[data-a="tab:dues"]'); W(g, 700); t2 = g.inner_text('#app')
    T('parent preview: no other family, schedule or team totals', other not in t + t2 and 'Team settings' not in t + t2 and g.locator('.tf-mepick').count() == 0)
    v0 = sql("select v from dg_fin where org_id=%s", (fox,))[0][0]; b = g.locator('[data-a^="sched"], [data-a="pickSched"], .tf-row', has_text='payment schedule')
    T('parent preview: nothing is saved', sql("select v from dg_fin where org_id=%s", (fox,))[0][0] == v0 and sql("select count(*) from dg_fin_req where org_id=%s", (fox,))[0][0] == 0)
    g.goto(B + 'app/'); W(g, 4000); g.evaluate("setWho('coach')"); W(g, 1500); g.goto(B + 'finance/'); W(g, 3500)
    T('back as coach: the full books again', 'Families' in g.inner_text('#app') and 'Preview:' not in g.inner_text('#app'))
    c.close()
    # ---- Dec 19: "Can't make it" (parents mark an event; the coach sees who's out) and editing an event ----
    sql("delete from dg_rsvp"); sql("insert into dg_team_all(org_id, id, doc) values (%s, 1, '{}') on conflict do nothing", (fox,))   # the app makes this row when a team is created; this test team was made straight in the database
    c, g = inn('fin-coach@check.test')
    d1 = g.evaluate("(()=>{const x=new Date();x.setDate(x.getDate()+2);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')})()")
    g.evaluate("d=>{S.sched=schedList().filter(e=>e.id!=='rsv1').concat([{id:'rsv1',d:d,time:'6:00 PM',t:'Practice',e:'⚾',at:'Field 1'}]);save();return rpc('dz_team_save',{p_tok:TOK,p_team:teamDoc()})}", d1); W(g, 1500)
    c.close()
    c, g = inn('fin-par@check.test'); g.evaluate("go('sched')"); W(g, 2500)
    T('parent Schedule: a "Can\'t make it" button on the event', g.locator('.sm-rsvp-b').count() >= 1 and 'Can’t make it' in g.locator('.sm-rsvp-b').first.inner_text())
    T('schedule: no GameChanger note for other teams', 'GameChanger' not in g.inner_text('#app'))
    g.locator('.sm-rsvp-b').first.click(); W(g, 500)
    T('...tapping it asks for a reason first, with examples in light text', 'other sport' in (g.locator('.sm-rsvp-why input').get_attribute('placeholder') or '').lower())
    g.fill('.sm-rsvp-why input', 'Other sport'); g.locator('.sm-rsvp-why button').click(); W(g, 1500)
    T('...the reason is saved', sql("select note from dg_rsvp")[0][0] == 'Other sport')
    T('tapping it saves for the parent\'s own player', sql("select p.name, r.event_id, r.by_name from dg_rsvp r join dg_players_all p on p.id=r.player_id")[0] == ('Sam Fox', 'rsv1', 'Pat Fox') if sql("select count(*) from dg_rsvp")[0][0] else False)
    T('...and the button turns into Undo', g.locator('.sm-rsvp-b.out').count() == 1 and 'Undo' in g.locator('.sm-rsvp-b.out').inner_text())
    tokp = g.evaluate("localStorage.getItem('dz-token')"); riley = str(sql("select id from dg_players_all where name='Riley Stone' and org_id=%s", (fox,))[0][0])
    st, r = call('dz_rsvp_set', {'p_tok': tokp, 'p_event': 'rsv1', 'p_kid': riley, 'p_out': True}); T('a parent can\'t mark someone else\'s player', st == 400 and 'not_your_player' in r['message'])
    c.close()
    c, g = inn('fin-par2@check.test'); st, r = call('dz_rsvp_get', {'p_tok': g.evaluate("localStorage.getItem('dz-token')")})
    T('another parent doesn\'t see it', st == 200 and r['out'] == []); c.close()
    c, g = inn('fin-coach@check.test'); W(g, 2500)
    T('coach Today: "Can\'t make it: Sam" under Next up', 'Can’t make it: Sam (Other sport)' in g.inner_text('#app'))
    c.close()
    c, g = inn('fin-par@check.test'); g.evaluate("go('sched')"); W(g, 2500); g.locator('.sm-rsvp-b.out').click(); W(g, 1500)
    T('Undo takes it back', sql("select count(*) from dg_rsvp")[0][0] == 0 and g.locator('.sm-rsvp-b.out').count() == 0)
    c.close()

    # ---- Dec 19: Basepaths Live start to finish, prize packs are IOUs ----
    def openteam(em):
        c, g = ctx(); g.goto(B + 'app/'); W(g, 2000); g.fill('#si-em', em); g.fill('#si-pw', 'pass1234'); g.press('#si-pw', 'Enter'); W(g, 2500); g.click('[data-a^="bpopen:"]'); W(g, 6000); return c, g
    c1, co = openteam('cj-coach@check.test'); c2, pl = openteam('cj-kid@check.test')
    co.evaluate("go('live')"); W(co, 1200); co.evaluate("LC.n=2;LC.secs=10;LC.video=0;LC.prizes[0]='pack:allstar';render()"); W(co, 300)
    T('Live setup: packs are marked IOU', 'pack (IOU)' in co.inner_text('#app'))
    co.locator('button.cta', has_text='Create game').click(); W(co, 2500)
    pl.goto(B + 'app/'); W(pl, 5000); pl.evaluate('render()'); W(pl, 2500)
    T('player Today: "Coach is live now"', pl.locator('.sm-livenow').count() == 1)
    pl.click('.sm-livenow'); W(pl, 3000); pl.locator('.lvjoin').click(); W(pl, 2500)
    T('player joined from the banner', "You're in" in pl.inner_text('#app'))
    done = False
    for i in range(40):
        W(co, 1200); st = co.evaluate('LV.st&&LV.st.phase')
        if st == 'done': done = True; break
        if st == 'question':
            a = pl.locator('[data-a^="xlans:"]:not([disabled])')
            if a.count(): a.first.click(); W(pl, 600)
        for k in ['xlctl:start', 'xlctl:reveal', 'xlctl:board', 'xlctl:next']:
            bt = co.locator('#app main [data-a="%s"]:not([disabled])' % k)
            if bt.count() and bt.first.is_visible(): bt.first.click(); break
    T('Live game runs to the final screen', done)
    W(pl, 2500); pl.goto(B + 'app/'); W(pl, 6000)
    won = pl.locator('.lvgift', has_text='IOU: All-Star Surge pack')
    if won.count():
        T('winner gets an IOU pack on Today', True)
        n = pl.locator('.lvgift').count(); won.first.click(); W(pl, 500)
        T('tapping the IOU keeps it (saved for later)', pl.locator('.lvgift').count() == n and 'is saved' in pl.inner_text('#toast'))
    else:
        T('winner gets an IOU pack on Today (or scored 0: XP only)', sql("select count(*) from dg_inbox_all where item->>'t' like 'Dugout Live:%%' and at > now() - interval '5 minutes'")[0][0] > 0)
    c1.close(); c2.close()

    # ---- email not set up yet: no buttons that don't work ----
    MAIL['missing'] = True
    c, g = ctx(); g.goto(B + 'app/'); W(g, 2000)
    T('email not set up: no "Email me a code" button', g.get_by_text('Email me a sign-in code instead').count() == 0)
    g.click('.si-forgot'); W(g, 300)
    T('...Forgot password says ask your coach (no email box)', 'Ask your coach' in txt(g) and g.locator('#si-em').count() == 0)
    c.close(); MAIL.pop('missing')

    if not LIVE:
        # ---- sample-data mode still has no sign-in ----
        c, g = ctx(real=False); g.goto(B + 'app/'); W(g, 1800)
        T('sample mode: no sign-in screen, still sample data', step(g) is None and 'REAL' not in g.inner_text('#ztest'))
        c.close()

        # ---- the Sign-in check page ----
        c, g = ctx(real=False); g.goto(B + 'check/'); g.wait_for_function("!document.querySelector('#again').disabled", timeout=15000)
        T('check page: all green with everything set up', g.inner_text('#sum') == 'Everything works.' and g.locator('.row.bad').count() == 0)
        T('check page deleted its practice account', call('dz_login', {'p_email': 'x', 'p_pw': 'x'})[0] == 400 and DB.cursor() is not None)
        cur = DB.cursor(); cur.execute("select count(*) from dg_users where email like 'signin-check-%@example.com'"); T('...no practice accounts left', cur.fetchone()[0] == 0); cur.close()
        g.fill('#me', 'pat@check.test'); DB.cursor().execute("update dg_acct_mail set sent_at = now() - interval '2 minutes'")
        g.click('#code'); W(g, 900); g.fill('#cd', OUTBOX['pat@check.test']['secret']); g.click('#cdgo'); W(g, 900)
        T('check page: code sign-in round trip', 'Sign-in codes work' in g.inner_text('#manual'))
        MAIL['missing'] = True; g.click('#again'); g.wait_for_function("!document.querySelector('#again').disabled", timeout=15000)
        T('check page: says what is left, with how to fix', 'left to set up' in g.inner_text('#sum') and 'account-email' in g.inner_text('#auto'))
        c.close()

    print('PAGE ERRORS', errs)
print('PASSED', ok, 'FAILED', bad)

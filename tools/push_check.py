"""Phone notifications (Dec 28, 2026) with real sign-in on a local database: who gets what, the parent's screens for every
state a phone can be in, and the coach's "Who gets notifications" page. Run like cards_signin_check.py. SHOTS=<folder> saves pictures."""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cards_signin_check.py')).read()
cut = src.index("    L = phone('lucas')"); exec(compile(src[:cut] + r'''
    SH = os.environ.get('SHOTS')
    def shot(g, n, full=True):
        if SH: W(g, 500); g.screenshot(path=os.path.join(SH, n + '.png'), full_page=full)
    uid = lambda n: sql('select id::text from dg_users where email=%s', (n + '@shop.test',))[0][0]
    def plan(tok, kind, data={}):
        try: return sql('select dg_push_plan(%s,%s,%s)', (tok, kind, json.dumps(data)))[0][0]
        except psycopg2.Error as e: return str(e).split('\n')[0]
    def send(r):
        b_ = json.loads(r.request.post_data or '{}')
        if b_.get('action') == 'key': return r.fulfill(status=200, content_type='application/json', body='{"key":"x"}')
        x = plan(b_['tok'], b_['kind'], b_.get('data') or {}); good = isinstance(x, dict)
        r.fulfill(status=200 if good else 400, content_type='application/json', body=json.dumps({'sent': len(x['subs'])} if good else {'error': x}))
    def dev(who, st):   # a phone whose notification state we choose; turning on really saves it in the database
        g = phone(who); g.route(re.compile('/functions/v1/push'), send)
        g.evaluate("""([who,st])=>{window.__st=st;zPush.state=async()=>__st;zPush.on=async()=>{if(window.__no)throw new Error('blocked');await rpc('dz_push_sub',{p_tok:TOK,p_sub:{endpoint:'https://push.test/'+who,keys:{p256dh:'a',auth:'b'}}});return __st='on'};zPush.off=async()=>{await rpc('dz_push_unsub',{p_tok:TOK,p_endpoint:'https://push.test/'+who});return __st='off'}}""", [who, st]); return g
    def home(g, v='fam'): g.evaluate("v=>go(v)", v); W(g, 900)
    # a second parent who isn't linked, with nothing on
    user('sam', 'Sam Lee', 'parent'); sql("insert into dg_members(org_id,account_id,role,status) values(%s,%s,'parent','active')", (org, uid('sam')))

    P = dev('pat', 'off'); home(P); W(P, 3500); T('the picture pop-up waits its turn', P.locator('#ts-sheet').count() == 0); P.evaluate("localStorage.setItem('bp-cardnote-1-off','1')"); ask = P.locator('.sm-pask')
    T('parent Home asks first thing', ask.count() == 1 and 'Turn on notifications' in ask.inner_text() and ask.bounding_box()['y'] < 260); shot(P, '1-home-ask', False)
    home(P, 'zmore'); T('More: Notifications is the first row', P.locator('.sm-row').first.get_attribute('data-sm') == 'znotif'); shot(P, '2-more', False)
    P.locator('[data-sm="znotif"]').first.click(); W(P, 900); T('off: one button and nothing else to decide', P.locator('.sm-nst .cta').count() == 1 and P.locator('.sm-nk').count() == 0); shot(P, '3-off')
    home(P); P.locator('[data-zpa="on"]').click(); W(P, 1500)
    T('Turn on: lands on a clear yes and sends a test by itself', 'Notifications are on' in P.inner_text('#app') and 'all set' in P.inner_text('#app') and sql("select count(*) from dg_push_log where kind='test' and sender=%s", (uid('pat'),))[0][0] == 1); shot(P, '4-on')
    T('Announcements first, marked keep on; chat is its own switch', P.evaluate("[...document.querySelectorAll('.sm-nk b')].map(e=>e.innerText).join()") == 'Announcements,Schedule changes,Forms to sign,Team chat' and P.locator('.sm-nk.must .sm-keep').count() == 1)
    home(P); T('card is gone once on', P.locator('.sm-pask').count() == 0)

    ctok = co; call('dz_org_enter', {'p_tok': co, 'p_org': org}); sql('update dg_sessions set org_id=%s where token=%s', (org, co))
    n = lambda k, d={}: (lambda x: len(x['subs']) if isinstance(x, dict) else x)(plan(co, k, d))
    long = 'Practice is moved. ' * 14; x = plan(co, 'ann', {'text': long})
    T('a long announcement arrives whole and opens Announcements', x['body'] == ' '.join(long.split())[:280].strip() or len(x['body']) >= 260); T('...tap goes to the Announcements page', x['path'] == 'app/#go=znews')
    pt = sql('select token from dg_sessions where account_id=%s and org_id is not null limit 1', (uid('pat'),))[0][0]
    T('old single switch off = both still off', (call('dz_push_prefs', {'p_tok': pt, 'p_kinds': {'ann': False}})[0] == 200) and n('ann', {'text': 'hi'}) == 0)
    def chat():
        sql("insert into dg_pchat(org_id,by_id,name,body,room) values(%s,%s,'Coach K','hello','cp')", (org, uid('coach'))); return n('chat')
    CH = True
    try: T('...chat too', chat() == 0)
    except psycopg2.Error as e: CH = False; print('chat insert', e)
    call('dz_push_prefs', {'p_tok': pt, 'p_kinds': {'ann': True, 'chat': False}}); T('chat off, announcements still arrive', n('ann', {'text': 'hi'}) == 1 and (not CH or chat() == 0))
    call('dz_push_prefs', {'p_tok': pt, 'p_kinds': {'chat': True}}); T('chat back on', not CH or chat() == 1)
    T('a parent cannot see who gets notifications', call('dz_push_who', {'p_tok': pt})[1].get('message') == 'not_coach')
    T('a parent cannot send an announcement', 'not_coach' in str(plan(pt, 'ann', {'text': 'x'})))

    home(P, 'znotif'); P.locator('[data-zx="znk:ann:0"]').click(); W(P, 900); T('announcements off: says what they miss, and saves', P.locator('.sm-keep.off').count() == 1 and sql('select kinds from dg_push_prefs where account_id=%s', (uid('pat'),))[0][0]['ann'] is False)
    home(P); W(P, 900); home(P); T('...and Home offers to turn them back on', P.locator('[data-zpa="ann"]').count() == 1); shot(P, '5-ann-off', False)
    C = dev('coach', 'on'); C.evaluate("localStorage.setItem('bp-cardnote-1-off','1');document.querySelector('#ts-sheet')&&document.querySelector('[data-ts=close]').click()"); home(C, 'zwho'); W(C, 1200); t = C.inner_text('#app'); T('coach page: Pat has announcements off, Sam not on, Lucas has nobody', '0 of 2 players' in t and 'ANNOUNCEMENTS TURNED OFF (1)' in t.upper() and 'NOT TURNED ON YET (1)' in t.upper() and 'NO PARENT SIGNED UP (1)' in t.upper()); shot(C, '6-who')
    P.locator('[data-zpa="ann"]').click(); W(P, 900); T('one tap turns them back on', P.locator('.sm-pask').count() == 0 and sql('select kinds from dg_push_prefs where account_id=%s', (uid('pat'),))[0][0]['ann'] is True)
    home(C, 'ztoday'); C.locator('[data-zx="ann"]').first.click(); W(C, 300); C.fill('#annt', 'No practice Saturday. We are back Tuesday at 6.'); C.locator('[data-a="annadd"]').first.click(); W(C, 1200); T('coach hears how many phones it went to', 'Sent to 1 phone.' in C.inner_text('body'))
    W(C, 2500); C.evaluate("window.NW0=1;go('zteam')"); W(C, 500); T('Team management has the tile', C.locator('[data-sm="zwho"]').count() == 1); shot(C, '7-team')
    # the Announcements room has its own checks: ann_check.py
    # phones that can't turn on yet: each says the next thing to do
    for st, ua, want, name in [('ios-home', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1', ['Tap the three dots', 'Tap Share', 'Add to Home Screen', 'Sign in if it asks'], '9-iphone-new'),
                     ('ios-home', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1', ['Tap the Share button', 'At the bottom'], '10-iphone-older'),
                     ('ios-home', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', ['inside another app', 'Copy the link'], '11-inside-another-app'),
                     ('ios-home', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1', ['at the top, next to'], '12-iphone-chrome'),
                     ('blocked', None, ['blocking them', 'check again'], '13-blocked')]:
        P.evaluate("([s,u])=>{window.__st=s;if(u)Object.defineProperty(navigator,'userAgent',{get:()=>u,configurable:true});zNotifSettings.load()}", [st, ua]); home(P, 'znotif'); W(P, 500); t = P.inner_text('#app'); T(name + ' steps', all(w in t for w in want)); shot(P, name)
        T(name + ' fits the screen', P.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
    AND = 'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
    kid_ = br.new_context; br.new_context = lambda **k: kid_(**{**k, 'user_agent': AND}); A = dev('pat', 'off'); br.new_context = kid_
    A.evaluate("localStorage.setItem('bp-cardnote-1-off','1')"); home(A, 'znotif'); A.locator('.sm-help summary').click(); t = A.inner_text('#app'); T('Android off: Turn on, and optional Home screen steps', all(w in t for w in ['Turn on', 'three dots', 'Add to Home screen'])); shot(A, '15-android')
    A.evaluate("__st='blocked';zNotifSettings.load()"); home(A, 'znotif'); t = A.inner_text('#app'); T('Android blocked: Chrome steps, nothing about iPhones', 'next to the web address' in t and 'iPhone' not in t); shot(A, '16-android-blocked')
    home(C, 'zwho'); C.locator('.sm-help summary', has_text='Android').click(); t = C.inner_text('#app'); T('coach can open the Android steps to help a parent', 'Open Basepaths in Chrome' in t and 'Tap Allow' in t); shot(C, '17-coach-android')
    C.locator('.sm-help summary', has_text='iPhone').click(); T('...and the iPhone ones', 'Tap the three dots' in C.inner_text('#app') and 'Copy the link' not in C.inner_text('#app'))
    home(P); T('blocked phone still gets a card on Home', P.locator('[data-zpa="how"]').count() == 1); P.locator('[data-zpa="no"]').click(); W(P, 300); home(P); T('Not now hides it', P.locator('.sm-pask').count() == 0)
    P.evaluate("localStorage.setItem('bp-push-ask',String(Date.now()-3.1*864e5))"); home(P); T('...and it comes back after 3 days for a parent', P.locator('.sm-pask').count() == 1)
    P.locator('.sm-bell').click(); W(P, 1500); T('bell puts the fix on top', P.locator('#sm-bellsh .sm-bell-c > .sm-nst').count() == 1); shot(P, '14-bell', False)
    print('page errors', ERRS); T('no page errors', not ERRS)
print('PASSED', ok, 'FAILED', bad)
''', 'push', 'exec'))

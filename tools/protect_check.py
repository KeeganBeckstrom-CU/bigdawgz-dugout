"""Safer sign-in, money access and a parent's OK for photos (supabase/basepaths-protect.sql), against the local Postgres (database bp, every
supabase/*.sql file loaded, basepaths-protect.sql last) and on phones. Run from test/ with the web server on 8765: python3 tools/protect_check.py
SHOTS=<folder> also saves a picture of each new screen."""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cards_signin_check.py')).read()
cut = src.index("    L = phone('leo')"); exec(compile(src[:cut] + r'''
    SH = os.environ.get('SHOTS')
    def shot(g, n):
        if SH: g.evaluate("document.querySelectorAll('.toast,#toast').forEach(x=>x.style.display='none')"); g.screenshot(path=os.path.join(SH, n + '.png'))
    wide = lambda g: g.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    def C_(fn, **k): return call(fn, k)
    def tok(n, pw='secret1'): return C_('dz_login', p_email=n + '@shop.test', p_pw=pw)
    err = lambda r: r[1].get('message') if r[0] != 200 else 'ok'
    sql("delete from dg_login_try"); sql("delete from dg_photo_ok"); sql("delete from dg_push_inbox where org_id=%s", (org,))
    aid = lambda n: sql("select id::text from dg_users where email=%s", (n + '@shop.test',))[0][0]
    # ---- passwords ----
    r = [err(tok('max', 'nope')) for _ in range(5)]; T('4 misses say wrong password, the 5th locks it', r == ['bad_login'] * 4 + ['login_locked'])
    T('the right password is refused too while it is locked', err(tok('max')) == 'login_locked')
    bell = lambda n, k: sql("select title, body from dg_push_inbox where account_id=%s and kind=%s order by id", (aid(n), k))
    T("Max's parent is told once", len(bell('pat', 'lock')) == 1 and 'Max' in bell('pat', 'lock')[0][0])
    T('other accounts are not locked', err(tok('pat')) == 'ok')
    r = [err(C_('dz_login', p_email='ghost.kid', p_pw='x')) for _ in range(6)]; T('a made-up username answers the same way', r == ['bad_login'] * 4 + ['login_locked'] * 2)
    sql("update dg_login_try set until=now()-interval '1 second'"); T('after 15 minutes the right password works', err(tok('max')) == 'ok' and not sql("select 1 from dg_login_try where who='max@shop.test'"))
    [tok('max', 'nope') for _ in range(4)]; tok('max'); T('a good sign-in starts the count over', err(tok('max', 'nope')) == 'bad_login'); sql('delete from dg_login_try')
    [tok('max', 'nope') for _ in range(5)]; sql("update dg_users set pw=extensions.crypt('secret1', extensions.gen_salt('bf')) where email='max@shop.test'"); T('a new password unlocks it', err(tok('max')) == 'ok')
    pt = tok('pat')[1]['token']; r = [err(C_('dz_pw_check', p_tok=pt, p_pw='x')) for _ in range(5)]; T('the "type your password" box counts too', r == ['bad_password'] * 4 + ['login_locked']); sql('delete from dg_login_try')
    # ---- money ----
    user('asst', 'Coach Two', 'coach'); sql("insert into dg_members(org_id,account_id,role,status) values(%s,%s,'coach','active')", (org, aid('asst')))
    def into(n): t = tok(n)[1]['token']; sql('update dg_sessions set org_id=%s where token=%s', (org, t)); return t
    ht, at, pt = into('coach'), into('asst'), into('pat'); sql("update dg_members set head=(account_id=%s) where org_id=%s and role='coach'", (aid('coach'), org))
    add = lambda t: C_('dz_money_add', p_tok=t, p_player=PID['max'], p_kind='dues', p_amt=50, p_d='2026-12-01', p_method='Venmo', p_note='')
    pays = lambda t: len(C_('dz_sync', p_tok=t)[1]['money']['pay']); st, r = add(ht); pay = r['id']
    T('a coach with money access still gets and adds payments', pays(at) == 1 and err(add(at)) == 'ok')
    C_('dz_staff', p_tok=ht, p_action='money', p_val={'account': aid('asst'), 'on': False})
    s = C_('dz_sync', p_tok=at)[1]; T('No access: his phone gets no payments, and the roster still comes', s['money'] == {'pay': [], 'plans': []} and len(s['players']) == 2)
    T('No access: he can\'t add, match, list or remove one', [err(add(at)), err(C_('dz_unmatched', p_tok=at)), err(C_('dz_unmatched_match', p_tok=at, p_payer='x', p_player=PID['max'])), err(C_('dz_unmatched_del', p_tok=at, p_id=pay)), err(C_('dz_admin', p_tok=at, p_action='pay_add', p_uid=PID['max'], p_val={'amt': 5})), err(C_('dz_admin', p_tok=at, p_action='pay_del', p_uid=pay)), err(C_('dz_admin', p_tok=at, p_action='plan_clear', p_uid=PID['max']))] == ['no_money'] * 7)
    T('...his other coach tools still work', err(C_('dz_admin', p_tok=at, p_action='player_edit', p_uid=PID['leo'], p_val={'name': 'Leo Carter', 'num': '7', 'pos': 'SS'})) == 'ok')
    T('the head coach and the family still see them', pays(ht) == 2 and pays(pt) == 2)
    C_('dz_staff', p_tok=ht, p_action='money', p_val={'account': aid('asst'), 'on': True}); T('access back on brings them back', pays(at) == 2)
    # ---- photos: the database ----
    PNG = 'data:image/png;base64,iVBORw0KGgo='; put = lambda t, i, w, img=PNG, **m: C_('dz_tcard_put', p_tok=t, p_id=i, p_who=w, p_meta=m, p_img=img); mt, lt = into('max'), into('leo'); mx = 'p:' + PID['max']
    sees = lambda t: [p['id'] for p in C_('dz_tcard_list', p_tok=t)[1]['ph']]; img = lambda t, i: i in C_('dz_tcard_get', p_tok=t, p_ids=[i])[1]['imgs']
    T('no photo before a parent says yes, from a player or a coach', err(put(mt, 'photo001', mx)) == 'need_parent_ok' and err(put(ht, 'photo001', mx)) == 'need_parent_ok' and not sql('select 1 from dg_tcard where org_id=%s', (org,)))
    T('...or through the player\'s own account id', err(put(ht, 'photo001', 'u:' + aid('max'))) == 'not_yours')
    T('a player, coach or other family can\'t say that yes', [err(C_('dz_photo_ok', p_tok=x, p_player=PID['max'], p_yes=True)) for x in (mt, ht)] + [err(C_('dz_photo_ok', p_tok=pt, p_player=PID['leo'], p_yes=True))] == ['not_your_player'] * 3)
    T('asking tells the parent', C_('dz_photo_ask', p_tok=mt, p_player=PID['max'])[1]['told'] == 1 and len(bell('pat', 'photo')) == 1); T('asking with no parent linked says so', C_('dz_photo_ask', p_tok=lt, p_player=PID['leo'])[1]['told'] == 0)
    C_('dz_photo_ok', p_tok=pt, p_player=PID['max'], p_yes=True); r = put(ht, 'photo001', mx, pk=['flagship']); T('after the yes, a coach\'s photo of him is saved but waits', r[1].get('wait') is True)
    T('...it can\'t slip into packs', sql("select meta ? 'pk' from dg_tcard where id='photo001'")[0][0] is False and (put(ht, 'photo001', mx, None, pk=['flagship'])[0], sql("select meta ? 'pk' from dg_tcard where id='photo001'")[0][0]) == (200, False))
    T('...he, his parent and the coach who added it see it', all(img(x, 'photo001') and 'photo001' in sees(x) for x in (mt, pt, ht))); T('...another coach and another player don\'t', not any(img(x, 'photo001') or sees(x) for x in (at, lt)))
    T('only his parent can OK it', [err(C_('dz_tcard_ok', p_tok=x, p_id='photo001', p_yes=True)) for x in (mt, ht, lt)] == ['not_your_player'] * 3)
    C_('dz_tcard_ok', p_tok=pt, p_id='photo001', p_yes=True); T('OK\'d: the other coach sees it, and it can go in packs', img(at, 'photo001') and put(mt, 'photo001', mx, None, pk=['flagship'])[0] == 200 and img(lt, 'photo001'))
    put(mt, 'photo001', mx, PNG); T('swapping the picture starts the wait over', sql("select ok_at is null, meta ? 'pk' from dg_tcard where id='photo001'")[0] == (True, False))
    C_('dz_tcard_ok', p_tok=pt, p_id='photo001', p_yes=False); T('a no deletes it', not sql("select 1 from dg_tcard where id='photo001'"))
    T('a parent\'s own upload needs no second yes', put(pt, 'photo002', mx)[1]['wait'] is False); put(mt, 'photo003', mx); C_('dz_photo_ok', p_tok=pt, p_player=PID['max'], p_yes=False)
    T('taking the yes back: waiting ones go, OK\'d ones stay, no new ones', [x[0] for x in sql("select id from dg_tcard where org_id=%s", (org,))] == ['photo002'] and err(put(mt, 'photo004', mx)) == 'need_parent_ok')
    T('a coach\'s own photo needs nobody', put(ht, 'photo005', 'u:' + aid('coach'))[1]['wait'] is False)
    sql('delete from dg_tcard where org_id=%s', (org,)); sql("delete from dg_push_inbox where org_id=%s", (org,)); sql('delete from dg_photo_ok'); sql('delete from dg_login_try')
    # ---- on phones ----
    c0 = br.new_context(**{k: v for k, v in p.devices['iPhone 13'].items() if k != 'default_browser_type'}); c0.route(re.compile(r'https://xyteghqsegpbywmylmdz\.supabase\.co/.*'), route); c0.route(re.compile(r'https?://(?!localhost)(?!xyteghqsegpbywmylmdz)'), lambda r: r.abort()); c0.add_init_script("try{localStorage.setItem('test:bp-real','1')}catch(e){}")
    g = c0.new_page(); g.goto(B + 'app/'); W(g, 2000)
    for i in range(5): g.fill('#si-em', 'max@shop.test'); g.fill('#si-pw', 'guess%d' % i); g.press('#si-pw', 'Enter'); W(g, 700)
    T('sign-in says it is locked and what to do', 'Too many wrong passwords. Wait 15 minutes' in g.inner_text('#app') and wide(g)); shot(g, '1-locked'); sql('delete from dg_login_try')
    M = phone('max'); cards(M); T('Max sees "Ask a parent first", no photo button', 'Ask a parent first' in M.inner_text('#app') and M.locator('#tc-files').count() == 0 and wide(M)); M.locator('.tc-askb').scroll_into_view_if_needed(); shot(M, '2-ask-parent')
    M.locator('[data-tc^="ask:"]').click(); W(M, 800); T('...he asks, and it says so', 'Asked.' in M.inner_text('.tc-askb'))
    P = phone('pat'); P.evaluate("document.querySelector('.sm-bell')&&document.querySelector('.sm-bell').click()"); W(P, 1500); t = P.inner_text('body'); T('his parent has it in the bell', 'Can Max have photos in the app?' in t); shot(P, '3-bell')
    P.get_by_text('Can Max have photos in the app?').first.click(); W(P, 2000); T('...which opens the question', P.evaluate('view') == 'zcards' and P.locator('[data-tc^="yes1:"]').count() == 1 and wide(P)); shot(P, '4-parent-yes')
    P.locator('[data-tc^="yes1:"]').click(); W(P, 1200); T('...one tap says yes', 'You OK each one' in P.inner_text('#app') and len(sql('select 1 from dg_photo_ok')) == 1)
    M.evaluate('zTeamCards.refresh()'); W(M, 900); M.evaluate(ADD, pic(1)); W(M, 1500); T('Max adds a photo and it waits', 'Waiting for a parent' in M.inner_text('#app') and M.locator('[data-tc^="pk:"]').count() == 0 and wide(M)); M.locator('.tc-pk').scroll_into_view_if_needed(); shot(M, '5-waiting')
    A = phone('asst'); cards(A); W(A, 800); T('a coach can\'t see it yet', A.locator('.tc-set').count() == 0)
    A.locator('#tc-who').select_option('p:' + PID['leo']); W(A, 400); T('a coach picking Leo is told a parent says yes first', 'A parent says yes first' in A.inner_text('#app') and A.locator('#tc-files').count() == 0); A.locator('.tc-askb').scroll_into_view_if_needed(); shot(A, '6-coach-ask'); A.locator('[data-tc^="ask:"]').click(); W(A, 800); T('...and that no parent is linked', 'No parent is linked to Leo yet' in A.inner_text('#app'))
    P.evaluate('zTeamCards.refresh()'); W(P, 1500); T('the parent sees the photo with Yes and No', P.locator('[data-tc^="okyes:"]').count() == 1 and wait(P, "document.querySelectorAll('.tc-okr .t-art[data-ok]').length===1") and wide(P)); P.evaluate('scrollTo(0,0)'); shot(P, '7-parent-ok')
    P.locator('[data-tc^="okyes:"]').click(); W(P, 1500); T('...Yes', P.locator('[data-tc^="okyes:"]').count() == 0 and sql('select ok_at is not null from dg_tcard')[0][0])
    A.evaluate('zTeamCards.refresh()'); W(A, 1200); T('now the coach sees it', A.locator('.tc-set').count() == 1); M.evaluate('zTeamCards.refresh()'); W(M, 900); T('...and Max can add it to packs', M.locator('[data-tc^="pk:"]').count() == 1)
    M.evaluate(ADD, pic(2)); W(M, 1500); P.evaluate('zTeamCards.refresh()'); W(P, 1200); P.locator('[data-tc^="okno:"]').click(); W(P, 300); P.locator('[data-tc^="okno:"]').click(); W(P, 1500); T('a No (tapped twice) deletes the next one', len(sql('select 1 from dg_tcard')) == 1 and P.locator('[data-tc^="okno:"]').count() == 0)
    T('no page errors', not ERRS); print(ERRS); br.close()
print('\nPASSED', ok, 'FAILED', bad); sys.exit(1 if bad else 0)
''', 'protect', 'exec'))

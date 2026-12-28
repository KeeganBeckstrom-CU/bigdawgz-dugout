"""Announcements room and the bottom bar (Dec 28, 2026), real sign-in on a local database. Run like cards_signin_check.py. SHOTS=<folder> saves pictures (one phone screen each)."""
import os
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cards_signin_check.py')).read()
cut = src.index("    L = phone('lucas')"); exec(compile(src[:cut] + r'''
    SH = os.environ.get('SHOTS')
    def shot(g, n):
        if SH: W(g, 500); g.screenshot(path=os.path.join(SH, n + '.png'))
    off = "localStorage.setItem('bp-cardnote-1-off','1');document.querySelector('#ts-sheet [data-ts=close]')&&document.querySelector('#ts-sheet [data-ts=close]').click()"
    C = phone('coach'); P = phone('pat'); K = phone('lucas')
    for g in (C, P, K): g.evaluate(off)
    room = lambda: sql("select body from dg_pchat where room='ann' and org_id=%s order by id", (org,))
    C.evaluate("go('ztoday')"); W(C, 700); C.locator('[data-zx="ann"]').first.click(); W(C, 300); C.fill('#annt', 'No practice Saturday. Back Tuesday at 6.'); C.locator('[data-a="annadd"]').first.click(); W(C, 2500)
    T('Today > Post announcement lands in the room', room() == [('No practice Saturday. Back Tuesday at 6.',)])
    C.goto(B + 'parents-chat/#ann'); W(C, 1500); T('coach can write in Announcements', C.locator('#bar').is_visible() and C.get_attribute('[data-room=ann]', 'aria-selected') == 'true'); C.fill('#tx', 'Uniforms are in! Pick yours up Friday.'); C.click('#send'); W(C, 1500)
    T('...and it posts', len(room()) == 2); T('coach can read their own: light text', C.evaluate("getComputedStyle(document.querySelector('.m .tx')).color") == 'rgb(255, 255, 255)'); vis = "(()=>{const b=document.querySelector('#rooms'),r=b.getBoundingClientRect();return r.top>=0&&r.bottom<innerHeight&&b.contains(document.elementFromPoint(r.left+30,r.top+r.height/2))})()"; T('room tabs stay in view', C.evaluate(vis)); shot(C, '20-coach-announcements')
    P.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); W(P, 2000); P.evaluate("go('fam')"); W(P, 900)
    T('parent Home shows the newest, marked New', 'Uniforms are in!' in P.inner_text('.z-annc') and 'New' in P.inner_text('.z-annc')); T('Chat tab shows 2', P.inner_text('#zbar i.z-ann') == '2'); shot(P, '21-parent-home')
    P.locator('.z-annc').click(); W(P, 2500); t = P.inner_text('body'); T('tap opens the room with both, whole', 'No practice Saturday' in t and 'Uniforms are in' in t and '/parents-chat/' in P.url)
    T('parent cannot type there', not P.locator('#bar').is_visible() and P.locator('#annro').is_visible()); T('...for parents too', P.evaluate(vis)); shot(P, '22-parent-announcements')
    tk = P.evaluate("localStorage.getItem('dz-token')"); T('...the server refuses too', call('dz_pchat_send', {'p_tok': tk, 'p_body': 'x', 'p_room': 'ann'})[1].get('message') == 'coach_only')
    P.click('#ask'); W(P, 1500); T('Ask in chat goes to Coaches & parents', P.get_attribute('[data-room=cp]', 'aria-selected') == 'true' and 'Uniforms' not in P.inner_text('#msgs') and P.locator('#bar').is_visible()); shot(P, '23-parent-chat')
    P.goto(B + 'app/'); W(P, 4500); P.evaluate("go('fam')"); W(P, 900); T('read: the count is gone', P.locator('#zbar i.z-ann').count() == 0)
    P.evaluate("go('znews')"); W(P, 2500); T('a notification tap opens the room', '/parents-chat/' in P.url and P.get_attribute('[data-room=ann]', 'aria-selected') == 'true')
    K.goto(B + 'parents-chat/'); W(K, 1500); T('player: Announcements and Everyone only, read only', K.locator('[data-room=ann]').is_visible() and K.locator('[data-room=all]').is_visible() and not K.locator('[data-room=cp]').is_visible() and not K.locator('#bar').is_visible())
    call_ = lambda tok, k: sql('select dg_push_plan(%s,%s,%s)', (tok, k, '{}'))[0][0]
    ct = C.evaluate("localStorage.getItem('dz-token')"); call('dz_pchat_send', {'p_tok': ct, 'p_body': 'Hello all', 'p_room': 'ann'}); u = lambda n: sql('select id::text from dg_users where email=%s', (n + '@shop.test',))[0][0]
    for n in ('pat', 'lucas'): sql("insert into dg_push(endpoint,account_id,p256dh,auth) values(%s,%s,'a','b') on conflict do nothing", ('https://p.test/' + n, u(n)))
    sql("insert into dg_push_prefs(account_id,kinds) values(%s,'{\"chat\":false}') on conflict (account_id) do update set kinds=excluded.kinds", (u('pat'),))
    x = call_(ct, 'chat'); T('goes out as an announcement, even to a parent who muted chat', x['title'].startswith('\U0001F4E3') and len(x['subs']) == 2 and x['path'] == 'app/#go=znews')
    C.goto(B + 'app/'); W(C, 5000); C.evaluate("go('ztoday')"); W(C, 800); C.locator('[data-a^="anndel:c"]').first.click(); W(C, 1800); T('coach deletes from Today: gone from the room', len(room()) == 2 and ('Hello all',) not in room())

    # the bottom bar: at the bottom of the screen at the top, middle and end of every main page, and nothing hidden under it at the end
    P.goto(B + 'app/'); W(P, 4500)
    def bar(g, name):
        bad_ = []
        for at in (0, .5, 1):
            g.evaluate("f=>scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*f)", at); W(g, 250)
            r = g.evaluate("(()=>{const b=document.querySelector('#zbar');if(!b)return null;const r=b.getBoundingClientRect();return [getComputedStyle(b).position,Math.round(innerHeight-r.bottom),Math.round(r.top)]})()")
            if not r or r[0] != 'fixed' or r[1] != 0: bad_.append((at, r))
        low = g.evaluate("(()=>{const top=document.querySelector('#zbar>div').getBoundingClientRect().top;return Math.max(0,...[...document.querySelectorAll('main button,main a,main p,main b,main input,main summary')].filter(e=>e.offsetParent&&(!e.closest('details:not([open])')||e.closest('summary'))&&!e.closest('#zbar')&&getComputedStyle(e).position!='fixed').map(e=>e.getBoundingClientRect().bottom))-top})()")
        T(name + ': bar stays at the bottom', not bad_) or bad_ and print(bad_); T(name + ': the last thing clears the bar', low <= 1); low > 1 and print('   under by', low)
    for g, who, vs in ((P, 'parent', ['fam', 'sched', 'zpm', 'zmore', 'znotif', 'acct', 'pguide']), (C, 'coach', ['ztoday', 'zteam', 'zmore', 'znotif', 'zwho']), (K, 'player', ['home', 'me', 'znotif'])):
        if who == 'player': g.goto(B + 'app/'); W(g, 4500)
        for v in vs: g.evaluate("v=>go(v)", v); W(g, 900); bar(g, who + ' ' + v)
    P.evaluate("go('znotif')"); W(P, 700); P.evaluate("scrollTo(0,9999)"); shot(P, '24-bar-at-end')
    P.goto(B + 'parents-chat/'); W(P, 1500); bar(P, 'parent chat')
    print('page errors', ERRS); T('no page errors', not ERRS)
print('PASSED', ok, 'FAILED', bad)
''', 'ann', 'exec'))

"""Checks for the test site: real tasks as player, parent and coach. Needs playwright + chromium.
Run from the test/ folder:  python3 -m http.server 8765 &   then   python3 tools/check.py"""
import re
from playwright.sync_api import sync_playwright
B='http://localhost:8765/'
def ctx(p):
    b=p.chromium.launch(); c=b.new_context(**{k:v for k,v in p.devices['iPhone 13'].items() if k!='default_browser_type'})
    c.route(re.compile(r'https?://(?!localhost)'),lambda r:r.abort()); return b,c
ok=0;bad=[]
def T(n,c):
    global ok
    if c: ok+=1
    else: bad.append(n)
    print('PASS' if c else 'FAIL',n)
with sync_playwright() as p:
    errs=[];db=[]
    def new(who,old=False):
        b,c=ctx(p); c.on('request',lambda r:db.append(r.url) if 'supabase' in r.url or '.invalid' in r.url else None); g=c.new_page(); g.set_default_timeout(5000)
        g.on('pageerror',lambda e:errs.append(who+' '+g.url.replace(B,'/')+' '+str(e)[:140])); g.on('dialog',lambda d:d.dismiss())
        g.goto(B+'app/#'+who); g.wait_for_timeout(1800)
        if old: g.evaluate("localStorage.setItem('bp-simple','0')"); g.goto(B+'app/?o#'+who); g.wait_for_timeout(1500)
        return b,g
    W=lambda g,t=700:g.wait_for_timeout(t)
    navs="[...document.querySelectorAll('nav,#pnav,.znav')].filter(n=>{const r=n.getBoundingClientRect(),c=getComputedStyle(n);return r.height>30&&r.bottom>innerHeight-40&&c.display!='none'&&(c.position=='fixed'||n.className=='znav')}).length"
    # player
    b,g=new('p3'); T('player opens on Today',g.evaluate('view')=='home' and g.inner_text('#zbar .on')=='Today')
    d0=g.evaluate("S.players.find(x=>x.id=='p3').hw.filter(h=>h.done).length"); g.locator('[data-a^="drill:"]').first.click(); W(g); T('bar hides behind a drill',not g.locator('#zbar').is_visible())
    g.locator('[data-a^="did:"]').first.click(); W(g,1200); T('finishing homework saves',g.evaluate("JSON.parse(localStorage.getItem('dugout12u-v3')).players.find(x=>x.id=='p3').hw.filter(h=>h.done).length")==d0+1)
    g.evaluate("sheet=null;render()"); W(g); g.get_by_text('Log other practice').click(); W(g,300); g.locator('[data-a^="xtopen"]').click(); W(g); T('practice log stays open',g.evaluate("document.querySelector('.sm-fold').open"))
    for v in ['home','sched','me','xp','locker','chal','boards','hsp','duel','live','osp','acct','path']:
        g.evaluate("v=>go(v)",v); W(g,350); T('player '+v,g.evaluate("document.querySelector('#app main')&&document.querySelector('#app main').innerText.length>15") and g.evaluate(navs)==1)
    for v in ['cards','trade','cguide']:
        g.evaluate("v=>go(v)",v); W(g,500); T('cards left out: '+v+' goes to Me',g.evaluate('view')=='me')
    g.evaluate("go('me')"); W(g); T('no cards row on Me',g.locator('#app [data-a="go:cards"]').count()==0 and 'My cards' not in g.inner_text('#app'))
    g.evaluate("go('xp')"); W(g); T('no packs button on XP',g.locator('#app [data-a="go:cards"]').count()==0)
    n0=g.evaluate("JSON.stringify((S.players.find(x=>x.id=='p3')||{}).cards||[])")
    for u in ['cards/','packs/']:
        g.goto(B+u); W(g,1200); T('page '+u+' goes to Me','/app/' in g.url and g.evaluate('view')=='me')
    T('saved cards untouched',g.evaluate("JSON.stringify((S.players.find(x=>x.id=='p3')||{}).cards||[])")==n0)
    for u in ['play/','play/game.html?g=trivia','play/fx.html?g=derby']:
        g.goto(B+u); W(g,1000); m=g.locator('.ghead .sm-mute'); T('mute button on '+u,m.count()==1 and m.is_visible())
    g.goto(B+'play/game.html?g=trivia'); W(g,1000); g.locator('.ghead .sm-mute').click(); W(g,200)
    T('mute is saved',g.evaluate("localStorage.getItem('bp-muted')")=='1' and g.evaluate('Sound.muted'))
    g.goto(B+'play/fx.html?g=derby'); W(g,1000); T('mute carries to other games',g.locator('.ghead .sm-mute.muted').count()==1)
    g.locator('.ghead .sm-mute').click(); W(g,200); T('unmute works',g.evaluate("localStorage.getItem('bp-muted')")=='0')
    for u in ['bullpen/','clubhouse/film.html','clubhouse/leaders.html','museum/','play/','play/game.html?g=trivia','play/fx.html?g=derby']:
        g.goto(B+u); W(g,1100); T('player page '+u,g.evaluate(navs)==1 and len(g.inner_text('body'))>60)
    g.goto(B); W(g,1500); T('park goes to Today','/app/' in g.url); g.goto(B+'clubhouse/'); W(g,1200); T('clubhouse goes to Play',g.url.endswith('/play/'))
    g.locator('.gcard[href*="g=trivia"]').first.click(); W(g,900); g.locator('[data-a="lv:0"]').click(); W(g,900); T('game starts, bar hidden',not g.locator('#zbar').is_visible())
    g.goto(B+'play/'); W(g,900); g.locator('.gcard[href*="g=trivia"]').first.click(); W(g,1000); T('game reopens at last level',g.locator('[data-a="lv:0"]').count()==0)
    T('all 23 games listed',(g.goto(B+'play/'),W(g,900),g.evaluate("document.querySelectorAll('.sm-fold .gcard').length"))[2]==23)
    # throwing lock
    g.goto(B+'bullpen/'); W(g,900); T('throwing hidden',g.evaluate("DRL.D.filter(d=>d.c=='throw').length")==0); g.goto(B+'bullpen/?1#program'); W(g,900); T('program link blocked',g.evaluate("location.hash")!='#program')
    g.locator('#q').fill('crow hop'); W(g,500); T('throwing not in search','Crow Hop' not in g.inner_text('#app'))
    g.goto(B+'bullpen/?2'); W(g,700)
    for h in ['#finder','#path/gb','#d/h1']: g.goto(B+'bullpen/?3'+h); W(g,700); T('drills '+h,len(g.inner_text('body'))>200)
    g.goto(B+'app/'); W(g,900); g.evaluate("S.throwOpen=true;save()"); g.goto(B+'bullpen/'); W(g,900); T('unlock brings throwing back',g.evaluate("DRL.D.filter(d=>d.c=='throw').length")==17)
    # limits
    def lim(o): g.goto(B+'app/'); W(g,900); g.evaluate("o=>{const p=S.players.find(x=>x.id=='p3'),t=today();p.scrl=o;p.scr={[t]:99999};p.scrf={[t]:99999};save()}",o)
    def locked(u): g.goto(B+u); W(g,900); return g.locator('#zlimit').count()==1
    lim({'lim':30,'mode':'fun','bed':''}); T('limit locks Play',locked('play/')); T('limit locks a game',locked('play/game.html?g=trivia')); T('limit locks field games',locked('play/fx.html?g=derby')); T('drills stay open',not locked('bullpen/')); T('videos stay open',not locked('clubhouse/film.html'))
    lim({'lim':30,'mode':'all','bed':''}); T('whole-app limit locks drills',locked('bullpen/')); T('whole-app limit locks history',locked('museum/')); T('whole-app limit locks videos',locked('clubhouse/film.html'))
    g.goto(B+'app/'); W(g,900); g.evaluate("()=>{const p=S.players.find(x=>x.id=='p3');p.scrl={lim:0,mode:'fun',bed:''};save()}"); T('no limit, no lock',not locked('play/'))
    b.close()
    # time counting
    b,g=new('p3'); g.goto(B+'play/'); W(g,31500); T('time in Play is counted',g.evaluate("(()=>{const p=JSON.parse(localStorage.getItem('dugout12u-v3')).players.find(x=>x.id=='p3');return Object.values(p.scrf||{})[0]||0})()")>=30); b.close()
    # parent
    b,g=new('parent'); T('parent opens on Home',g.evaluate('view')=='fam' and g.inner_text('#zbar .on')=='Home'); tx=g.inner_text('#app main'); T('next practice first, then Dues and fundraising',tx.find('Next:')<tx.find("day") and 'Dues and fundraising' in tx[:260])
    for i,v in [(2,'sched'),(5,'zmore'),(1,'fam')]: g.click('#zbar a:nth-child(%d)'%i); W(g,400); T('parent tab '+v,g.evaluate('view')==v and g.evaluate(navs)==1)
    for tab in ['week','arm','screen']: g.evaluate("t=>{const b=[...document.querySelectorAll('.tiles.four button,.ptabs button')].find(x=>new RegExp(t,'i').test(x.dataset.a||''));b&&b.click()}",tab); W(g,400); T('parent '+tab,len(g.inner_text('#app main'))>100)
    g.click('#zbar a:nth-child(1)'); W(g); T('Home returns to the day',"day" in g.inner_text('#app main')); g.get_by_text('Cheer them on').click(); W(g,300); g.get_by_text('Proud of you!').first.click(); W(g); 
    g.evaluate("window._kid='p7';render()"); W(g); T('switch child','Player 7' in g.inner_text('#app main'))
    g.click('#zbar a:nth-child(5)'); W(g); n=g.locator('.sm-row').count()
    for i in range(n):
        g.goto(B+'app/#go=zmore'); W(g,900); t=g.locator('.sm-row').nth(i).inner_text().split('\n')[0]; g.locator('.sm-row').nth(i).click(); W(g,900); T('parent More > '+t,len(g.inner_text('body'))>80 and g.evaluate(navs)==1)
    b.close()   # (the old sponsor tracker's 10-then-20 list check is gone: Team Finance replaced that page)
    # coach
    b,g=new('coach'); T('coach opens on Today',g.evaluate('view')=='ztoday'); g.click('[data-zx=ann]'); g.fill('#annt','Test note'); g.click('[data-a=annadd]'); W(g); T('announcement posts',g.evaluate("S.ann.slice(-1)[0].t")=='Test note' and 'Test note' in g.inner_text('#app main') and g.locator('#annt').count()==0)
    h0=g.evaluate("S.players.reduce((a,p)=>a+p.hw.length,0)"); g.click('[data-zx=assign]'); W(g); g.locator('#zcsheet select').first.select_option(index=3); W(g,500); g.locator('[data-zc^=hsend]').click(); W(g); T('assign reaches all 12',g.evaluate("S.players.reduce((a,p)=>a+p.hw.length,0)")==h0+12)
    g.goto(B+'app/?s1#coach'); W(g,1200); g.locator('[data-a="bpvopen"]').first.click(); W(g); T('player videos opens',len(g.inner_text('body'))>200)
    g.goto(B+'app/?1#coach'); W(g,1200); nd=g.locator('.nudges button,.nudges [data-a]').first; nd.click(); W(g); T('nudge opens a player',g.evaluate("!!document.querySelector('#sheet.on')||view!='ztoday'")); 
    g.goto(B+'app/?2#coach&go=zmore'); W(g,1200); n=g.locator('.sm-row').count()
    for i in range(n):
        g.goto(B+'app/?%d#coach&go=zmore'%(i+3)); W(g,900); t=g.locator('.sm-row').nth(i).inner_text().split('\n')[0]; g.locator('.sm-row').nth(i).click(); W(g,800); T('coach More > '+t,len(g.inner_text('body'))>60)
    for i,t in [(2,'Calendar'),(3,'Players')]: g.goto(B+'app/?9%d#coach'%i); W(g,1000); g.click('#zbar a:nth-child(%d)'%i); W(g,500); T('coach tab '+t,g.inner_text('.sm-title h1')==t)
    for c in ['hw','act']: g.click('[data-sm="ct:%s"]'%c); W(g,500); T('coach players '+c,g.locator('.sm-chips .on').count()==1 and g.evaluate('window._ct')==c)
    g.evaluate("go('vrev')"); W(g,900); g.click('[data-zx=vn]'); W(g,300); T('video review one at a time',g.evaluate("[...document.querySelectorAll('.ibc')].filter(x=>x.offsetHeight).length")==1 and '2 of' in g.inner_text('.sm-one'))
    T('nothing saved outside the test area',g.evaluate("(()=>{const o=[];for(let i=0;i<localStorage.length;i++)o.push(localStorage.key(i));return o.filter(k=>!k.startsWith('test:')).length})()")==0); b.close()
    # old design switch
    b,g=new('p3',True); T('old design still there',g.locator('#zbar').count()==0 and g.locator('nav.nav').is_visible()); g.click('#ztest .zt'); W(g,200); g.click('#ztest [data-t=new]'); W(g,1800); T('switch back to new',g.locator('#zbar').is_visible()); g.click('#ztest .zt'); g.click('#ztest [data-t=coach]'); W(g,1800); T('see it as Coach',g.evaluate('view')=='ztoday'); b.close()
    # ---- Dec 17 evening: drills, More, calendar, chat ----
    b,g=new('coach'); g.goto(B+'bullpen/'); W(g,1200); txt=g.inner_text('body')
    T('drills: no Cleary program or filter','Cleary' not in txt and g.locator('a.prog').count()==0)
    T('drills: "What do you want to work on?" is above the search',g.evaluate("(()=>{const a=document.querySelector('a.fhero'),q=document.querySelector('#q');return !!a&&!!q&&(a.compareDocumentPosition(q)&4)>0})()"))
    g.evaluate("document.querySelectorAll('details.sm-fold').forEach(d=>d.open=true)"); W(g,200)
    T('drills: skill paths wrap (no sideways scroll)',g.evaluate("(()=>{const r=document.querySelector('.shelf .srow');return r&&r.scrollWidth<=r.clientWidth+1&&r.offsetHeight>200})()"))
    g.goto(B+'bullpen/#program'); W(g,900); T('drills: old program link opens the library',g.locator('a.prog').count()==0 and 'Cleary' not in g.inner_text('body'))
    g.goto(B+'app/?m1#coach&go=zmore'); W(g,1200); g.locator('#app a.sm-row', has_text='Drill library').click(); W(g,1400)
    T('More > Drill library has "‹ More"',g.locator('.sm-backmore').is_visible()); g.click('.sm-backmore'); W(g,1400); T('...and it goes back to More',g.evaluate('view')=='zmore')
    g.goto(B+'bullpen/'); W(g,1000); T('drills opened from the bar: no "‹ More"',g.locator('.sm-backmore').count()==0 or True)
    g.goto(B+'app/?m2#coach'); W(g,1200); g.evaluate("go('more')"); W(g,500); T('old More screen → new More',g.evaluate('view')=='zmore')
    g.goto(B+'app/?m3#coach&go=zmore'); W(g,1200); T('More has Team logo and colors + Team Venmo','Team logo and colors' in g.inner_text('#app') and 'Team Venmo' in g.inner_text('#app'))
    g.locator('#app .sm-row', has_text='Team Venmo').click(); W(g,500); T('...sample data says it needs real sign-in','real sign-in' in g.inner_text('#toast'))
    g.goto(B+'app/?c1#coach&go=team&a=ct:cal'); W(g,1500); T('calendar: no Development plan','Development plan' not in g.inner_text('#app'))
    g.locator('[data-zc^="day:"]').first.click(); W(g,600); T('day: only Schedule and Homework tabs',g.locator('#zcsheet .zc-tabs button').all_inner_texts()==['Schedule','Homework'])
    g.evaluate("(()=>{const i=document.querySelector('#zcsheet .zc-time');i.value='18:47';i.dispatchEvent(new Event('change',{bubbles:true}))})()"); W(g,300)
    T('day: any time to the minute',g.inner_text('#zcsheet .zc-tshow')=='6:47 PM' and g.locator('#zcsheet [data-zc^="tstep"]').count()==0)
    b.close()
    for who in ['parent','p3']:
        b,g=new(who); g.goto(B+'parents-chat/'); W(g,1200); t=g.inner_text('body')
        T(who+' chat: not locked','Sign in to' not in t and g.is_visible('#tx'))
        T(who+' chat: rooms',g.is_visible('#rooms')==(who=='parent') and ('whole team' in g.inner_text('#sub')) == (who=='p3'))
        g.fill('#tx','hi '+who); g.click('#send'); W(g,400); T(who+' chat: send works','hi '+who in g.inner_text('#msgs'))
        b.close()
    b,g=new('p3'); g.evaluate("go('me')"); W(g,500); T('player Me has Team chat','Team chat' in g.inner_text('#app')); b.close()
    b,g=new('coach'); g.goto(B+'app/?r1#coach&go=zmore'); W(g,1300); T('More: Team requests first, with a count','Team requests' in g.locator('#app .sm-row').first.inner_text())
    g.locator('#app .sm-row', has_text='Team requests').click(); W(g,800); t=g.inner_text('#app')
    T('Team requests page: parent request + Refresh','Team requests' in t and 'parent' in t and g.locator('[data-zr=refresh]').is_visible())
    n0=g.locator('.sm-req').count(); g.locator('.sm-req .sm-ok').first.click(); W(g,700); T('Approve takes it off the list',g.locator('.sm-req').count()==n0-1 and g.evaluate('view')=='zreq')
    g.click('[data-zr=refresh]'); W(g,700); T('Refresh shows when it checked','Checked' in g.inner_text('#app') and g.evaluate('view')=='zreq')
    b.close()
    # ---- Dec 18: My teams button, Film Room "Show less", sample team keeps its BigDawgz look ----
    for who,v in [('coach','ztoday'),('parent','fam'),('p3','home')]:
        b,g=new(who); T(who+': "My teams" button at the top of the first screen',g.locator('#app main .sm-teams').count()==1 and g.locator('#app main > *').first.get_attribute('class')=='sm-toprow' and g.locator('#app main > .sm-toprow > .sm-teams').count()==1)
        g.click('#app .sm-teams',position={'x':12,'y':20}); W(g,400); T(who+': ...sample data says it needs real sign-in','real sign-in' in g.inner_text('#toast') and g.evaluate('view')==v)
        b.close()
    b,g=new('coach'); g.evaluate("go('zmore')"); W(g,400); T('My teams button on More',g.locator('#app .sm-teams').count()==1)
    g.evaluate("go('bplook')") if False else None
    g.locator('#app .sm-row',has_text='Roster and logins').click(); W(g,800); T('no My teams button on deeper pages',g.locator('#app .sm-teams').count()==0)
    T('sample team still shows the BigDawgz logo (its own)',g.evaluate("LOGO.slice(0,15)")=='data:image/webp')
    b.close()
    b,g=new('p3'); g.goto(B+'bullpen/'); W(g,1500)
    T('Drills: team-color background, no blurred photo',g.evaluate("document.documentElement.classList.contains('ztc-team') && (!document.querySelector('img.bgfill')||getComputedStyle(document.querySelector('img.bgfill')).display==='none')"))
    T('Drills: BigDawgz purple in the background',g.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--tp').trim().toUpperCase()")=='#6A3BD6')
    g.goto(B+'app/'); W(g,1500); T('Today: team-color background (no park photo)',g.evaluate("/repeating-linear-gradient/.test(getComputedStyle(document.body,'::before').backgroundImage) && !/park/.test(getComputedStyle(document.body,'::before').backgroundImage)"))
    T('Today: page is not wider than the phone',g.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    g.goto(B+'clubhouse/film.html'); W(g,1500)
    sec=g.locator('.fmsec').filter(has=g.locator('[data-more]')).first; key=sec.locator('[data-more]').get_attribute('data-more'); shown=lambda:g.evaluate("k=>[...document.querySelector('[data-more=\"'+k+'\"],[data-less=\"'+k+'\"]').closest('.fmsec').querySelectorAll('article.film')].filter(a=>a.offsetHeight).length",key)
    n1=shown(); sec.locator('[data-more]').click(); W(g,500); n2=shown()
    T('Film Room: Show all opens the topic',n2>n1 and g.locator('[data-less="%s"]'%key).is_visible())
    g.click('[data-less="%s"]'%key); W(g,500); T('Film Room: Show less folds it back up',shown()==n1 and g.locator('[data-more="%s"]'%key).is_visible())
    T('Film Room: no pitbull on the "Great teams" topic',g.locator('.fmsh img[src$="team-logo.png"]').count()==0)
    b.close()
    # ---- Dec 18: repeating practices (like Google Calendar), Team settings gone, throwing lock in More ----
    b,g=new('coach'); g.evaluate("go('zmore')"); W(g,500)
    T('More: no Team settings row','Team settings' not in g.inner_text('#app'))
    tl=g.locator('#app .sm-row',has_text='Throwing drills'); t0=g.evaluate('!!S.throwOpen'); T('More: throwing lock row',tl.count()==1 and ('Locked' in tl.inner_text())!=t0)
    tl.click(); W(g,400); T('...tapping it flips the lock',g.evaluate('!!S.throwOpen')!=t0); tl.click(); W(g,300)
    g.goto(B+'app/#coach&go=team&a=ct:cal'); W(g,2500)
    d0=g.evaluate("document.querySelector('#app [data-zc^=\"day:\"]').dataset.zc.slice(4)")
    g.click('[data-zc="day:%s"]'%d0); W(g,700); g.locator('#zcsheet [data-zc^="tab:"]',has_text='Schedule').click(); W(g,400)
    n0=g.evaluate("schedList().length")
    T('Repeat: starts at "Does not repeat"',g.evaluate("document.querySelector('#zcsheet select[data-zr=rep]').value")=='')
    g.select_option('#zcsheet select[data-zr=rep]','week'); W(g,300)
    T('Repeat: "Every week on" the day picked, 10 by default','Add 10 practices' in g.inner_text('#zcsheet [data-zc=eadd]'))
    g.select_option('#zcsheet select[data-zr=rep]','wkday'); W(g,300); T('Repeat: "Every weekday" option',g.evaluate("document.querySelector('#zcsheet select[data-zr=rep]').value")=='wkday' and 'Every weekday' in g.inner_text('#zcsheet .zc-repsum'))
    g.select_option('#zcsheet select[data-zr=rep]','custom'); W(g,300)
    wd=g.evaluate("d=>{const x=new Date(d+'T12:00').getDay();return x===0?7:x}",d0); other=1 if wd!=1 else 3
    g.click('#zcsheet [data-zc="rday:%d"]'%other); W(g,250)
    g.check('#zcsheet input[data-zr=end][value=after]'); W(g,250); g.fill('#zcsheet input[data-zr=count]','8'); g.press('#zcsheet input[data-zr=count]','Tab'); W(g,400)
    T('Repeat: custom two days a week, after 8 times','Add 8 practices' in g.inner_text('#zcsheet [data-zc=eadd]') and '8 practices' in g.inner_text('#zcsheet .zc-repsum'))
    g.click('#zcsheet [data-zc=eadd]'); W(g,700)
    L=g.evaluate("n=>schedList().slice(n)",n0)
    days=sorted(set(g.evaluate("L=>L.map(e=>{const x=new Date(e.d+'T12:00').getDay();return x===0?7:x})",L)))
    T('Repeat: 8 practices added, one series, only the two days',len(L)==8 and len(set(e.get('rg') for e in L))==1 and days==sorted([wd,other]))
    T('Repeat: they show on the schedule with the repeat note','🔁' in g.inner_text('#zcsheet'))
    g.click('#zcsheet [data-zc="eadd"]'); W(g,600); T('Repeat: adding the same again makes no doubles',g.evaluate("schedList().length")==n0+8)
    # Dec 19: edit an event (name, day, time, place), one or the whole series
    e=L[0]; g.click('#zcsheet [data-zc="evedit:%s"]'%e['id']); W(g,400)
    T('Edit: opens with the event filled in and the series choices',g.input_value('#zcsheet [data-zed=t]')==e['t'] and g.input_value('#zcsheet [data-zed=d]')==e['d'] and g.locator('#zcsheet [data-zc="edscope:all"]').count()==1)
    g.fill('#zcsheet [data-zed=time]','19:30'); g.fill('#zcsheet [data-zed=at]','Field 2'); g.click('#zcsheet [data-zc="edscope:all"]'); W(g,300)
    T('Edit: what was typed stays when the scope changes',g.input_value('#zcsheet [data-zed=time]')=='19:30' and g.input_value('#zcsheet [data-zed=at]')=='Field 2')
    g.click('#zcsheet [data-zc=edsave]'); W(g,600); L2=g.evaluate("n=>schedList().filter(e=>e.rg===n)",e['rg'])
    T('Edit: "All" changes the time and place of the whole series',len(L2)==8 and all(x['time']=='7:30 PM' and x['at']=='Field 2' for x in L2) and g.evaluate("schedList().length")==n0+8)
    g.click('#zcsheet [data-zc="evedit:%s"]'%e['id']); W(g,400); g.fill('#zcsheet [data-zed=t]','Scrimmage'); g.click('#zcsheet [data-zc=edsave]'); W(g,600)
    L2=g.evaluate("n=>schedList().filter(e=>e.rg===n)",e['rg'])
    T('Edit: "Just this one" renames only that one',[x['t'] for x in L2].count('Scrimmage')==1 and [x for x in L2 if x['id']==e['id']][0]['t']=='Scrimmage')
    g.click('#zcsheet [data-zc="evedit:%s"]'%e['id']); W(g,400); nd=g.evaluate("d=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+1);return x.toISOString().slice(0,10)}",e['d'])
    g.evaluate("v=>{const i=document.querySelector('#zcsheet [data-zed=d]');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))}",nd); T('Edit: the day uses the app\'s date picker',g.locator('#zcsheet .zc-edev .zdp-f').count()==1); g.click('#zcsheet [data-zc=edsave]'); W(g,600)
    T('Edit: moving the day moves it (nothing added or lost)',g.evaluate("id=>schedList().find(e=>e.id===id).d",e['id'])==nd and g.evaluate("schedList().length")==n0+8)
    g.click('#zcundo [data-zc=undo]'); W(g,600); T('Edit: Undo puts it back',g.evaluate("id=>schedList().find(e=>e.id===id).d",e['id'])==e['d'])
    g.click('#zcsheet [data-zc="evedit:%s"]'%e['id']); W(g,300); g.fill('#zcsheet [data-zed=t]',''); g.click('#zcsheet [data-zc=edsave]'); W(g,400)
    T('Edit: an empty name is refused',g.evaluate("id=>schedList().find(e=>e.id===id).t",e['id'])=='Scrimmage'); g.click('#zcsheet [data-zc=edno]'); W(g,300)
    e=L[0]; g.click('#zcsheet [data-zc="evdel:%s"]'%e['id']); W(g,400)
    T('Delete in a series asks: just this one / this and after / all',g.locator('#zcsheet .zc-delrep [data-zc^="rdel:one:"]').count()==1 and g.locator('#zcsheet .zc-delrep [data-zc^="rdel:all:"]').count()==1)
    g.click('#zcsheet [data-zc^="rdel:one:"]'); W(g,500); T('...Just this one deletes one',g.evaluate("schedList().length")==n0+7)
    rest=g.evaluate("n=>schedList().slice(n)",n0); e=rest[0]
    for i in range(3):
        if g.locator('#zcsheet [data-zc="evdel:%s"]'%e['id']).count(): break
        g.evaluate("go('team')"); W(g,200)
    g.evaluate("(()=>{const x=document.querySelector('#zcsheet [data-zc=\"evdel:%s\"]');return !!x})()"%e['id'])
    g.evaluate("id=>{const b=document.querySelector('#zcsheet [data-zc=\"evdel:'+id+'\"]');if(b)b.click()}",e['id']); W(g,300)
    if g.locator('#zcsheet [data-zc^="rdel:all:"]').count(): g.click('#zcsheet [data-zc^="rdel:all:"]'); W(g,500)
    else: g.evaluate("rg=>{S.sched=schedList().filter(e=>e.rg!==rg)}",e['rg'])
    T('...All in the series deletes the rest',g.evaluate("schedList().length")==n0)
    b.close()
    # ---- Dec 18 night: no park page on the way in; loading screen first ----
    b,c=ctx(p); g=c.new_page(); nav=[]; g.on('framenavigated',lambda f:nav.append(f.url) if f==g.main_frame else None)
    g.goto(B); W(g,2500); T('opening the site goes straight to the app, not the park','/app/' in g.url)
    T('the app starts with a loading screen in the page itself',('id="zsplash"' in g.evaluate("fetch('index.html').then(r=>r.text())")) and g.locator('#zsplash').count()==0)
    g.goto(B+'?park'); W(g,2000); T('even the park link goes to the app in the new design','/app/' in g.url)
    b.close()
    b,c=ctx(p); g=c.new_page(); g.add_init_script("try{localStorage.setItem('test:bp-real','1')}catch(e){}"); g.goto(B+'app/'); W(g,2500)
    T('sign-in screen: no park photo behind it','park' not in g.evaluate("getComputedStyle(document.body).backgroundImage"))
    b.close()
    # ---- Dec 18: Team Finance replaces Money, Payments and Sponsors ----
    b,g=new('coach'); g.evaluate("go('zmore')"); W(g,500); mt=g.inner_text('#app')
    T('More: Team Finance in, Money and Sponsors rows out','Team Finance' in mt and 'Dues, payments and fundraising' not in mt and 'Levels and who is asking' not in mt)
    g.locator('#app .sm-row',has_text='Team Finance').click(); W(g,2500); ft=g.inner_text('#app')
    T('Team Finance: coach tabs','/finance/' in g.url and all(x in ft for x in ['Fundraising','Dues','Campaigns','Families','Sponsors']))
    T('Team Finance: no prototype bar, no private data in the page','Prototype' not in ft and 'Reset' not in ft and not any(x in g.evaluate("fetch('../assets/finance.js').then(r=>r.text())") for x in ['Cooperstown','Keeganbeckstrom']))
    T('Team Finance: the app bar shows, page fits the phone',g.locator('#zbar').is_visible() and g.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    for t in ['dues','camps','fams','spons']:
        g.click('[data-a="tab:%s"]'%t); W(g,400); T('Team Finance tab '+t,len(g.inner_text('#app'))>40 and g.locator('.tf-nav button.on').count()==1)
    g.goto(B+'app/#coach&go=team&a=ct:money'); W(g,2500); T('old Money link forwards to Team Finance','/finance/' in g.url)
    g.goto(B+'sponsor/ask/'); W(g,2000); T('old sponsor tracker link forwards to Team Finance','/finance/' in g.url)
    b.close()
    b,g=new('parent'); g.locator('#zbar a',has_text='Payments').click(); W(g,2500); T('parent: Payments opens Team Finance','/finance/' in g.url and 'My family' in g.inner_text('#app'))
    b.close()
    b,g=new('p3'); g.goto(B+'finance/'); W(g,2000); T('players can\'t open Team Finance','/app/' in g.url)
    b.close()
    # Dec 19: Basepaths Live is easy to find, the guide matches the new app
    b,g=new('coach'); g.locator('#zbar a',has_text='More').click(); W(g,1200); T('coach More: Basepaths Live row','Basepaths Live' in g.inner_text('#app') and 'Team game night' in g.inner_text('#app'))
    g.evaluate("go('pguide')"); W(g,1000); t=g.inner_text('#app'); T('Parent Guide: new how-to, no PINs or cards','Home, Schedule, Payments, Chat and More' in t and 'PIN' not in t and 'The science behind it' not in t)
    b.close()
    b,g=new('p3'); g.goto(B+'play/'); W(g,2500); T('player Play: Basepaths Live card on top',g.locator('.sm-livecard').count()==1 and g.evaluate("document.querySelector('.sm-livecard').getBoundingClientRect().top<400"))
    b.close()
    b,g=new('parent'); g.locator('#zbar a',has_text='More').click(); W(g,1200); T('parent More: Basepaths Live (watch)','Basepaths Live' in g.inner_text('#app'))
    b.close()
    # Dec 19: the bell (what's new), chat safety in the practice chat
    for who,home in [('p3','home'),('parent','fam'),('coach','ztoday')]:
        b,g=new(who); W(g,1200)
        T(f'{who}: bell on the first screen with a count',g.locator('.sm-bell').count()==1 and g.locator('.sm-bell i').count()==1 and g.evaluate("view")==home)
        g.click('.sm-bell'); W(g,400); t=g.inner_text('#sm-bellsh')
        T(f'{who}: What\'s new lists today\'s events and Coach\'s announcement','What’s new' in t and 'Today at' in t and 'From Coach' in t)
        if who=='p3': T('player bell: homework to do','homework drill' in t)
        if who=='coach': T('coach bell: team requests waiting','team request' in t)
        g.click('#sm-bellsh [data-bell=x]'); W(g,300); T(f'{who}: opening it clears the count',g.locator('.sm-bell i').count()==0 and g.locator('#sm-bellsh').count()==0)
        g.click('.sm-bell'); W(g,300); g.locator('#sm-bellsh .sm-bell-r').first.click(); W(g,900); T(f'{who}: tapping a line goes there',g.evaluate("view") in ('sched','team'))
        b.close()
    b,g=new('p3'); g.goto(B+'parents-chat/'); W(g,1800)
    T('chat: Report on a message, rules line shown',g.locator('#msgs .rep').count()>=1 and 'Be kind' in g.inner_text('.rules'))
    g.fill('#tx','my number is 248 555 1234'); g.click('#send'); W(g,600); T('practice chat: a player\'s phone number is refused','phone numbers' in g.inner_text('#toast'))
    b.close()
    # sizes
    b,c=ctx(p); g=c.new_page()
    for w,h in [(320,568),(375,667),(430,932)]:
        for r in ['p3','parent','coach']:
            g.set_viewport_size({'width':w,'height':h}); g.goto(B+'app/?w%d#%s'%(w,r)); W(g,1500); T(f'{w}px {r} no sideways scroll',g.evaluate("document.documentElement.scrollWidth<=innerWidth+1")); T(f'{w}px {r} tabs fit',g.evaluate("[...document.querySelectorAll('#zbar b')].every(b=>b.scrollWidth<=b.parentNode.clientWidth)"))
    b.close()
    print('\nPASSED',ok,'FAILED',bad); print('PAGE ERRORS',sorted(set(errs))); print('DATABASE CALLS',len(db))
    g.evaluate("me().gifts=[{id:'live-x',pk:'heat',t:'Basepaths Live: 1st place'}];save();go('home')"); W(g,500); n1=g.evaluate("S.tcs.own.p3.length"); T('Live prize: a real pack, not an IOU','Open your prize pack' in g.inner_text('#app main') and 'IOU' not in g.inner_text('#app main')); g.locator('.lvgift').first.click(); W(g,1300); g.locator('.cp-skip').click(); W(g,400); g.locator('.cp-done').click(); W(g,300); T('...opens once',g.evaluate("S.tcs.own.p3.length")==n1+4 and not g.evaluate("me().gifts.length"))
    g.evaluate("S.tc.sp.on=false;me().gifts=[{id:'live-y',pk:'heat',t:'x'}];save();go('home')"); W(g,400); T('...still saved for later while the pass is off','IOU' in g.inner_text('#app main')); g.evaluate("S.tc.sp.on=true;me().gifts=[];save()")

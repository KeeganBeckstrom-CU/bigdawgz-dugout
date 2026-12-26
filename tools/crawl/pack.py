import json,re
pl=json.load(open('places.json')); city=pl['city']; city['st. charles']=[43.297,-84.140]; city['ottawa lake']=city.get('ottawa lake',[41.76,-83.75])
norm=lambda c:re.sub(r'\s+',' ',re.sub(r'\b(township|twp|charter)\b\.?','',c.lower())).strip()
def ages(s): 
    m=re.match(r'(\d+)-(\d+)$',s)
    return list(range(int(m[1]),int(m[2])+1)) if m else [int(x) for x in s.split(',')]
def day(s): m,d=s.split('/'); return f'2027-{int(m):02d}-{int(d):02d}'
T=[]
for f in('t_raw.txt','u_raw.txt'):
    for l in open(f):
        p=l.rstrip('\n').split('|'); a,b=p[2].split('-'); y,x=city[norm(p[1])][:2]
        T.append([p[0],p[1],day(a),day(b),ages(p[3]),y,x,(p[4].replace(' - ',' to ') if f[0]=='u' else ''),1 if f[0]=='u' else 0])
import datetime as D
def series(n,c,start,skip,last,ag,last_short=None):
    d=D.date(*start)
    while d<=D.date(*last):
        e=d+D.timedelta(days=skip); y,x=city[norm(c)][:2]
        T.append([n,c,str(d),str(e),ag,y,x,'',0]); d+=D.timedelta(days=7)
series('SMARTS One Day Indoor Tournament, Michigan Sports Dome','Auburn',(2027,1,1),2,(2027,4,23),list(range(8,19)))
T.append(['SMARTS One Day Indoor Tournament, Michigan Sports Dome','Auburn','2027-04-30','2027-05-01',list(range(8,19)),*city['auburn'][:2],'',0])
series('SMARTS Indoor Tournament, Hitz Eastside','Macomb',(2027,1,1),2,(2027,4,23),list(range(8,13)))
series('SMARTS Indoor Tournament, Hitz Training Center','New Baltimore',(2027,1,2),1,(2027,4,24),list(range(8,19)))
T.sort(key=lambda t:(t[2],t[0])); assert all(t[2]<=t[3] and t[4] for t in T)
S=json.load(open('sponsors.json')); drop={'embers.org','starbucks.com'}
kind={'dental clinic':'Dentist or orthodontist'}
SP=[]
for r in S:
    if r['web'] in drop: continue
    if re.fullmatch(r'[\d\W]+',r['name']): r['name']='The Detroit Garage' if r['web']=='thedetroitgarage.com' else r['web']
    k=r['kind'].replace(' or ','/').replace(' and ',' & '); SP.append([r['name'],k[:1].upper()+k[1:],r['addr'],r['city'],r['phone'],r['web'],r['email'],sorted(set(r['leagues'])),round(r['lat'],4),round(r['lon'],4)])
bad=re.compile(r'^(Baseball Filed|BaseballBatRacks|Beal city|CHS Dome|Cage 52|Cage Fitness|Cricindo|Dome$|Dome Productions|Dugout Dolls|Elite Force MMA|Everthing|Fitness Revolution|General Sports|Grand Slam Invest|Jackson High|JDFieldHouse|Joe Dumars Fieldhouse Liq|Malytime|Mvp Annex|Parcell|PD.s Dugout|The Dugout|Tigers. Dugout|Visitors. Dugout|USA Dugout|Usa Softball Of|University Of Mich|UM-D|Virtual|Total Sports Shop|Diamond Sports Gear|Victoria Cuiss|Ernest|Berston|Aurelius|Custer|Kearsley|Moller|Romeo Girls|Hope College|Siena|Central Michigan Soft|Franklin Base|Holt Jr|Grand Haven Base|Mona Shores|Michigan Rebels|Oakland Reds|Rockford Power|Nfwb|Stride Force|MI Storm|Dana|Downriver Dugout|Jason Thompson|Recruit|Matt Urban|Muskegon Winter|River Road|Tri City Sports|Total Sports Fitness|.*Softball (Complex|Center|World|Diamond)|Softball City|.*(Township|Youth|City|County|Multi-Sports|Outdoor|Port Sheldon|Waterfront|VFW|Kohn|Kyte|Kaufman|Roche|Ewigleben|Meijer|Art Van|Coopersville|Dewitt|Davenport|Muskegon Catholic|Hayes|Universal) ?.*Sports Complex|Marquette Baseball|Wilpon|Stevens Family|Waterford Kettering|Premier Softball|Shah)',re.I)
I=[r for r in json.load(open('indoor.json')) if not bad.search(r[0])]
FD=json.load(open('fields.json'))
FD=[[f[0],f[1],f[2],f[4],f[5],f[6],f[7],f[8]] for f in FD if f[0] or f[1]>=2]
gr=json.load(open('money.json'))
C={k:v[:2] for k,v in city.items() if re.search('[a-z]',k)}; Z=pl['zips']
o='/home/claude/bigdawgz-dugout-next/test/assets/find-data.js'
open(o,'w',encoding='utf-8').write('/* Built Dec 25, 2026 from public pages and Overture Maps (release 2026-12-16.0). Michigan only. */\nwindow.FD='+json.dumps(dict(at='2026-12-25',t=T,s=SP,f=FD,i=I,m=gr,city=C,zip=Z),separators=(',',':'),ensure_ascii=False)+';\n')
import os; print(len(T),len(SP),len(FD),len(I),len(gr),len(C),len(Z),os.path.getsize(o)); print([r[0] for r in I])

import pickle,re,json,math,statistics as st
from collections import defaultdict,Counter
import shapely,numpy as np
from shapely import wkb,STRtree
from shapely.geometry import Point
mi=max((wkb.loads(r['geometry']) for r in pickle.load(open('mi.pkl','rb'))),key=lambda g:g.area); shapely.prepare(mi)
P=pickle.load(open('pl.pkl','rb')); L=pickle.load(open('lu.pkl','rb'))
C=defaultdict(list); Z=defaultdict(list); ZC=defaultdict(Counter)
for r in P:
    if (r['confidence'] or 0)<.5: continue
    a=(r['addresses'] or [{}])[0]; y,x=r['bbox']['ymin'],r['bbox']['xmin']; c=(a.get('locality') or '').strip().lower(); z=(a.get('postcode') or '')[:5]
    c=re.sub(r'\b(township|twp|charter)\.?\b','',c).strip()
    if c: C[c].append((y,x))
    if re.match(r'4[89]\d{3}$',z): Z[z].append((y,x)); ZC[z][a.get('locality') or '']+=1
med=lambda v:[round(st.median(q[0] for q in v),3),round(st.median(q[1] for q in v),3)]
city={k:med(v) for k,v in C.items() if len(v)>=8}; zips={k:med(v)+[ZC[k].most_common(1)[0][0]] for k,v in Z.items() if len(v)>=5}
print(len(city),len(zips))
tag=lambda r:dict(r['source_tags'] or [])
F=[]
for r in L:
    if r['class']=='pitch' and re.search('baseball|softball',str(tag(r).get('sport'))):
        b=r['bbox']; x,y=(b['xmin']+b['xmax'])/2,(b['ymin']+b['ymax'])/2
        if mi.contains(Point(x,y)): F.append((y,x,r))
print('diamonds',len(F))
# areas with names
A=[]; 
for r in L:
    if r['names'] and r['class'] in('park','school','recreation_ground','stadium','college','university','education','schoolyard','village_green'):
        try: A.append((wkb.loads(r['geometry']),r['names']['primary'],r['class']))
        except Exception: pass
T=STRtree([a[0] for a in A])
# cluster ~250 m
from sklearn.cluster import DBSCAN
X=np.radians([(f[0],f[1]) for f in F]); lab=DBSCAN(eps=250/6371000,min_samples=1,metric='haversine').fit_predict(X)
G=defaultdict(list)
for l,f in zip(lab,F): G[l].append(f)
ck=list(city); 
Zk=np.array([zips[z][:2] for z in zips]); zl=list(zips)
out=[]
for g in G.values():
    y=sum(f[0] for f in g)/len(g); x=sum(f[1] for f in g)/len(g); pt=Point(x,y)
    ix=[i for i in T.query(pt.buffer(.004)) if A[i][0].distance(pt)<.0025]
    nm=''; k=''
    if ix:
        i=min(ix,key=lambda i:(A[i][0].distance(pt),A[i][0].area)); nm,k=A[i][1],A[i][2]
    if not nm:
        for f in g:
            if f[2]['names']: nm=f[2]['names']['primary'];break
    turf=any(re.search('turf|artificial',str(tag(f[2]).get('surface'))) for f in g); lit=any(tag(f[2]).get('lit')=='yes' for f in g)
    d=((Zk[:,0]-y)**2+((Zk[:,1]-x)*.74)**2).argmin(); z=zl[d]
    out.append([nm,len(g),zips[z][2],z,round(y,5),round(x,5),int(turf),int(lit),'school' if k in('school','college','university','education','schoolyard') else 'park' if k else ''])
print('places with diamonds',len(out),'named',sum(1 for o in out if o[0]),'3+',sum(1 for o in out if o[1]>=3))
out.sort(key=lambda o:-o[1]); print(out[:12])
# indoor
R=[]; seen=set()
yes=re.compile(r'batting cage|baseball|softball|field ?house|sports dome|sportsplex|\bdome\b|hitting|pitching|d-?bat\b|cages?\b|diamond sports|indoor sports|sports complex|total sports|dugout|\bslam|home run|extra innings|on the dunes sports|oakland yard',re.I)
no=re.compile(r'field\b(?! ?house)|fields\b|park\b|stadium|little league|league|association|high school|varsity|restaurant|grill|bar\b|auto|museum|card|boosters|club house|historic|travel|academy of|rage|carnage|pet|golf|foundation|homes|insurance|taxi|coffee|foto|photo|crossfit|gymnast|marina|scoreboard|solid cage|steel cage',re.I)
ok={'sport_or_fitness_facility','gym','sports_and_recreation','sports_complex','stadium_arena','sport_or_recreation_club','sport_field','specialty_school','fitness_studio','sport_court','training','amusement_attraction',None,'sporting_goods_store','sport_team'}
for r in P:
    n=r['names']['primary'] or ''
    if r['basic_category'] not in ok or not yes.search(n) or no.search(n) or (r['confidence'] or 0)<.55: continue
    if r['operating_status'] and r['operating_status']!='open': continue
    a=(r['addresses'] or [{}])[0]; key=(re.sub(r'\W','',n.lower())[:14],(a.get('locality') or '').lower())
    if key in seen: continue
    seen.add(key)
    w=[u for u in (r['websites'] or [])]
    R.append([n,a.get('freeform') or '',a.get('locality') or '',(a.get('postcode') or '')[:5],(r['phones'] or [''])[0],w[0] if w else '',round(r['bbox']['ymin'],5),round(r['bbox']['xmin'],5)])
print('indoor',len(R)); print('\n'.join(' | '.join(r[:3]) for r in sorted(R)))
json.dump(dict(city=city,zips=zips),open('places.json','w')); json.dump(out,open('fields.json','w')); json.dump(R,open('indoor.json','w'))

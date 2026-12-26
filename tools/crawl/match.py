import pickle,re,math,csv,json
from collections import defaultdict
P=pickle.load(open('pl.pkl','rb'))
def dom(w): return re.sub(r'^https?://','',w.lower()).split('/')[0].split('?')[0].split(':')[0].removeprefix('www.')
ix=defaultdict(list)
for r in P:
    if r['operating_status'] and 'perm' in str(r['operating_status']): continue
    for w in (r['websites'] or []): ix[dom(w)].append(r)
def mi(a,b,c,d):
    p=math.pi/180; h=math.sin((c-a)*p/2)**2+math.cos(a*p)*math.cos(c*p)*math.sin((d-b)*p/2)**2; return 7918*math.asin(math.sqrt(h))
rows={}; miss=[]; tot=set()
for l in open('sponsors_raw.txt'):
    lg,city,ll,ds=l.strip().split('|'); la,lo=map(float,ll.split(','))
    for d in ds.split():
        tot.add(d); c=ix.get(d) or [r for k in ix if k.endswith('.'+d) for r in ix[k]]
        c=sorted(((mi(la,lo,r['bbox']['ymin'],r['bbox']['xmin']),-(r['confidence'] or 0),i,r) for i,r in enumerate(c)),key=lambda x:x[:3])
        c=[x for x in c if x[0]<=60]
        if not c: miss.append((lg,d)); continue
        r=c[0][3]; a=(r['addresses'] or [{}])[0]
        e=rows.setdefault(r['id'],dict(id=r['id'],name=r['names']['primary'],kind=(r['basic_category'] or '').replace('_',' '),addr=a.get('freeform') or '',city=a.get('locality') or '',zip=(a.get('postcode') or '')[:5],phone=(r['phones'] or [''])[0],web=d,email=(r['emails'] or [''])[0],lat=r['bbox']['ymin'],lon=r['bbox']['xmin'],leagues=[]))
        e['leagues'].append(lg)
R=list(rows.values()); print('domains',len(tot),'matched places',len(R),'miss',len(miss))
for r in R: r['mi_wl']=round(mi(42.5375,-83.4811,r['lat'],r['lon']),1)
json.dump(R,open('sponsors.json','w')); json.dump(miss,open('miss.json','w'))
for r in sorted(R,key=lambda r:r['mi_wl'])[:30]: print(r['mi_wl'],r['name'],'|',r['kind'],'|',r['city'],'|',r['leagues'])
print(miss[:60])

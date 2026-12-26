import os,s3fs,pyarrow.dataset as ds,pyarrow.compute as pc,time,pickle
os.environ.setdefault('AWS_CA_BUNDLE',os.path.expanduser('~/.ccr/ca-bundle.crt'))
px=os.environ.get('HTTPS_PROXY')
fs=s3fs.S3FileSystem(anon=True,client_kwargs={'region_name':'us-west-2'},config_kwargs={'proxies':{'https':px,'http':px}} if px else {})
R='overturemaps-us-west-2/release/2026-12-16.0/'
B=(-90.5,41.69,-82.1,48.3); f=ds.field
box=(f('bbox','xmin')>B[0])&(f('bbox','xmin')<B[2])&(f('bbox','ymin')>B[1])&(f('bbox','ymin')<B[3])
t=time.time()
d=ds.dataset(R+'theme=base/type=land_use',filesystem=fs,format='parquet')
x=d.to_table(columns=['id','names','subtype','class','surface','source_tags','bbox','geometry'],filter=box&f('subtype').isin(['recreation','park','education','pitch']))
L=x.to_pylist(); print(len(L),time.time()-t)
pickle.dump(L,open('/home/claude/crawl/lu.pkl','wb'))
from collections import Counter
print(Counter((r['subtype'],r['class']) for r in L).most_common(30))
P=ds.dataset(R+'theme=places/type=place',filesystem=fs,format='parquet'); print([n for n in P.schema.names])
y=P.to_table(columns=['id','names','basic_category','taxonomy','confidence','websites','emails','phones','addresses','bbox','operating_status'],filter=box)
M=[r for r in y.to_pylist() if any((a or {}).get('region') in('MI','US-MI') for a in (r['addresses'] or []))]
pickle.dump(M,open('/home/claude/crawl/pl.pkl','wb')); print(len(M),time.time()-t)

import os,s3fs,pyarrow.dataset as ds,pickle
os.environ.setdefault('AWS_CA_BUNDLE',os.path.expanduser('~/.ccr/ca-bundle.crt')); px=os.environ.get('HTTPS_PROXY')
fs=s3fs.S3FileSystem(anon=True,client_kwargs={'region_name':'us-west-2'},config_kwargs={'proxies':{'https':px,'http':px}})
d=ds.dataset('overturemaps-us-west-2/release/2026-12-16.0/theme=divisions/type=division_area',filesystem=fs,format='parquet'); f=ds.field
t=d.to_table(columns=['names','subtype','region','geometry','class'],filter=(f('region')=='US-MI')&(f('subtype')=='region')).to_pylist()
print([(r['names']['primary'],r['class'],len(r['geometry'])) for r in t]); pickle.dump(t,open('mi.pkl','wb'))

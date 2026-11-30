#!/usr/bin/env python3
"""Run before every push: sets a new build id in version.json and in every page's
<meta name="bp-build">, and makes sure every page loads assets/auto-update.js.
Open phones see the new build and reload themselves (assets/auto-update.js)."""
import glob, os, re, time, json
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
build = time.strftime('%Y%m%d%H%M%S')
json.dump({'build': build}, open(os.path.join(root, 'version.json'), 'w'))
n = 0
for f in glob.glob(os.path.join(root, '**', '*.html'), recursive=True):
    rel = os.path.relpath(f, root)
    if rel.startswith(('privacy', 'terms', 'tools')) or '/node_modules/' in f: continue
    s = open(f, encoding='utf-8').read()
    if '<head' not in s: continue
    pre = '../' * rel.count(os.sep)
    tag = '<meta name="bp-build" content="%s">' % build
    if 'name="bp-build"' in s: s = re.sub(r'<meta name="bp-build" content="[^"]*">', tag, s)
    else: s = re.sub(r'(<head[^>]*>)', r'\1' + tag, s, count=1)
    if 'auto-update.js' not in s:
        s = s.replace('</body>', '<script src="%sassets/auto-update.js"></script>\n</body>' % pre, 1)
    open(f, 'w', encoding='utf-8').write(s); n += 1
print('build', build, 'pages', n)

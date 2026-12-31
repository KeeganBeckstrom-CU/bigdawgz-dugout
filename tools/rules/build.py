#!/usr/bin/env python3
"""Builds assets/rules-data.js for Ask the Rulebook.
   python3 -I tools/rules/build.py <folder with ob.sq um.sq us.sq>
   The three files are the books' text (pdftotext -layout), pages split by form feeds. They are copyrighted and are NOT in this repo.
   Every source must be found word for word in its book. The page number comes from where the words are, never from memory."""
import sys, os, re, json, collections
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
from answers_b import A
books = {'M': 'ob.sq', 'T': 'um.sq', 'U': 'us.sq'}
# pdf page -> number printed on the page
printed = {'M': lambda p: p - 12, 'T': lambda p: p - 38, 'U': lambda p: p - 1}
def norm(s):
    s = s.replace('\u00ad', '').replace('’', "'").replace('‘', "'").replace('“', '"').replace('”', '"').replace('–', '-').replace('—', '-').replace('\t', ' ')
    s = re.sub(r'-\s*\n\s*(?=[a-z])', '\x01', s)      # word split over a line, or a real hyphen
    return re.sub(r'\s+', ' ', s)
def flat(s): return re.sub(r'[\s\x01-]+', '', norm(s)).lower()
T = {b: open(os.path.join(sys.argv[1], f), encoding='utf-8').read().split('\f') for b, f in books.items()}
F = {b: [flat(p) for p in P] for b, P in T.items()}
HEAD = re.compile(r'^\s*(?:\d+|Rule .*|.*qxd.*|MLB UMPIRE MANUAL|RULE INTERPRETATIONS|II|Definitions of Terms)\s*$')
def find(b, quote):
    k, lo, hi = flat(quote), {'M': 13, 'T': 39, 'U': 1}[b], {'M': 172, 'T': 95, 'U': 15}[b]
    hits = [p for p in range(lo, hi + 1) if k in F[b][p - 1]]
    if hits: return hits, False
    for p in range(lo, hi):                            # words that run over a page break
        body = lambda q: flat('\n'.join(l for l in T[b][q - 1].split('\n') if not HEAD.match(l)))
        if k in body(p) + body(p + 1): return [p], True
    return [], False
bad = 0; short = []
def rulenum(s): m = re.match(r'(\d+\.\d+)', s); return m and m.group(1)
for e in A:
    for c in e['c']:
        hits, over = find(c[0], c[2])
        if not hits: bad += 1; print('NOT FOUND', e['id'], c); continue
        # the same words can appear twice: take the page where the cited rule is
        r = rulenum(c[1]); best = hits
        if len(hits) > 1:
            if c[0] == 'T':
                m = re.match(r'#(\d+)', c[1]); best = [p for p in hits if m and re.search(r'(?m)^\s*%s\. [A-Z]' % m.group(1), T['T'][p - 1])] or hits
            elif r: best = [p for p in hits if re.search(r'Rule[^\n]*' + re.escape(r), '\n'.join(T[c[0]][p - 1].strip().split('\n')[:1]))] or hits
            elif c[1].startswith('Def'): best = [p for p in hits if p >= 159] or hits
        if len(best) > 1: print('two places', e['id'], c[1], best)
        p = best[0]
        # the rule number has to be on, or running through, that page
        if c[0] == 'M' and r:
            top = T['M'][p - 1].strip().split('\n')[0]; nums = re.findall(r'(\d+)\.(\d+)', top)
            if nums:
                lo, hi = nums[0], nums[-1]; x = tuple(map(int, r.split('.')))
                if not (tuple(map(int, lo)) <= x <= tuple(map(int, hi))): bad += 1; print('WRONG RULE', e['id'], c, 'page says', top)
        if len(c[2].split()) > 25: bad += 1; print('QUOTE TOO LONG', e['id'], len(c[2].split()))
        c += [printed[c[0]](p), p]
if bad: sys.exit('%d problems' % bad)

# Which pages use which words: like the index at the back of a book. No sentences are kept.
STOP = set('a an the and or of to in on at by for from is are be been it its as that this with if he his him not no any all may shall will was were which when who such than then into out up'.split())
def stem(w):
    if len(w) > 4 and w.endswith('ies'): return w[:-3] + 'y'
    for s in ('ing', 'ed', 'es', 's'):
        if w.endswith(s) and len(w) - len(s) >= 3 and not w.endswith('ss'):
            w = w[:-len(s)]
            if len(w) > 3 and w[-1] == w[-2] and w[-1] not in 'ls': w = w[:-1]
            break
    return w[:-1] if len(w) > 4 and w.endswith('e') else w
pages, inv = [], collections.defaultdict(dict)
span = {'U': range(2, 16), 'M': [p for p in range(14, 115)] + [p for p in range(159, 173)], 'T': range(39, 96)}
for b in 'UMT':
    for p in span[b]:
        t = T[b][p - 1]
        if not t.strip(): continue
        lab = ''
        if b == 'M':
            lab = re.sub(r'\s+', ' ', t.strip().split('\n')[0]); lab = lab if lab.startswith('Rule') or lab.startswith('Def') else ''
        elif b == 'T': lab = ', '.join('#' + n for n in re.findall(r'(?m)^\s*(\d+)\. [“A-Z][A-Z ’,/()“”:-]{4,}', t)[:4])
        else:
            n = re.findall(r'(?m)^\s*(?:RULE )?(\d+\.\d\d)(?=[ .:A-Z])', t); lab = 'Rule %s to %s' % (n[0], n[-1]) if n else ''
        i = len(pages); pages.append([b, printed[b](p), p, lab])
        words = collections.Counter(stem(w) for w in re.findall(r"[a-z]{2,}", norm(t).replace('\x01', '').lower()) if w not in STOP)
        for w, n in words.items(): inv[w][i] = min(n, 9)
idx = {w: ' '.join('%d.%d' % (i, n) for i, n in sorted(d.items())) for w, d in sorted(inv.items()) if len(d) <= len(pages) * .6}
out = {'saved': 'December 31, 2026',
  'books': {
    'U': {'n': 'USSSA Baseball National By-Laws & Rules', 's': 'USSSA rulebook', 'ed': 'Edition dated August 1, 2026, revised December 7, 2026', 'url': 'https://www.usssabaseball.org/images/USSSA_National_By-Laws_12-9-2026.pdf', 'home': 'https://www.usssabaseball.org/rules-by-laws', 'pp': 14},
    'M': {'n': 'Official Baseball Rules (MLB)', 's': 'MLB rulebook', 'ed': '2026 Edition', 'url': 'https://mktg.mlbstatic.com/mlb/official-information/2026-official-baseball-rules.pdf', 'home': 'https://www.mlb.com/glossary/rules', 'pp': 180},
    'T': {'n': 'MLB Umpire Manual, Part II: Rule Interpretations', 's': 'MLB Umpire Manual', 'ed': '2019 edition', 'url': 'https://cdn1.sportngin.com/attachments/document/d73f-3191917/2019_MLB_Umpire_Manual-1.pdf', 'home': '', 'pp': 57}},
  'a': A, 'pages': pages, 'idx': idx}
dst = os.path.join(here, '..', '..', 'assets', 'rules-data.js')
open(dst, 'w', encoding='utf-8').write('/* Made by tools/rules/build.py. Answers are in our own words; each source is a few exact words with its page. idx says only which pages use a word. */\nwindow.RB=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(A), 'answers', sum(len(e['c']) for e in A), 'sources', len(pages), 'pages', os.path.getsize(dst), 'bytes')

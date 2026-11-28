import json,sys,collections
sys.stdout.reconfigure(encoding='utf8')
R=json.load(open(r"<scratch>",encoding='utf8'))
A=collections.OrderedDict()
for r in R: A.setdefault(r['album'].split(' StreamBeats')[0]+('*' if 'StreamBeats' in r['album'] else ''),[]).append(r)
for a,ts in A.items():
    print(f"## {a} n={len(ts)} dur {min(t['dur'] for t in ts):.0f}-{max(t['dur'] for t in ts):.0f} urls {sum(1 for t in ts if t['url'])}")
    print("; ".join(f"{t['title']} {t['dur']:.0f}" for t in ts))

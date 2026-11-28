# the Botanica v4 catalog grouped by category and base name, so the whole pack can be read at a glance
import json,re,collections,os,sys
sys.stdout.reconfigure(encoding='utf8')
R=json.load(open(r"<scratch>",encoding='utf8'))
G=collections.OrderedDict()
for r in R:
    d=os.path.dirname(r['rel']).split(os.sep,1)[-1]
    base=re.sub(r'[ _]*\(?\d+\)?$','',r['name'][:-4]).strip()
    G.setdefault(d,collections.OrderedDict()).setdefault(base,[]).append(r)
for d,bs in G.items():
    print("##",d,sum(len(v) for v in bs.values()))
    for b,v in bs.items():
        du=[x['dur'] for x in v]; ce=[x['cen'] for x in v]; lo=[x['lo'] for x in v]
        print(f"  {b[:58]} x{len(v)} d{min(du):.2f}-{max(du):.2f} cen{min(ce)}-{max(ce)} lo{min(lo):.2f}-{max(lo):.2f}")

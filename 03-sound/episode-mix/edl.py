# a-roll EDL from AE (exact), overlaps/gaps, and every spoken word on the main timeline
import sys,json
sys.stdout.reconfigure(encoding='utf8')
A=[]
for l in open(r"<scratch>",encoding='utf8'):
    r=l.rstrip('\n').split('\t')
    A.append(dict(i=int(r[0]),name=r[1],tin=float(r[2]),tout=float(r[3]),st=float(r[4]),x=float(r[5]),keys=r[6] if len(r)>6 else ""))
A.sort(key=lambda c:c['tin'])
W=json.load(open(r"<scratch>",encoding='utf8'))
words=[w for s in W for w in s['words']]
print("clips",len(A),"words in take",len(words))
out=[]; lines=[]
for k,c in enumerate(A):
    if k:
        g=c['tin']-A[k-1]['tout']
        if abs(g)>1e-3: lines.append(f"   {'GAP' if g>0 else 'OVERLAP'} {abs(g):.3f}s between #{A[k-1]['i']} and #{c['i']} at {A[k-1]['tout']:.3f}")
    a,b=c['tin']-c['st'],c['tout']-c['st']; inside=[]
    for w in words:
        if w['e']>a and w['s']<b:
            t0=w['s']+c['st']; t1=w['e']+c['st']; inside.append(dict(w=w['w'].strip(),s=round(t0,3),e=round(t1,3),clip=c['i'],cutS=bool(w['s']<a),cutE=bool(w['e']>b)))
    out+=inside
    lines.append(f"#{c['i']} {c['tin']:.3f}-{c['tout']:.3f} src {a:.3f}-{b:.3f} keys[{c['keys']}]")
    row="";
    for w in inside:
        row+=f"{w['w']}"+("<CUT " if w['cutS'] else "")+("CUT> " if w['cutE'] else "")+" "
    if inside: lines.append(f"     first {inside[0]['s']:.2f} last end {inside[-1]['e']:.2f}: {row}")
json.dump(out,open(r"<scratch>","w",encoding="utf8"),ensure_ascii=False)
open(r"<scratch>","w",encoding="utf8").write("\n".join(lines))
print("\n".join(lines))

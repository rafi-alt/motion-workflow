# usage: word_compare.py <reference words json> <heard words json>   lists where speech recognition heard something else
import sys,json,re,difflib
sys.stdout.reconfigure(encoding='utf8')
def load(p):
    out=[]
    for w in json.load(open(p,encoding='utf8')):
        t=(w.get('w') or w.get('word') or '').lower(); t=re.sub(r"[^a-z0-9']","",t)
        if t: out.append((t,w['s']))
    return out
A=load(sys.argv[1]); B=load(sys.argv[2])
sm=difflib.SequenceMatcher(a=[x[0] for x in A],b=[x[0] for x in B],autojunk=False)
print("reference",len(A),"heard",len(B),"same words",sum(m.size for m in sm.get_matching_blocks()),"match",round(sm.ratio()*100,2),"%")
for tag,i,j,u,v in sm.get_opcodes():
    if tag=='equal': continue
    t=A[i][1] if i<len(A) else B[u][1]
    print(f"{t:7.2f} {tag:8s} ref: {' '.join(x[0] for x in A[i:j])!r}  heard: {' '.join(x[0] for x in B[u:v])!r}")

# condense spot_keys.tsv into per-scene beats: when something moves, what it is, how far
import sys,re,json,collections
sys.stdout.reconfigure(encoding='utf8')
rows=[l.rstrip('\n').split('\t') for l in open(r"<scratch>",encoding='utf8')]
scenes=collections.OrderedDict(); span={}
def short(path):
    p=path.split('/'); s=p[-1]
    for a,b in (("Position","pos"),("Scale","scl"),("Opacity","opa"),("Rotation","rot"),("Start","trS"),("End","trE"),("Offset","off"),("Tracking Amount","track"),("Source Text","text"),("Blur Radius","blur"),("Y Rotation","rotY"),("X Rotation","rotX")):
        if s==a: return b
    return s[:14]
def mag(a,b):
    try:
        va=[float(x) for x in a.split(',')]; vb=[float(x) for x in b.split(',')]
    except: return None
    return max(abs(x-y) for x,y in zip(va,vb)) if len(va)==len(vb) else None
events=[]
for r in rows:
    if r[0]=="T": span[r[1]+"|"+r[6]]=(float(r[3]),float(r[4]),r[2])
    if r[0]!="K": continue
    sc,layer,path,bits=r[1],r[2],r[3],r[4]
    if "Marker" in path: continue
    ks=[]
    for b in bits.split(';'):
        if '=' not in b: continue
        t,v=b.split('=',1)
        try: ks.append((float(t),v))
        except: pass
    for (t0,v0),(t1,v1) in zip(ks,ks[1:]):
        if v0==v1: continue
        m=mag(v0,v1)
        if m is not None and m<0.5: continue
        events.append(dict(sc=sc,lay=layer.split(' > ')[-1],t0=t0,t1=t1,p=short(path),m=m if m is not None else -1))
    if len(ks)==1: pass
by=collections.defaultdict(list)
for e in events: by[e['sc']].append(e)
json.dump(events,open(r"<scratch>","w",encoding="utf8"),ensure_ascii=False)
order=sorted(by,key=lambda s:min(e['t0'] for e in by[s]))
out=open(r"<scratch>","w",encoding="utf8")
for sc in order:
    ev=sorted(by[sc],key=lambda e:e['t0'])
    out.write(f"\n=== {sc}  ({len(ev)} moves)\n")
    i=0
    while i<len(ev):
        j=i; g=[]
        while j<len(ev) and ev[j]['t0']-ev[i]['t0']<1/48+0.001: g.append(ev[j]); j+=1
        end=max(e['t1'] for e in g); names=collections.OrderedDict()
        for e in g:
            k=e['lay'][:30]; names.setdefault(k,[])
            names[k].append(e['p']+(f"{e['m']:.0f}" if e['m']>=0 else ""))
        s="; ".join(f"{k}: {' '.join(v[:3])}" for k,v in list(names.items())[:4])
        more=f" +{len(names)-4}" if len(names)>4 else ""
        out.write(f"{ev[i]['t0']:8.3f}-{end:8.3f} n{len(g):<3} {s}{more}\n")
        i=j
out.close(); print("beats written", len(events))

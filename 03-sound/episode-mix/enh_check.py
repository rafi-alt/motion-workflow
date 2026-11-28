# is Adobe's speech safe to use? clipping, words it lost or changed, consonants, and how phrase ends decay with and without its reverb stem
import sys,os,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
D=r"<project>"
ch0=read_wav(r"<scratch>")[0][:,0].astype(np.float64)
E=read_wav(os.path.join(D,"enhanced_speech.wav"))[0][:,0].astype(np.float64)
B=read_wav(os.path.join(D,"background.wav"))[0][:,0].astype(np.float64)
R=read_wav(os.path.join(D,"reverb.wav"))[0][:,0].astype(np.float64)
a=np.abs(E); print("speech stem: samples at full scale",int((a>=0.9999).sum()),"over -1 dB",int((a>undb(-1)).sum()),"over -3 dB",int((a>undb(-3)).sum()))
run=0;best=0
for v in (a>=0.9999)[np.where(a>=0.9999)[0].min() if (a>=0.9999).any() else 0:]:
    pass
idx=np.where(a>=0.9999)[0]
if len(idx):
    sp=np.split(idx,np.where(np.diff(idx)>1)[0]+1); print("  flat runs",len(sp),"longest",max(len(s) for s in sp),"samples; at source s",[round(float(s[0])/SR,2) for s in sp[:12]])
A=[]
for l in open(r"<scratch>",encoding='utf8'):
    r=l.rstrip('\n').split('\t'); A.append(dict(i=int(r[0]),tin=float(r[2]),tout=float(r[3]),st=float(r[4])))
A.sort(key=lambda c:c['tin'])
def src_time(t):
    for c in A:
        if c['tin']-1e-3<=t<c['tout']+1e-3: return t-c['st']
    return None
W=json.load(open(os.path.join(WORK,"dx_words.json"),encoding='utf8'))
# per word, full band and consonant band
b0=split_bands(ch0,[300,4000,11000],width=.3); bE=split_bands(E,[300,4000,11000],width=.3)
def L(x,ta,tb):
    i=int(ta*SR); j=int(tb*SR); s=x[i:j]; return float(db(np.sqrt(np.mean(s*s))+1e-12))
rows=[]
for w in W:
    ta=src_time(w['s']); tb=src_time(max(w['s']+.01,w['e']-.001))
    if ta is None or tb is None or tb<=ta or abs((tb-ta)-(w['e']-w['s']))>.2: continue
    rows.append(dict(w=w['w'] if 'w' in w else w.get('word',''),t=w['s'],ls=ta,le=tb,dF=L(E,ta,tb)-L(ch0,ta,tb),dM=L(bE[1],ta,tb)-L(b0[1],ta,tb),dH=L(bE[2],ta,tb)-L(b0[2],ta,tb),dL=L(bE[0],ta,tb)-L(b0[0],ta,tb),L0=L(ch0,ta,tb),H0=L(b0[2],ta,tb)))
print("words checked",len(rows),"of",len(W))
for k,nm in (("dF","full"),("dL","<300"),("dM","300-4k"),("dH","4k-11k")):
    v=np.array([r[k] for r in rows]); print(f"  gain per word {nm:7s}: p1/p5/p50/p95/p99",np.round(np.percentile(v,[1,5,50,95,99]),1))
mF=np.median([r['dF'] for r in rows]); mH=np.median([r['dH'] for r in rows]);
print("words far below the usual gain (full band):")
for r in sorted(rows,key=lambda r:r['dF'])[:14]: print(f"  {r['t']:7.2f} '{r['w']}' {r['dF']-mF:+.1f} dB (camera level {r['L0']:.1f})")
print("words far above the usual gain (full band):")
for r in sorted(rows,key=lambda r:-r['dF'])[:8]: print(f"  {r['t']:7.2f} '{r['w']}' {r['dF']-mF:+.1f} dB (camera level {r['L0']:.1f})")
print("least consonant energy kept 4-11 kHz, camera band level above -60 only:")
for r in sorted([r for r in rows if r['H0']>-60],key=lambda r:r['dH'])[:14]: print(f"  {r['t']:7.2f} '{r['w']}' {r['dH']-mH:+.1f} dB (camera band {r['H0']:.1f})")
# dips inside words: 20 ms frames against the same frames in the camera
eC,_=rms_ctrl(ch0,SR,20.0,hop_ms=5.0); eE,_=rms_ctrl(E,SR,20.0,hop_ms=5.0); LC=db(eC); LE=db(eE)
ev=[]
for r in rows:
    i=int(r['ls']*200); j=int(r['le']*200); d=LE[i:j]-LC[i:j]-mF; ok=LC[i:j]>-38
    bad=np.where(ok&(d<-14))[0]
    if len(bad)>=4: ev.append((len(bad)*5,r['t'],r['w'],float(d[bad].min())))
print("words with holes (frames at least 14 dB below the usual gain, camera clearly speaking):",len(ev))
for e_ in sorted(ev,reverse=True)[:14]: print(f"  {e_[1]:7.2f} '{e_[2]}' {e_[0]} ms deepest {e_[3]:.1f}")
# phrase ends
ends=[W[i]['e'] for i in range(len(W)-1) if W[i+1]['s']-W[i]['e']>0.35]
sg={"camera":ch0,"speech":E,"sp+r-6":E+R*.5,"sp+r":E+R}
for nm,x in sg.items():
    e,_=rms_ctrl(x,SR,10.0,hop_ms=5.0); LL=db(e); cur=[]
    for t in ends:
        ts=src_time(t)
        if ts is None: continue
        i=int(ts*200); seg=LL[i-20:i+100]
        if len(seg)<120: continue
        pk=np.argmax(seg[:30])
        if seg[pk]<np.percentile(LL[LL>-90],40): continue
        s=seg[pk:pk+80]
        if len(s)==80: cur.append(s-s[0])
    c=np.median(np.array(cur),axis=0)
    print(f"{nm:8s} n{len(cur):3d} decay after phrase end at 25/50/75/100/150/200/300 ms: "+" ".join(f"{c[int(ms/5)]:.1f}" for ms in (25,50,75,100,150,200,300)))
print("done")

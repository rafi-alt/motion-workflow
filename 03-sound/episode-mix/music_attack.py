# usage: music_attack.py <track id> <from s> <to s>   every attack in a short window at 2 ms resolution, with what band it is in
import sys,os,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from audiolib import decode_any,db
sys.stdout.reconfigure(encoding='utf8')
D=r"<scratch>"
F=json.load(open(os.path.join(D,"full.json"),encoding='utf8'))
k=sys.argv[1]; a=float(sys.argv[2]); b=float(sys.argv[3])
SR=48000
x=decode_any(F[k]['file'],sr=SR); m=x.mean(1) if x.ndim>1 else x
print(F[k]['album'],'/',F[k]['title'],"first sample above -60 dB at",round(float(np.argmax(np.abs(m)>1e-3))/SR,4),"s; length",len(m)/SR)
W=512; hop=96; w=np.hanning(W); i0=max(0,int(a*SR)); i1=int(b*SR); n=(i1-i0-W)//hop
S=np.abs(np.fft.rfft(np.stack([m[i0+j*hop:i0+j*hop+W] for j in range(n)])*w,axis=1)); f=np.fft.rfftfreq(W,1/SR); fps=SR/hop
def band(lo,hi): return 10*np.log10((S[:,(f>=lo)&(f<hi)]**2).sum(1)+1e-9)
A=band(30,20000); K=band(30,150); Sn=band(1000,5000); H=band(6000,16000)
d=A[4:]-A[:-4]
i=0; ev=[]
while i<len(d):
    if d[i]>6 and d[i]==d[max(0,i-25):i+25].max():
        ev.append(i); i+=25
    else: i+=1
for e in ev:
    e2=e+4; print(f"  {a+e/fps+W/2/SR:7.3f}  rise {d[e]:4.0f} dB  all {A[e2]:5.0f} kick {K[e2]:5.0f} snare {Sn[e2]:5.0f} hat {H[e2]:5.0f}")

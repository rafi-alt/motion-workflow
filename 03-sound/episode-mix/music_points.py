# usage: music_points.py <track id> <from s> <to s> [per beat grid]   beat by beat table with kick, snare, hats and tone, and the exact attacks in the window, to place a track's drum entry on a picture hit
import sys,os,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from audiolib import decode_any,db
sys.stdout.reconfigure(encoding='utf8')
D=r"<scratch>"
F=json.load(open(os.path.join(D,"full.json"),encoding='utf8')); M=json.load(open(os.path.join(D,"full_map.json"),encoding='utf8'))
k=sys.argv[1]; a=float(sys.argv[2]); b=float(sys.argv[3]); r=M[k]
SR=48000
x=decode_any(F[k]['file'],sr=SR); m=x.mean(1) if x.ndim>1 else x
beat=r['beat']; ph=r['phase']
print(r['album'],'/',r['title'],"beat",beat,"phase",ph,"samples",len(m),len(m)/SR)
W=1024; hop=240; w=np.hanning(W)
i0=int(a*SR); i1=int(b*SR); n=(i1-i0-W)//hop
S=np.abs(np.fft.rfft(np.stack([m[i0+j*hop:i0+j*hop+W] for j in range(n)])*w,axis=1)); f=np.fft.rfftfreq(W,1/SR); fps=SR/hop
E=lambda lo,hi: (S[:,(f>=lo)&(f<hi)]**2).sum(1)+1e-9
kick=10*np.log10(E(30,120)); sn=10*np.log10(E(1000,4000)); hat=10*np.log10(E(6000,16000)); tone=10*np.log10(E(400,1000))
beats=np.arange(ph-beat*np.ceil(ph/beat),len(m)/SR,beat)
print(" beat   t      kick  snare  hat  mid  attack(t,dB)")
for bi,t in enumerate(beats):
    if t<a or t+beat>b: continue
    p=int((t-a)*fps); q=int((t+beat-a)*fps)
    fl=np.maximum(0,np.diff(10*np.log10(E(30,16000))[p:q+1]))
    tk=p+int(np.argmax(fl))
    print(f"{bi:4d} {t:7.3f} {kick[p:q].max():5.0f} {sn[p:q].max():6.0f} {hat[p:q].max():5.0f} {tone[p:q].mean():5.0f}  {a+tk/fps:7.3f} {fl.max():4.0f}")

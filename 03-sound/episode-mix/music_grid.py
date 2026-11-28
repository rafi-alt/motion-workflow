# exact bar grid of the chosen track and which bars can be cut to which without a seam
import sys,os,glob,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from audiolib import *
sys.stdout.reconfigure(encoding='utf8')
D=r"<project>"
p=glob.glob(os.path.join(D,"*.wav"))[0]; x,sr=read_wav(p); m=x.mean(1)
W=2048; hop=256; w=np.hanning(W); n=(len(m)-W)//hop
mag=np.empty((n,W//2+1),dtype=np.float32)
for k in range(0,n,4096):
    idx=np.arange(k,min(k+4096,n)); mag[k:k+len(idx)]=np.abs(np.fft.rfft(np.stack([m[j*hop:j*hop+W] for j in idx])*w,axis=1))
fps=sr/hop; f=np.fft.rfftfreq(W,1/sr)
lg=np.log1p(mag*20); on=np.maximum(lg[1:]-lg[:-1],0).sum(1); on=np.concatenate([[0],on]); on=np.maximum(on-np.convolve(on,np.ones(int(fps))/int(fps),'same'),0)
# refine beat period: maximise comb over the whole track, per-window phase to check drift
def score(T):
    idx=np.arange(0,int((len(on)-1)/T))*T; best=(0,0)
    for ph in np.linspace(0,T,48,endpoint=False):
        v=on[np.clip((idx+ph).astype(int),0,len(on)-1)].mean()
        if v>best[0]: best=(v,ph)
    return best
cand=[]
for bpm in np.arange(112,118.5,0.01):
    T=60/bpm*fps; v,ph=score(T); cand.append((v,bpm,ph/fps))
cand.sort(reverse=True); print("top bpm",[(round(c[1],2),round(c[0],2)) for c in cand[:6]])
bpm=cand[0][1]; beat=60/bpm; ph0=cand[0][2]; print("bpm",bpm,"beat",beat,"phase",ph0)
# drift check: best phase in each 20 s window
T=beat*fps
for t0 in range(0,270,30):
    a,b=int(t0*fps),int((t0+30)*fps); seg=on[a:b]; best=(0,0)
    for ph in np.linspace(0,T,64,endpoint=False):
        idx=np.arange(0,int((len(seg)-1)/T))*T; v=seg[np.clip((idx+ph).astype(int),0,len(seg)-1)].mean()
        if v>best[0]: best=(v,ph)
    abs_phase=((a+best[1])/fps-ph0)%beat
    print(f"  window {t0:3d}s phase offset from grid {abs_phase:.3f}s of {beat:.3f}  strength {best[0]:.1f}")
# which beat of the four is the downbeat: low-frequency onsets per beat position, and per 8
lf=(f<200); lo=np.log1p(mag[:,lf]*20); lon=np.maximum(lo[1:]-lo[:-1],0).sum(1); lon=np.concatenate([[0],lon])
beats=np.arange(ph0,len(m)/sr,beat);
strength=np.array([lon[int(b*fps):int(b*fps)+int(0.06*fps)].sum() for b in beats]); allst=np.array([on[int(b*fps):int(b*fps)+int(0.06*fps)].sum() for b in beats])
for per in (2,4,8,16):
    print("per",per,"low",[round(float(strength[i::per].mean()),1) for i in range(per)][:16])
    print("per",per,"all",[round(float(allst[i::per].mean()),1) for i in range(per)][:16])
json.dump(dict(bpm=float(bpm),beat=float(beat),phase=float(ph0),dur=len(m)/sr),open(r"<scratch>","w"))

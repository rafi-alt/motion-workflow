# structure of the chosen track: beat grid, key, per-bar energy, section novelty, plus a spectrogram sheet
import sys,os,glob,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from PIL import Image,ImageDraw
from audiolib import *
sys.stdout.reconfigure(encoding='utf8')
D=r"<project>"
p=glob.glob(os.path.join(D,"*.wav"))[0]; x,sr=read_wav(p); m=x.mean(1); dur=len(m)/sr
W=4096; hop=512; w=np.hanning(W); n=(len(m)-W)//hop
mag=np.empty((n,W//2+1),dtype=np.float32)
for k in range(0,n,2048):
    idx=np.arange(k,min(k+2048,n)); mag[k:k+len(idx)]=np.abs(np.fft.rfft(np.stack([m[j*hop:j*hop+W] for j in idx])*w,axis=1))
f=np.fft.rfftfreq(W,1/sr); fps=sr/hop
# onset envelope
lg=np.log1p(mag*20); fl=np.maximum(lg[1:]-lg[:-1],0).sum(1); fl=np.concatenate([[0],fl]); hp=fl-np.convolve(fl,np.ones(int(fps))/int(fps),'same'); on=np.maximum(hp,0)
# tempo scan: autocorrelation over the whole track, fine resolution around candidates
ac=np.fft.irfft(np.abs(np.fft.rfft(on,2*len(on)))**2)[:int(fps*8)]; ac/=ac[0]
lags=np.arange(int(fps*60/170),int(fps*60/50)); tp=[(60*fps/l,ac[l]) for l in lags]; tp=sorted(tp,key=lambda a:-a[1])[:8]
print("tempo candidates",[f"{a:.1f}:{b:.3f}" for a,b in tp])
# comb score at fine tempos
best=None
for bpm in np.arange(55,170,0.05):
    T=60/bpm*fps; idx=(np.arange(0,int((len(on)-1)/T))*T)
    s=[]
    for ph in np.linspace(0,T,24,endpoint=False):
        i=np.clip((idx+ph).astype(int),0,len(on)-1); s.append(on[i].mean())
    sc=max(s)/ (on.mean()+1e-9)
    if best is None or sc>best[0]: best=(sc,bpm,np.linspace(0,T,24,endpoint=False)[int(np.argmax(s))])
print("comb best bpm",round(best[1],2),"score",round(best[0],2))
for div in (0.5,1,2):
    bpm=best[1]*div; T=60/bpm*fps; print(" ",round(bpm,2),"beat s",round(60/bpm,4),"bar s",round(240/bpm,4))
# chroma + key
fr=(f>=60)&(f<=5000); pc=(np.round(12*np.log2(f[fr]/440)).astype(int)+9)%12
P=mag[:,fr]**2; chroma=np.zeros((P.shape[0],12),dtype=np.float32)
for i in range(12): chroma[:,i]=P[:,pc==i].sum(1)
prof=chroma.sum(0); names="C C# D D# E F F# G G# A A# B".split()
maj=np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]); mnr=np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17])
ks=[]
for i in range(12):
    ks.append((np.corrcoef(np.roll(maj,i),prof)[0,1],names[i]+" major")); ks.append((np.corrcoef(np.roll(mnr,i),prof)[0,1],names[i]+" minor"))
print("key",[f"{k[1]} {k[0]:.2f}" for k in sorted(ks,reverse=True)[:4]]); print("chroma %",{names[i]:round(100*prof[i]/prof.sum()) for i in np.argsort(-prof)})
# 2-second table
bands=[(20,120,"sub"),(120,300,"low"),(300,1000,"mid"),(1000,4000,"prs"),(4000,16000,"air")]
out=[]; step=int(fps*2)
print(" t(s)  rms   sub  low  mid  prs  air  onset chord")
for k in range(0,mag.shape[0]-step,step):
    M=mag[k:k+step]; pw=(M**2).mean(0)
    v=[10*np.log10(pw[(f>=a)&(f<b)].sum()+1e-9) for a,b,_ in bands]
    s=m[k*hop:(k+step)*hop]; rms=float(db(np.sqrt(np.mean(s*s))+1e-9))
    c=chroma[k:k+step].mean(0); top=[names[i] for i in np.argsort(-c)[:3]]
    out.append((k/fps,rms,*v,float(on[k:k+step].mean()),top))
    print(f"{k/fps:6.1f} {rms:5.1f} {v[0]:5.0f}{v[1]:5.0f}{v[2]:5.0f}{v[3]:5.0f}{v[4]:5.0f} {on[k:k+step].mean():5.1f} {'-'.join(top)}")
# picture
H=500; Wd=1800; S=np.log1p(mag[:, (f<8000)].T); S=S[::-1]; S=(S/np.percentile(S,99.5)).clip(0,1)
xi=(np.linspace(0,S.shape[1]-1,Wd)).astype(int); yi=(np.linspace(0,1,H)**0.5*(S.shape[0]-1)).astype(int)[::-1]; yi=np.sort(yi)
img=(S[yi][:,xi]*255).astype(np.uint8); im=Image.fromarray(img).convert("RGB"); d=ImageDraw.Draw(im)
for t in range(0,int(dur),15):
    X=int(t/dur*Wd); d.line([(X,0),(X,H)],fill=(255,120,40)); d.text((X+2,2),str(t),fill=(255,255,255))
im.save(r"<scratch>"); print("dur",dur)

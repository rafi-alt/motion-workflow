# the raw voice as cut in the edit: speech against room noise in each band, sibilance, resonances, and what a close studio mic would have instead
import sys,json,os
sys.path.insert(0,r"<scratch>")
import numpy as np
from dx_edit import *
sys.stdout.reconfigure(encoding='utf8')
raw,fs=read_wav(r"<project>"); raw=raw[:,0].astype(np.float64)
x=assemble(raw); print("edit lufs",round(lufs(x,SR)[0],2),"peak",round(float(db(np.abs(x).max())),2))
W=json.load(open(os.path.join(WORK,"dx_words.json"),encoding='utf8'))
word=np.zeros(len(x)//480+2,dtype=bool)
for w in W: word[max(0,int(w['s']*100)-5):int(w['e']*100)+5]=True
N=4096; hop=1024; win=np.hanning(N); f=np.fft.rfftfreq(N,1/SR)
rm=np.array([np.sqrt(np.mean(x[j:j+N]**2)) for j in range(0,len(x)-N,hop)]); L=db(rm+1e-12); fr=np.arange(len(L))*hop
inword=word[np.clip((fr+N//2)//480,0,len(word)-1)]
thr=np.percentile(L[inword],40)
sp=fr[inword&(L>thr)];
# real gaps: outside any word, and quiet
gap=fr[(~inword)&(L<np.percentile(L[~inword],50))&(L>-90)]
print("frames speech",len(sp),"gaps",len(gap),"gap rms median",round(float(np.median(L[(~inword)&(L<np.percentile(L[~inword],50))&(L>-90)])),1))
def ps(fr_):
    P=np.zeros(N//2+1)
    for j in fr_: P+=np.abs(np.fft.rfft(x[j:j+N]*win))**2
    return P/len(fr_)
Ps=ps(sp); Pn=ps(gap)
def band(P,c,w=6):
    m=(f>=c/2**(1/w))&(f<c*2**(1/w)); return 10*np.log10(P[m].sum()+1e-20)
FB=[50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000]
LT=dict(zip([125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000],[57.7,56.8,60.2,60.3,59.0,62.1,62.1,60.5,56.8,53.7,53.0,52.0,48.7,48.1,46.8,45.6,44.5,44.3,43.7,41.4,39.4,36.0]))
ref=np.mean([band(Ps,c)-LT[c] for c in (400,500,630,800,1000)])
print("band speech noise snr  vs_ref(after aligning 400-1k)")
for c in FB:
    s=band(Ps,c); n=band(Pn,c); print(f"{c:6d} {s:6.1f} {n:6.1f} {s-n:5.1f}  {s-LT[c]-ref if c in LT else 0:+5.1f}")
# fine detail in the body of the voice, twelfth-octave against its own smooth curve
cs=125*2**(np.arange(0,60)/12); S=np.array([band(Ps,c,24) for c in cs]); sm=np.convolve(np.pad(S,6,mode='edge'),np.ones(13)/13,'valid')
print("peaks and dips (twelfth octave vs one-octave average):"," ".join(f"{c:.0f}:{d:+.1f}" for c,d in zip(cs,S-sm) if abs(d)>=1.8))
# sibilance: frames whose top half is louder than the voice body
Sfr=[];
for j in sp[::1]:
    X=np.abs(np.fft.rfft(x[j:j+N]*win))**2; hi=X[(f>=4000)&(f<14000)].sum(); lo=X[(f>=200)&(f<2000)].sum()
    if hi>lo*0.35: Sfr.append(j)
if Sfr:
    Pz=ps(Sfr); print("sibilant frames",len(Sfr),"spectrum:"," ".join(f"{c}:{band(Pz,c):.0f}" for c in [2000,2500,3150,4000,5000,6300,8000,10000,12500,16000]))
np.savez(os.path.join(WORK,"voice_probe.npz"),f=f,Ps=Ps,Pn=Pn)

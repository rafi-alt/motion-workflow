# measure candidate music: tempo, pulse, loudness arc, how much it sits on the speech band
import sys,os,glob
sys.path.insert(0,r"<scratch>")
import numpy as np
from audiolib import *
sys.stdout.reconfigure(encoding='utf8')
BASE=r"<project>"
for d in sorted(os.listdir(BASE)):
    fs=glob.glob(os.path.join(BASE,d,"*.wav"))
    if not fs: continue
    p=fs[0]; i=wav_info(p); x,sr=read_wav(p)
    if x.shape[1]==1: x=np.repeat(x,2,1)
    m=x.mean(1); dur=len(m)/sr
    I,L=lufs(x,sr); tp=true_peak(x)
    # onset envelope: half-wave spectral flux, 2048/512
    hop=512; W=2048; w=np.hanning(W); n=(len(m)-W)//hop
    mag=np.empty((n,W//2+1),dtype=np.float32)
    for k in range(0,n,4096):
        idx=np.arange(k,min(k+4096,n)); fr=np.stack([m[j*hop:j*hop+W] for j in idx])*w
        mag[k:k+len(idx)]=np.abs(np.fft.rfft(fr,axis=1))
    lg=np.log1p(mag*10); fl=np.maximum(lg[1:]-lg[:-1],0).sum(1); fl=fl-np.convolve(fl,np.ones(43)/43,'same'); fl=np.maximum(fl,0)
    fps=sr/hop; ac=np.correlate(fl[:int(fps*90)],fl[:int(fps*90)],'full')[len(fl[:int(fps*90)])-1:]; ac=ac/(ac[0]+1e-9)
    lo,hi=int(fps*60/180),int(fps*60/55); lag=lo+int(np.argmax(ac[lo:hi])); bpm=60*fps/lag; pulse=float(ac[lag])
    # refine by double/half preference toward 70-140
    cands=[(bpm,pulse)]
    if bpm>150: cands.append((bpm/2,float(ac[lag*2])))
    if bpm<70 and lag//2>0: cands.append((bpm*2,float(ac[lag//2])))
    # band balance
    S=(mag.astype(np.float64)**2).mean(0); f=np.fft.rfftfreq(W,1/sr); T=S.sum()+1e-20
    b=lambda a,c: 100*S[(f>=a)&(f<c)].sum()/T
    # arc: short-term loudness in 15 s columns
    st=-0.691+10*np.log10(np.maximum(np.array([np.mean((x[s:s+sr*3]**2).sum(1)) for s in range(0,max(1,len(x)-sr*3),sr*3)]),1e-12))
    arc=" ".join(f"{np.mean(st[k:k+5]):.0f}" for k in range(0,len(st),5))
    print(f"\n{os.path.basename(p)}\n  id {d}  {i['sr']}Hz {i['bits']}b {i['ch']}ch  {dur:.1f}s  {I:.1f} LUFS  TP {tp:.1f}  range {np.percentile(L[L>-60],95)-np.percentile(L[L>-60],10):.1f} LU")
    print(f"  tempo {bpm:.1f} (pulse {pulse:.2f}) alt {[f'{a:.1f}/{c:.2f}' for a,c in cands[1:]]}  onsets/s {float((fl>np.percentile(fl,90)).mean()*fps):.1f}")
    print(f"  band %: <120 {b(0,120):.0f}  120-300 {b(120,300):.0f}  300-1k {b(300,1000):.0f}  1-4k {b(1000,4000):.1f}  4-10k {b(4000,10000):.1f}  >10k {b(10000,24000):.2f}")
    print("  arc per 15s:",arc)

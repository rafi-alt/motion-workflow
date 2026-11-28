# what came back from Adobe: format, sync with the camera track, how the three stems add up to the original
import sys,os,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
from audiolib import wav_info
sys.stdout.reconfigure(encoding='utf8')
D=r"<project>"
ch0,fs=read_wav(r"<scratch>"); ch0=ch0[:,0].astype(np.float64)
print("camera track",fs,len(ch0),round(len(ch0)/fs,3),"s peak",round(float(db(np.abs(ch0).max())),2),"LUFS",round(lufs(ch0,fs)[0],2))
st={}
for n in ("enhanced_speech","background","reverb"):
    p=os.path.join(D,n+".wav"); print(n,wav_info(p))
    x,f=read_wav(p); print("  shape",x.shape,"fs",f,"dur",round(len(x)/f,3))
    assert f==fs
    m=x.mean(1).astype(np.float64); st[n]=m
    print("  peak",round(float(db(np.abs(m).max())),2),"LUFS",round(lufs(m,f)[0],2),"rms",round(float(db(np.sqrt(np.mean(m*m)))),2))
    if x.shape[1]>1: print("  channel difference rms",round(float(db(np.sqrt(np.mean((x[:,0]-x[:,1])**2))+1e-12)),2))
E=st["enhanced_speech"]; B=st["background"]; R=st["reverb"]
n=min(len(E),len(ch0))
# sync: correlate windows spread over the take, +-100 ms
for t in (20,60,120,200,300,380,440):
    a=int(t*fs); w=10*fs
    if a+w>n: continue
    u=ch0[a:a+w]; v=E[a:a+w]
    if np.sqrt(np.mean(u*u))<1e-4: print("t",t,"quiet"); continue
    N=2*w; c=np.fft.irfft(np.fft.rfft(u,N)*np.conj(np.fft.rfft(v,N)),N); c=np.concatenate([c[-4800:],c[:4801]])
    lag=int(np.argmax(np.abs(c)))-4800; r=float(c[lag+4800]/np.sqrt(np.sum(u*u)*np.sum(v*v)))
    print(f"sync at {t:4d} s: lag {lag:+5d} samples  r {r:+.3f}")
# do the stems add back to the original?
m=E[:n]+B[:n]+R[:n]; g=float(np.sum(ch0[:n]*m)/np.sum(m*m)); res=ch0[:n]-g*m
print("sum of stems vs original: gain",round(g,3),"residual",round(float(db(np.sqrt(np.mean(res*res))/np.sqrt(np.mean(ch0[:n]**2)))),1),"dB")
g2=float(np.sum(ch0[:n]*E[:n])/np.sum(E[:n]**2)); res=ch0[:n]-g2*E[:n]
print("speech alone vs original: gain",round(g2,3),"residual",round(float(db(np.sqrt(np.mean(res*res))/np.sqrt(np.mean(ch0[:n]**2)))),1),"dB")
# noise floor: quietest 100 ms frames of each
fr=np.arange(0,n-4800,4800)
for nm,s in (("camera",ch0),("speech",E),("background",B),("reverb",R)):
    Lq=np.array([db(np.sqrt(np.mean(s[j:j+4800]**2))+1e-12) for j in fr])
    print(f"{nm:10s} 100 ms frames p2/p10/p30/p50/p90/p99",np.round(np.percentile(Lq,[2,10,30,50,90,99]),1))
# third octave balance while speaking
W2=4096; hop=2048; win=np.hanning(W2); idx=np.arange(0,(n-W2)//hop,3); rm=np.array([np.sqrt(np.mean(ch0[j*hop:j*hop+W2]**2)) for j in idx]); thr=np.percentile(db(rm[rm>1e-6]),60)-10; act=idx[db(rm)>thr]
fq=np.fft.rfftfreq(W2,1/fs); FB=np.array([63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000],float)
def spec(s):
    P=0
    for j in act: P=P+np.abs(np.fft.rfft(s[j*hop:j*hop+W2]*win))**2
    P=P/len(act); return np.array([10*np.log10(np.sum(P[(fq>=b/2**(1/6))&(fq<b*2**(1/6))])+1e-20) for b in FB])
S0=spec(ch0); S1=spec(E); S2=spec(B); S3=spec(R)
print("band   camera speech  bg   rev   (dB, active frames)")
for i,b in enumerate(FB): print(f"{int(b):6d} {S0[i]:6.1f} {S1[i]:6.1f} {S2[i]:6.1f} {S3[i]:6.1f}   speech-camera {S1[i]-S0[i]:+5.1f}")
print("done")

# where are the transients that sit far above the speech, what are they
import sys,json,os
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
x,_=read_wav(os.path.join(WORK,"DX.wav")); x=x[:,0].astype(np.float64)
raw,_=read_wav(os.path.join(WORK,"dx_edit.wav")); raw=raw[:,0].astype(np.float64)
W=json.load(open(r"<scratch>",encoding='utf8'))
a=np.abs(x); print("peak",db(a.max()),"p99.9",db(np.percentile(a,99.9)),"p99.99",db(np.percentile(a,99.99)))
# top peaks 100 ms apart
order=np.argsort(a)[::-1]; used=[];
for i in order[:200000]:
    if all(abs(i-u)>4800 for u in used):
        used.append(int(i))
        if len(used)>=24: break
for i in used:
    t=i/SR; wd=[w['w'] for w in W if w['s']-.05<=t<=w['e']+.05]
    s=raw[i-240:i+240]; sx=x[i-2400:i+2400]
    # 10 ms before/after env, low-band share of the raw window
    X=np.abs(np.fft.rfft(s*np.hanning(len(s))))**2; f=np.fft.rfftfreq(len(s),1/SR); lo=X[f<200].sum()/X.sum(); mid=X[(f>=200)&(f<2000)].sum()/X.sum(); hi=X[f>=2000].sum()/X.sum()
    print(f"t {t:8.3f} out {db(a[i]):6.1f} raw {db(np.abs(s).max()):6.1f}  rms100ms {db(np.sqrt(np.mean(sx*sx))):6.1f}  lo {lo:.2f} mid {mid:.2f} hi {hi:.2f}  {wd}")
# crest of speech
e,w=env_rms(x,SR,100); L=db(e); print("100 ms env p50/p90/p99/max",np.round(np.percentile(L[L>-80],[50,90,99,100]),1))
# floor and what the pauses contain
g=x[:];
fr=np.arange(0,len(x)-4800,480); rm=np.array([np.sqrt(np.mean(x[j:j+4800]**2)) for j in fr]); Lq=db(rm)
print("100 ms frames percentile 2,5,10,20,30,50,80:",np.round(np.percentile(Lq[Lq>-120],[2,5,10,20,30,50,80]),1))
# voice spectrum detail around the 4-5 kHz step
W2=8192; win=np.hanning(W2); j=np.arange(0,len(raw)-W2,4096); rm=np.array([np.sqrt(np.mean(raw[k:k+W2]**2)) for k in j]); hi_=j[rm>=np.percentile(rm[rm>1e-6],60)]
P=0
for k in hi_: P=P+np.abs(np.fft.rfft(raw[k:k+W2]*win))**2
f=np.fft.rfftfreq(W2,1/SR); P/=len(hi_)
print("raw speech level by 250 Hz from 2.5 kHz to 8 kHz:"," ".join(f"{int(a_)}:{10*np.log10(np.sum(P[(f>=a_)&(f<a_+250)])):.0f}" for a_ in np.arange(2500,8000,250)))

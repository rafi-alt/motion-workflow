# do the transients around the two sides of the music edit sit where the grid says? list onsets relative to the grid, and test every small lag by peak matching
import sys,os,json,glob
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
D=r"<project>"
p=glob.glob(os.path.join(D,"*.wav"))[0]; x,sr=read_wav(p); m=x.mean(1).astype(np.float64)
G=json.load(open(r"<scratch>")); beat=G['beat']; ph=G['phase']; T=lambda b: ph+b*beat
W=1024; hop=110; w=np.hanning(W)
def flux(t0,t1):
    a=int(t0*sr); b=int(t1*sr); fr=np.array([np.log1p(np.abs(np.fft.rfft(m[j:j+W]*w))*5) for j in range(a,b,hop)])
    d=np.maximum(fr[1:]-fr[:-1],0).sum(1); d=np.concatenate([[0],d]); ts=(a+W/2+np.arange(len(d))*hop)/sr
    return ts,d
def peaks(ts,d,thr=1.6):
    base=np.median(d); out=[]
    for i in range(2,len(d)-2):
        if d[i]==d[max(0,i-20):i+21].max() and d[i]>base*thr: out.append((ts[i],d[i]))
    return out
for name,b in (("OUT b478",478),("IN b498",498),("IN b502",502)):
    ts,d=flux(T(b)-2.2,T(b)+2.2); P=peaks(ts,d)
    print(name,"grid",round(T(b),3))
    print("   onsets rel. to nearest beat (ms) @ beat offset:"," ".join(f"{(t-T(b))/beat:+.2f}b/{1000*(((t-ph+beat/2)%beat)-beat/2):+.0f}ms/{v:.0f}" for t,v in P))
# global: how tightly do strong onsets follow the grid in this part of the track
ts,d=flux(240,266); P=peaks(ts,d,2.0); e=np.array([((t-ph+beat/2)%beat)-beat/2 for t,_ in P]); print("onsets 240-266 s: count",len(e),"median offset from grid ms",round(float(np.median(e)*1000),1),"spread",round(float(np.std(e)*1000),1))
ts,d=flux(40,60); P=peaks(ts,d,2.0); e=np.array([((t-ph+beat/2)%beat)-beat/2 for t,_ in P]); print("onsets 40-60 s: count",len(e),"median offset from grid ms",round(float(np.median(e)*1000),1),"spread",round(float(np.std(e)*1000),1))

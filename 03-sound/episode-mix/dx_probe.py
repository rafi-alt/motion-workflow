# facts the dialogue edit depends on: music entry, joins, overlaps, last word, room noise, long-term spectrum
import sys,os,glob,json,time
sys.path.insert(0,r"<scratch>")
import numpy as np
from audiolib import *
sys.stdout.reconfigure(encoding='utf8')
print("clock",time.strftime("%Y-%m-%d %H:%M:%S"))
D=r"<project>"
p=glob.glob(os.path.join(D,"*.wav"))[0]; x,sr=read_wav(p); m=x.mean(1)
e,w=env_rms(m,sr,50)
print("music first 2.4 s (50 ms):"," ".join(f"{k*0.05:.2f}:{db(e[k]):.0f}" for k in range(48)))
ch0,fs=read_wav(r"<scratch>"); ch0=ch0[:,0].astype(np.float64); print("ch0",len(ch0)/fs,fs)
A=[]
for l in open(r"<scratch>",encoding='utf8'):
    r=l.rstrip('\n').split('\t'); A.append(dict(i=int(r[0]),tin=float(r[2]),tout=float(r[3]),st=float(r[4])))
A.sort(key=lambda c:c['tin'])
def lvl(c,t0,t1):
    a=int((t0-c['st'])*fs); b=int((t1-c['st'])*fs); s=ch0[a:b]
    return db(np.sqrt(np.mean(s*s))) if len(s) else -120
print("level either side of each join (10 ms before out, 10 ms after in, 40 ms beyond the out in the take, 40 ms before the in in the take)")
for k in range(1,len(A)):
    c,d=A[k-1],A[k]; t=d['tin']
    print(f"  #{c['i']}>{d['i']} {t:8.3f}  out {lvl(c,c['tout']-.01,c['tout']):6.1f} in {lvl(d,d['tin'],d['tin']+.01):6.1f}  past-out {lvl(c,c['tout'],c['tout']+.04):6.1f} pre-in {lvl(d,d['tin']-.04,d['tin']):6.1f}")
# the gap, both overlaps and the last word at 10 ms
def strip(c,t0,t1,step=.02):
    return " ".join(f"{t:.2f}:{lvl(c,t,t+step):.0f}" for t in np.arange(t0,t1,step))
by={c['i']:c for c in A}
print("#57 end  ",strip(by[57],9.80,10.20))
print("#58 start",strip(by[58],12.05,12.40))
print("#68 tail ",strip(by[68],54.95,55.30))
print("#69 head ",strip(by[69],55.00,55.30))
print("#89 tail ",strip(by[89],156.05,156.40))
print("#90 head ",strip(by[90],156.10,156.40))
print("#105 end ",strip(by[105],257.9,259.05,.05))
W=json.load(open(r"<scratch>",encoding='utf8'))
print("last words:",[(w['w'],w['s'],w['e']) for w in W[-12:]])
# build a rough edit for measurement only
n=12434000; out=np.zeros(n)
for c in A:
    a=int(round(c['tin']*fs)); b=int(round(c['tout']*fs)); off=int(round(-c['st']*fs))
    out[a:b]=ch0[a+off:b+off]
e,w=env_rms(out,fs,20); L=db(e); t=np.arange(len(L))*w/fs
print("edit: peak",db(np.abs(out).max()),"LUFS",lufs(out,fs)[0],"p5",np.percentile(L[L>-110],5),"p50",np.percentile(L[L>-110],50),"p95",np.percentile(L[L>-110],95))
# noise: quietest 5% of frames; speech: loudest 40%
W2=4096; hop=1024; win=np.hanning(W2); N=(n-W2)//hop; f=np.fft.rfftfreq(W2,1/fs)
idx=np.arange(0,N,4); rmsf=np.array([np.sqrt(np.mean(out[j*hop:j*hop+W2]**2)) for j in idx]); valid=rmsf>1e-6
lo=idx[valid][rmsf[valid]<=np.percentile(rmsf[valid],6)]; hi=idx[valid][rmsf[valid]>=np.percentile(rmsf[valid],60)]
def psd(ids):
    P=0
    for j in ids: P=P+np.abs(np.fft.rfft(out[j*hop:j*hop+W2]*win))**2
    return 10*np.log10(P/len(ids)/(win**2).sum()+1e-20)
Pn=psd(lo); Ps=psd(hi)
bands=[50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000]
print("third-octave  speech / room (dB per bin)")
for k in range(len(bands)-1):
    s=(f>=bands[k])&(f<bands[k+1]); print(f"  {bands[k]:6d} {Ps[s].mean():7.1f} {Pn[s].mean():7.1f}  snr {Ps[s].mean()-Pn[s].mean():5.1f}")
# hum lines
s=(f>40)&(f<400); pk=f[s][np.argsort(Pn[s])[-6:]]; print("strongest room lines Hz",np.round(np.sort(pk)))

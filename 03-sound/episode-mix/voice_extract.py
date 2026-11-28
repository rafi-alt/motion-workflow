# pull the four camera audio tracks untouched (48k 24-bit) from the a-roll file into 32-bit float wavs, then compare them
import sys,os,time
sys.path.insert(0,r"<scratch>")
import numpy as np, av
from audiolib import *
sys.stdout.reconfigure(encoding='utf8')
P=r"<project>"
OUT=r"<scratch>"
os.makedirs(OUT,exist_ok=True); t0=time.time()
if not all(os.path.exists(os.path.join(OUT,f"ch{i}.wav")) for i in range(4)):
    c=av.open(P); st=list(c.streams.audio); idx={s.index:i for i,s in enumerate(st)}; bufs=[[] for _ in st]; first=[None]*len(st)
    for pkt in c.demux(st):
        if pkt.dts is None: continue
        k=idx[pkt.stream.index]
        for fr in pkt.decode():
            if first[k] is None: first[k]=fr.pts
            a=fr.to_ndarray().reshape(-1)
            bufs[k].append(a if a.dtype.kind=='f' else (a.astype(np.float64)/float(2**31 if a.dtype==np.int32 else 2**15)).astype(np.float32))
    c.close()
    for i,b in enumerate(bufs):
        x=np.concatenate(b).astype(np.float32); write_wav(os.path.join(OUT,f"ch{i}.wav"),x,48000,bits=32); print("ch",i,"samples",len(x),"secs",len(x)/48000,"first pts",first[i],flush=True)
    print("extract s",round(time.time()-t0),flush=True)
ch=[read_wav(os.path.join(OUT,f"ch{i}.wav"))[0][:,0] for i in range(4)]
sr=48000; W=int(sr*0.05)
for i,x in enumerate(ch):
    n=len(x)//W; e=np.sqrt(np.mean(x[:n*W].reshape(-1,W)**2,axis=1)); d=db(e)
    X=x[sr*60:sr*360]; S=np.abs(np.fft.rfft(X[:1<<23]))**2; f=np.fft.rfftfreq(1<<23,1/sr); T=S.sum()+1e-20
    b=lambda a,c: 10*np.log10(S[(f>=a)&(f<c)].sum()/T+1e-12)
    print(f"ch{i} peak {db(np.abs(x).max()):6.1f}  speech(p95) {np.percentile(d,95):6.1f}  median {np.percentile(d,50):6.1f}  floor(p5) {np.percentile(d,5):6.1f}  clip>-0.1dB {int((np.abs(x)>0.989).sum())}   bands dB: <80 {b(20,80):.0f} 80-250 {b(80,250):.0f} 250-1k {b(250,1000):.0f} 1-4k {b(1000,4000):.0f} 4-8k {b(4000,8000):.0f} 8-16k {b(8000,16000):.0f} 16k+ {b(16000,24000):.0f}",flush=True)
print("correlation (peak, lag samples) over 200-230s")
A=[x[sr*200:sr*230] for x in ch]
for i in range(4):
    for j in range(i+1,4):
        a,b_=A[i]-A[i].mean(),A[j]-A[j].mean(); N=1<<int(np.ceil(np.log2(len(a)*2)))
        cc=np.fft.irfft(np.fft.rfft(a,N)*np.conj(np.fft.rfft(b_,N)),N); cc/= (np.sqrt((a*a).sum()*(b_*b_).sum())+1e-12); k=int(np.argmax(np.abs(cc))); k=k if k<N//2 else k-N
        print(f"  ch{i}-ch{j} r {cc[k]:.3f} lag {k}",flush=True)
print("a0.wav vs ch0 alignment")
a0=read_wav(r"<project>"); print("  a0 sr",a0[1],"ch",a0[0].shape[1],"secs",len(a0[0])/a0[1])
print("total s",round(time.time()-t0))

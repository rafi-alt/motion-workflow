# score each candidate's middle slice: pulse, drums against tones, how much sits in the voice's band, sub, top end, key. writes music_web\scan.json
import sys,os,json,glob,time
sys.path.insert(0,r"<scratch>")
import numpy as np
from audiolib import decode_any,db
sys.stdout.reconfigure(encoding='utf8')
D=r"<scratch>"
R=json.load(open(os.path.join(D,"bc_tracks.json"),encoding='utf8'))
OUT=os.path.join(D,"scan.json")
done={r['i']:r for r in json.load(open(OUT,encoding='utf8'))} if os.path.exists(OUT) else {}
KMA=np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]); KMI=np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17])
NAMES=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B']
N=2048; H=512; SR=24000
win=np.hanning(N); fq=np.fft.rfftfreq(N,1/SR)
def score(p):
    x=decode_any(p,sr=SR); m=x.mean(1).astype(np.float32) if x.ndim>1 else x.astype(np.float32)
    if len(m)<SR*20: return None
    m=m[SR//2:]; m=m/(np.sqrt(np.mean(m*m))+1e-9)
    T=(len(m)-N)//H; S=np.empty((T,N//2+1),dtype=np.float32)
    for t in range(T): S[t]=np.abs(np.fft.rfft(m[t*H:t*H+N]*win))
    # harmonic/percussive by medians along time and along frequency, on a coarser grid
    C=S[:, :512]; C2=C.reshape(T,256,2).sum(2)
    from numpy.lib.stride_tricks import sliding_window_view as sw
    ht=np.median(sw(np.pad(C2,((8,8),(0,0)),mode='edge'),17,axis=0),axis=-1)
    pf=np.median(sw(np.pad(C2,((0,0),(8,8)),mode='edge'),17,axis=1),axis=-1)
    Hm=(ht**2)/(ht**2+pf**2+1e-9); Pm=1-Hm
    E=C2**2; EH=E*Hm; EP=E*Pm
    fc=fq[:512].reshape(256,2).mean(1)
    tot=E.sum()+1e-9
    bandE=lambda A,a,b: float(A[:,(fc>=a)&(fc<b)].sum()/tot)
    # onset pulse
    fl=np.maximum(0,np.diff(np.log1p(C2),axis=0)).sum(1); fl=fl-np.convolve(fl,np.ones(40)/40,'same'); fl=np.maximum(fl,0)
    ac=np.fft.irfft(np.abs(np.fft.rfft(fl,len(fl)*2))**2)[:len(fl)]; ac=ac/(ac[0]+1e-9)
    hop_s=H/SR; lo=int(60/190/hop_s); hi=int(60/70/hop_s); k=lo+int(np.argmax(ac[lo:hi])); bpm=60/(k*hop_s)
    # chroma from the harmonic part, 100 Hz to 2 kHz
    ch=np.zeros(12); pm=EH.mean(0)
    for b,fv in enumerate(fc):
        if 100<=fv<2000: ch[int(round(12*np.log2(fv/440.0)+9))%12]+=pm[b]
    ch/=ch.sum()+1e-9
    ma=[np.corrcoef(np.roll(KMA,i),ch)[0,1] for i in range(12)]; mi=[np.corrcoef(np.roll(KMI,i),ch)[0,1] for i in range(12)]
    im=int(np.argmax(ma)); ii=int(np.argmax(mi))
    frameE=(m[:len(m)//SR*SR].reshape(-1,SR)**2).mean(1)
    # the sub separately from the full spectrum
    subs=float(S[:,(fq>=30)&(fq<110)].__pow__(2).sum()/((S**2).sum()+1e-9))
    top=float(S[:,(fq>=6000)].__pow__(2).sum()/((S**2).sum()+1e-9))
    return dict(bpm=round(bpm,1),pulse=round(float(ac[k]),3),perc=round(float(EP.sum()/tot),3),
      voicetone=round(float(db(bandE(EH,400,3500)+1e-9)/1),1),voiceall=round(float(db(bandE(E,400,3500)+1e-9)/1),1),
      sub=round(float(db(subs+1e-9)/1),1),top=round(float(db(top+1e-9)/1),1),
      keymaj=NAMES[im],rma=round(float(ma[im]),3),keymin=NAMES[ii],rmi=round(float(mi[ii]),3),
      dyn=round(float(np.std(10*np.log10(frameE+1e-9))),2))
t0=time.time(); n=0
for p in sorted(glob.glob(os.path.join(D,"scan","*.mp3"))):
    i=int(os.path.basename(p)[:3])
    if i in done: continue
    try: s=score(p)
    except Exception as e: s=None; print("fail",i,e)
    if s: s.update(i=i,album=R[i]['album'],title=R[i]['title'],dur=R[i]['dur'],url=R[i]['url'],page=R[i]['page']); done[i]=s
    n+=1
    if n%40==0:
        json.dump(list(done.values()),open(OUT,"w",encoding='utf8'),ensure_ascii=False); print(n,round(time.time()-t0),flush=True)
json.dump(list(done.values()),open(OUT,"w",encoding='utf8'),ensure_ascii=False); print("scored",len(done),round(time.time()-t0))

# MX: the chosen track on picture. one continuous cue on one beat grid, one five-bar edit before the last section, filter moves around the sponsor break
import sys,os,glob,json,time
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
t0=time.time()
D=r"<project>"
p=glob.glob(os.path.join(D,"*.wav"))[0]; x,sr=read_wav(p); x=x.astype(np.float64)
G=json.load(open(r"<scratch>")); beat=G['beat']; ph=G['phase']
T=lambda b: ph+b*beat
# 44.1 -> 48 kHz by spectrum resize (track starts and ends in silence, so nothing wraps)
n=x.shape[0]; n2=int(np.ceil(n/147))*147; n3=n2*160//147; y=np.zeros((n3,2))
for c in range(2):
    X=np.fft.rfft(x[:,c],n2); Y=np.zeros(n3//2+1,dtype=complex); Y[:len(X)]=X; y[:,c]=np.fft.irfft(Y,n3)*(n3/n2)
print("resampled",y.shape,round(time.time()-t0,1),"s; peak",round(float(db(np.abs(y).max())),2))
m=y.mean(1)
OFF=0.113   # picture = source + OFF up to the edit
OUTB,INB=478,498
# fine seam: align the two points by their onset envelopes, then cross just ahead of the next attack on the incoming side
def flux(a,b):
    W=1024; hop=120; w=np.hanning(W); fr=[]
    for j in range(a,b,hop):
        s=m[j:j+W]; fr.append(np.log1p(np.abs(np.fft.rfft(s*w))*5))
    fr=np.array(fr); d=np.maximum(fr[1:]-fr[:-1],0).sum(1); return np.concatenate([[0],d]),hop
# the track is played with some give near the end, so the join is made on real attacks: the incoming attack takes the place of the outgoing one
def attack(t):
    a=int((t-.06)*SR); f_,hop=flux(a,a+int(.12*SR)); return a+int(np.argmax(f_))*hop+512
on_out=attack(T(OUTB)-0.033); on_in=attack(T(INB)-0.093)
print("attacks at",round(on_out/SR,3),"and",round(on_in/SR,3))
XF=int(0.035*SR); pre=int(0.012*SR)
st_out=on_out-pre-XF; st_in=on_in-pre-XF; delta=st_in-st_out
print("join: out side crossfade starts at",round(st_out/SR,3),"in side",round(st_in/SR,3),"removed s",round(delta/SR,3),"= bars",round(delta/SR/(4*beat),3))
L0=int(round(OFF*SR))
pic=np.zeros((LEN,2))
# before the join
b0=min(LEN,L0+st_out); pic[L0:b0]=y[:b0-L0]
# crossfade
fi_=ramp(XF)[:,None]; fo_=fi_[::-1]
j0=L0+st_out; pic[j0:j0+XF]=y[st_out:st_out+XF]*fo_+y[st_in:st_in+XF]*fi_
rest=y[st_in+XF:]; k=min(len(rest),LEN-(j0+XF)); pic[j0+XF:j0+XF+k]=rest[:k]
print("join at picture",round(j0/SR,3),"; source runs out at picture",round((j0+XF+len(rest))/SR,3))
d2=j0/SR-st_in/SR
ev={"sub back b475":475,"final section b502":502,"last chord b510":510,"b516":516,"b520":520}
for n_,b in ev.items():
    t=T(b); print(f"  {n_}: source {t:.3f} -> picture {t+(d2 if t>st_in/SR else OFF):.3f}")
for n_,b in {"breakdown b96":96,"b104":104,"lift b148":148,"dip b196":196,"full b247":247,"b294":294,"b300":300,"sub out b304":304,"sub back b329":329,"b354":354,"climax b399":399,"drop b448":448,"lift b462":462}.items():
    print(f"  {n_}: picture {T(b)+OFF:.3f}")
# filter moves: the sponsor break goes behind glass; it opens on the next sentence; same thing out of the break, opening on Chapter 03's beat
def lp_section(x,t0_,t1_,points):
    # points: [(t,cutoff Hz)], log interpolated. overlap-add stft with a 4th-order magnitude response
    N=4096; hop=512; w=np.sqrt(np.hanning(N+1)[:-1]); a=int(t0_*SR)-N; b=int(t1_*SR)+N; seg=x[a:b]; out=np.zeros_like(seg); f=np.maximum(np.fft.rfftfreq(N,1/SR),1.0)
    ts=[p[0] for p in points]; fs_=np.log([p[1] for p in points]); wt=np.zeros(len(seg))
    for j in range(0,len(seg)-N,hop):
        t=(a+j+N/2)/SR; fc=np.exp(np.interp(t,ts,fs_)); G=1/np.sqrt(1+(f/fc)**8)
        for c in range(2):
            out[j:j+N,c]+=np.fft.irfft(np.fft.rfft(seg[j:j+N,c]*w)*G,N)*w
        wt[j:j+N]+=w*w
    out=out/np.maximum(wt,1e-6)[:,None]
    # keep the untouched music outside the move
    fade=int(0.05*SR); g=np.zeros(len(seg)); ia=int(t0_*SR)-a; ib=int(t1_*SR)-a; g[ia:ib]=1; g[ia:ia+fade]=np.linspace(0,1,fade); g[ib-fade:ib]=np.linspace(1,0,fade)
    x[a:b]=seg*(1-g)[:,None]+out*g[:,None]
    return x
W=json.load(open(r"<scratch>",encoding='utf8'))
print("words around the sponsor break:",[(w['w'],w['s']) for w in W if 108.9<w['s']<112.4])
print("words around the return:",[(w['w'],w['s']) for w in W if 154.8<w['s']<157.2])
pic=lp_section(pic,109.45,112.0,[(109.45,19000),(110.05,950),(111.30,950),(111.86,19000),(112.0,19000)])
pic=lp_section(pic,154.75,156.60,[(154.75,19000),(155.35,1100),(156.05,1100),(156.40,19000),(156.60,19000)])
# picture fade at the end
fa=int(258.125*SR); fb=int(258.875*SR); g=np.ones(LEN); g[fa:fb]=np.cos(np.linspace(0,np.pi/2,fb-fa))**2; g[fb:]=0; pic=pic*g[:,None]
e,w=env_rms(pic.mean(1),SR,500); L=db(e)
print("music level every 10 s:"," ".join(f"{i*10}:{L[i*20]:.0f}" for i in range(0,26)))
print("MX edit LUFS",round(lufs(pic,SR)[0],2),"peak",round(float(db(np.abs(pic).max())),2))
write_wav(os.path.join(WORK,"MX_edit.wav"),pic,SR,bits=32)
print("done",round(time.time()-t0,1),"s")

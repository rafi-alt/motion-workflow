# the final mix: DX anchors, MX rides and ducks with a voice-keyed dynamic eq, FX sits under words, master limited; stems + printmaster + measurements
import sys,os,json,time
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
t0=time.time()
DX,_=read_wav(os.path.join(WORK,"DX.wav")); DX=DX[:,0].astype(np.float64)
MX,_=read_wav(os.path.join(WORK,"MX_edit.wav")); MX=MX.astype(np.float64)
FX,_=read_wav(os.path.join(WORK,"FX.wav")); FX=FX.astype(np.float64)
print("loaded",DX.shape,MX.shape,FX.shape)
UNDER=float(sys.argv[1]) if len(sys.argv)>1 else -15.0   # music under speech, LU against the voice
DUCK=float(sys.argv[2]) if len(sys.argv)>2 else 10.0     # dB the music comes down under words
FXT=float(sys.argv[3]) if len(sys.argv)>3 else 0.0
# voice activity at control rate, from the finished voice
e,h=rms_ctrl(k_weight(DX,SR),SR,20.0); L=db(e); med=np.percentile(L[L>-80],50); act=L>med-16
# bridge pauses under 300 ms so the music does not pump between words
a=act.copy(); run=0
for i in range(len(a)):
    if a[i]:
        if 0<run<300: a[i-run:i]=True
        run=0
    else: run+=1
gaps=[]; i=0
while i<len(a):
    if not a[i]:
        j=i
        while j<len(a) and not a[j]: j+=1
        if j-i>=400: gaps.append((i/1000,j/1000))
        i=j
    else: i+=1
print("windows over 0.4 s between phrases:",len(gaps),"; longest:",sorted([(round(b_-a_,2),round(a_,2)) for a_,b_ in gaps],reverse=True)[:12])
# the ride: music's own swings pulled in by 60% so sections keep their shape without fighting the voice
st,_h=rms_ctrl(k_weight(MX,SR).sum(1)/2,SR,3000.0); Lm=db(st); valid=Lm>-45; ref=np.median(Lm[valid])
ride=np.clip(-0.6*(Lm-ref),-5,5); ride[~valid]=0; k=np.hanning(2001); k/=k.sum(); ride=np.convolve(ride,k,'same')
# duck: lookahead so the music is already down when the word arrives, unhurried on the way up
tgt=np.where(a,-DUCK,0.0)
duck=lookahead_curve(tgt,140,450)
# the filtered passages sit behind the voice on their own, so they need less ducking
n=len(duck); relief=np.zeros(n)
for t0_,t1_ in ((109.9,111.3),(155.3,156.1)):
    relief[int(t0_*1000):int(t1_*1000)]=DUCK*0.45
k=np.hanning(301); k/=k.sum(); relief=np.convolve(relief,k,'same'); duck=np.minimum(duck+relief,0)
# calibrate the fader: music under words at UNDER LU against the voice
ridden=apply_ctrl(MX,ride,h)
act_s=np.interp(np.arange(LEN),np.arange(n)*h,a.astype(float))>0.5
def lu(x): return -0.691+10*np.log10(np.mean(np.sum(k_weight(x,SR)**2,axis=-1 if x.ndim>1 else 0) if False else 1)+1e-20)
kd=k_weight(DX,SR); km=k_weight(ridden,SR)
lv=10*np.log10(np.mean(kd[act_s]**2)+1e-20); lm=10*np.log10(np.mean(np.sum(km[act_s]**2,axis=1))+1e-20)
# the voice is one channel in the middle of both: it counts twice in stereo loudness
lv_st=lv+10*np.log10(2)
fader=UNDER-(lm-DUCK-lv_st)
print("voice under-word level",round(lv_st,2),"music raw",round(lm,2),"fader",round(fader,2))
# dynamic eq on the music keyed by the voice: band gains on top of the duck
bands=split_bands(ridden,[220,900,4500])
amt=np.clip(-duck/DUCK,0,1)
out=np.zeros_like(MX)
for b,extra in zip(bands,(0.0,-1.5,-4.0,-1.0)):
    out+=apply_ctrl(b,fader+duck+amt*extra,h)
MXf=out
# effects keep their place but breathe 2 dB under words
FXf=apply_ctrl(FX,FXT+amt*-2.0,h)
DXs=np.stack([DX,DX],axis=1)
mix=DXs+MXf+FXf
print("sum peak",round(float(db(np.abs(mix).max())),2),"LUFS",round(lufs(mix,SR)[0],2))
# master: lows glued to mono below 90 Hz, a breath of glue compression, loudness then true-peak limiter
lo,hi=split_bands(mix,[90]); mix=hi+np.repeat(lo.mean(1,keepdims=True),2,axis=1)
mix,gr=compress(mix,-14.0,1.6,30,240,rms_ms=30.0,knee=8.0,look_ms=10)
print("bus compression mean",round(float(gr[gr>.01].mean()) if (gr>.01).any() else 0,2),"max",round(float(gr.max()),2))
target=-14.0
g=target-lufs(mix,SR)[0]; mix=mix*undb(g)
for it in range(4):
    lim=true_peak_limit(mix,ceiling_db=-1.2,look_ms=1.5,rel_ms=80)
    I=lufs(lim,SR)[0]
    if abs(I-target)<0.04: break
    mix=mix*undb(target-I)
master=lim
stem_gain=undb(g)  # stems at the level they play in the mix (before the limiter)
I,Ls=lufs(master,SR); tp=true_peak(master)
print("MASTER LUFS",round(I,2),"TP",round(tp,2),"sample peak",round(float(db(np.abs(master).max())),2),"limiter reduction max",round(float(db(np.abs(mix).max())-db(np.abs(master).max())),2))
# measurements
keep=Ls>-70; rel=Ls[keep]; rel=rel[rel>(10*np.log10(np.mean(10**(rel/10)))-20)]; print("loudness range (p95-p10 of 400 ms)",round(float(np.percentile(rel,95)-np.percentile(rel,10)),1))
print("stems in the mix: DX",round(lufs(DXs*stem_gain,SR)[0],2),"MX",round(lufs(MXf*stem_gain,SR)[0],2),"FX",round(lufs(FXf*stem_gain,SR)[0],2))
def seglevel(x,m): return 10*np.log10(np.mean(np.sum(k_weight(x,SR)[m]**2,axis=1))+1e-20)-0.691
md=seglevel(DXs*stem_gain,act_s); mm=seglevel(MXf*stem_gain,act_s); nw=~act_s; mo=seglevel(MXf*stem_gain,nw&(np.arange(LEN)>2*SR)&(np.arange(LEN)<257*SR))
print("under words: voice",round(md,2),"music",round(mm,2),"difference",round(md-mm,2),"; music in the windows",round(mo,2))
# per-band voice against music under words, the masking check
def bandlevel(x,lo_,hi_):
    N=next2(LEN);
    y=x.mean(1) if x.ndim>1 else x
    B=split_bands(y,[lo_,hi_],width=0.3)[1]
    return 10*np.log10(np.mean(B[act_s]**2)+1e-20)
for lo_,hi_ in ((250,500),(500,1000),(1000,2000),(2000,4000),(4000,8000)):
    print(f"  {lo_}-{hi_} Hz voice over music {bandlevel(DXs*stem_gain,lo_,hi_)-bandlevel(MXf*stem_gain,lo_,hi_):+.1f} dB")
mono=master.mean(1); print("mono: LUFS",round(lufs(mono[:,None]*np.sqrt(2)/np.sqrt(2),SR)[0],2),"stereo correlation",round(float(np.corrcoef(master[:,0],master[:,1])[0,1]),3))
e,w=env_rms(master.mean(1),SR,3000); lv_=db(e); print("3 s level every 15 s:"," ".join(f"{i*15}:{lv_[i*5]:.0f}" for i in range(0,18)))
os.makedirs(OUT,exist_ok=True)
write_wav(os.path.join(OUT,"EP1_soundtrack_MASTER_48k24.wav"),master,SR,bits=24)
os.makedirs(os.path.join(OUT,"stems"),exist_ok=True)
write_wav(os.path.join(OUT,"stems","EP1_stem_DX_voice.wav"),DXs*stem_gain,SR,bits=24)
write_wav(os.path.join(OUT,"stems","EP1_stem_MX_music.wav"),MXf*stem_gain,SR,bits=24)
write_wav(os.path.join(OUT,"stems","EP1_stem_FX_sfx.wav"),FXf*stem_gain,SR,bits=24)
print("length samples",master.shape[0],"=",master.shape[0]/SR,"s")
print("done",round(time.time()-t0,1),"s")

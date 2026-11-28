# the final mix, second version: Premiere's voice anchors, the beats sit under it with a voice-keyed duck and dynamic eq, the effects stay up front, master limited; stems + printmaster + measurements
import sys,os,json,time
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
t0=time.time()
DX,_=read_wav(os.path.join(WORK,"DX_stack.wav")); DX=(DX[:,0] if DX.ndim>1 else DX).astype(np.float64)
MX,_=read_wav(os.path.join(WORK,"MX2.wav")); MX=MX.astype(np.float64)
FX,_=read_wav(os.path.join(WORK,"FX2.wav")); FX=FX.astype(np.float64)
print("loaded",DX.shape,MX.shape,FX.shape)
UNDER=float(sys.argv[1]) if len(sys.argv)>1 else -15.0   # music under speech, LU against the voice
DUCK=float(sys.argv[2]) if len(sys.argv)>2 else 7.0      # dB the music comes down under words
FXT=float(sys.argv[3]) if len(sys.argv)>3 else 0.0
TAG=sys.argv[4] if len(sys.argv)>4 else "v2"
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
print("windows over 0.4 s between phrases:",len(gaps),"; longest:",sorted([(round(b_-a_,2),round(a_,2)) for a_,b_ in gaps],reverse=True)[:8])
# duck: lookahead so the music is already down when the word arrives, unhurried on the way up
tgt=np.where(a,-DUCK,0.0)
duck=lookahead_curve(tgt,140,450)
n=len(duck)
# calibrate the fader: music under words at UNDER LU against the voice
act_s=np.interp(np.arange(LEN),np.arange(n)*h,a.astype(float))>0.5
kd=k_weight(DX,SR); km=k_weight(MX,SR)
lv=10*np.log10(np.mean(kd[act_s]**2)+1e-20); lm=10*np.log10(np.mean(np.sum(km[act_s]**2,axis=1))+1e-20)
lv_st=lv+10*np.log10(2)   # the voice is one channel in the middle of both: it counts twice in stereo loudness
fader=UNDER-(lm-DUCK-lv_st)
print("voice under-word level",round(lv_st,2),"music raw",round(lm,2),"fader",round(fader,2))
# dynamic eq on the music keyed by the voice: band gains on top of the duck. the bottom stays, the voice's own band makes room
bands=split_bands(MX,[220,900,4500])
amt=np.clip(-duck/DUCK,0,1)
out=np.zeros_like(MX)
for b,extra in zip(bands,(-1.0,-2.0,-4.5,-1.5)):
    out+=apply_ctrl(b,fader+duck+amt*extra,h)
MXf=out
# effects are not ducked for words, only half a dB so they breathe with the voice
FXf=apply_ctrl(FX,FXT+amt*-0.5,h)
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
d_=db(np.abs(mix).max(1)+1e-9)-db(np.abs(master).max(1)+1e-9)
print("limiter: samples over 1 dB",round(float(np.mean(d_>1)*100),3),"% ; over 3 dB",round(float(np.mean(d_>3)*100),3),"%")
keep=Ls>-70; rel=Ls[keep]; rel=rel[rel>(10*np.log10(np.mean(10**(rel/10)))-20)]; print("loudness range (p95-p10 of 400 ms)",round(float(np.percentile(rel,95)-np.percentile(rel,10)),1))
print("stems in the mix: DX",round(lufs(DXs*stem_gain,SR)[0],2),"MX",round(lufs(MXf*stem_gain,SR)[0],2),"FX",round(lufs(FXf*stem_gain,SR)[0],2))
def seglevel(x,m): return 10*np.log10(np.mean(np.sum(k_weight(x,SR)[m]**2,axis=1))+1e-20)-0.691
md=seglevel(DXs*stem_gain,act_s); mm=seglevel(MXf*stem_gain,act_s); nw=~act_s; mo=seglevel(MXf*stem_gain,nw&(np.arange(LEN)>2*SR)&(np.arange(LEN)<257*SR))
print("under words: voice",round(md,2),"music",round(mm,2),"difference",round(md-mm,2),"; music in the windows",round(mo,2))
# the same per track, and the sub of the music against the voice's level
for nm,a_,b_ in (("Cover Talk cold open",0.3,9.6),("Cover Talk groove",10.6,54.3),("Undetected groove",55.1,101.8),("Undetected no drums",101.9,110),("Click Clack Smack",111.7,154.7),("Ship It Twice",157,211.7),("Ship It Twice dip",211.9,230),("Ship It Twice end",230.2,257.9)):
    m_=act_s&(np.arange(LEN)>=int(a_*SR))&(np.arange(LEN)<int(b_*SR))
    print(f"  {nm:22s} voice {seglevel(DXs*stem_gain,m_):6.2f} music {seglevel(MXf*stem_gain,m_):6.2f} diff {seglevel(DXs*stem_gain,m_)-seglevel(MXf*stem_gain,m_):5.2f}")
# per-band voice against music under words, the masking check
def bandlevel(x,lo_,hi_):
    y=x.mean(1) if x.ndim>1 else x
    B=split_bands(y,[lo_,hi_],width=0.3)[1]
    return 10*np.log10(np.mean(B[act_s]**2)+1e-20)
for lo_,hi_ in ((40,100),(100,250),(250,500),(500,1000),(1000,2000),(2000,4000),(4000,8000),(8000,16000)):
    print(f"  {lo_}-{hi_} Hz voice over music {bandlevel(DXs*stem_gain,lo_,hi_)-bandlevel(MXf*stem_gain,lo_,hi_):+.1f} dB")
mono=master.mean(1); print("stereo correlation",round(float(np.corrcoef(master[:,0],master[:,1])[0,1]),3))
e,w=env_rms(master.mean(1),SR,3000); lv_=db(e); print("3 s level every 15 s:"," ".join(f"{i*15}:{lv_[i*5]:.0f}" for i in range(0,18)))
os.makedirs(OUT,exist_ok=True)
SD=os.path.join(OUT,"stems_"+TAG); os.makedirs(SD,exist_ok=True)
write_wav(os.path.join(OUT,f"EP1_soundtrack_{TAG}_MASTER_48k24.wav"),master,SR,bits=24)
write_wav(os.path.join(SD,"EP1_stem_DX_voice.wav"),DXs*stem_gain,SR,bits=24)
write_wav(os.path.join(SD,"EP1_stem_MX_music.wav"),MXf*stem_gain,SR,bits=24)
write_wav(os.path.join(SD,"EP1_stem_FX_sfx.wav"),FXf*stem_gain,SR,bits=24)
print("length samples",master.shape[0],"=",master.shape[0]/SR,"s")
print("done",round(time.time()-t0,1),"s")

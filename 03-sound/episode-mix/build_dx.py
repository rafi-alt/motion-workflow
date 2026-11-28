# DX: dialogue edit from the AE edit list, then the voice chain. usage: build_dx.py [path of enhanced take]
import sys,json,os,time
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
t0=time.time()
enh=sys.argv[1] if len(sys.argv)>1 else None
ch0,fs=read_wav(r"<scratch>"); ch0=ch0[:,0].astype(np.float64)
if enh:
    src,fs2=read_wav(enh); src=src.mean(1).astype(np.float64); assert fs2==SR
    if len(src)<len(ch0): src=np.pad(src,(0,len(ch0)-len(src)))
    print("source: enhanced take",enh)
else:
    src=ch0; print("source: camera track 1 (no enhanced take yet)")
A=[]
for l in open(r"<scratch>",encoding='utf8'):
    r=l.rstrip('\n').split('\t'); A.append(dict(i=int(r[0]),tin=float(r[2]),tout=float(r[3]),st=float(r[4])))
A.sort(key=lambda c:c['tin'])
# where one clip hands over to the next. the two pairs AE plays on top of each other switch in the room tone before the next word
SW={(68,69):55.046,(89,90):156.205}
def assemble(src):
    out=np.zeros(LEN)
    def level_at(c,t,ms=10):
        a=int((t-c['st'])*SR); b=a+int(SR*ms/1000); s=src[a:b]; return float(db(np.sqrt(np.mean(s*s))+1e-12))
    for k,c in enumerate(A):
        ts=c['tin']; te=c['tout']; fi=fo=0.020
        if k:
            p=A[k-1]; ts=SW.get((p['i'],c['i']),c['tin'])
            if ts-p['tout']<=1e-3:   # touching or overlapping
                quiet=max(level_at(c,ts-.005),level_at(p,ts-.005))<-42
                fi=0.020 if quiet else 0.006
        if k<len(A)-1:
            q=A[k+1]; te=SW.get((c['i'],q['i']),q['tin']) if q['tin']-c['tout']<=1e-3 else c['tout']
            if q['tin']-c['tout']<=1e-3:
                quiet=max(level_at(c,te-.005),level_at(q,te-.005))<-42
                fo=0.020 if quiet else 0.006
        a=int(round(ts*SR)); b=min(LEN,int(round(te*SR))); off=int(round(-c['st']*SR))
        F0=int(fi*SR); F1=int(fo*SR); ia=max(0,a-F0//2); ib=min(LEN,b+F1//2)
        seg=src[ia+off:ib+off].copy()
        if len(seg)<ib-ia: seg=np.pad(seg,(0,ib-ia-len(seg)))
        env=np.ones(ib-ia); r0=ramp(F0); r1=ramp(F1)[::-1]; env[:F0]*=r0[:ib-ia]; env[-F1:]*=r1
        out[ia:ib]+=seg*env
    return out
out=assemble(src)
# where Adobe's model took a consonant for noise the camera still has it: the v of "have" in the title line goes back in, matched to the Adobe tone
if enh:
    cam=assemble(ch0)
    FB_=np.array([63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000],float)
    DF_=np.array([-1.5,10.4,13.2,10.2,8.1,4.6,6.1,8.1,7.2,8.3,6.3,9.1,7.2,5.7,7.2,5.2,2.8,3.0,1.9,2.7,3.7,8.5,10.3,9.4,7.6,5.1])
    for t0_,t1_,fd in ((1.92,2.05,.015),):
        a0=int((t0_-1)*SR); b0=int((t1_+1)*SR); s=eq_curve(cam[a0:b0],np.concatenate([[20],FB_,[24000]]),np.concatenate([[DF_[0]],DF_,[DF_[-1]]]))
        a=int(t0_*SR); b=int(t1_*SR); F=int(fd*SR); e=np.ones(b-a); e[:F]=ramp(F); e[-F:]=ramp(F)[::-1]
        out[a:b]=out[a:b]*(1-e)+s[a-a0:b-a0]*e
    del cam
# the first word starts at 0.325 s. the room and the lip tick before it go, nothing plays under them there
m0=int(.300*SR); m1=int(.315*SR); out[:m0]=0; out[m0:m1]*=ramp(m1-m0)
# the AE fade on the last clip
fa=int(258.125*SR); fb=int(258.875*SR); out[fa:fb]*=undb(np.linspace(0,-48,fb-fa)); out[fb:]*=undb(-48)
print("edit built",round(time.time()-t0,1),"s; peak",round(float(db(np.abs(out).max())),2),"LUFS",round(lufs(out,SR)[0],2))
write_wav(os.path.join(WORK,"dx_edit.wav"),out,SR,bits=32)
x=out
W=json.load(open(r"<scratch>",encoding='utf8'))
# room noise reduction only when the source is the raw camera track
if not enh:
    x,prof=spectral_nr(x,floor_db=-15.0,over=1.6)
    print("noise reduction done",round(time.time()-t0,1),"s")
# rumble
x=apply_eq(x,[('hp',78,0.541,0),('hp',78,1.307,0)],SR)
# broadcast phase rotation: a constant phase turn is inaudible and evens out the lopsided glottal pulses of a male voice
N=next2(len(x)+SR); X=np.fft.rfft(x,N); H=np.fft.irfft(-1j*X,N)[:len(x)]; del X
best=None
for th in np.arange(0,180,15):
    y=np.cos(np.radians(th))*x+np.sin(np.radians(th))*H; a=np.abs(y); v=float(np.partition(a[::3],-200)[-200])
    if best is None or v<best[0]: best=(v,th)
th0=float(np.abs(x)[::3].max());
print("phase rotation: best",best[1],"deg; high-peak level moves",round(float(db(np.partition(np.abs(x)[::3],-200)[-200])),2),"->",round(float(db(best[0])),2))
x=np.cos(np.radians(best[1]))*x+np.sin(np.radians(best[1]))*H; del H
# speech spectrum (all active frames, power average) against the international long-term speech spectrum, male third-octaves
W2=4096; hop=1024; win=np.hanning(W2); n=len(x); idx=np.arange(0,(n-W2)//hop,2)
rm=np.array([np.sqrt(np.mean(x[j*hop:j*hop+W2]**2)) for j in idx]); thr_a=np.percentile(db(rm[rm>1e-6]),60)-16; act_fr=idx[db(rm)>thr_a]
f=np.fft.rfftfreq(W2,1/SR); P=0
for j in act_fr: P=P+np.abs(np.fft.rfft(x[j*hop:j*hop+W2]*win))**2
P=P/len(act_fr)
FB=np.array([125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000],float)
LTASS=np.array([57.7,56.8,60.2,60.3,59.0,62.1,62.1,60.5,56.8,53.7,53.0,52.0,48.7,48.1,46.8,45.6,44.5,44.3,43.7,41.4,39.4,36.0])
def third(Pw): return np.array([10*np.log10(np.sum(Pw[(f>=b/2**(1/6))&(f<b*2**(1/6))])+1e-20) for b in FB])
meas=third(P); d=LTASS-meas; d=d-np.mean(d[(FB>=300)&(FB<=1000)])
sm=np.array([np.mean(d[max(0,i-(3 if FB[i]<2000 else 1)):i+(4 if FB[i]<2000 else 2)]) for i in range(len(d))])
print("wanted (raw):"," ".join(f"{int(b)}:{v:+.1f}" for b,v in zip(FB,d)))
corr=np.clip(sm*0.7,-4,7.5)
# voice taste on top of the match: less boxiness, a little presence
extra=np.interp(np.log(FB),np.log([125,280,500,3000,5000,16000]),[0.5,-1.5,0,0.8,0.5,0])
corr=corr+extra
if len(corr)>=2: corr[-1]=min(corr[-1],corr[-2])
freqs=np.concatenate([[20],FB,[20000,24000]]); gains=np.concatenate([[corr[0]],corr,[corr[-1],corr[-1]]])
print("eq applied:"," ".join(f"{int(b)}:{v:+.1f}" for b,v in zip(FB,corr)))
x=eq_curve(x,freqs,gains)
print("eq done",round(time.time()-t0,1),"s; peak",round(float(db(np.abs(x).max())),2))
# plosive and chest control: fast compression of the low band only, on the loudest moments
lo,hi_b=split_bands(x,[170])
e,h=rms_ctrl(lo,SR,6.0); thr=np.percentile(db(e)[db(e)>-70],97)
lo2,grl=compress(lo,float(thr),4.0,1.5,70,rms_ms=4.0,knee=4.0,look_ms=2)
x=lo2+hi_b; print("low band tamed, threshold",round(float(thr),1),"max reduction",round(float(grl.max()),1))
# de-esser: sibilance band ducks against itself
b=split_bands(x,[4800,10500]); sib=b[1]; rest=b[0]+b[2]
es,h=rms_ctrl(sib,SR,4.0); Ls=db(es)
active=Ls>-75; thr=np.percentile(Ls[active],90)
o=Ls-thr; gr=np.clip(o*0.75,0,8.0)
g=smooth_gr(gr,0.6,45)
sib2=apply_ctrl(sib,-g,h,1); x=rest+sib2
print("de-ess: band threshold",round(float(thr),1),"max",round(float(g.max()),1),"mean over active",round(float(g[active].mean()),2))
# breaths: 5 dB lower where nobody is saying a word, the way a dialogue editor pulls them down
e,h=rms_ctrl(k_weight(x,SR),SR,20.0); L=db(e); med=np.percentile(L[L>-90],50)
word=np.zeros(len(e),dtype=bool)
for w in json.load(open(os.path.join(WORK,"dx_words.json"),encoding='utf8')):
    word[max(0,int(w['s']*1000)-30):int(w['e']*1000)+30]=True
br=(~word)&(L>med-30)&(L<med-3)
# only a free-standing run the length of a breath counts; anything longer is left alone
i=0; keep=np.zeros(len(br),dtype=bool); nb=0
while i<len(br):
    if br[i]:
        j=i
        while j<len(br) and br[j]: j+=1
        if 90<=j-i<=800: keep[i:j]=True; nb+=1
        i=j
    else: i+=1
tb=np.where(keep,-5.0,0.0); k=np.hanning(41); k/=k.sum(); tb=np.convolve(tb,k,'same')
x=apply_ctrl(x,tb,h); print("breaths pulled down:",nb,"; total",round(float(keep.sum()/1000),1),"s")
# phrase levelling: what a mixer's hand does, gain per phrase moved in the pauses
e,h=rms_ctrl(k_weight(x,SR),SR,20.0); L=db(e); act=L>(np.percentile(L[L>-90],50)-14)
act2=act.copy(); run=0
for i in range(len(act2)):
    if act2[i]:
        if 0<run<220: act2[i-run:i]=True
        run=0
    else: run+=1
ph=[]; i=0
while i<len(act2):
    if act2[i]:
        j=i
        while j<len(act2) and act2[j]: j+=1
        if j-i>=120: ph.append((i,j))
        i=j
    else: i+=1
vals=[10*np.log10(np.mean(e[a:b][act[a:b]]**2)+1e-20) for a,b in ph]; target=np.median(vals); print("phrases",len(ph),"loudness spread p5/p50/p95",np.round(np.percentile(vals,[5,50,95]),1))
gains_ph=np.clip((target-np.array(vals))*0.75,-5,6.0)
pts_t=[];pts_g=[]
for (a,b),g_ in zip(ph,gains_ph):
    pts_t+= [a-40,b+40]; pts_g+=[g_,g_]
curve=np.interp(np.arange(len(e)),pts_t,pts_g); k=np.hanning(61); k/=k.sum(); curve=np.convolve(curve,k,'same')
x=apply_ctrl(x,curve,h)
print("levelled; correction range",round(float(gains_ph.min()),1),round(float(gains_ph.max()),1))
# voice compressor: about 3:1 catching the words
e,_=rms_ctrl(x,SR,8.0); L=db(e); sp=L[L>(np.percentile(L[L>-90],50)-12)]; thr=float(np.percentile(sp,55))
x,g=compress(x,thr,3.0,9,140,rms_ms=8.0,knee=8.0,look_ms=3)
print("compressor threshold",round(thr,1),"mean reduction in speech",round(float(g[L>thr].mean()),2),"max",round(float(g.max()),1))
I,_L=lufs(x,SR); x=x*undb(-15.5-I)
print("before peak stage: peak",round(float(db(np.abs(x).max())),2))
# downward expansion between phrases so the room does not breathe with the compressor
e,h=rms_ctrl(k_weight(x,SR),SR,15.0); L=db(e); med=np.percentile(L[L>-90],50); thr=med-24
gr=np.clip((thr-L)*1.0,0,14.0); g=smooth_gr(gr,110,4.0)
# gr rises slowly when closing (one pole "attack" side) and falls fast when speech returns; lookahead so onsets stay intact
x=apply_ctrl(x,-g,h,10); print("expander threshold",round(float(thr),1))
# peak stage: lookahead limiter on the glottal pulses
y=true_peak_limit(x[:,None],ceiling_db=-2.0,look_ms=1.5,rel_ms=35); x2=y[:,0]
grp=np.abs(x)-np.abs(x2)
print("limiter: peak",round(float(db(np.abs(x2).max())),2),"loudness change",round(lufs(x2,SR)[0]-lufs(x,SR)[0],2),"dB")
x=x2; I,_L=lufs(x,SR); x=x*undb(-15.5-I)
print("DX final: LUFS",round(lufs(x,SR)[0],2),"peak",round(float(db(np.abs(x).max())),2),"TP",round(true_peak(x),2))
P=0
for j in act_fr: P=P+np.abs(np.fft.rfft(x[j*hop:j*hop+W2]*win))**2
P=P/len(act_fr); after=third(P); after-=after[(FB>=300)&(FB<=1000)].mean(); lt=LTASS-LTASS[(FB>=300)&(FB<=1000)].mean()
print("result vs reference spectrum:"," ".join(f"{int(b)}:{v-w:+.1f}" for b,v,w in zip(FB,after,lt)))
fr=np.arange(0,len(x)-4800,480); rm=np.array([np.sqrt(np.mean(x[j:j+4800]**2)) for j in fr]); Lq=db(rm)
print("100 ms frames percentile 2,5,10,20,30,50,80,99:",np.round(np.percentile(Lq[Lq>-120],[2,5,10,20,30,50,80,99]),1))
write_wav(os.path.join(WORK,"DX.wav"),x,SR,bits=32)
print("done",round(time.time()-t0,1),"s")

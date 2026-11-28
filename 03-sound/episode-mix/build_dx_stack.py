# DX: the voice as Premiere's six effects left it, cut to the AE edit. only edit-room work here, no tone: lead-in, mouth ticks, breaths, phrase rides, room between phrases
import sys,json,os,time
sys.path.insert(0,r"<scratch>")
import numpy as np
from dx_edit import *
sys.stdout.reconfigure(encoding='utf8')
t0=time.time()
SRC=r"<project>"
s,fs=read_wav(SRC); assert fs==SR
take=s.mean(1).astype(np.float64)*np.sqrt(2)   # the sequence's pan law takes 3 dB off a centred mono clip
del s
x=assemble(take); del take
print("edit from Premiere: LUFS",round(lufs(x,SR)[0],2),"peak",round(float(db(np.abs(x).max())),2))
W=json.load(open(os.path.join(WORK,"dx_words.json"),encoding='utf8'))
wmask=np.zeros(LEN//48+2,dtype=bool)     # 1 ms resolution
for w in W: wmask[max(0,int(w['s']*1000)-30):int(w['e']*1000)+30]=True
def word_at(t):
    for w in W:
        if w['s']-.05<=t<=w['e']+.05: return w.get('w') or w.get('word')
    return "-"
# mouth ticks: the top band drops for a few ms, only as far as the sound around it. plosives keep their edge, a lip tick goes
lo,hi=split_bands(x,[2500],width=.3)
fr=48; n=len(hi)//fr; pk=np.abs(hi[:n*fr]).reshape(n,fr).max(1); L=db(pk+1e-12)
ev=[]; i=40
while i<n-40:
    if L[i]>-34 and L[i]==L[i-4:i+5].max():
        b=L[i-34:i-5].max(); a=L[i+6:i+35].max(); st=L[i]-max(a,b)
        if st>8: ev.append((i,float(st),float(L[i]))); i+=15; continue
    i+=1
g=np.zeros(n)
for i,st,l in ev:
    cut=min(st-5,14.0)
    if cut<1: continue
    w=np.hanning(13)*cut
    a=i-6; g[a:a+13]=np.maximum(g[a:a+13],w)
hi=apply_ctrl(hi,-g,fr,0); x=lo+hi; del lo,hi
print("ticks softened",len(ev),"; biggest:"," ".join(f"{i/1000:.3f}({-st+5:.0f}dB,{word_at(i/1000)})" for i,st,l in sorted(ev,key=lambda e:-e[2])[:14]))
# the first word starts at 0.325 s; the room and the lip tick before it go
m0=int(.300*SR); m1=int(.315*SR); x[:m0]=0; x[m0:m1]*=ramp(m1-m0)
# breaths: lower where nobody is saying a word, the way a dialogue editor pulls them down
e,h=rms_ctrl(k_weight(x,SR),SR,20.0); L=db(e); med=np.percentile(L[L>-90],50)
word=wmask[:len(e)] if len(wmask)>=len(e) else np.pad(wmask,(0,len(e)-len(wmask)))
br=(~word)&(L>med-22)&(L<med-3)
i=0; keep=np.zeros(len(br),dtype=bool); nb=0
while i<len(br):
    if br[i]:
        j=i
        while j<len(br) and br[j]: j+=1
        if 90<=j-i<=800: keep[i:j]=True; nb+=1
        i=j
    else: i+=1
tb=np.where(keep,-6.0,0.0); k=np.hanning(41); k/=k.sum(); tb=np.convolve(tb,k,'same')
x=apply_ctrl(x,tb,h); print("breaths down 6 dB:",nb,"; total",round(float(keep.sum()/1000),1),"s")
# phrase rides: what a mixer's hand does, moved in the pauses
e,h=rms_ctrl(k_weight(x,SR),SR,20.0); L=db(e); act=L>(np.percentile(L[L>-90],50)-12)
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
vals=np.array([10*np.log10(np.mean(e[a:b][act[a:b]]**2)+1e-20) for a,b in ph]); target=np.median(vals); print("phrases",len(ph),"spread p5/p50/p95",np.round(np.percentile(vals,[5,50,95]),1))
gp=np.clip((target-vals)*0.7,-2.5,5.0)
pts_t=[];pts_g=[]
for (a,b),g_ in zip(ph,gp):
    pts_t+=[a-40,b+40]; pts_g+=[g_,g_]
curve=np.interp(np.arange(len(e)),pts_t,pts_g); k=np.hanning(61); k/=k.sum(); curve=np.convolve(curve,k,'same')
x=apply_ctrl(x,curve,h); print("rides",round(float(gp.min()),1),"to",round(float(gp.max()),1))
# downward expansion between phrases: the compressor and makeup lift the camera's room by 20 dB, this settles it again. slow to close so word tails and short stops are untouched
e,h=rms_ctrl(k_weight(x,SR),SR,15.0); L=db(e)
gapL=L[(~word[:len(L)])&(L>-80)]; floor=np.percentile(gapL,25); sp_med=np.percentile(L[word[:len(L)]&(L>-60)],50)
thr=floor+7.0
print("room level",round(float(floor),1),"speech",round(float(sp_med),1),"expander threshold",round(float(thr),1))
RANGE=float(sys.argv[1]) if len(sys.argv)>1 else 14.0
gr=np.clip((thr-L)*2.0,0,RANGE); gr=np.where(word[:len(gr)],np.minimum(gr,RANGE*0.45),gr)
g=smooth_gr(gr,90,5.0)
x=apply_ctrl(x,-g,h,12)
I,_=lufs(x,SR); x=x*undb(-16.0-I)
tp=true_peak(x); print("after rides and room: LUFS",round(lufs(x,SR)[0],2),"TP",round(tp,2))
if tp>-1.5:
    y=true_peak_limit(x[:,None],ceiling_db=-1.5,look_ms=1.5,rel_ms=40)[:,0]; print("safety limiter loudness change",round(lufs(y,SR)[0]-lufs(x,SR)[0],3)); x=y
# the AE fade on the last clip
fa=int(258.125*SR); fb=int(258.875*SR); x[fa:fb]*=undb(np.linspace(0,-48,fb-fa)); x[fb:]*=undb(-48)
print("DX: LUFS",round(lufs(x,SR)[0],2),"TP",round(true_peak(x),2))
fr_=np.arange(0,len(x)-4800,480); rm=np.array([np.sqrt(np.mean(x[j:j+4800]**2)) for j in fr_]); Lq=db(rm)
print("100 ms frames p2,5,10,20,30,50,80,99:",np.round(np.percentile(Lq[Lq>-120],[2,5,10,20,30,50,80,99]),1))
write_wav(os.path.join(WORK,"DX_stack.wav"),x,SR,bits=32)
print("done",round(time.time()-t0,1),"s")

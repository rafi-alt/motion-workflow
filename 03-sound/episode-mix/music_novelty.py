# where the sections of the chosen track really change, on the beat grid; and a beat-level similarity store for choosing seamless cuts
import sys,os,glob,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from audiolib import *
sys.stdout.reconfigure(encoding='utf8')
D=r"<project>"
p=glob.glob(os.path.join(D,"*.wav"))[0]; x,sr=read_wav(p); m=x.mean(1)
G=json.load(open(r"<scratch>")); beat=G['beat']; ph=G['phase']
nb=int((len(m)/sr-ph)/beat); W=8192; f=np.fft.rfftfreq(W,1/sr); w=np.hanning(W)
fr=(f>=55)&(f<=5000); pc=(np.round(12*np.log2(f[fr]/440)).astype(int)+9)%12
B=[(20,120),(120,300),(300,1000),(1000,4000),(4000,16000)]
chroma=np.zeros((nb,12)); bands=np.zeros((nb,5)); rms=np.zeros(nb)
for i in range(nb):
    a=int((ph+i*beat)*sr); b=int((ph+(i+1)*beat)*sr); s=m[a:b]; rms[i]=np.sqrt(np.mean(s*s))
    hop=2048; P=0; c=0
    for j in range(a,max(a+1,b-W),hop):
        fr_=m[j:j+W]
        if len(fr_)<W: break
        P=P+np.abs(np.fft.rfft(fr_*w))**2; c+=1
    if c==0: P=np.abs(np.fft.rfft(m[a:a+W]*w,W))**2
    for k in range(12): chroma[i,k]=np.sum(P[fr][pc==k])
    for k,(l,h) in enumerate(B): bands[i,k]=10*np.log10(np.sum(P[(f>=l)&(f<h)])+1e-9)
chroma/= (np.linalg.norm(chroma,axis=1,keepdims=True)+1e-9)
L=db(rms)
# novelty: loudness/spectrum jump between the 4 beats before and after
nov=np.zeros(nb)
for i in range(4,nb-4):
    nov[i]=np.abs(bands[i:i+4].mean(0)-bands[i-4:i].mean(0)).sum()
idx=[i for i in range(4,nb-4) if nov[i]==nov[max(0,i-6):i+7].max()]
idx=sorted(idx,key=lambda i:-nov[i])[:26]
print("section changes (beat, time, jump, level before->after, beat mod 4, mod 8)")
for i in sorted(idx):
    print(f"  b{i:4d} t{ph+i*beat:7.3f} nov{nov[i]:5.1f}  {L[i-4:i].mean():5.1f}->{L[i:i+4].mean():5.1f}  sub {bands[i-4:i,0].mean():3.0f}->{bands[i:i+4,0].mean():3.0f} air {bands[i-4:i,4].mean():3.0f}->{bands[i:i+4,4].mean():3.0f}  m4={i%4} m8={i%8}")
# which beat phase mod 4 / mod 8 carries chord changes
chg=np.array([1-np.dot(chroma[i-1:i-3:-1].mean(0)/np.linalg.norm(chroma[i-1:i-3:-1].mean(0)),chroma[i:i+2].mean(0)/np.linalg.norm(chroma[i:i+2].mean(0))) if i>=3 and i<nb-2 else 0 for i in range(nb)])
print("chord-change strength by beat mod 4",[round(float(chg[k::4].mean()),3) for k in range(4)])
print("chord-change strength by beat mod 8",[round(float(chg[k::8].mean()),3) for k in range(8)])
print("chord-change strength by beat mod 16",[round(float(chg[k::16].mean()),3) for k in range(16)])
np.savez(r"<scratch>",chroma=chroma,bands=bands,L=L,chg=chg,nov=nov)
# end of the piece
e,wn=env_rms(m,sr,50)
for t in np.arange(262,274,0.5): print(f"  end t{t:6.1f} {db(e[int(t/0.05)]):6.1f}",end="")
print()

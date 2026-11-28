# how the untouched track lines up with the picture at one global offset, the harmonic period, and the exact seam for the ending edit
import sys,os,glob,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from audiolib import *
sys.stdout.reconfigure(encoding='utf8')
D=r"<project>"
p=glob.glob(os.path.join(D,"*.wav"))[0]; x,sr=read_wav(p); m=x.mean(1)
Z=np.load(r"<scratch>"); C=Z['chroma']; B=Z['bands']; L=Z['L']
G=json.load(open(r"<scratch>")); beat=G['beat']; ph=G['phase']
T=lambda b: ph+b*beat
W=json.load(open(r"<scratch>",encoding='utf8'))
print("opening words:",[(w['w'],w['s'],w['e']) for w in W[:16]])
# fine envelope of the music's entry
e,w=env_rms(m,sr,20)
print("entry env 1.6-3.6 s:",[f"{1.6+k*0.1:.1f}:{db(e[int((1.6+k*0.1)/0.02)]):.0f}" for k in range(21)])
# harmonic period: mean chroma similarity by lag in beats
nb=len(L); S=C@C.T
print("chroma self-similarity by lag (beats)")
for lag in (1,2,3,4,6,8,12,16,20,24,28,32,40,48,56,64):
    print(f"  lag {lag:3d}  all {np.mean(np.diag(S,lag)):.3f}   last section b400+ {np.mean(np.diag(S[400:,400:],lag)):.3f}   b462+ {np.mean(np.diag(S[462:,462:],lag)):.3f}")
# bar chord labels near the ending
names="C C# D D# E F F# G G# A A# B".split()
tpl={}
for r,n in ((5,'F'),(0,'C'),(7,'G'),(2,'Dm'),(9,'Am'),(10,'Bb'),(4,'Em')):
    v=np.zeros(12); third=3 if n.endswith('m') else 4
    v[r]=1; v[(r+third)%12]=.8; v[(r+7)%12]=.9; tpl[n]=v/np.linalg.norm(v)
def chord(b0,b1):
    c=C[b0:b1].mean(0); c/=np.linalg.norm(c)+1e-9
    return max(tpl,key=lambda k:float(c@tpl[k]))
print("chords per 2 beats b440-b530 (beat:chord level)")
print("  "+" ".join(f"{b}:{chord(b,b+2)}({L[b:b+2].mean():.0f})" for b in range(440,min(nb-2,530),2)))
# spectrogram distance at real resolution for the ending edit
WN=2048; hop=480; win=np.hanning(WN)
fb=np.geomspace(60,16000,41); f=np.fft.rfftfreq(WN,1/sr)
def spec(t0,t1):
    a=int(t0*sr); b=int(t1*sr); fr=[]
    for j in range(a,b,hop):
        s=m[j:j+WN]
        if len(s)<WN: s=np.pad(s,(0,WN-len(s)))
        P=np.abs(np.fft.rfft(s*win))**2
        fr.append([10*np.log10(P[(f>=fb[k])&(f<fb[k+1])].sum()+1e-9) for k in range(40)])
    return np.array(fr)
def seam(i,j,span=1.0):
    # compare what surrounds the two points: before the out with before the in, after the out with after the in
    A0=spec(T(i)-span,T(i)); B0=spec(T(j)-span,T(j)); A1=spec(T(i),T(i)+span); B1=spec(T(j),T(j)+span)
    # the frames nearest the seam weigh most
    n=A0.shape[0]; wt=np.linspace(.3,1,n)
    return float((np.abs(A0-B0).mean(1)*wt).sum()/wt.sum()), float((np.abs(A1-B1).mean(1)*wt[::-1]).sum()/wt.sum())
print("ending candidates, all removing 5 bars (dB distance before/after the seam)")
rows=[]
for i in range(474,485):
    j=i+20
    a,b=seam(i,j); rows.append((a+b,i,j,a,b))
for s,i,j,a,b in sorted(rows)[:11]:
    print(f"  b{i}->b{j} t{T(i):.3f}->{T(j):.3f} before {a:.1f} after {b:.1f} total {s:.1f}  chords {chord(i-2,i)}|{chord(i,i+2)} -> {chord(j-2,j)}|{chord(j,j+2)}  levels {L[i-2:i].mean():.1f}|{L[j:j+2].mean():.1f}")
print("level per beat b470-b530:", " ".join(f"{b}:{L[b]:.0f}" for b in range(470,min(nb,530))))
print("track beats",nb,"dur",len(m)/sr)
# global alignment table: every event against the nearest beat at a given offset
ev=[("NO TEAM",2.126),("Map zoom",3.667),("Ch01 move",9.917),("Ch01 title",10.501),("Diagram",33.708),("Call sheet",41.333),("List",47.042),("#68 cut",50.167),("Ch02",54.458),("Ch02 title",55.042),("Crew Mon",60.542),("Cut scene",68.833),("Crew Tue",77.25),("A DECISION",100.528),("week before",106.583),("quick break",110.167),("Budget",114.208),("LT",119.125),("Calculator",125.458),("DP card",129.125),("Refund",146.625),("End card",152.333),("Ch03",156.375),("Ch03 title",156.959),("Four things",160.167),("Handoff",200.375),("paperwork",207.208),("Paper rule",210.333),("Telephone",235.667),("Regroup",239.958),("Map",243.583),("Push",245.958)]
for d in (0.113,0.0,0.05,0.09,0.13,0.16):
    errs=[((t-d-ph+beat/2)%beat)-beat/2 for _,t in ev]
    print(f"offset {d:+.3f} rms beat error {np.sqrt(np.mean(np.square(errs))):.3f}  chapters: "+" ".join(f"{n}:{e:+.3f}" for (n,_),e in zip(ev,errs) if n in('NO TEAM','Ch02','Crew Tue','Ch03','Regroup','paperwork')))

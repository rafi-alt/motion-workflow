# MX: four StreamBeats tracks on picture, each one contiguous and untouched inside. the licence wants them used as-is, so nothing is rearranged: only where each starts and stops, its level, fades and filter moves at the hand-overs
import sys,os,json,time,shutil
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
t0=time.time()
D=r"<project>"
os.makedirs(D,exist_ok=True)
WEB=r"<scratch>"
# name, stream file, picture = source + offset, first picture time, last picture time, window of full groove for matching levels, trim
TR=[("Recon - Cover Talk","205",10.501-16.427,0.0,54.95,(10.6,54.2),0.0),      # its first full bar lands on the CH01 stamp; bass only under the cold open
    ("Bounce - Undetected","040",55.042,55.042,111.40,(55.1,101.8),0.0),         # from its first kick, on the CH02 stamp. the drums drop out by themselves on "a budget problem"
    ("Supreme - Click Clack Smack","093",111.62-0.141,111.48,155.50,(111.7,154.6),-1.0), # its first kick just ahead of "Every shoot", for the sponsor
    ("Assassin - Ship It Twice","269",156.959-18.281,156.40,258.90,(157.0,211.7),0.0)]   # its full groove on the CH03 stamp, the hats' pick-up before it
def lp_section(x,t0_,t1_,points):
    # points: [(t,cutoff Hz)], log interpolated. overlap-add stft with a 4th-order magnitude response
    N=4096; hop=512; w=np.sqrt(np.hanning(N+1)[:-1]); a=max(0,int(t0_*SR)-N); b=min(len(x),int(t1_*SR)+N); seg=x[a:b]; out=np.zeros_like(seg); f=np.maximum(np.fft.rfftfreq(N,1/SR),1.0)
    ts=[p[0] for p in points]; fs_=np.log([p[1] for p in points]); wt=np.zeros(len(seg))
    for j in range(0,len(seg)-N,hop):
        t=(a+j+N/2)/SR; fc=np.exp(np.interp(t,ts,fs_)); G=1/np.sqrt(1+(f/fc)**8)
        for c in range(2):
            out[j:j+N,c]+=np.fft.irfft(np.fft.rfft(seg[j:j+N,c]*w)*G,N)*w
        wt[j:j+N]+=w*w
    out=out/np.maximum(wt,1e-6)[:,None]
    fade=int(0.05*SR); g=np.zeros(len(seg)); ia=int(t0_*SR)-a; ib=int(t1_*SR)-a; g[ia:ib]=1; g[ia:ia+fade]=np.linspace(0,1,fade); g[ib-fade:ib]=np.linspace(1,0,fade)
    x[a:b]=seg*(1-g)[:,None]+out*g[:,None]
    return x
def gain_env(a,b,fi_end=None,fo=None):
    g=np.ones(b-a)
    return g
pic=np.zeros((LEN,2)); info=[]
TGT=-20.0
for name,idx,off,p0,p1,gw,trim in TR:
    src=os.path.join(WEB,idx+".mp3"); dst=os.path.join(D,name+" (StreamBeats 128k stream).mp3")
    if not os.path.exists(dst): shutil.copyfile(src,dst)
    x=decode_any(dst,sr=SR).astype(np.float64)
    x=apply_eq(x,[('hp',28,0.707,0)],SR)
    tr=np.zeros((LEN,2))
    a=int(round(p0*SR)); b=min(LEN,int(round(p1*SR))); s0=int(round((p0-off)*SR)); n=min(b-a,len(x)-s0)
    tr[a:a+n]=x[s0:s0+n]
    w0,w1=int(gw[0]*SR),int(gw[1]*SR)
    L=lufs(tr[w0:w1],SR)[0]; g=TGT-L+trim; tr*=undb(g)
    info.append(dict(name=name,source=idx,offset=round(off,3),source_from=round(p0-off,3),source_to=round(p0-off+n/SR,3),picture_from=p0,picture_to=round(p0+n/SR,3),groove_lufs=round(L,2),gain=round(g,2)))
    print(f"{name}: source {p0-off:.3f}-{p0-off+n/SR:.3f} on picture {p0:.3f}-{p0+n/SR:.3f}; groove {L:.2f} LUFS, gain {g:+.2f} dB")
    if name.startswith("Recon"):
        tr=lp_section(tr,54.25,54.95,[(54.25,19000),(54.92,420)])
        c=int(54.45*SR); e=int(54.95*SR); tr[c:e]*=np.cos(np.linspace(0,np.pi/2,e-c))[:,None]**2; tr[e:]=0
        tr[a:a+int(.004*SR)]*=np.linspace(0,1,int(.004*SR))[:,None]
    if name.startswith("Bounce"):
        tr=lp_section(tr,109.70,111.40,[(109.70,19000),(110.25,1400),(110.95,520),(111.40,300)])
        c=int(110.55*SR); e=int(111.40*SR); tr[c:e]*=np.cos(np.linspace(0,np.pi/2,e-c))[:,None]**2; tr[e:]=0
        tr[a:a+int(.002*SR)]*=np.linspace(0,1,int(.002*SR))[:,None]
    if name.startswith("Supreme"):
        tr=lp_section(tr,154.70,155.50,[(154.70,19000),(155.10,1300),(155.50,350)])
        c=int(155.0*SR); e=int(155.50*SR); tr[c:e]*=np.cos(np.linspace(0,np.pi/2,e-c))[:,None]**2; tr[e:]=0
        tr[a:a+int(.02*SR)]*=np.linspace(0,1,int(.02*SR))[:,None]
    if name.startswith("Assassin"):
        f=int(.12*SR); tr[a:a+f]*=np.linspace(0,1,f)[:,None]
    pic+=tr
    del x,tr
fa=int(258.125*SR); fb=int(258.875*SR); g=np.ones(LEN); g[fa:fb]=np.cos(np.linspace(0,np.pi/2,fb-fa))**2; g[fb:]=0; pic=pic*g[:,None]
e,w=env_rms(pic.mean(1),SR,500); L=db(e)
print("music level every 10 s:"," ".join(f"{i*10}:{L[i*20]:.0f}" for i in range(0,26)))
print("MX LUFS",round(lufs(pic,SR)[0],2),"peak",round(float(db(np.abs(pic).max())),2))
write_wav(os.path.join(WORK,"MX2.wav"),pic,SR,bits=32)
json.dump(info,open(os.path.join(WORK,"mx2_points.json"),"w",encoding='utf8'),ensure_ascii=False,indent=0)
print("done",round(time.time()-t0,1),"s")

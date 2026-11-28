# mix-stage dsp shared by the dialogue, music and effects builds. numpy only.
import sys
sys.path.insert(0,r"<scratch>")
import numpy as np
from audiolib import *

SR=48000
LEN=12434000
WORK=r"<scratch>"
OUT=r"<project>"

def next2(n): return 1<<int(np.ceil(np.log2(n)))

def eq_curve(x,freqs,gains,sr=SR):
    # zero-phase eq from a smooth gain curve (dB at freqs, interpolated on log f)
    x=np.asarray(x,dtype=np.float64); n=x.shape[0]; N=next2(n+sr)
    f=np.maximum(np.fft.rfftfreq(N,1/sr),1.0)
    H=undb(np.interp(np.log(f),np.log(freqs),gains))
    if x.ndim==1: return np.fft.irfft(np.fft.rfft(x,N)*H,N)[:n]
    return np.stack([np.fft.irfft(np.fft.rfft(x[:,i],N)*H,N)[:n] for i in range(x.shape[1])],axis=1)

def band_masks(N,edges,sr=SR,width=0.5):
    # complementary zero-phase masks, raised-cosine crossovers width octaves wide. they sum to exactly 1
    f=np.maximum(np.fft.rfftfreq(N,1/sr),1.0); lf=np.log2(f); prev=np.zeros_like(f); out=[]
    for e in edges:
        c=np.clip((lf-(np.log2(e)-width/2))/width,0,1); lo=np.cos(c*np.pi/2)**2
        out.append(lo-prev); prev=lo
    out.append(1-prev)
    return out

def split_bands(x,edges,sr=SR,width=0.5):
    x=np.asarray(x,dtype=np.float64); n=x.shape[0]; N=next2(n+sr); M=band_masks(N,edges,sr,width)
    if x.ndim==1:
        X=np.fft.rfft(x,N); return [np.fft.irfft(X*m,N)[:n] for m in M]
    bands=[np.zeros_like(x) for _ in M]
    for c in range(x.shape[1]):
        X=np.fft.rfft(x[:,c],N)
        for k,m in enumerate(M): bands[k][:,c]=np.fft.irfft(X*m,N)[:n]
    return bands

def rms_ctrl(mono,sr=SR,ms=5.0,hop_ms=1.0):
    # centred rms at control rate
    w=max(2,int(sr*ms/1000)); h=int(sr*hop_ms/1000); c=np.concatenate([[0.0],np.cumsum(np.asarray(mono,dtype=np.float64)**2)])
    idx=np.arange(0,len(mono),h); a=np.maximum(idx-w//2,0); b=np.minimum(idx+w//2,len(mono))
    return np.sqrt(np.maximum((c[b]-c[a]),0)/np.maximum(b-a,1)),h

def smooth_gr(gr,att_ms,rel_ms,hop_ms=1.0):
    # one-pole attack/release on a gain reduction curve (dB, positive = reduce)
    a=np.exp(-hop_ms/max(att_ms,1e-3)); r=np.exp(-hop_ms/max(rel_ms,1e-3)); s=0.0; out=np.empty(len(gr)); g=gr.tolist()
    for i,v in enumerate(g):
        c=a if v>s else r
        s=c*s+(1-c)*v; out[i]=s
    return out

def apply_ctrl(x,gain_db,h,shift_ctrl=0):
    # control-rate dB curve to audio; shift_ctrl moves the curve earlier (lookahead)
    if shift_ctrl: gain_db=np.concatenate([gain_db[shift_ctrl:],np.full(shift_ctrl,gain_db[-1])])
    n=x.shape[0]; g=undb(np.interp(np.arange(n,dtype=np.float64),np.arange(len(gain_db))*h,gain_db))
    return x*g if x.ndim==1 else x*g[:,None]

def compress(x,thr,ratio,att_ms,rel_ms,rms_ms=5.0,knee=6.0,look_ms=2,key=None,sr=SR):
    # feed-forward compressor. returns (output, gain reduction dB at 1 kHz control rate)
    m=key if key is not None else (x if x.ndim==1 else x.mean(1))
    e,h=rms_ctrl(m,sr,rms_ms); L=db(e); o=L-thr; s=1-1/ratio
    gr=np.where(o<=-knee/2,0.0,np.where(o>=knee/2,o*s,s*(o+knee/2)**2/(2*knee)))
    g=smooth_gr(gr,att_ms,rel_ms)
    return apply_ctrl(x,-g,h,int(look_ms)),g

def lookahead_curve(target,attack_ctrl,release_ctrl):
    # target: wanted gain in dB at control rate (lower = more reduction). the curve reaches each dip before it starts and leaves it slowly
    n=len(target); t=np.asarray(target,dtype=np.float64)
    # sliding minimum over the attack span looking forward
    from collections import deque
    q=deque(); mn=np.empty(n); L=t.tolist(); w=attack_ctrl
    for i in range(n-1,-1,-1):
        while q and L[q[-1]]>=L[i]: q.pop()
        q.append(i)
        while q[0]>i+w: q.popleft()
        mn[i]=L[q[0]]
    # release: one pole upwards only
    r=np.exp(-1/max(release_ctrl,1)); s=mn[0]; out=np.empty(n)
    for i,v in enumerate(mn.tolist()):
        s=v if v<s else r*s+(1-r)*v
        out[i]=s
    # hann smooth of the attack span so the dip arrives as a curve
    k=np.hanning(max(3,attack_ctrl|1)); k/=k.sum()
    return np.convolve(out,k,'same')

def spectral_nr(x,floor_db=-15.0,over=1.6,beta=0.965,N=2048,hop=512,sr=SR,profile=None):
    # decision-directed wiener noise reduction with a fixed room profile
    n=len(x); w=np.sqrt(np.hanning(N+1)[:-1]); nfr=(n+N)//hop+1; pad=np.concatenate([np.zeros(N),x,np.zeros(N*2)])
    if profile is None:
        idx=np.arange(0,nfr,2); rm=np.array([np.sqrt(np.mean(pad[j*hop:j*hop+N]**2)) for j in idx]); ok=rm>1e-6
        q=idx[ok][rm[ok]<=np.percentile(rm[ok],6)]
        P=0
        for j in q: P=P+np.abs(np.fft.rfft(pad[j*hop:j*hop+N]*w))**2
        profile=P/len(q)
    Pn=profile*over; S2=np.maximum(Pn*0.01,1e-20); fl=undb(floor_db)
    y=np.zeros(len(pad)); k3=np.array([.25,.5,.25])
    for j in range(nfr):
        X=np.fft.rfft(pad[j*hop:j*hop+N]*w); Px=np.abs(X)**2; gam=Px/np.maximum(Pn,1e-20)
        xi=beta*S2/np.maximum(Pn,1e-20)+(1-beta)*np.maximum(gam-1,0)
        G=xi/(1+xi); G=np.convolve(G,k3,'same'); G=np.maximum(G,fl)
        S2=(G*G)*Px
        y[j*hop:j*hop+N]+=np.fft.irfft(X*G,N)*w
    return y[N:N+n]*(hop/np.sum(w*w)*N/N),profile

def resample_ratio(x,ratio):
    # band-limited change of speed by resizing the spectrum. ratio<1 plays slower and lower. zero padding keeps the tail from wrapping
    x=np.asarray(x,dtype=np.float64); pad=int(0.05*SR)
    n=x.shape[0]+pad; m=int(round(n/ratio)); out=[]
    for c in range(x.shape[1]):
        X=np.fft.rfft(x[:,c],n); Y=np.zeros(m//2+1,dtype=complex); k=min(len(X),len(Y)); Y[:k]=X[:k]
        out.append(np.fft.irfft(Y,m)*(m/n))
    return np.stack(out,axis=1)

def k_momentary_peak(x,sr=SR,win_ms=100):
    # highest k-weighted rms over a short window, dB: how loud a short sound is, independent of its crest
    k=k_weight(x,sr); e=np.sum(k*k,axis=1) if k.ndim>1 else k*k
    w=max(1,min(len(e),int(sr*win_ms/1000))); c=np.concatenate([[0.0],np.cumsum(e)])
    return 10*np.log10(np.max((c[w:]-c[:-w])/w)+1e-20)

def true_peak_limit(x,ceiling_db=-1.0,look_ms=1.5,rel_ms=60,over=4,passes=3,sr=SR):
    # lookahead brickwall on the oversampled peak
    x=np.asarray(x,dtype=np.float64); ce=undb(ceiling_db); y=x
    for _ in range(passes):
        n=y.shape[0]; pk=np.zeros(n); B=1<<20; ov=2048
        for c in range(y.shape[1]):
            for s in range(0,n,B-2*ov):
                a=max(0,s); b=min(n,s+B); seg=y[a:b,c]
                if len(seg)<16: continue
                X=np.fft.rfft(seg); Y=np.zeros(len(seg)*over//2+1,dtype=complex); Y[:len(X)]=X
                u=np.abs(np.fft.irfft(Y,len(seg)*over))*over
                m=u[:(len(seg)*over)//over*over].reshape(-1,over).max(1)
                pk[a:b]=np.maximum(pk[a:b],m)
        if pk.max()<=ce: break
        want=np.minimum(1.0,ce/np.maximum(pk,1e-9))
        L=int(sr*look_ms/1000)
        # sliding minimum forward then hann smooth then one pole release
        k=np.minimum.reduce([np.roll(want,-i) for i in range(0,L+1,max(1,L//6))])
        rel=np.exp(-1/(sr*rel_ms/1000)); s=1.0; g=np.empty(n); kl=k.tolist()
        for i,v in enumerate(kl):
            s=v if v<s else rel*s+(1-rel)*v
            g[i]=s
        h=np.hanning(L|1); h/=h.sum(); g=np.convolve(g,h,'same'); g=np.minimum(g,1.0)
        y=y*g[:,None]*0.9995
    return y

def ramp(n):
    # equal-power fade-in of n samples
    return np.sin(np.linspace(0,np.pi/2,n,endpoint=False)+np.pi/(4*max(n,1)))

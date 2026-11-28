# for each full track on the shortlist: exact tempo and phase, key, and a bar by bar table of bands, tone against drums and how much sits in the voice's band. writes music_web\full_map.json and a picture for each
import sys,os,json,glob
sys.path.insert(0,r"<scratch>")
import numpy as np
from PIL import Image,ImageDraw
from audiolib import decode_any,db
sys.stdout.reconfigure(encoding='utf8')
D=r"<scratch>"
F=json.load(open(os.path.join(D,"full.json"),encoding='utf8'))
MAPF=os.path.join(D,"full_map.json")
done=json.load(open(MAPF,encoding='utf8')) if os.path.exists(MAPF) else {}
NAMES=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B']
KMA=np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]); KMI=np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17])
SR=24000
os.makedirs(os.path.join(D,"full_pics"),exist_ok=True)
from numpy.lib.stride_tricks import sliding_window_view as sw
for key,r in F.items():
    if key in done: continue
    x=decode_any(r['file'],sr=SR); st=x if x.ndim>1 else x[:,None]; m=st.mean(1).astype(np.float64); dur=len(m)/SR
    # onsets on a 5.3 ms grid
    W=1024; hop=128; w=np.hanning(W); n=(len(m)-W)//hop
    g=np.empty((n,W//2+1),dtype=np.float32)
    for k in range(0,n,4096):
        idx=np.arange(k,min(k+4096,n)); g[k:k+len(idx)]=np.abs(np.fft.rfft(np.stack([m[j*hop:j*hop+W] for j in idx])*w,axis=1))
    fps=SR/hop; f=np.fft.rfftfreq(W,1/SR)
    lg=np.log1p(g*30); on=np.concatenate([[0],np.maximum(lg[1:]-lg[:-1],0).sum(1)]); on=np.maximum(on-np.convolve(on,np.ones(int(fps))/int(fps),'same'),0)
    lo=np.concatenate([[0],np.maximum(lg[1:,f<160]-lg[:-1,f<160],0).sum(1)])
    best=[]
    sm=np.convolve(on,np.hanning(5)/2.5,'same')
    for bpm in np.arange(70,180.01,0.1):
        T=60/bpm*fps; ix=np.arange(0,int((len(on)-1)/T))*T; s=[]
        phs=np.linspace(0,T,32,endpoint=False)
        for ph in phs: s.append(sm[np.clip((ix+ph).astype(int),0,len(on)-1)].mean())
        best.append((max(s),bpm,float(phs[int(np.argmax(s))])/fps))
    best.sort(reverse=True); top=best[0]
    # fine pass around the best, phase in 1 ms steps
    bb=top
    for bpm in np.arange(top[1]-.15,top[1]+.15,0.01):
        T=60/bpm*fps; ix=np.arange(0,int((len(on)-1)/T))*T; phs=np.linspace(0,T,64,endpoint=False); s=[sm[np.clip((ix+ph).astype(int),0,len(on)-1)].mean() for ph in phs]
        if max(s)>bb[0]: bb=(max(s),float(bpm),float(phs[int(np.argmax(s))])/fps)
    bpm=bb[1]; beat=60/bpm; ph=bb[2]
    # half time is the usual reading for hip hop: a bar is four of whichever beat the snare backs up
    if bpm>=135: bpm_show=bpm/2
    else: bpm_show=bpm
    beat_s=60/bpm_show
    # long windows for tone and key
    W2=8192; hop2=2048; w2=np.hanning(W2); n2=(len(m)-W2)//hop2
    S=np.empty((n2,W2//2+1),dtype=np.float32)
    for k in range(0,n2,1024):
        idx=np.arange(k,min(k+1024,n2)); S[k:k+len(idx)]=np.abs(np.fft.rfft(np.stack([m[j*hop2:j*hop2+W2] for j in idx])*w2,axis=1))
    fq=np.fft.rfftfreq(W2,1/SR); fps2=SR/hop2
    # tone against drums, on a coarse picture
    C=S[:,fq<4000]; ht=np.median(sw(np.pad(C,((4,4),(0,0)),mode='edge'),9,axis=0),axis=-1); pf=np.median(sw(np.pad(C,((0,0),(8,8)),mode='edge'),17,axis=1),axis=-1)
    Hm=ht**2/(ht**2+pf**2+1e-9)
    Pw=C**2; PH=Pw*Hm
    fc=fq[fq<4000]; sel=(fc>=70)&(fc<1800); pc=(np.round(12*np.log2(fc[sel]/440.0)).astype(int)+9)%12
    ch=np.zeros(12); pm=PH.mean(0)[sel]
    for i in range(12): ch[i]=pm[pc==i].sum()
    ch/=ch.sum()
    ks=[(float(np.corrcoef(np.roll(KMA,i),ch)[0,1]),NAMES[i]) for i in range(12)]+[(float(np.corrcoef(np.roll(KMI,i),ch)[0,1]),NAMES[i]+"m") for i in range(12)]
    ks.sort(reverse=True)
    # 4 bar table
    bar=beat_s*4; nb=int((dur-ph)/bar); rows=[]
    for b in range(0,nb):
        t0=ph+b*bar; t1=t0+bar; a=int(t0*fps2); e=int(t1*fps2)
        if e<=a or e>=S.shape[0]: continue
        pw=(S[a:e]**2).mean(0); H_=PH[a:e].mean(0)
        band=lambda lo_,hi_: 10*np.log10(pw[(fq>=lo_)&(fq<hi_)].sum()+1e-9)
        tone=10*np.log10(H_[(fc>=400)&(fc<3500)].sum()+1e-9)
        rows.append(dict(t=round(t0,3),rms=round(float(db(np.sqrt(np.mean(m[int(t0*SR):int(t1*SR)]**2))+1e-9)),1),sub=round(float(band(30,110)),1),low=round(float(band(110,300)),1),mid=round(float(band(300,1000)),1),prs=round(float(band(1000,4000)),1),air=round(float(band(4000,12000)),1),tone=round(float(tone),1),on=round(float(on[int(t0*fps):int(t1*fps)].mean()),2),lon=round(float(lo[int(t0*fps):int(t1*fps)].mean()),2)))
    side=float(10*np.log10(np.mean((st[:,0]-st[:,-1])**2)/(np.mean((st[:,0]+st[:,-1])**2)+1e-12)+1e-9))
    done[key]=dict(album=r['album'],title=r['title'],dur=round(dur,3),bpm=round(float(bpm),2),half=round(float(bpm_show),2),beat=round(float(beat_s),5),phase=round(float(ph),4),key=[(k[1],round(k[0],2)) for k in ks[:3]],side=round(side,1),rows=rows,ch=[round(float(c),3) for c in ch],comb=round(float(bb[0]/(on.mean()+1e-9)),2))
    # picture
    H=240; Wd=1400; G=np.log1p(S[:,fq<9000].T); G=(G/np.percentile(G,99.5)).clip(0,1); yi=(np.linspace(0,1,H)**2.2*(G.shape[0]-1)).astype(int)[::-1]; xi=np.linspace(0,G.shape[1]-1,Wd).astype(int)
    im=Image.fromarray((G[yi][:,xi]*255).astype(np.uint8)).convert("RGB"); d=ImageDraw.Draw(im)
    for t in range(0,int(dur),10):
        X=int(t/dur*Wd); d.line([(X,0),(X,6)],fill=(255,150,60)); d.text((X+2,6),str(t),fill=(255,255,255))
    d.text((6,H-14),f"{r['album']} / {r['title']}  {bpm_show:.1f} bpm  {ks[0][1]}",fill=(255,230,120))
    im.save(os.path.join(D,"full_pics",f"{int(key):03d}.png"))
    json.dump(done,open(MAPF,"w",encoding='utf8'),ensure_ascii=False)
    print(key,r['album'],'/',r['title'],f"{dur:.0f}s {bpm:.2f}bpm ph{ph:.3f} key",ks[:2],flush=True)
print("mapped",len(done))

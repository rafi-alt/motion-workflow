# measure every wav in both libraries: length, level, shape, tone. writes sfx_catalog.json + sfx_catalog.txt
import sys,os,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from audiolib import *
sys.stdout.reconfigure(encoding='utf8')
ROOTS=[("BOT",r"D:\Editing\Assets\SFX\bitanica"),("FK",r"D:\Editing\Assets\SFX\Filmkid SFX Pack - Whoosh （Filmkid）")]
OUT=r"<scratch>"
rows=[]; bad=[]
for tag,root in ROOTS:
    for d,_,fs in os.walk(root):
        for n in sorted(fs):
            if not n.lower().endswith('.wav'): continue
            p=os.path.join(d,n)
            try:
                x,sr=read_wav(p)
            except Exception as e:
                bad.append((p,str(e))); continue
            m=x.mean(1) if x.shape[1]>1 else x[:,0]; L=len(m); dur=L/sr
            pk=float(np.max(np.abs(x))) if L else 0.0
            env,w=env_rms(m,sr,5) if L>=sr*0.005 else (np.array([0.0]),1)
            ep=float(env.max()) if len(env) else 0.0
            tpk=float(np.argmax(env)*w/sr)
            on=float(np.argmax(env>ep*undb(-30))*w/sr) if ep>0 else 0.0
            a=np.nonzero(env>ep*undb(-45))[0]; end=float((a[-1]+1)*w/sr) if len(a) else dur
            after=np.nonzero(env[np.argmax(env):]<ep*undb(-20))[0]; dec=float(after[0]*w/sr) if len(after) else dur-tpk
            nz=m[np.abs(m)>0]
            X=np.abs(np.fft.rfft(m*np.hanning(L)))**2 if L>16 else np.zeros(9); f=np.fft.rfftfreq(L,1/sr) if L>16 else np.zeros(9)
            tot=max(float(X.sum()),1e-20); cen=float((X*f).sum()/tot)
            band=lambda a,b: float(X[(f>=a)&(f<b)].sum()/tot)
            lo,mi,hm,hi=band(0,200),band(200,2000),band(2000,6000),band(6000,1e6)
            fl=float(np.exp(np.mean(np.log(X[(f>60)&(f<12000)]+1e-20)))/(np.mean(X[(f>60)&(f<12000)])+1e-20)) if L>2048 else 1.0
            pkf=float(f[(f>40)][np.argmax(X[(f>40)])]) if L>2048 else 0.0
            wid=0.0
            if x.shape[1]>1:
                s=(x[:,0]-x[:,1])/2; wid=float(np.sqrt(np.mean(s*s))/(np.sqrt(np.mean(m*m))+1e-9))
            rows.append(dict(lib=tag,path=p,rel=os.path.relpath(p,root),name=n,sr=sr,ch=x.shape[1],dur=round(dur,3),peak=round(float(db(pk)),1),
                 evpk=round(float(db(ep)),1),tpk=round(tpk,3),on=round(on,3),end=round(end,3),dec=round(dec,3),cen=round(cen),lo=round(lo,3),mi=round(mi,3),hm=round(hm,3),hi=round(hi,3),flat=round(fl,3),f0=round(pkf),wid=round(wid,2)))
json.dump(rows,open(os.path.join(OUT,"sfx_catalog.json"),"w",encoding="utf8"),ensure_ascii=False,indent=0)
with open(os.path.join(OUT,"sfx_catalog.txt"),"w",encoding="utf8") as o:
    last=None
    for r in rows:
        dn=os.path.dirname(r['rel'])
        if dn!=last: o.write("\n## "+r['lib']+" "+dn+"\n"); last=dn
        o.write(f"{r['name'][:-4][:44]:44} {r['sr']//1000:3}k{r['ch']} d{r['dur']:6.2f} on{r['on']:5.2f} tp{r['tpk']:5.2f} end{r['end']:5.2f} dec{r['dec']:5.2f} pk{r['peak']:6.1f} cen{r['cen']:6d} f0{r['f0']:6d} lo{r['lo']:.2f} mi{r['mi']:.2f} hm{r['hm']:.2f} hi{r['hi']:.2f} fl{r['flat']:.2f} w{r['wid']:.2f}\n")
print("measured",len(rows),"failed",len(bad))
for b in bad[:20]: print("BAD",b)
print(os.path.join(OUT,"sfx_catalog.txt"))

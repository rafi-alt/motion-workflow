# how far each effect stands out from voice + music at its own moment, and whether anything sits on top of a word too hard
import sys,os,csv,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
S=os.path.join(OUT,"stems")
dx=read_wav(os.path.join(S,"EP1_stem_DX_voice.wav"))[0].mean(1).astype(np.float64); mx=read_wav(os.path.join(S,"EP1_stem_MX_music.wav"))[0].mean(1).astype(np.float64); fx=read_wav(os.path.join(S,"EP1_stem_FX_sfx.wav"))[0].mean(1).astype(np.float64)
rows=list(csv.DictReader(open(os.path.join(WORK,"cue_sheet.csv"),encoding='utf-8-sig')))
fxb=split_bands(fx,[800,6000],width=.3)[1]; dxb=split_bands(dx,[800,6000],width=.3)[1]; mxb=split_bands(mx,[800,6000],width=.3)[1]
W=json.load(open(os.path.join(WORK,"dx_words.json"),encoding='utf8'))
def speaking(t): return any(w['s']-.03<=t<=w['e']+.03 for w in W)
out=[];
for r in rows:
    t=float(r['time_s']); a=int(t*SR); b=a+int(.06*SR)
    if a<0 or b>len(fx): continue
    Lf=db(np.sqrt(np.mean(fxb[a:b]**2))); Ld=db(np.sqrt(np.mean(dxb[a:b]**2))); Lm=db(np.sqrt(np.mean(mxb[a:b]**2))); bed=10*np.log10(10**(Ld/10)+10**(Lm/10))
    out.append((Lf-bed,t,r['moment'],Lf,Ld,Lm,speaking(t)))
v=np.array([o[0] for o in out]); print("effect vs voice+music in 0.8-6 kHz at the moment it plays: p10/p50/p90",np.round(np.percentile(v,[10,50,90]),1))
tags={}
for o in out: tags.setdefault(o[2],[]).append(o[0])
for k,vals in sorted(tags.items(),key=lambda a:np.median(a[1])):
    print(f"  {k:24s} n{len(vals):3d} median {np.median(vals):+6.1f}")
print("most buried:",[(round(o[0],1),o[1],o[2]) for o in sorted(out)[:10]])
print("most forward:",[(round(o[0],1),o[1],o[2]) for o in sorted(out)[-10:]])
print("max fx in mix over 50 ms:",round(float(db(np.max(rms_ctrl(fx,SR,50.0)[0]))),1)," voice:",round(float(db(np.max(rms_ctrl(dx,SR,50.0)[0]))),1))

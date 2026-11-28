# like for like: the mix the user heard against the new one. the same two measures on both, per cue sheet. usage: fx_compare.py
import sys,os,csv
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
def run(name,stems,sheet):
    dx=read_wav(os.path.join(stems,"EP1_stem_DX_voice.wav"))[0].mean(1).astype(np.float32); mx=read_wav(os.path.join(stems,"EP1_stem_MX_music.wav"))[0].mean(1).astype(np.float32); fx=read_wav(os.path.join(stems,"EP1_stem_FX_sfx.wav"))[0].mean(1).astype(np.float32)
    rows=list(csv.DictReader(open(sheet,encoding='utf-8-sig')))
    fxb=split_bands(fx,[800,6000],width=.3)[1]; dxb=split_bands(dx,[800,6000],width=.3)[1]; mxb=split_bands(mx,[800,6000],width=.3)[1]
    def lev(x,a,b): return 10*np.log10(np.mean(np.asarray(x[a:b],dtype=np.float64)**2)+1e-20)
    A=[];B=[];Ab=[]
    fr=int(.03*SR)
    for r in rows:
        t=float(r['time_s']); a=int(max(0,t-.02)*SR); b=a+int(.30*SR)
        if b>len(fx): continue
        # measure 1: strongest 30 ms in the first 300 ms of the cue
        e=[lev(fxb,j,j+fr) for j in range(a,b-fr,fr//2)]; k=int(np.argmax(e)); j=a+k*(fr//2)
        bed=10*np.log10(10**(lev(dxb,j,j+fr)/10)+10**(lev(mxb,j,j+fr)/10)); A.append(e[k]-bed); Ab.append(e[k])
        # measure 2: the first 60 ms of the cue
        n=int(.06*SR); bed=10*np.log10(10**(lev(dxb,a,a+n)/10)+10**(lev(mxb,a,a+n)/10)); B.append(lev(fxb,a,a+n)-bed)
    A=np.array(A);B=np.array(B)
    print(f"{name}: {len(A)} cues")
    print("  strongest 30 ms of the first 300 ms, effect over voice+music in 0.8-6 kHz: p10/p50/p90",np.round(np.percentile(A,[10,50,90]),1),"; share of cues that stand above the bed",round(float(np.mean(A>0)*100)),"%")
    print("  first 60 ms, same measure: p10/p50/p90",np.round(np.percentile(B,[10,50,90]),1),"; share above the bed",round(float(np.mean(B>0)*100)),"%")
    print("  effects stem LUFS",round(lufs(np.stack([fx,fx],axis=1),SR)[0],2)," (mono sum, for comparing only)")
run("mix the user heard",os.path.join(OUT,"stems"),os.path.join(OUT,"EP1_sfx_cue_sheet.csv"))
run("new mix",os.path.join(OUT,"stems_v2"),os.path.join(WORK,"cue_sheet2.csv"))
print("done")

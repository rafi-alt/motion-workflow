# what is left between the words in the finished voice: the very start, breaths and mouth noise against the level of speech, old chain and Adobe take
import sys,os,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
W=json.load(open(os.path.join(WORK,"dx_words.json"),encoding='utf8'))
print("first words:",[(w.get('w') or w.get('word'),w['s'],w['e']) for w in W[:4]])
new=read_wav(os.path.join(WORK,"DX.wav"))[0][:,0].astype(np.float64); old=read_wav(os.path.join(WORK,"DX_localchain.wav"))[0][:,0].astype(np.float64)
raw=read_wav(os.path.join(WORK,"dx_edit_raw.wav"))[0][:,0].astype(np.float64)
print("first 400 ms every 20 ms, rms dB   t: raw / old chain / Adobe")
for i in range(0,20):
    a=int(i*.02*SR); b=a+int(.02*SR)
    print(f"  {i*.02:.2f}: {db(np.sqrt(np.mean(raw[a:b]**2))+1e-12):6.1f} {db(np.sqrt(np.mean(old[a:b]**2))+1e-12):6.1f} {db(np.sqrt(np.mean(new[a:b]**2))+1e-12):6.1f}")
for nm,x in (("old chain",old),("Adobe",new)):
    e,_=rms_ctrl(x,SR,50.0,hop_ms=5.0); L=db(e)
    sp=[];gp=[]
    for w in W:
        i=int(w['s']*200); j=int(w['e']*200)
        if j>i: sp.append(L[i:j].max())
    ref=np.median(sp)
    for k in range(len(W)-1):
        a_=W[k]['e']+.06; b_=W[k+1]['s']-.03
        if b_-a_<.1: continue
        s=L[int(a_*200):int(b_*200)]
        if len(s): gp.append((float(s.max()-ref),a_,b_-a_))
    v=np.array([g[0] for g in gp])
    print(f"{nm}: speech peak-word median {ref:.1f}; {len(gp)} gaps, loudest thing in the gap vs speech: p50/p75/p90/p95/max",np.round(np.percentile(v,[50,75,90,95,100]),1))
    print("  loudest gaps:",[(round(g[0],1),round(g[1],2),round(g[2],2)) for g in sorted(gp,reverse=True)[:12]])

# how live is the room? decay after phrase ends in the raw edit, per band
import sys,os,json,time
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
print("clock",time.strftime("%H:%M:%S"))
x=read_wav(os.path.join(WORK,"dx_edit.wav"))[0][:,0].astype(np.float64)
W=json.load(open(os.path.join(WORK,"dx_words.json"),encoding='utf8'))
# phrase ends: a word followed by at least 350 ms of nothing
ends=[W[i]['e'] for i in range(len(W)-1) if W[i+1]['s']-W[i]['e']>0.35]
print("phrase ends",len(ends))
B=split_bands(x,[300,800,2000,5000],width=.4); names=["<300","300-800","800-2k","2k-5k",">5k"]
for nm_,b in zip(names+["full"],B+[x]):
    e,h=rms_ctrl(b,SR,10.0,hop_ms=5.0); L=db(e); curves=[]
    for t in ends:
        i=int(t*200); seg=L[i-20:i+60]
        if len(seg)<80: continue
        # align on the moment the envelope starts falling for good: last point within 3 dB of the local peak
        pk=np.argmax(seg[:30]);
        if seg[pk]<np.percentile(L[L>-80],40): continue
        s=seg[pk:pk+50]
        if len(s)==50: curves.append(s-s[0])
    if not curves: print(nm_,"no data"); continue
    c=np.median(np.array(curves),axis=0)
    print(f"{nm_:8s} n{len(curves):3d} decay dB at 25/50/75/100/150/200 ms after peak: "+" ".join(f"{c[int(ms/5)]:.1f}" for ms in (25,50,75,100,150,200)))

# the tick near the top of the voice: where is it and which stage makes it
import sys,os,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
new=read_wav(os.path.join(WORK,"DX.wav"))[0][:,0].astype(np.float64); old=read_wav(os.path.join(WORK,"DX_localchain.wav"))[0][:,0].astype(np.float64)
raw=read_wav(os.path.join(WORK,"dx_edit_raw.wav"))[0][:,0].astype(np.float64); ed=read_wav(os.path.join(WORK,"dx_edit.wav"))[0][:,0].astype(np.float64)
print("max abs every 4 ms, dB   t: raw edit / Adobe edit / old chain / Adobe chain")
for i in range(0,25):
    a=int(i*.004*SR); b=a+int(.004*SR)
    print(f"  {i*.004:.3f}: {db(np.abs(raw[a:b]).max()+1e-12):6.1f} {db(np.abs(ed[a:b]).max()+1e-12):6.1f} {db(np.abs(old[a:b]).max()+1e-12):6.1f} {db(np.abs(new[a:b]).max()+1e-12):6.1f}")
k=int(np.argmax(np.abs(new[:int(.1*SR)]))); print("Adobe chain peak in the first 100 ms at sample",k,"=",round(k/SR,4),"s")
print("samples around it:",np.round(new[k-6:k+7],4).tolist())
print("Adobe edit around it:",np.round(ed[k-6:k+7],4).tolist())
print("first clips:")
A=[]
for l in open(r"<scratch>",encoding='utf8'):
    r=l.rstrip('\n').split('\t'); A.append(dict(i=int(r[0]),tin=float(r[2]),tout=float(r[3]),st=float(r[4])))
A.sort(key=lambda c:c['tin'])
for c in A[:3]: print(" ",c)
# any other ticks like it: very short loud things with silence around them, in the whole voice
fr=int(.002*SR); pk=np.array([np.abs(new[j:j+fr]).max() for j in range(0,len(new)-fr,fr)]); Lp=db(pk+1e-12)
ev=[]
for i in range(30,len(Lp)-30):
    if Lp[i]>-45 and Lp[i]==Lp[i-3:i+4].max():
        before=np.median(Lp[i-30:i-5]); after=np.median(Lp[i+5:i+30])
        if Lp[i]-before>18 and Lp[i]-after>18: ev.append((round(i*.002,3),round(float(Lp[i]),1),round(float(before),1),round(float(after),1)))
print("isolated ticks in the voice (2 ms peak well over 50 ms either side):",len(ev)); print(ev[:40])
# free-standing little sounds: breaths and mouth noise, level against speech
e,_=rms_ctrl(new,SR,30.0,hop_ms=5.0); L=db(e); on=L>-60; i=0; runs=[]
while i<len(on):
    if on[i]:
        j=i
        while j<len(on) and on[j]: j+=1
        runs.append((i,j)); i=j
    else: i+=1
sp=np.percentile(L[L>-40],70)
sm=[]
for k,(a,b) in enumerate(runs):
    gap_b=a-runs[k-1][1] if k else 999; gap_a=runs[k+1][0]-b if k<len(runs)-1 else 999
    if b-a<=int(.7*200) and gap_b>=int(.06*200) and gap_a>=int(.06*200):
        sm.append((round(float(L[a:b].max()-sp),1),round(a/200,2),round((b-a)*5/1000,2)))
print("speech reference",round(float(sp),1),"; short free-standing sounds",len(sm)); v=np.array([s[0] for s in sm]); print("  level vs speech p50/p75/p90/max",np.round(np.percentile(v,[50,75,90,100]),1))
print("  loudest:",sorted(sm,reverse=True)[:30])

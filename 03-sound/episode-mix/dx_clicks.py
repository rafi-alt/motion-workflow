# mouth clicks and ticks in the finished voice: very short high-frequency bursts with nothing like them for 30 ms either side, so not glottal pulses and not plosives
import sys,os,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
x=read_wav(os.path.join(WORK,sys.argv[1] if len(sys.argv)>1 else "DX.wav"))[0][:,0].astype(np.float64)
W=json.load(open(os.path.join(WORK,"dx_words.json"),encoding='utf8'))
def word_at(t):
    for w in W:
        if w['s']-.05<=t<=w['e']+.05: return w.get('w') or w.get('word')
    return "-"
hp=split_bands(x,[3000],width=.3)[1]
fr=int(.001*SR); n=len(hp)//fr; pk=np.abs(hp[:n*fr]).reshape(n,fr).max(1); L=db(pk+1e-12)
ev=[]
i=40
while i<n-40:
    if L[i]>-40 and L[i]==L[i-4:i+5].max():
        b=L[i-34:i-5].max(); a=L[i+6:i+35].max()
        s=L[i]-max(a,b)
        if s>9:
            ev.append((round(float(s),1),round(i*.001,3),round(float(L[i]),1),round(float(b),1),round(float(a),1),word_at(i*.001))); i+=20; continue
    i+=1
ev.sort(key=lambda e:-e[2])
print("isolated ticks",len(ev))
for e in ev[:40]: print(f"  at {e[1]:8.3f} s  peak {e[2]:6.1f}  stands out {e[0]:5.1f}  before {e[3]:6.1f} after {e[4]:6.1f}  '{e[5]}'")
print("done")

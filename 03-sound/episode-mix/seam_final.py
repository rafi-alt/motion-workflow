# the one music join on the final print: level and click check right around it, and a picture
import sys,os
sys.path.insert(0,r"<scratch>")
import numpy as np
from PIL import Image,ImageDraw
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
mx=read_wav(os.path.join(WORK,"MX_edit.wav"))[0].astype(np.float64)
st=read_wav(os.path.join(OUT,"stems","EP1_stem_MX_music.wav"))[0].astype(np.float64)
T=248.799; a=int((T-.5)*SR); b=int((T+.5)*SR)
m=mx[a:b].mean(1); s=st[a:b].mean(1)
for nm,x in (("music edit",m),("music in the mix",s)):
    e=[db(np.sqrt(np.mean(x[i:i+int(.05*SR)]**2))+1e-12) for i in range(0,len(x)-int(.05*SR),int(.05*SR))]
    print(nm,"50 ms levels:",np.round(e,1).tolist())
# click test: high band sample jump around the join against the rest of the second
hp=split_bands(m,[6000],width=.3)[1]; fr=int(.001*SR); n=len(hp)//fr; pk=db(np.abs(hp[:n*fr]).reshape(n,fr).max(1)+1e-12); c=n//2
print("high band 1 ms peak: around the join",round(float(pk[c-40:c+40].max()),1),"; rest of the second p50/p99/max",np.round(np.percentile(np.concatenate([pk[:c-40],pk[c+40:]]),[50,99,100]),1))
print("largest high band peaks at ms from the join:",sorted([(round(float(pk[i]),1),i-c) for i in range(n)],reverse=True)[:6])
# same bars on the bar either side, spectrum continuity
def spec(x):
    N=len(x); X=np.abs(np.fft.rfft(x*np.hanning(N)))**2; f=np.fft.rfftfreq(N,1/SR); return np.array([10*np.log10(np.sum(X[(f>=l)&(f<h)])+1e-20) for l,h in ((60,250),(250,1000),(1000,4000),(4000,12000))])
A=spec(mx[int((T-.45)*SR):int((T-.05)*SR)].mean(1)); B=spec(mx[int((T+.05)*SR):int((T+.45)*SR)].mean(1)); print("spectrum after minus before, 60-250/250-1k/1-4k/4-12k:",np.round(B-A,1).tolist())
print("done")

# the hand-overs in the new mix, stem by stem in steps of 100 ms, plus a picture of the master. usage: mix2_view.py [tag]
import sys,os
sys.path.insert(0,r"<scratch>")
import numpy as np
from PIL import Image,ImageDraw
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
TAG=sys.argv[1] if len(sys.argv)>1 else "v2"
S=os.path.join(OUT,"stems_"+TAG)
dx=read_wav(os.path.join(S,"EP1_stem_DX_voice.wav"))[0].astype(np.float64); mx=read_wav(os.path.join(S,"EP1_stem_MX_music.wav"))[0].astype(np.float64); fx=read_wav(os.path.join(S,"EP1_stem_FX_sfx.wav"))[0].astype(np.float64)
ma=read_wav(os.path.join(OUT,f"EP1_soundtrack_{TAG}_MASTER_48k24.wav"))[0].astype(np.float64)
def lv(x,a,b): return db(np.sqrt(np.mean(x[a:b]**2))+1e-9)
for t0,t1 in ((-.0,1.0),(9.0,11.2),(53.9,56.0),(77.0,79.5),(101.5,102.6),(109.5,112.5),(154.5,157.6),(211.3,212.4),(229.7,230.7),(257.6,259.0)):
    print(f"--- {t0} to {t1}  (dB rms in 100 ms: voice music effects master)")
    for t in np.arange(t0,t1,.1):
        a=int(t*SR); b=a+int(.1*SR)
        print(f"  {t:7.2f}  {lv(dx,a,b):6.1f} {lv(mx,a,b):6.1f} {lv(fx,a,b):6.1f} {lv(ma,a,b):6.1f}")
# whole-length picture of the master with the moments marked
m=ma.mean(1); N=4096; hop=(len(m)-N)//1800; w=np.hanning(N); col=[]
for i in range(1800):
    col.append(np.abs(np.fft.rfft(m[i*hop:i*hop+N]*w))+1e-9)
G=20*np.log10(np.array(col).T); f=np.fft.rfftfreq(N,1/SR)
yi=np.unique(np.geomspace(4,len(f)-1,300).astype(int)); G=G[yi][::-1]; G=np.clip((G-G.max()+85)/85,0,1)
im=Image.fromarray((G*255).astype(np.uint8)).convert("RGB"); d=ImageDraw.Draw(im); dur=len(m)/SR
for t,n in ((10.501,"CH01"),(55.042,"CH02"),(101.87,"drums out"),(111.62,"sponsor"),(156.959,"CH03"),(211.8,"dip"),(230.1,"back")):
    X=int(t/dur*1800); d.line([(X,0),(X,im.size[1])],fill=(255,120,40)); d.text((X+3,3),n,fill=(255,230,120))
im=im.resize((1800,420)); im.save(os.path.join(WORK,"view_master_"+TAG+".png"))

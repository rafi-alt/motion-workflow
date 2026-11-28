# picture of the mix: stems over the whole timeline and zoomed at the moments that matter
import sys,os
sys.path.insert(0,r"<scratch>")
import numpy as np
from PIL import Image,ImageDraw
from mixlib import *
S=os.path.join(OUT,"stems")
dx=read_wav(os.path.join(S,"EP1_stem_DX_voice.wav"))[0].mean(1).astype(np.float64); mx=read_wav(os.path.join(S,"EP1_stem_MX_music.wav"))[0].mean(1).astype(np.float64); fx=read_wav(os.path.join(S,"EP1_stem_FX_sfx.wav"))[0].mean(1).astype(np.float64)
ma=read_wav(os.path.join(OUT,"EP1_soundtrack_MASTER_48k24.wav"))[0].mean(1).astype(np.float64)
COL={'dx':(235,235,235),'mx':(240,150,50),'fx':(70,190,255),'ma':(120,230,130)}
MARK=[(2.126,"NO TEAM"),(9.917,"CH01"),(54.458,"CH02"),(77.25,"Tue"),(100.528,"DECISION"),(110.167,"break"),(129.125,"calc"),(152.333,"end"),(156.375,"CH03"),(207.208,"paper"),(239.958,"regroup"),(250.75,"keep"),(258.125,"fade")]
def row(d,x0,y0,W_,H,t0,t1,sig,col,fl=-60,ceil=0):
    a=int(t0*SR); b=int(t1*SR); n=W_; step=(b-a)/n
    for i in range(n):
        s=sig[int(a+i*step):int(a+(i+1)*step)]
        if len(s)==0: continue
        v=db(np.sqrt(np.mean(s*s))+1e-9); v2=db(np.abs(s).max()+1e-9)
        h=int(np.clip((v-fl)/(ceil-fl),0,1)*H); hp=int(np.clip((v2-fl)/(ceil-fl),0,1)*H)
        d.line([(x0+i,y0+H),(x0+i,y0+H-hp)],fill=tuple(int(c*.45) for c in col)); d.line([(x0+i,y0+H),(x0+i,y0+H-h)],fill=col)
    for db_ in (-40,-20):
        y=y0+H-int((db_-fl)/(ceil-fl)*H); d.line([(x0,y),(x0+W_,y)],fill=(60,60,60))
def panel(path,t0,t1,W_=1800,H=110):
    im=Image.new("RGB",(W_+60,4*(H+10)+30),(16,16,18)); d=ImageDraw.Draw(im)
    for k,(n,s,c) in enumerate((("master",ma,'ma'),("voice",dx,'dx'),("music",mx,'mx'),("sfx",fx,'fx'))):
        row(d,50,20+k*(H+10),W_,H,t0,t1,s,COL[c]); d.text((4,20+k*(H+10)+H//2),n,fill=COL[c])
    for t,n in MARK:
        if t0<=t<=t1:
            x=50+int((t-t0)/(t1-t0)*W_); d.line([(x,14),(x,im.size[1])],fill=(200,70,70)); d.text((x+2,2),n,fill=(240,120,120))
    step=10 if t1-t0>60 else 1
    for t in np.arange(np.ceil(t0/step)*step,t1,step):
        x=50+int((t-t0)/(t1-t0)*W_); d.text((x,im.size[1]-12),str(int(t)),fill=(140,140,140))
    im.save(path)
panel(os.path.join(WORK,"view_all.png"),0,259.04)
panel(os.path.join(WORK,"view_open.png"),0,14)
panel(os.path.join(WORK,"view_break.png"),106,120)
panel(os.path.join(WORK,"view_end.png"),244,259.04)
print("ok")

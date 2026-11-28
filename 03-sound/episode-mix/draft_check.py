# usage: draft_check.py <mp4>   frame by frame: how many, evenly spaced, any black or frozen stretch; a contact sheet of the timeline's moments and a few full frames to look at
import sys,os
sys.path.insert(0,r"<scratch>")
import numpy as np
import av
from PIL import Image,ImageDraw
from mixlib import WORK
sys.stdout.reconfigure(encoding='utf8')
p=sys.argv[1]
MOM=[1.0,2.4,3.9,6.6,10.0,10.6,14.5,34,41.5,47.2,54.7,55.2,60.7,69,77.4,100.7,106.7,110.3,114.3,119.3,126,140,146.8,152.5,155.6,156.5,157.1,160.3,184.2,192,200.5,210.5,235.6,240.7,243.8,250.9,255,258.4,258.95,259.0]
FULL=[10.6,47.2,126,184.2]
c=av.open(p); s=c.streams.video[0]
print("video",s.codec_context.name,s.width,"x",s.height,"rate",s.average_rate,"frames in header",s.frames,"container",round(c.duration/1e6,3),"s")
print("audio",[(a.codec_context.name,a.rate,a.channels) for a in c.streams.audio])
n=0; prev=None; pts=[]; black=[]; still=[]; lum=[]; picks={}; i=0
want=sorted(MOM); fw=sorted(FULL); j=0
for fr in c.decode(s):
    t=float(fr.pts*s.time_base); pts.append(t)
    g=fr.reformat(width=96,height=54,format='gray').to_ndarray().astype(np.int16)
    m=float(g.mean()); lum.append(m)
    if m<3: black.append(t)
    if prev is not None and float(np.abs(g-prev).mean())<0.02: still.append(t)
    prev=g
    while i<len(want) and t>=want[i]-1e-3:
        picks[want[i]]=fr.to_image().resize((320,180)); i+=1
    while j<len(fw) and t>=fw[j]-1e-3:
        fr.to_image().save(os.path.join(WORK,f"draft_full_{fw[j]:.1f}.png")); j+=1
    n+=1
c.close()
pts=np.array(pts); d=np.diff(pts)
print("frames",n,"expected 6217; first",round(pts[0],4),"last",round(pts[-1],4),"; spacing min/median/max",round(float(d.min()),5),round(float(np.median(d)),5),round(float(d.max()),5),"; gaps over 1.5 frames",int(np.sum(d>1.5/24)))
def runs(v,gap=.08):
    if not v: return []
    o=[[v[0],v[0]]]
    for x in v[1:]:
        if x-o[-1][1]<=gap: o[-1][1]=x
        else: o.append([x,x])
    return [(round(a,2),round(b,2)) for a,b in o]
print("black stretches (mean luma under 3):",runs(black))
r=runs(still); print("frames identical to the one before:",len(still),"; stretches over 0.25 s:",[x for x in r if x[1]-x[0]>.25][:40])
W=8; R=(len(want)+W-1)//W; sh=Image.new("RGB",(W*322,R*200),(30,30,30)); dr=ImageDraw.Draw(sh)
for k,t in enumerate(want):
    x,y=(k%W)*322,(k//W)*200
    if t in picks: sh.paste(picks[t],(x,y+18))
    dr.text((x+3,y+3),f"{t}",fill=(255,230,120))
o=os.path.join(WORK,"draft_sheet.png"); sh.save(o); print("sheet",o,sh.size)
print("done")

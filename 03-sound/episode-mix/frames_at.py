# usage: frames_at.py <mp4> <tag> <t1> <t2> ...   saves the frames at those times as work\at_<tag>_<t>.png, and one sheet of them as work\at_<tag>.png. seeks, so it stays light on memory
import sys,os
sys.path.insert(0,r"<scratch>")
import av
from PIL import Image,ImageDraw
WORK=r"<scratch>"
sys.stdout.reconfigure(encoding='utf8')
p,tag=sys.argv[1],sys.argv[2]; T=[float(x) for x in sys.argv[3:]]
c=av.open(p); s=c.streams.video[0]
print(os.path.basename(p),s.width,"x",s.height,"rate",s.average_rate,"dur",round(c.duration/1e6,3))
print("audio start_time",[(a.start_time,str(a.time_base)) for a in c.streams.audio],"video start_time",s.start_time,str(s.time_base))
shots=[]
for t in T:
    c.seek(int(max(0,t-1.0)/s.time_base),stream=s,any_frame=False,backward=True)
    for fr in c.decode(s):
        if float(fr.pts*s.time_base)>=t-1e-3:
            im=fr.to_image(); im.save(os.path.join(WORK,f"at_{tag}_{t:.2f}.png")); shots.append((t,im.resize((480,270)))); break
c.close()
W=4; R=(len(shots)+W-1)//W; sh=Image.new("RGB",(W*482,R*290),(30,30,30)); d=ImageDraw.Draw(sh)
for k,(t,im) in enumerate(shots):
    x,y=(k%W)*482,(k//W)*290; sh.paste(im,(x,y+18)); d.text((x+3,y+3),f"{tag} {t}",fill=(255,230,120))
o=os.path.join(WORK,f"at_{tag}.png"); sh.save(o); print("sheet",o,sh.size)

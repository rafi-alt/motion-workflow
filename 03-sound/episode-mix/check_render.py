# usage: check_render.py <mp4> <comp time of its first frame> [frame times in the file...]   audio against the master (sync, level), frames out for a look
import sys,os
sys.path.insert(0,r"<scratch>")
import numpy as np
import av
from PIL import Image
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
p=sys.argv[1]; start=float(sys.argv[2]); times=[float(t) for t in sys.argv[3:]]
ma=read_wav(os.path.join(OUT,"EP1_soundtrack_v2_MASTER_48k24.wav"))[0].astype(np.float64)
x=decode_any(p,sr=48000,layout='stereo').astype(np.float64); print("audio decoded",x.shape,round(len(x)/SR,3),"s")
a0=int(start*SR)
L=len(x)/SR
WIN=[(0,L)] if L<20 else [(t,min(8.0,L-t)) for t in (5,60,120,180,240) if t+1<L]
for t,d in (WIN if L>=20 else [(0,L)]):
    i=int(t*SR); n=int(d*SR)
    u=x[i:i+n].mean(1); v=ma[a0+i:a0+i+n].mean(1)
    N=2*n; c=np.fft.irfft(np.fft.rfft(u,N)*np.conj(np.fft.rfft(v,N)),N); M=4800; c=np.concatenate([c[-M:],c[:M+1]])
    k=int(np.argmax(np.abs(c)))-M; r=float(c[k+M]/np.sqrt(np.sum(u*u)*np.sum(v*v)+1e-20))
    print(f"at {t+start:7.2f} s: lag {k:+5d} samples ({k/SR*1000:+.2f} ms)  r {r:+.4f}  level file {db(np.sqrt(np.mean(u*u))+1e-12):.2f} master {db(np.sqrt(np.mean(v*v))+1e-12):.2f}")
print("file LUFS",round(lufs(x,SR)[0],2),"peak",round(float(db(np.abs(x).max())),2))
if times:
    c=av.open(p); s=c.streams.video[0]; want=sorted(times); got=0
    for fr in c.decode(s):
        t=float(fr.pts*s.time_base)
        if got<len(want) and t>=want[got]-1e-3:
            o=os.path.join(WORK,f"frame_{os.path.splitext(os.path.basename(p))[0]}_{want[got]:.2f}.png"); fr.to_image().save(o); print("frame",o); got+=1
            if got==len(want): break
    c.close()
print("done")

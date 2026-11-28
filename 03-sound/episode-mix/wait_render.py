# usage: wait_render.py <mp4> <expected seconds> <timeout s>   waits until Media Encoder has finished the file: it opens, runs the expected length, and has stopped growing
import sys,os,time
import av
sys.stdout.reconfigure(encoding='utf8')
p,exp,to=sys.argv[1],float(sys.argv[2]),int(sys.argv[3])
t0=time.time(); last=-1; stable=0; said=0
while time.time()-t0<to:
    if os.path.exists(p):
        sz=os.path.getsize(p)
        stable=stable+1 if (sz==last and sz>0) else 0; last=sz
        if time.time()-said>300: print(f"{time.time()-t0:7.0f} s: {sz/1e6:.1f} MB",flush=True); said=time.time()
        if stable>=2:
            try:
                c=av.open(p); d=c.duration/1e6 if c.duration else 0; c.close()
                if abs(d-exp)<0.2: print(f"finished after {time.time()-t0:.0f} s: {sz/1e6:.1f} MB, {d:.3f} s",flush=True); sys.exit(0)
                print(f"opens but runs {d:.3f} s, expected {exp}",flush=True)
            except Exception as e:
                pass
    time.sleep(10)
print(f"gave up after {to} s; file {'exists' if os.path.exists(p) else 'missing'}, size {last}",flush=True); sys.exit(1)

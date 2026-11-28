# usage: stall_watch.py <file> <seconds>   ends as soon as the file has not grown for that long, so a stuck or finished render wakes me up
import sys,os,time
p,n=sys.argv[1],int(sys.argv[2]); last=-1; t=time.time(); t0=t
while True:
    s=os.path.getsize(p) if os.path.exists(p) else 0
    if s!=last: last=s; t=time.time()
    if time.time()-t>n: print(f"no growth for {n} s at {s/1e6:.1f} MB, {time.time()-t0:.0f} s after start",flush=True); sys.exit(0)
    time.sleep(15)

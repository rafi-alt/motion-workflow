# after a hand-off to Media Encoder: waits for its own copy of After Effects (started with -m), then asks the open After Effects (by pid) to close, as its close box would, and watches the output start. usage: handoff.py <ui pid> <out file> <timeout s>
import subprocess,sys,time,os
sys.stdout.reconfigure(encoding='utf8')
ui,out,to=int(sys.argv[1]),sys.argv[2],int(sys.argv[3])
PS=["powershell","-NoProfile","-Command","Get-CimInstance Win32_Process -Filter \"Name='AfterFX.exe'\" | ForEach-Object { '{0}|{1}' -f $_.ProcessId,$_.CommandLine }"]
def ae():
    o=subprocess.run(PS,capture_output=True,text=True,errors="replace").stdout; r={}
    for l in o.splitlines():
        if '|' in l: p,c=l.split('|',1); r[int(p)]=c.strip()
    return r
t0=time.time(); sent=None; last=None; m_seen=None
while time.time()-t0<to:
    a=ae(); m=[p for p,c in a.items() if c.endswith('-m')]
    size=os.path.getsize(out) if os.path.exists(out) else -1
    st=(ui in a,tuple(m),size>0)
    if st!=last: print(round(time.time()-t0),"s: open After Effects","running" if ui in a else "closed","| render copy",m or "none","| output","%.1f MB"%(size/1e6) if size>=0 else "none",flush=True); last=st
    if m and m_seen is None: m_seen=time.time()
    if m and ui in a and sent is None and time.time()-m_seen>=5:
        r=subprocess.run(["taskkill","/PID",str(ui)],capture_output=True,text=True,errors="replace"); sent=time.time()
        print(round(time.time()-t0),"s: asked After Effects to close:",(r.stdout+r.stderr).strip(),flush=True)
    if ui not in a and m and size>0: print(round(time.time()-t0),"s: hand-off done, output %.1f MB"%(size/1e6)); break
    if sent and ui in a and time.time()-sent>45: print("After Effects still open 45 s after the close request (a dialog?)"); break
    if ui not in a and not m and time.time()-t0>120 and size<=0: print("After Effects closed and Media Encoder has not started rendering: hand-off lost"); break
    time.sleep(3)
else: print("timeout after",to,"s")

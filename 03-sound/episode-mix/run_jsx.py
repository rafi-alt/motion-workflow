# usage: run_jsx.py <script abs path, no spaces> <log abs path> [timeout s]   runs it in the open AE and waits for "done" or "FATAL" in the log
import sys,os,time,subprocess
AE=r"D:\adobe apps\Adobe After Effects 2026\Support Files\AfterFX.exe"
script,log=sys.argv[1],sys.argv[2]; to=int(sys.argv[3]) if len(sys.argv)>3 else 300
sys.stdout.reconfigure(encoding='utf8')
if os.path.exists(log): os.remove(log)
subprocess.Popen([AE,"-r",script]); t0=time.time(); txt=""
while time.time()-t0<to:
    if os.path.exists(log):
        txt=open(log,encoding="utf8",errors="replace").read()
        if "FATAL" in txt or txt.rstrip().endswith("done"): break
    time.sleep(1)
print(txt if txt else "no log after %d s"%(time.time()-t0))

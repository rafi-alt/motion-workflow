# only watches: waits for the user's Blender render (pid given) to end, then a couple of minutes to see that no new render takes its place, and prints how its log ended. touches nothing. usage: wait_blender.py <pid> <log>
import subprocess,sys,time,os
sys.stdout.reconfigure(encoding='utf8')
pid,log=sys.argv[1],sys.argv[2]
def blenders():
    o=subprocess.run(["powershell","-NoProfile","-Command","Get-CimInstance Win32_Process -Filter \"name='blender.exe'\" | ForEach-Object { \"$($_.ProcessId) $($_.CommandLine)\" }"],capture_output=True,text=True).stdout
    return [l.strip() for l in o.splitlines() if l.strip()]
t0=time.time()
while True:
    b=blenders()
    if not any(l.split()[0]==pid for l in b): break
    time.sleep(30)
print(f"blender {pid} ended after {time.time()-t0:.0f} s of waiting at {time.strftime('%H:%M:%S')}",flush=True)
time.sleep(120)
print("blender processes two minutes later:",blenders(),flush=True)
try:
    with open(log,encoding='utf8',errors='replace') as f: L=f.readlines()
    print("log tail:"); print("".join(l[:160].rstrip()+"\n" for l in L[-6:]))
except Exception as e: print("log unreadable",e)
print("done")

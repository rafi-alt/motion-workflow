# read-only: which top-level windows After Effects and Media Encoder have open right now, and whether they answer
import ctypes,sys,subprocess,time
from ctypes import wintypes
sys.stdout.reconfigure(encoding='utf8')
u=ctypes.windll.user32
names=("AfterFX.exe","Adobe Media Encoder.exe","AEFXServer.exe","dynamiclinkmanager.exe")
pids={}
o=subprocess.run(["tasklist","/FO","CSV","/NH"],capture_output=True,text=True,errors="replace").stdout
for l in o.splitlines():
    p=[x.strip('"') for x in l.split('","')]
    if len(p)>4 and p[0] in names: pids[int(p[1])]=p[0]+" mem "+p[4]
print(time.strftime("%H:%M:%S"),pids)
res=[]
EP=ctypes.WINFUNCTYPE(ctypes.c_bool,wintypes.HWND,wintypes.LPARAM)
def cb(h,l):
    pid=wintypes.DWORD(); u.GetWindowThreadProcessId(h,ctypes.byref(pid))
    if pid.value in pids and u.IsWindowVisible(h):
        n=u.GetWindowTextLengthW(h); b=ctypes.create_unicode_buffer(n+1); u.GetWindowTextW(h,b,n+1)
        c=ctypes.create_unicode_buffer(128); u.GetClassNameW(h,c,128)
        r=wintypes.RECT(); u.GetWindowRect(h,ctypes.byref(r))
        hung=u.IsHungAppWindow(h); en=u.IsWindowEnabled(h)
        res.append((pid.value,b.value,c.value,(r.left,r.top,r.right-r.left,r.bottom-r.top),"hung" if hung else "ok","enabled" if en else "disabled"))
    return True
u.EnumWindows(EP(cb),0)
for r in res: print(r)

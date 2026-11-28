# waits until the After Effects window shows the project, or a dialog appears. usage: wait_ae_open.py <timeout s>
import ctypes,sys,subprocess,time
from ctypes import wintypes
sys.stdout.reconfigure(encoding='utf8')
to=int(sys.argv[1]); u=ctypes.windll.user32
EP=ctypes.WINFUNCTYPE(ctypes.c_bool,wintypes.HWND,wintypes.LPARAM)
def tops():
    o=subprocess.run(["tasklist","/FI","IMAGENAME eq AfterFX.exe","/FO","CSV","/NH"],capture_output=True,text=True,errors="replace").stdout
    if 'AfterFX' not in o: return None,[]
    pid=int(o.split('","')[1]); out=[]
    def cb(h,l):
        p=wintypes.DWORD(); u.GetWindowThreadProcessId(h,ctypes.byref(p))
        if p.value==pid and u.IsWindowVisible(h):
            c=ctypes.create_unicode_buffer(128); u.GetClassNameW(h,c,128)
            t=ctypes.create_unicode_buffer(256); u.GetWindowTextW(h,t,256)
            out.append((c.value,t.value,bool(u.IsWindowEnabled(h))))
        return True
    u.EnumWindows(EP(cb),0)
    return pid,out
t0=time.time(); last=None
while time.time()-t0<to:
    pid,w=tops()
    if w!=last: print(round(time.time()-t0),pid,w,flush=True); last=w
    if any(c=="#32770" for c,_,_ in w) and time.time()-t0>90: print("dialog still open after 90 s"); break
    if any("EP1_First-Minute" in t for c,t,en in w) and not any(c=="#32770" for c,_,_ in w): print("project open"); break
    time.sleep(2)
print("done")

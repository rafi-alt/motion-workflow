# closes the one warning my own send script raised in After Effects, by sending Enter to that dialog alone (nothing goes to the window in front). then waits for the script's log. usage: ae_ok.py <log> <timeout s>
import ctypes,sys,subprocess,os,time
from ctypes import wintypes
sys.stdout.reconfigure(encoding='utf8')
log,to=sys.argv[1],int(sys.argv[2])
u=ctypes.windll.user32
o=subprocess.run(["tasklist","/FI","IMAGENAME eq AfterFX.exe","/FO","CSV","/NH"],capture_output=True,text=True,errors="replace").stdout
pid=int(o.split('","')[1])
EP=ctypes.WINFUNCTYPE(ctypes.c_bool,wintypes.HWND,wintypes.LPARAM)
def dialogs():
    tops=[]
    def cb(h,l):
        p=wintypes.DWORD(); u.GetWindowThreadProcessId(h,ctypes.byref(p))
        if p.value==pid and u.IsWindowVisible(h):
            c=ctypes.create_unicode_buffer(128); u.GetClassNameW(h,c,128)
            if c.value=="#32770": tops.append(h)
        return True
    u.EnumWindows(EP(cb),0)
    return tops
def text(h):
    out=[]
    def ch(k,l):
        ln=ctypes.c_size_t(0); u.SendMessageTimeoutW(k,0xE,0,0,2,500,ctypes.byref(ln))
        b=ctypes.create_unicode_buffer(ln.value+2); r=ctypes.c_size_t(0); u.SendMessageTimeoutW(k,0xD,ln.value+1,b,2,500,ctypes.byref(r))
        if b.value: out.append(b.value)
        return True
    u.EnumChildWindows(h,EP(ch),0)
    return " ".join(out)
d=dialogs(); print("dialogs",len(d),flush=True)
for h in d:
    t=text(h); print("text:",t[:200],flush=True)
    if "timeSpanDuration" not in t: print("not my warning, left alone"); sys.exit(1)
    VK=0x0D
    u.PostMessageW(h,0x100,VK,0x001C0001); u.PostMessageW(h,0x102,VK,0x001C0001); u.PostMessageW(h,0x101,VK,0xC01C0001)
time.sleep(4)
print("dialogs after Enter",len(dialogs()),flush=True)
t0=time.time(); txt=""
while time.time()-t0<to:
    if os.path.exists(log):
        try: txt=open(log,encoding="utf8",errors="replace").read()
        except Exception: txt=""
        if "FATAL" in txt or txt.rstrip().endswith("done"): break
    d=dialogs()
    if d and time.time()-t0>6:
        print("another dialog:",text(d[0])[:300],flush=True); break
    time.sleep(1)
print(txt if txt else "log still empty after %d s"%(time.time()-t0),flush=True)

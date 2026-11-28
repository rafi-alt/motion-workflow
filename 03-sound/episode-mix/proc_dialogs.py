# reads the visible top windows of one program (by exe name) and the text inside its dialogs. touches nothing. usage: proc_dialogs.py <exe name>
import ctypes,sys,subprocess
from ctypes import wintypes
sys.stdout.reconfigure(encoding='utf8')
exe=sys.argv[1]; u=ctypes.windll.user32
o=subprocess.run(["tasklist","/FI",f"IMAGENAME eq {exe}","/FO","CSV","/NH"],capture_output=True,text=True,errors="replace").stdout
pids=[int(l.split('","')[1]) for l in o.splitlines() if exe.lower() in l.lower()]
print(exe,"pids",pids)
EP=ctypes.WINFUNCTYPE(ctypes.c_bool,wintypes.HWND,wintypes.LPARAM)
def text(h):
    out=[]
    def ch(k,l):
        ln=ctypes.c_size_t(0); u.SendMessageTimeoutW(k,0xE,0,0,2,500,ctypes.byref(ln))
        b=ctypes.create_unicode_buffer(ln.value+2); r=ctypes.c_size_t(0); u.SendMessageTimeoutW(k,0xD,ln.value+1,b,2,500,ctypes.byref(r))
        if b.value.strip(): out.append(b.value.strip())
        return True
    u.EnumChildWindows(h,EP(ch),0)
    return " | ".join(out)
def cb(h,l):
    p=wintypes.DWORD(); u.GetWindowThreadProcessId(h,ctypes.byref(p))
    if p.value in pids and u.IsWindowVisible(h):
        c=ctypes.create_unicode_buffer(128); u.GetClassNameW(h,c,128); t=ctypes.create_unicode_buffer(256); u.GetWindowTextW(h,t,256)
        r=wintypes.RECT(); u.GetWindowRect(h,ctypes.byref(r))
        print(p.value,repr(c.value),repr(t.value),(r.left,r.top,r.right-r.left,r.bottom-r.top),"text:",text(h)[:300] if c.value=="#32770" else "")
    return True
u.EnumWindows(EP(cb),0)

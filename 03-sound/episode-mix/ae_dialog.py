# read-only: the text and buttons of any dialog After Effects has open, plus a picture of it
import ctypes,sys,subprocess,os
from ctypes import wintypes
sys.stdout.reconfigure(encoding='utf8')
u=ctypes.windll.user32; g=ctypes.windll.gdi32
o=subprocess.run(["tasklist","/FI","IMAGENAME eq AfterFX.exe","/FO","CSV","/NH"],capture_output=True,text=True,errors="replace").stdout
pid=int(o.split('","')[1])
EP=ctypes.WINFUNCTYPE(ctypes.c_bool,wintypes.HWND,wintypes.LPARAM)
tops=[]
def cb(h,l):
    p=wintypes.DWORD(); u.GetWindowThreadProcessId(h,ctypes.byref(p))
    if p.value==pid and u.IsWindowVisible(h):
        c=ctypes.create_unicode_buffer(128); u.GetClassNameW(h,c,128)
        if c.value=="#32770": tops.append(h)
    return True
u.EnumWindows(EP(cb),0)
print("dialogs",len(tops))
WM_GETTEXT=0xD; WM_GETTEXTLENGTH=0xE
for h in tops:
    def ch(k,l):
        c=ctypes.create_unicode_buffer(128); u.GetClassNameW(k,c,128)
        n=u.SendMessageTimeoutW if False else None
        ln=ctypes.c_size_t(0)
        u.SendMessageTimeoutW(k,WM_GETTEXTLENGTH,0,0,2,500,ctypes.byref(ln))
        b=ctypes.create_unicode_buffer(ln.value+2)
        res=ctypes.c_size_t(0)
        u.SendMessageTimeoutW(k,WM_GETTEXT,ln.value+1,b,2,500,ctypes.byref(res))
        print("  child",c.value,repr(b.value[:400]),"visible" if u.IsWindowVisible(k) else "hidden")
        return True
    u.EnumChildWindows(h,EP(ch),0)
    # picture of the dialog
    r=wintypes.RECT(); u.GetWindowRect(h,ctypes.byref(r)); W,H=r.right-r.left,r.bottom-r.top
    dc=u.GetWindowDC(h); mdc=g.CreateCompatibleDC(dc); bm=g.CreateCompatibleBitmap(dc,W,H); g.SelectObject(mdc,bm)
    u.PrintWindow(h,mdc,2)
    class BI(ctypes.Structure):
        _fields_=[("s",ctypes.c_uint32),("w",ctypes.c_int32),("h",ctypes.c_int32),("p",ctypes.c_uint16),("b",ctypes.c_uint16),("c",ctypes.c_uint32),("si",ctypes.c_uint32),("x",ctypes.c_int32),("y",ctypes.c_int32),("u",ctypes.c_uint32),("i",ctypes.c_uint32)]
    bi=BI(ctypes.sizeof(BI),W,-H,1,32,0,0,0,0,0,0); buf=ctypes.create_string_buffer(W*H*4)
    g.GetDIBits(mdc,bm,0,H,buf,ctypes.byref(bi),0)
    from PIL import Image
    im=Image.frombuffer("RGBA",(W,H),buf,"raw","BGRA",0,1).convert("RGB"); out=r"<scratch>"; im.save(out); print("picture",out,W,H)
    g.DeleteObject(bm); g.DeleteDC(mdc); u.ReleaseDC(h,dc)

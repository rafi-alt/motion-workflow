# read-only picture of one program's main window (PrintWindow, nothing is clicked or focused). usage: win_shot.py <exe name> <out png>
import ctypes,sys,subprocess
from ctypes import wintypes
from PIL import Image
sys.stdout.reconfigure(encoding='utf8')
exe,out=sys.argv[1],sys.argv[2]; u=ctypes.windll.user32; g=ctypes.windll.gdi32
o=subprocess.run(["tasklist","/FI",f"IMAGENAME eq {exe}","/FO","CSV","/NH"],capture_output=True,text=True,errors="replace").stdout
pids=[int(l.split('","')[1]) for l in o.splitlines() if exe.lower() in l.lower()]
EP=ctypes.WINFUNCTYPE(ctypes.c_bool,wintypes.HWND,wintypes.LPARAM); best=[]
def cb(h,l):
    p=wintypes.DWORD(); u.GetWindowThreadProcessId(h,ctypes.byref(p))
    if p.value in pids and u.IsWindowVisible(h):
        r=wintypes.RECT(); u.GetWindowRect(h,ctypes.byref(r)); best.append(((r.right-r.left)*(r.bottom-r.top),h,r))
    return True
u.EnumWindows(EP(cb),0)
if not best: print("no window"); sys.exit(1)
_,h,r=max(best); W,H=r.right-r.left,r.bottom-r.top
hdc=u.GetWindowDC(h); mdc=g.CreateCompatibleDC(hdc); bmp=g.CreateCompatibleBitmap(hdc,W,H); g.SelectObject(mdc,bmp)
u.PrintWindow(h,mdc,2)
class BIH(ctypes.Structure): _fields_=[("biSize",ctypes.c_uint32),("biWidth",ctypes.c_int32),("biHeight",ctypes.c_int32),("biPlanes",ctypes.c_uint16),("biBitCount",ctypes.c_uint16),("biCompression",ctypes.c_uint32),("biSizeImage",ctypes.c_uint32),("biXPelsPerMeter",ctypes.c_int32),("biYPelsPerMeter",ctypes.c_int32),("biClrUsed",ctypes.c_uint32),("biClrImportant",ctypes.c_uint32)]
bi=BIH(); bi.biSize=ctypes.sizeof(BIH); bi.biWidth=W; bi.biHeight=-H; bi.biPlanes=1; bi.biBitCount=32
buf=ctypes.create_string_buffer(W*H*4); g.GetDIBits(mdc,bmp,0,H,buf,ctypes.byref(bi),0)
im=Image.frombuffer("RGBA",(W,H),buf,"raw","BGRA",0,1).convert("RGB"); im.save(out); print(out,W,H)
g.DeleteObject(bmp); g.DeleteDC(mdc); u.ReleaseDC(h,hdc)

# Pins (or unpins) a window above others without activating it, so Chromium keeps painting it.
# usage: python -I pin_window.py <pid-or-title-substring> on|off
import ctypes, sys
from ctypes import wintypes as w
u = ctypes.windll.user32
target, mode = sys.argv[1], sys.argv[2]
found = []
@ctypes.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)
def cb(h, l):
    if not u.IsWindowVisible(h): return True
    n = u.GetWindowTextLengthW(h); b = ctypes.create_unicode_buffer(n + 1); u.GetWindowTextW(h, b, n + 1)
    pid = w.DWORD(); u.GetWindowThreadProcessId(h, ctypes.byref(pid))
    if (target.isdigit() and pid.value == int(target)) or (not target.isdigit() and target.lower() in b.value.lower()):
        found.append((h, b.value))
    return True
u.EnumWindows(cb, 0)
HWND_TOPMOST, HWND_NOTOPMOST = w.HWND(-1), w.HWND(-2)
SWP = 0x0001 | 0x0002 | 0x0010   # NOSIZE | NOMOVE | NOACTIVATE
for h, t in found:
    u.SetWindowPos(h, HWND_TOPMOST if mode == "on" else HWND_NOTOPMOST, 0, 0, 0, 0, SWP)
    r = w.RECT(); u.GetWindowRect(h, ctypes.byref(r))   # nudge 1px and back so Chromium repaints
    u.SetWindowPos(h, None, r.left + 1, r.top, 0, 0, 0x0001 | 0x0004 | 0x0010); u.SetWindowPos(h, None, r.left, r.top, 0, 0, 0x0001 | 0x0004 | 0x0010)
    print(mode, hex(h), t.encode("ascii", "replace").decode()[:40])
print(len(found), "window(s)")

"""Paths, config/state files and the local channel between hooks and the bridge."""
import glob
import json
import os
import re
import sys
import urllib.request

APP_DIR = os.path.dirname(os.path.abspath(__file__))


def home():
    """Where config, state and logs live (tests point this at a temp folder)."""
    return os.environ.get("TG_BRIDGE_HOME") or APP_DIR


def path(name):
    return os.path.join(home(), name)


def claude_dir():
    return os.environ.get("CLAUDE_CONFIG_DIR") or os.path.join(os.path.expanduser("~"), ".claude")


def python_exe():
    """python.exe next to whatever interpreter runs us (hooks need a console Python, not pythonw)."""
    exe = sys.executable
    folder, name = os.path.split(exe)
    if name.lower() == "pythonw.exe":
        candidate = os.path.join(folder, "python.exe")
        if os.path.exists(candidate):
            return candidate
    return exe


def read_json(p, default=None):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def write_json(p, data):
    tmp = p + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    os.replace(tmp, p)


def load_config():
    return read_json(path("config.json"))


def hook_command(event):
    return f'"{python_exe()}" "{os.path.join(APP_DIR, "hook.py")}" {event}'.replace("\\", "/")


APPROVE_TOOL = "mcp__tgbridge__approve"


def runs_dir():
    return path("runs")


def write_mcp_config(run_id):
    """MCP config for one Telegram task: the server behind --permission-prompt-tool, which asks
    Allow / Deny on Telegram when Claude's safety check wants a person to decide."""
    os.makedirs(runs_dir(), exist_ok=True)
    p = os.path.join(runs_dir(), f"{run_id}.mcp.json")
    write_json(p, {"mcpServers": {"tgbridge": {
        "type": "stdio", "command": python_exe(), "args": [os.path.join(APP_DIR, "approve_mcp.py")],
        "env": {"CLAUDE_TG_RUN": run_id, "TG_BRIDGE_HOME": home()}}}})
    return p


def post_local(cfg, route, payload, timeout):
    """POST JSON to the bridge on 127.0.0.1 (never through a proxy)."""
    req = urllib.request.Request(
        f"http://127.0.0.1:{cfg['port']}{route}", json.dumps(payload).encode("utf-8"),
        {"Content-Type": "application/json", "X-Bridge-Secret": cfg["secret"]})
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8") or "{}")


def is_linked(session_id):
    """Is this Claude Code chat linked to Telegram? Read from the saved state, so it works without the bridge."""
    chats = (read_json(path("state.json")) or {}).get("chats") or {}
    return bool(session_id) and any(c.get("source_session") == session_id for c in chats.values())


_CLAUDE_EXES = ("claude.exe", "node.exe", "bun.exe")


def claude_ancestor():
    """PID of the Claude Code process this hook runs under (Windows), or None if there isn't one."""
    if os.name != "nt":
        return None
    import ctypes
    from ctypes import wintypes

    class Entry(ctypes.Structure):
        _fields_ = [("dwSize", wintypes.DWORD), ("cntUsage", wintypes.DWORD), ("th32ProcessID", wintypes.DWORD),
                    ("th32DefaultHeapID", ctypes.c_void_p), ("th32ModuleID", wintypes.DWORD),
                    ("cntThreads", wintypes.DWORD), ("th32ParentProcessID", wintypes.DWORD),
                    ("pcPriClassBase", ctypes.c_long), ("dwFlags", wintypes.DWORD),
                    ("szExeFile", ctypes.c_wchar * 260)]

    k32 = ctypes.WinDLL("kernel32", use_last_error=True)
    k32.CreateToolhelp32Snapshot.restype = ctypes.c_void_p
    k32.Process32FirstW.argtypes = k32.Process32NextW.argtypes = [ctypes.c_void_p, ctypes.POINTER(Entry)]
    k32.CloseHandle.argtypes = [ctypes.c_void_p]
    snap = k32.CreateToolhelp32Snapshot(2, 0)  # TH32CS_SNAPPROCESS
    if not snap or snap == ctypes.c_void_p(-1).value:
        return None
    procs = {}
    entry = Entry()
    entry.dwSize = ctypes.sizeof(Entry)
    ok = k32.Process32FirstW(snap, ctypes.byref(entry))
    while ok:
        procs[entry.th32ProcessID] = (entry.th32ParentProcessID, entry.szExeFile.lower())
        ok = k32.Process32NextW(snap, ctypes.byref(entry))
    k32.CloseHandle(snap)
    pid = os.getpid()
    for _ in range(12):
        parent = procs.get(pid, (None, ""))[0]
        if not parent or parent not in procs:
            return None
        if procs[parent][1] in _CLAUDE_EXES:
            return parent
        pid = parent
    return None


def pid_alive(pid):
    if os.name != "nt":
        try:
            os.kill(pid, 0)
            return True
        except OSError:
            return False
    import ctypes
    from ctypes import wintypes
    k32 = ctypes.WinDLL("kernel32", use_last_error=True)
    k32.OpenProcess.restype = ctypes.c_void_p
    k32.GetExitCodeProcess.argtypes = [ctypes.c_void_p, ctypes.POINTER(wintypes.DWORD)]
    k32.CloseHandle.argtypes = [ctypes.c_void_p]
    handle = k32.OpenProcess(0x1000, False, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
    if not handle:
        return False
    code = wintypes.DWORD()
    ok = k32.GetExitCodeProcess(handle, ctypes.byref(code))
    k32.CloseHandle(handle)
    return bool(ok) and code.value == 259  # STILL_ACTIVE


_SESSION_VARS = re.compile(r"^(CLAUDECODE|CLAUDE_PID|CLAUDE_CODE_.*|CLAUDE_AGENT_SDK_.*|CLAUDE_PREVIEW_.*|"
                           r"MCP_CONNECTION_NONBLOCKING|MCP_SERVER_CONNECTION_BATCH_SIZE)$", re.I)


def persistent_env_names():
    """Names of environment variables saved in Windows (user + system), upper-cased."""
    names = set()
    try:
        import winreg
    except ImportError:
        return names
    keys = [(winreg.HKEY_CURRENT_USER, r"Environment"),
            (winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Control\Session Manager\Environment")]
    for root, sub in keys:
        try:
            with winreg.OpenKey(root, sub) as k:
                i = 0
                while True:
                    try:
                        names.add(winreg.EnumValue(k, i)[0].upper())
                    except OSError:
                        break
                    i += 1
        except OSError:
            continue
    return names


def child_env(environ, persistent):
    """Environment for a `claude` the bridge starts: without the variables a running Claude Code
    session passes to its children (session ID, host auth, nesting flags), so the bridge behaves
    the same whether Windows, setup.bat or a Claude chat started it. Variables saved in Windows stay."""
    return {k: v for k, v in environ.items() if not _SESSION_VARS.match(k) or k.upper() in persistent}


def _project_dir_name(cwd):
    return re.sub(r"[^A-Za-z0-9]", "-", cwd)


def session_cwd(session_id):
    """Folder to run `claude --resume <session_id>` from.

    Claude Code keeps a session's history under projects/<folder name>/. A chat that moved
    folders has its history moved too, so pick the folder matching where the history is
    stored now; otherwise the latest folder the history mentions.
    """
    if not session_id:
        return None
    found = glob.glob(os.path.join(claude_dir(), "projects", "*", f"{session_id}.jsonl"))
    for transcript in sorted(found, key=os.path.getmtime, reverse=True):
        stored_under = os.path.basename(os.path.dirname(transcript))
        latest = None
        try:
            with open(transcript, encoding="utf-8") as f:
                for line in f:
                    if '"cwd"' not in line:
                        continue
                    try:
                        cwd = json.loads(line).get("cwd")
                    except ValueError:
                        continue
                    if cwd:
                        if _project_dir_name(cwd) == stored_under:
                            return cwd
                        latest = cwd
        except OSError:
            continue
        if latest:
            return latest
    return None

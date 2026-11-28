"""What Claude Code offers: its "/" commands and skills, and the services it connects to.

Read from Claude Code itself, which is started and closed again without being sent a message, so it
costs no usage. Plus how often you've used each skill, from Claude Code's own record.
"""
import json
import os
import queue
import subprocess
import threading
import time
import uuid

import common

CREATE_NO_WINDOW = 0x08000000 if os.name == "nt" else 0


def probe(claude_cmd, cwd, env, services=False, timeout=30):
    """{"commands": [...], "servers": [{"name", "status"}]}, or None if Claude Code couldn't be asked.
    services: also ask which services it connects to, waiting while they're still connecting."""
    try:
        proc = subprocess.Popen(
            list(claude_cmd) + ["-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose"],
            cwd=cwd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=env,
            text=True, encoding="utf-8", errors="replace", creationflags=CREATE_NO_WINDOW)
    except OSError:
        return None
    lines = queue.Queue()

    def read():
        for line in proc.stdout:
            lines.put(line)
        lines.put(None)

    threading.Thread(target=read, daemon=True).start()
    deadline = time.time() + timeout

    def ask(subtype):
        rid = f"{subtype}-{uuid.uuid4().hex[:6]}"
        proc.stdin.write(json.dumps({"type": "control_request", "request_id": rid,
                                     "request": {"subtype": subtype}}) + "\n")
        proc.stdin.flush()
        while True:
            try:
                line = lines.get(timeout=max(0.1, deadline - time.time()))
            except queue.Empty:
                return None
            if line is None:
                return None
            try:
                d = json.loads(line)
            except ValueError:
                continue
            r = d.get("response") or {}
            if d.get("type") == "control_response" and r.get("request_id") == rid:
                return r.get("response") or {}

    try:
        init = ask("initialize")
        if init is None:
            return None
        found = {"commands": init.get("commands") or [], "servers": []}
        while services:
            status = ask("mcp_status")
            if status is None:
                break
            found["servers"] = [{"name": s.get("name") or "?", "status": s.get("status")}
                                for s in status.get("mcpServers") or []]
            if all(s["status"] != "pending" for s in found["servers"]) or time.time() > deadline - 2:
                break
            time.sleep(1)
        return found
    except (OSError, ValueError):
        return None
    finally:
        try:
            proc.stdin.close()
        except OSError:
            pass
        if os.name == "nt":  # its MCP servers too
            subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"], capture_output=True,
                           creationflags=CREATE_NO_WINDOW)
        else:
            proc.kill()
        proc.wait()


def skill_usage():
    """{skill name: times you've used it}, from Claude Code's own record; {} if there's none."""
    folder = os.environ.get("CLAUDE_CONFIG_DIR")
    data = common.read_json(os.path.join(folder, ".claude.json") if folder
                            else os.path.expanduser("~/.claude.json")) or {}
    usage = data.get("skillUsage") if isinstance(data, dict) else None
    return {name: (v.get("usageCount") or 0) for name, v in (usage or {}).items() if isinstance(v, dict)}

"""Stands in for `claude -p --input-format stream-json --output-format stream-json` in tests.

Each line on stdin is one user message and gets one turn: an init event, maybe a tool
event, then a result that echoes the message, how Claude was started and its own pid
(two replies with the same pid came from the same live process).

  "please run ..."  asks to run a Bash command through the permission prompt tool named
                    by --permission-prompt-tool, using the real MCP server in --mcp-config
  "picture ..."     writes picture.png in its folder and reports a Write step
  "sleep N ..."     reports a Read step, then waits N seconds (60 if no number)
  "choices ..."     ends the reply with [[Yes]] / [[No]] options
  "todo ..."        writes a two-step task list with TodoWrite
  "long ..."        adds a long second paragraph to the reply
"""
import json
import os
import queue
import re
import subprocess
import sys
import threading
import uuid


_out = threading.Lock()

# What it offers, as the real CLI reports it: commands to an "initialize" control request, services to
# "mcp_status", and tools and skills in the init event of each task.
COMMANDS = [
    {"name": "house-taste", "description": "Your design taste. Load before visual work. (user)", "argumentHint": ""},
    {"name": "design-review", "description": "Designer's eye QA. (gstack) (user)", "argumentHint": ""},
    {"name": "superpowers:brainstorming", "description": "(Superpowers) Use before creative work.",
     "argumentHint": "", "aliases": ["brainstorming"]},
    {"name": "compact", "description": "Free up context by summarizing the conversation so far",
     "argumentHint": "", "builtin": True},
]
SERVERS = [{"name": "claude.ai Google Drive", "status": "connected"},
           {"name": "plugin:adobe-for-creativity:Adobe", "status": "needs-auth"}]
TOOLS = ["Bash", "Read", "mcp__claude_ai_Google_Drive__search", "mcp__tgbridge__approve"]
SKILLS = ["house-taste", "design-review", "superpowers:brainstorming"]
ANSWERS = {"initialize": {"commands": COMMANDS}, "mcp_status": {"mcpServers": SERVERS}}


def emit(obj):
    with _out:
        sys.stdout.write(json.dumps(obj) + "\n")
        sys.stdout.flush()


def arg(args, name):
    return args[args.index(name) + 1] if name in args else None


def ask_permission(args, tool_input):
    """Call the permission prompt tool the way Claude Code does: as an MCP tool call."""
    server_name, tool = arg(args, "--permission-prompt-tool").split("__")[1:3]
    with open(arg(args, "--mcp-config"), encoding="utf-8") as f:
        server = json.load(f)["mcpServers"][server_name]
    proc = subprocess.Popen([server["command"], *server.get("args", [])], stdin=subprocess.PIPE,
                            stdout=subprocess.PIPE, text=True, encoding="utf-8",
                            env={**os.environ, **server.get("env", {})})

    def rpc(msg):
        proc.stdin.write(json.dumps(msg) + "\n")
        proc.stdin.flush()
        if "id" in msg:
            return json.loads(proc.stdout.readline())

    rpc({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18"}})
    rpc({"jsonrpc": "2.0", "method": "notifications/initialized"})
    out = rpc({"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": tool, "arguments": {
        "tool_name": "Bash", "input": tool_input, "tool_use_id": "toolu_1"}}})
    proc.stdin.close()
    proc.stdout.close()
    proc.wait()
    return json.loads(out["result"]["content"][0]["text"])["behavior"]


def main():
    args = sys.argv[1:]
    resume = arg(args, "--resume")
    fork = "--fork-session" in args
    sid = resume if (resume and not fork) else "sess-" + uuid.uuid4().hex[:8]
    style = "ADHD" in (arg(args, "--append-system-prompt") or "")
    # Messages queue up while a turn runs; an interrupt control request ends the turn at once,
    # as the real CLI does (result "error_during_execution", no text), and the next message runs.
    inbox, interrupt = queue.Queue(), threading.Event()

    def read_stdin():
        for raw in sys.stdin:
            if not raw.strip():
                continue
            msg = json.loads(raw)
            if msg.get("type") == "control_request":
                subtype = msg["request"].get("subtype")
                if subtype == "interrupt":
                    interrupt.set()
                emit({"type": "control_response", "response": {"subtype": "success", "request_id": msg.get("request_id"),
                                                               "response": ANSWERS.get(subtype, {})}})
                continue
            inbox.put(msg)
        inbox.put(None)

    threading.Thread(target=read_stdin, daemon=True).start()
    while True:
        msg = inbox.get()
        if msg is None:
            break
        interrupt.clear()
        content = msg["message"]["content"]
        prompt = content if isinstance(content, str) else " ".join(b.get("text", "") for b in content)
        emit({"type": "system", "subtype": "init", "session_id": sid, "tools": TOOLS, "skills": SKILLS,
              "mcp_servers": SERVERS})

        decision = None
        if "please run" in prompt:
            tool_input = {"command": "echo hi", "description": "Say hi"}
            emit({"type": "assistant", "message": {"content": [
                {"type": "tool_use", "name": "Bash", "input": tool_input}]}})
            decision = ask_permission(args, tool_input)

        if "picture" in prompt:
            picture = os.path.join(os.getcwd(), "picture.png")
            with open(picture, "wb") as f:
                f.write(b"fake png")
            emit({"type": "assistant", "message": {"content": [
                {"type": "tool_use", "id": "w1", "name": "Write", "input": {"file_path": picture}}]}})

        if "todo" in prompt:
            emit({"type": "assistant", "message": {"content": [{"type": "tool_use", "name": "TodoWrite", "input": {
                "todos": [{"content": "Read the brief", "status": "in_progress", "activeForm": "Reading"},
                          {"content": "Draft the page", "status": "pending", "activeForm": "Drafting"}]}}]}})

        if "long" in prompt:
            prompt += "\n\n" + "More detail. " * 80

        if "sleep" in prompt:
            emit({"type": "assistant", "message": {"content": [
                {"type": "tool_use", "name": "Read", "input": {"file_path": "C:\\x\\slow.txt"}}]}})
            n = re.search(r"sleep (\d+)", prompt)
            if interrupt.wait(int(n.group(1)) if n else 60):
                emit({"type": "user", "message": {"content": [{"type": "text", "text": "[Request interrupted by user]"}]}})
                emit({"type": "result", "subtype": "error_during_execution", "is_error": True, "session_id": sid,
                      "result": None})
                continue

        text = (f"echo: {prompt.strip()} | resume={resume} fork={fork} | decision={decision} | "
                f"mode={arg(args, '--permission-mode')} style={style} pid={os.getpid()}")
        if "choices" in prompt:
            text += "\n[[Yes]]\n[[No]]"
        emit({"type": "result", "subtype": "success", "is_error": False, "session_id": sid, "result": text})


if __name__ == "__main__":
    main()

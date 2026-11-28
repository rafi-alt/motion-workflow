"""MCP server behind --permission-prompt-tool for tasks started from Telegram.

Claude Code runs these tasks in auto mode, so its own safety check decides most actions.
When it wants a person to decide, it calls this server's `approve` tool. The bridge shows
Allow / Deny buttons on Telegram, and this answers Claude with what you tapped.
Anything that goes wrong counts as Deny.
"""
import json
import os
import sys
import threading

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import common  # noqa: E402
import core  # noqa: E402

TOOL = {
    "name": "approve",
    "description": "Ask the user on Telegram to allow or deny a tool call.",
    "inputSchema": {"type": "object", "properties": {
        "tool_name": {"type": "string"}, "input": {"type": "object"}, "tool_use_id": {"type": "string"}},
        "required": ["tool_name", "input"]},
}

_out = threading.Lock()


def send(obj):
    data = (json.dumps(obj) + "\n").encode("utf-8")
    with _out:
        sys.stdout.buffer.write(data)
        sys.stdout.buffer.flush()


def decide(args):
    tool, tool_input = args.get("tool_name") or "?", args.get("input") or {}
    try:
        resp = common.post_local(common.load_config(), "/approve", {
            "run_id": os.environ.get("CLAUDE_TG_RUN", ""), "tool_name": tool, "tool_input": tool_input},
            timeout=core.APPROVAL_TIMEOUT + 20)
    except Exception:
        resp = {"decision": "deny", "reason": "The Telegram bridge didn't answer, so this was denied."}
    if resp.get("decision") == "allow":
        return {"behavior": "allow", "updatedInput": tool_input}
    return {"behavior": "deny", "message": resp.get("reason") or "Denied on Telegram."}


def call_tool(mid, params):
    if params.get("name") != TOOL["name"]:
        result = {"content": [{"type": "text", "text": "Unknown tool."}], "isError": True}
    else:
        result = {"content": [{"type": "text", "text": json.dumps(decide(params.get("arguments") or {}))}]}
    send({"jsonrpc": "2.0", "id": mid, "result": result})


def main():
    for raw in sys.stdin.buffer:
        try:
            msg = json.loads(raw.decode("utf-8"))
        except ValueError:
            continue
        mid, method, params = msg.get("id"), msg.get("method"), msg.get("params") or {}
        if mid is None:
            continue  # notifications need no answer
        if method == "initialize":
            send({"jsonrpc": "2.0", "id": mid, "result": {
                "protocolVersion": params.get("protocolVersion") or "2025-06-18",
                "capabilities": {"tools": {}}, "serverInfo": {"name": "tgbridge", "version": "1.0"}}})
        elif method == "tools/list":
            send({"jsonrpc": "2.0", "id": mid, "result": {"tools": [TOOL]}})
        elif method == "tools/call":
            # Each request waits for a tap, so several can be open at once.
            threading.Thread(target=call_tool, args=(mid, params), daemon=True).start()
        else:
            send({"jsonrpc": "2.0", "id": mid, "result": {}})
    return 0


if __name__ == "__main__":
    sys.exit(main())

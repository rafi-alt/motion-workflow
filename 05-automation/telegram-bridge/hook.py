"""Claude Code hooks for the Telegram bridge (installed for all chats; they only act in linked ones).

  hook.py stop        Stop hook: sends a linked chat's reply to the bridge.
  hook.py listen      Stop hook, runs in the background (asyncRewake): waits for a message from
                      your phone and hands it to this chat. Exit code 2 is what wakes the chat.
  hook.py permission  PermissionRequest hook: also asks Allow / Deny on Telegram. The first
                      answer wins, in the app or on the phone.
  hook.py step        PostToolUse hooks for Send now / /now. After a step, `step` ends the turn and
  hook.py wake        `wake` (in the background) hands your message over as the next turn, the way
                      `listen` does. Claude only trusts a phone message that starts a turn, not one
                      slipped into a running turn. They run after every step in every chat, so
                      they first check for a flag file and stop there when it isn't there.

They never block or break a Claude Code chat: on any problem they exit quietly.
"""
import json
import os
import sys

APP_DIR = os.path.dirname(os.path.abspath(__file__))


def flagged(raw):
    """Did the bridge leave a Send now flag for this chat (<bridge home>/urgent/<session id>)?
    Cheap on purpose: nothing else is imported or started before this answers no."""
    try:
        sid = str(json.loads(raw.decode("utf-8") or "{}").get("session_id") or "")
    except ValueError:
        return False
    home = os.environ.get("TG_BRIDGE_HOME") or APP_DIR
    return (bool(sid) and all(c.isalnum() or c == "-" for c in sid) and not os.environ.get("CLAUDE_TG_RUN")
            and os.path.exists(os.path.join(home, "urgent", sid)))


RAW = None
if __name__ == "__main__" and sys.argv[1:2] in (["step"], ["wake"]):
    RAW = sys.stdin.buffer.read()
    if not flagged(RAW):
        sys.exit(0)

import time  # noqa: E402
import uuid  # noqa: E402

sys.path.insert(0, APP_DIR)

import common  # noqa: E402

LISTEN_FOR = 86000   # seconds; the hook's own timeout in settings is 86400
POLL_TIMEOUT = 40    # the bridge holds each poll about 25 seconds
RETRY_EVERY = 10     # while the bridge is not running


def stop(cfg, data):
    try:
        common.post_local(cfg, "/notify", {"session_id": data.get("session_id"), "cwd": data.get("cwd"),
                                           "message": data.get("last_assistant_message") or ""}, timeout=3)
    except Exception:
        pass  # bridge not running: nothing to do
    return 0


def listen(cfg, data):
    sid = data.get("session_id")
    payload = {"session_id": sid, "listener": uuid.uuid4().hex, "cwd": data.get("cwd"),
               "transcript_path": data.get("transcript_path")}
    app = common.claude_ancestor()  # the chat's own process: stop listening once it has closed
    deadline = time.time() + LISTEN_FOR
    while time.time() < deadline:
        if app and not common.pid_alive(app):
            return 0
        try:
            resp = common.post_local(cfg, "/listen", payload, timeout=POLL_TIMEOUT)
        except Exception:
            if not common.is_linked(sid):
                return 0
            time.sleep(RETRY_EVERY)
            continue
        action = resp.get("action")
        if action == "deliver":
            sys.stderr.buffer.write((resp.get("text") or "").encode("utf-8"))
            sys.stderr.buffer.flush()
            return 2
        if action != "wait":
            return 0
    return 0


def permission(cfg, data):
    payload = {"session_id": data.get("session_id"), "request_id": uuid.uuid4().hex,
               "tool_name": data.get("tool_name"), "tool_input": data.get("tool_input") or {}}
    while True:
        try:
            resp = common.post_local(cfg, "/permission", payload, timeout=POLL_TIMEOUT)
        except Exception:
            return 0  # bridge not running: the app asks as usual
        decision = resp.get("decision")
        if decision == "wait":
            continue
        if decision in ("allow", "deny"):
            out = {"behavior": decision}
            if decision == "deny":
                out["message"] = resp.get("message") or "Denied on Telegram."
            sys.stdout.write(json.dumps({"hookSpecificOutput": {"hookEventName": "PermissionRequest",
                                                                "decision": out}}))
        return 0


def step(cfg, data):
    """Right after a tool call: end the turn if a message you sent with Send now is waiting."""
    try:
        resp = common.post_local(cfg, "/urgent", {"session_id": data.get("session_id")}, timeout=5)
    except Exception:
        return 0
    if resp.get("stop"):
        sys.stdout.write(json.dumps({"continue": False, "stopReason": "📱 Stopped for your message from Telegram"}))
    return 0


HOOKS = {"stop": stop, "listen": listen, "wake": listen, "permission": permission, "step": step}


def main(raw=None):
    event = sys.argv[1] if len(sys.argv) > 1 else ""
    try:
        data = json.loads((raw if raw is not None else sys.stdin.buffer.read()).decode("utf-8") or "{}")
    except ValueError:
        return 0
    cfg = common.load_config()
    if event not in HOOKS or not cfg or os.environ.get("CLAUDE_TG_RUN"):
        return 0  # not set up, or a task the bridge started itself (it handles those directly)
    if event != "stop" and not common.is_linked(data.get("session_id")):
        return 0
    try:
        return HOOKS[event](cfg, data)
    except Exception:
        return 0


if __name__ == "__main__":
    sys.exit(main(RAW))

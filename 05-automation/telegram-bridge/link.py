"""Run by the /claudebot-start and /claudebot-end commands inside a Claude Code chat.

  link.py start <session-id> [name]
  link.py end <session-id>
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import common  # noqa: E402


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass
    action = sys.argv[1] if len(sys.argv) > 1 else ""
    session_id = sys.argv[2] if len(sys.argv) > 2 else ""
    name = " ".join(sys.argv[3:]).strip().strip('"').strip()
    cfg = common.load_config()
    if not cfg:
        print(f"✗ Telegram isn't set up yet. Run setup.bat in {common.APP_DIR} first.")
        return 0
    cwd = common.session_cwd(session_id) or os.getcwd()
    try:
        resp = common.post_local(cfg, "/link", {"action": action, "session_id": session_id, "cwd": cwd,
                                                "name": name}, timeout=20)
    except Exception:
        print(f"✗ The Telegram bridge isn't running. Start it with start.bat in {common.APP_DIR}, then try again.")
        return 0
    print(resp.get("text") or "✗ The Telegram bridge gave no answer. Details are in bridge.log.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

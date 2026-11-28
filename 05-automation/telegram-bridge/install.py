"""Set up, stop or remove the Telegram bridge. Run through setup.bat, stop.bat or uninstall.bat.

  install.py              set up: bot token, pairing, /claudebot-start + /claudebot-end, hooks, start with Windows
  install.py --stop       stop the running bridge
  install.py --uninstall  stop it and remove the hooks, the two commands and the startup shortcut
"""
import getpass
import os
import re
import secrets
import shutil
import socket
import subprocess
import sys
import time

import common
from telegram_api import Telegram, TelegramError

SHORTCUT_NAME = "Claude Telegram Bridge.lnk"
DETACHED = 0x00000008 | 0x00000200 | 0x08000000  # detached, new process group, no window


# ------------------------------------------------------------ pure helpers (tested)

_TOKEN = re.compile(r"\d{5,15}:[A-Za-z0-9_-]{30,}")


def extract_token(text):
    """Pull a bot token out of whatever was pasted (stray characters, quotes, BotFather's whole message)."""
    m = _TOKEN.search(text or "")
    return m.group(0) if m else None


def code_matches(text, code):
    return bool(text) and re.sub(r"\D", "", text) == code


def _is_ours(command):
    c = command.replace("\\", "/").lower()
    return "telegram" in c and "/hook.py" in c


REWAKE_MESSAGE = ("Message the user typed in Telegram on their phone (sent through the Telegram bridge "
                  "they set up in their Claude Code settings):")


def our_hooks(command_for):
    """The bridge's hooks: forward replies, listen for phone messages, ask approvals on Telegram too,
    and after each step hand over a message you sent with Send now."""
    return {
        "Stop": [{"hooks": [
            {"type": "command", "command": command_for("stop"), "timeout": 10},
            {"type": "command", "command": command_for("listen"), "timeout": 86400, "asyncRewake": True,
             "rewakeMessage": REWAKE_MESSAGE, "rewakeSummary": "📱 Message from Telegram"}]}],
        "PermissionRequest": [{"matcher": "*", "hooks": [
            {"type": "command", "command": command_for("permission"), "timeout": 3600}]}],
        "PostToolUse": [{"matcher": "*", "hooks": [  # Send now: end the turn, then hand the message over
            {"type": "command", "command": command_for("step"), "timeout": 10},
            {"type": "command", "command": command_for("wake"), "timeout": 86400, "asyncRewake": True,
             "rewakeMessage": REWAKE_MESSAGE, "rewakeSummary": "📱 Message from Telegram"}]}],
    }


def add_hooks(settings, command_for):
    settings = remove_hooks(settings)
    hooks = settings.setdefault("hooks", {})
    for event, entries in our_hooks(command_for).items():
        hooks.setdefault(event, []).extend(entries)
    return settings


def remove_hooks(settings):
    settings = dict(settings)
    hooks = dict(settings.get("hooks") or {})
    for event in list(hooks):
        kept = []
        for entry in hooks[event] or []:
            mine = [h for h in entry.get("hooks", []) if _is_ours(h.get("command", ""))]
            if not mine:
                kept.append(entry)
            elif len(mine) < len(entry["hooks"]):
                kept.append({**entry, "hooks": [h for h in entry["hooks"] if h not in mine]})
        if kept:
            hooks[event] = kept
        else:
            hooks.pop(event)
    if hooks:
        settings["hooks"] = hooks
    else:
        settings.pop("hooks", None)
    return settings


SKILLS = ("claudebot-start", "claudebot-end")
OLD_SKILLS = ("telegram",)  # earlier name of claudebot-start


def skill_texts(link_py):
    """The two Claude Code commands, as {name: SKILL.md text}."""
    link_py = link_py.replace("\\", "/")
    tail = "\nReply with the line above exactly as written: no other text and no tool calls.\n"
    start = f"""---
name: claudebot-start
description: Link this Claude Code chat to your Telegram bot, so its replies reach your phone and you can answer from Telegram. Add a name to label it, e.g. /claudebot-start Kite deck.
disable-model-invocation: true
argument-hint: "[name]"
allowed-tools: Bash(python:*)
---
!`python "{link_py}" start ${{CLAUDE_SESSION_ID}} "$ARGUMENTS"`
""" + tail
    end = f"""---
name: claudebot-end
description: Unlink this Claude Code chat from your Telegram bot, so its replies stop going to your phone.
disable-model-invocation: true
allowed-tools: Bash(python:*)
---
!`python "{link_py}" end ${{CLAUDE_SESSION_ID}}`
""" + tail
    return {"claudebot-start": start, "claudebot-end": end}


# ------------------------------------------------------------ steps

def say(text=""):
    print(text, flush=True)


def startup_dir():
    return os.environ.get("TG_BRIDGE_STARTUP_DIR") or os.path.join(
        os.environ.get("APPDATA", ""), "Microsoft", "Windows", "Start Menu", "Programs", "Startup")


def pythonw():
    exe = common.python_exe()
    candidate = os.path.join(os.path.dirname(exe), "pythonw.exe")
    return candidate if os.path.exists(candidate) else exe


def stop_bridge():
    pid_file = common.path("bridge.pid")
    try:
        with open(pid_file, encoding="utf-8") as f:
            pid = int(f.read().strip())
    except (OSError, ValueError):
        return False
    res = subprocess.run(["taskkill", "/PID", str(pid), "/T", "/F"], capture_output=True, text=True)
    try:
        os.remove(pid_file)
    except OSError:
        pass
    return res.returncode == 0


def start_bridge():
    subprocess.Popen([pythonw(), os.path.join(common.APP_DIR, "bridge.py")], cwd=common.APP_DIR,
                     creationflags=DETACHED, close_fds=True)


def ask_token(existing):
    while True:
        if existing.get("bot_token"):
            raw = getpass.getpass(f"Press Enter to keep @{existing.get('bot_username')}, "
                                  "or paste a new bot token (it stays hidden): ").strip()
            if not raw:
                return existing["bot_token"], existing.get("bot_username"), False
        else:
            raw = getpass.getpass("Paste the bot token from @BotFather (it stays hidden), then press Enter: ").strip()
        if not raw:
            say("Nothing was pasted. Right-click or press Ctrl+V to paste, then Enter.")
            continue
        token = extract_token(raw)
        if not token:
            say("✗ That doesn't look like a bot token (they look like 123456789:AAH…). Copy it again from @BotFather.")
            continue
        say(f"Got a token ending in …{token[-4:]}. Checking it with Telegram…")
        try:
            me = Telegram(token).call("getMe")
            say(f"✓ Token works: this is @{me['username']}.")
            return token, me["username"], True
        except TelegramError as e:
            say(f"✗ Telegram didn't accept that token ({e}). Copy it again from @BotFather and retry.")


def pair(token, username):
    tg = Telegram(token)
    try:
        tg.call("deleteWebhook")
    except TelegramError:
        pass
    pending = tg.call("getUpdates", timeout=0)
    offset = pending[-1]["update_id"] + 1 if pending else 0
    code = f"{secrets.randbelow(1_000_000):06d}"
    say()
    say(f"Now open Telegram, go to @{username} (t.me/{username}) and send this code:")
    say()
    say(f"    {code}")
    say()
    say("Typing it on your phone is fine. Don't press Ctrl+C here: in a terminal it cancels setup, it doesn't copy.")
    say("Waiting up to 5 minutes…")
    deadline = time.time() + 300
    next_note = time.time() + 60
    while time.time() < deadline:
        if time.time() >= next_note:
            say(f"  Still waiting, about {max(1, round((deadline - time.time()) / 60))} min left…")
            next_note += 60
        try:
            updates = tg.call("getUpdates", _http_timeout=40, offset=offset, timeout=25,
                              allowed_updates=["message"])
        except TelegramError as e:
            say(f"  (network hiccup: {e}; retrying)")
            time.sleep(3)
            continue
        for u in updates:
            offset = u["update_id"] + 1
            msg = u.get("message") or {}
            if (msg.get("chat") or {}).get("type") != "private":
                continue
            if not code_matches(msg.get("text"), code):
                say("  A message arrived, but it isn't the code. Still waiting…")
                continue
            tg.call("getUpdates", offset=offset, timeout=0)  # mark it read
            tg.send(msg["chat"]["id"], "✓ <b>Paired with your PC.</b> Only you can use this bot now.")
            who = msg["from"].get("username") or msg["from"].get("first_name") or msg["from"]["id"]
            say(f"✓ Paired with {who}.")
            return msg["from"]["id"], msg["chat"]["id"], offset
    raise SystemExit("✗ No code arrived within 5 minutes. Run setup.bat again when you're ready.")


def free_port(preferred):
    for port in [preferred] + list(range(47800, 47900)):
        if not port:
            continue
        with socket.socket() as s:
            try:
                s.bind(("127.0.0.1", port))
                return port
            except OSError:
                continue
    raise SystemExit("✗ No free local port between 47800 and 47900.")


def remove_skill(name):
    """Remove a skill folder, but only if it is one of ours (it calls link.py)."""
    folder = os.path.join(common.claude_dir(), "skills", name)
    try:
        with open(os.path.join(folder, "SKILL.md"), encoding="utf-8") as f:
            ours = "link.py" in f.read()
    except OSError:
        return False
    if ours:
        shutil.rmtree(folder, ignore_errors=True)
    return ours


def install_skills():
    for name in OLD_SKILLS:
        remove_skill(name)
    root = os.path.join(common.claude_dir(), "skills")
    for name, text in skill_texts(os.path.join(common.APP_DIR, "link.py")).items():
        os.makedirs(os.path.join(root, name), exist_ok=True)
        with open(os.path.join(root, name, "SKILL.md"), "w", encoding="utf-8") as f:
            f.write(text)
    return root


def edit_settings(change):
    p = os.path.join(common.claude_dir(), "settings.json")
    settings = common.read_json(p, default=None) if os.path.exists(p) else {}
    if settings is None:
        raise SystemExit(f"✗ {p} isn't valid JSON, so I left it alone. Fix it and run this again.")
    backup = p + ".before-telegram-bridge"
    if os.path.exists(p) and not os.path.exists(backup):
        shutil.copy2(p, backup)
    common.write_json(p, change(settings))
    return p


def make_shortcut():
    lnk = os.path.join(startup_dir(), SHORTCUT_NAME)
    env = dict(os.environ, LNK=lnk, TARGET=pythonw(), ARGS=f'"{os.path.join(common.APP_DIR, "bridge.py")}"',
               WORKDIR=common.APP_DIR)
    script = ("$s=(New-Object -ComObject WScript.Shell).CreateShortcut($env:LNK);"
              "$s.TargetPath=$env:TARGET;$s.Arguments=$env:ARGS;$s.WorkingDirectory=$env:WORKDIR;"
              "$s.Description='Telegram bridge for Claude Code';$s.Save()")
    res = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", script],
                         env=env, capture_output=True, text=True)
    if res.returncode != 0:
        raise SystemExit(f"✗ Couldn't create the startup shortcut: {res.stderr.strip()}")
    return lnk


def setup():
    say("Claude Code ↔ Telegram bridge setup")
    say("=" * 36)
    claude = shutil.which("claude")
    if not claude:
        raise SystemExit("✗ The Claude Code CLI ('claude') isn't on PATH. Install it, then run setup again.")
    if stop_bridge():
        say("Stopped the running bridge.")
    existing = common.load_config() or {}
    token, username, new_token = ask_token(existing)

    state = common.read_json(common.path("state.json")) or {}
    if new_token or not existing.get("owner_id"):
        owner_id, chat_id, offset = pair(token, username)
        state["offset"] = offset
    else:
        owner_id, chat_id = existing["owner_id"], existing["chat_id"]
        say(f"✓ Keeping the pairing with your Telegram account ({owner_id}).")

    default_folder = existing.get("default_folder") or next(
        (p for p in (r"D:\Software\Code", r"D:\Code") if os.path.isdir(p)), os.path.expanduser("~"))
    cfg = {**existing, "bot_token": token, "bot_username": username, "owner_id": owner_id, "chat_id": chat_id,
           "port": free_port(existing.get("port")), "secret": existing.get("secret") or secrets.token_hex(16),
           "default_folder": default_folder, "claude_cmd": [claude]}
    common.write_json(common.path("config.json"), cfg)
    common.write_json(common.path("state.json"), state)
    say("✓ Saved config.json (keep this file private: it holds the bot token).")

    say(f"✓ Added the /claudebot-start and /claudebot-end commands in {install_skills()}")
    say(f"✓ Added the hooks to {edit_settings(lambda s: add_hooks(s, common.hook_command))}")
    say(f"✓ Starts with Windows: {make_shortcut()}")
    start_bridge()
    say("✓ Bridge started. Your bot should say \"Your PC is online\" in a few seconds.")
    say()
    say("Next: in any Claude Code chat on this PC, type /claudebot-start to link it (/claudebot-end unlinks).")
    say("Chats that are already open may need a new chat (or an app restart) to see the new commands.")


def uninstall():
    stopped = stop_bridge()
    say("✓ Stopped the bridge." if stopped else "The bridge wasn't running.")
    edit_settings(remove_hooks)
    say("✓ Removed the hooks from Claude Code settings.")
    removed = [name for name in SKILLS + OLD_SKILLS if remove_skill(name)]
    if removed:
        say("✓ Removed the " + " and ".join(f"/{n}" for n in removed) + " command" + ("s." if len(removed) > 1 else "."))
    lnk = os.path.join(startup_dir(), SHORTCUT_NAME)
    if os.path.exists(lnk):
        os.remove(lnk)
        say("✓ Removed the startup shortcut.")
    say(f"Your settings and bot token are still in {common.APP_DIR}. Delete that folder to remove everything.")


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        pass
    arg = sys.argv[1] if len(sys.argv) > 1 else ""
    if arg == "--stop":
        say("✓ Bridge stopped." if stop_bridge() else "The bridge wasn't running.")
    elif arg == "--uninstall":
        uninstall()
    else:
        try:
            setup()
        except (KeyboardInterrupt, EOFError):
            say("\nSetup cancelled (Ctrl+C). Run setup.bat again to finish.")
            sys.exit(1)


if __name__ == "__main__":
    main()

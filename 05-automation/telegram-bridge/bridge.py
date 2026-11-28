"""Telegram <-> Claude Code bridge. Runs hidden in the background; see README.md."""
import base64
import collections
import glob
import html
import json
import logging
import logging.handlers
import os
import re
import secrets
import subprocess
import sys
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import catalog
import common
import core
from telegram_api import Telegram, TelegramError, html_to_plain

log = logging.getLogger("bridge")

EDIT_EVERY = 2.0      # seconds between progress-card edits (Telegram rate-limits edits)
REFRESH_EVERY = 10.0  # refresh the card's timer this often even when no new step arrived
TYPING_EVERY = 4.5    # Telegram shows "typing…" for about 5 seconds per call
IDLE_SECONDS = 300    # a finished task's Claude stays open this long, so follow-ups continue it
MAX_CHUNKS = 2        # longer replies: the first part as a message, the whole reply as a .md file
TAIL_EVERY = 0.5      # how often linked PC chats' transcripts are read
LISTEN_HOLD = 25      # seconds the bridge holds a waiting hook's request open
DELIVERY_GRACE = 60   # a message handed to a PC chat must show up in its transcript within this
TURN_END_GRACE = 8    # a PC turn whose end is in the transcript but never reported is closed after this
WAKE_DELAY = 2.0      # after ending a PC turn for Send now, wait this long before handing the message over
APPROVAL_GONE = 10    # a PC approval whose hook stopped asking was answered in the app
APPROVAL_GIVE_UP = 1800
MAX_OUTPUTS = 5       # files sent per reply
MAX_UPLOAD = 50 * 1024 * 1024  # Telegram's limit for bots
MAX_PHOTO = 10 * 1024 * 1024   # larger photos go as files
MAX_PREVIEWS = 10     # pictures Claude looked at, sent per reply as one album (Telegram's album limit)
FRESH_WINDOW = 3600   # a file named in a reply, or a picture Claude opened, counts as new if it changed since
                      # the chat's last reply, and at most this long before the turn (a background render)
CREATE_NO_WINDOW = 0x08000000 if os.name == "nt" else 0

COMMANDS = [
    ("chats", "Switch chat"),
    ("new", "Start a chat in a folder: /new D:\\path"),
    ("now", "Interrupt Claude with a message: /now your message"),
    ("stop", "Stop Claude"),
    ("status", "What's running"),
    ("end", "Unlink the current chat"),
    ("auto", "on: never ask me · off: ask when risky"),
    ("skills", "Claude's commands and skills · /skills word finds one"),
    ("tools", "What Claude can use"),
    ("help", "How this works"),
]
OWN_COMMANDS = {c for c, _ in COMMANDS} | {"start", "use", "unlink"}
CATALOG_TTL = 1800    # seconds Claude's command list is reused before Claude Code is asked again

HELP = (
    "<b>Claude on your PC</b>\n"
    "Just type. Your message goes to the chat pinned at the top.\n\n"
    "<b>Link a PC chat:</b> type <code>/claudebot-start</code> in it on your PC.\n"
    "<b>Answer a chat:</b> reply to any of its messages.\n"
    "<b>Buttons</b> under a reply send that answer for you.\n\n"
    "/chats · switch chat\n"
    "/new D:\\folder · start a chat here\n"
    "/now message · interrupt Claude and send this right away\n"
    "/stop · stop Claude\n"
    "/status · what's running\n"
    "/end · unlink the current chat\n"
    "/auto on · allow everything without asking (/auto off to undo)\n\n"
    "<b>Claude's own commands</b> work too: <code>/house-taste check this</code> runs that skill in the "
    "current chat.\n"
    "/skills · list them all (/skills word finds one)\n"
    "/tools · what Claude can use\n\n"
    "Photos and files you send land in the chat's folder, in <code>telegram-uploads</code>."
)
NO_CHAT = ("No chat yet. Type <code>/claudebot-start</code> in a Claude Code chat on your PC, "
           "or start one here: <code>/new D:\\path\\to\\folder</code>")


def _size(n):
    return f"{n / 1048576:.0f} MB" if n >= 1048576 else f"{max(1, n // 1024)} KB"


def _kill_tree(proc):
    if os.name == "nt":
        subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"], capture_output=True,
                       creationflags=CREATE_NO_WINDOW)
    else:
        proc.kill()


class Task:
    """One live `claude` process working in one chat. While it runs, that chat's messages go
    straight into it, so Claude keeps the whole conversation and picks them up next."""

    def __init__(self, key, label):
        self.id = uuid.uuid4().hex
        self.key = key
        self.label = label
        self.proc = None
        self.cancelled = False
        self.closing = False     # input closed: no more messages go in
        self.stale = False       # the PC chat moved on: don't keep this copy as the chat's session
        self.allow_all = False
        self.sent = 0            # messages given to Claude
        self.done = 0            # replies received
        self.dropped = 0         # queued messages /stop threw away
        self.waiting = 0         # approval cards waiting for a tap
        self.started = time.time()
        self.idle_since = None
        self.prompt = ""
        self.cwd = None
        self.card = None         # progress card message id (-1 while it is being sent)
        self.steps = []
        self.events = []         # this turn's tool calls and results, for the files it made
        self.plan = None         # Claude's task list, kept across turns like the app keeps it
        self.plan_fresh = False  # the task list changed this turn
        self.interrupts = 0      # interrupts asked for whose turn hasn't ended yet
        self.dirty = False
        self.last_edit = 0.0
        self.last_typing = 0.0

    @property
    def busy(self):
        return self.done < self.sent


class PcSession:
    """A linked Claude Code chat on the PC: what it is doing (read from its transcript), the phone
    messages waiting for it, and the background hook that hands them over."""

    cancelled = False

    def __init__(self, sid):
        self.sid = sid
        self.transcript = None
        self.offset = None       # bytes of the transcript already read
        self.inbox = []          # phone messages waiting for the chat
        self.urgent = False      # you asked for them to go in now: the chat's next step hook ends the turn
        self.hold_until = 0.0    # after that, wait this long before handing them over
        self.listener = None     # id of the hook waiting to hand messages to the chat
        self.retired = set()     # older hooks, told to end
        self.polling = 0
        self.seen = 0.0
        self.busy = False        # a turn is running on the PC
        self.last_input = None   # who started the latest turn: "pc", "phone" or None (unknown)
        self.delivered = None    # handed to the chat, not yet seen in its transcript
        self.delivered_at = 0.0
        self.ended_at = None     # the transcript shows the turn ended
        self.turn_seen = False   # the transcript shows this turn started (an end marker before that is the last turn's)
        self.allow_all = False
        self.label = ""
        self.started = 0.0
        self.card = None
        self.steps = []
        self.events = []
        self.plan = None
        self.plan_fresh = False
        self.dirty = False
        self.last_edit = 0.0
        self.last_typing = 0.0
        self.waiting = 0


class Bridge:
    def __init__(self, cfg):
        self.cfg = cfg
        self.chat_id = cfg["chat_id"]
        self.owner_id = cfg["owner_id"]
        self.tg = Telegram(cfg["bot_token"], cfg.get("api_base") or "https://api.telegram.org")
        self.lock = threading.RLock()
        self.cond = threading.Condition(self.lock)  # wakes hooks waiting for a phone message or an answer
        self.tail_lock = threading.Lock()
        self.state = {**core.new_state(), **(common.read_json(common.path("state.json")) or {})}
        self.backlog = collections.deque()  # (chat key, message) waiting for the current task to end
        self.wake = threading.Event()
        self.current = None
        self.pending = {}  # approval id -> {"event", "decision", "run_id"}
        self.choices = collections.OrderedDict()  # button token -> (chat key, answer text)
        self.choice_msgs = {}  # chat key -> latest reply that still has answer buttons
        self.reported = {}  # chat key -> when its last reply's files went out
        self.catalogs = {}  # folder -> (when asked, Claude's commands there or None)
        self.idle_seconds = float(cfg.get("idle_seconds", IDLE_SECONDS))
        self.stop_event = threading.Event()
        self.server = None
        self.threads = []
        self.persistent_env = common.persistent_env_names()
        self.delivery_grace = DELIVERY_GRACE
        self.pcs = {c["source_session"]: PcSession(c["source_session"])
                    for c in self.state["chats"].values() if c.get("kind") == "pc" and c.get("source_session")}

    # ------------------------------------------------------------ lifecycle

    def start(self):
        for leftover in (glob.glob(os.path.join(common.runs_dir(), "*.mcp.json"))
                         + glob.glob(os.path.join(common.path("urgent"), "*"))):
            try:
                os.remove(leftover)
            except OSError:
                pass
        self.server = _Server(("127.0.0.1", int(self.cfg["port"])), _make_handler(self))
        for target in (self.server.serve_forever, self._worker, self._poll, self._ticker, self._tail):
            t = threading.Thread(target=target, daemon=True)
            t.start()
            self.threads.append(t)

    def shutdown(self):
        self.stop_event.set()
        with self.lock:
            self.cond.notify_all()
        self.stop_current(announce=False)
        if self.server:
            self.server.shutdown()
            self.server.server_close()
        for t in self.threads:
            t.join(timeout=5)

    def save(self):
        with self.lock:
            common.write_json(common.path("state.json"), self.state)

    def send(self, text, markup=None, silent=False):
        """Messages you're waiting for (answers, approvals, errors) buzz; everything else is quiet."""
        try:
            return self.tg.send(self.chat_id, text, reply_markup=markup, silent=silent)
        except TelegramError as e:
            log.warning("send failed: %s", e)
            return None

    def note(self, text, markup=None):
        return self.send(text, markup, silent=True)

    # ------------------------------------------------------------ Telegram polling

    def _poll(self):
        timeout = int(self.cfg.get("poll_timeout", 50))
        backoff = 1
        announced = False
        while not self.stop_event.is_set():
            try:
                updates = self.tg.call("getUpdates", _http_timeout=timeout + 15, offset=self.state["offset"],
                                       timeout=0 if not announced else timeout,
                                       allowed_updates=["message", "callback_query"])
                backoff = 1
                if not announced:  # first time Telegram is reachable (after boot the network can lag)
                    announced = True
                    self._set_commands()
                    self.note("🟢 <b>Your PC is online.</b> Send /help for commands.")
                    self._update_pin()
            except TelegramError as e:
                if self.stop_event.is_set():
                    break
                log.warning("getUpdates failed: %s", e)
                self.stop_event.wait(60 if e.code == 401 else backoff)
                backoff = min(backoff * 2, 60)
                continue
            except Exception:  # never let the poller die
                log.exception("poll loop error")
                self.stop_event.wait(5)
                continue
            for update in updates or []:
                with self.lock:
                    self.state["offset"] = update["update_id"] + 1
                    self.save()
                try:
                    self._handle_update(update)
                except Exception:
                    log.exception("update failed")

    def _set_commands(self, menu=COMMANDS):
        try:
            self.tg.call("setMyCommands", commands=[{"command": c, "description": d} for c, d in menu])
        except TelegramError as e:
            log.warning("setMyCommands failed: %s", e)
            return
        if menu is COMMANDS:  # then Claude's own, once Claude Code has said what it has
            threading.Thread(target=self._set_full_menu, daemon=True).start()

    def _set_full_menu(self):
        commands = self._catalog(self.cfg.get("default_folder") or os.path.expanduser("~"))
        if commands:
            menu = core.command_menu(COMMANDS, commands, core.command_aliases(commands, OWN_COMMANDS),
                                     catalog.skill_usage())
            self._set_commands(menu)
            log.info("command menu: %d of Claude's %d commands", len(menu) - len(COMMANDS), len(commands))

    # ------------------------------------------------------------ Claude's "/" commands

    def _claude_env(self):
        return common.child_env(os.environ, self.persistent_env)

    def _catalog(self, cwd):
        """Claude's commands and skills for chats in this folder (project skills differ), or None if
        Claude Code couldn't be asked. Reused for a while; asking costs no usage."""
        folder = os.path.normcase(os.path.abspath(cwd))
        with self.lock:
            asked, commands = self.catalogs.get(folder, (0, None))
        if time.time() - asked < (CATALOG_TTL if commands else 60):
            return commands
        found = catalog.probe(self.cfg.get("claude_cmd") or ["claude"], cwd, self._claude_env())
        commands = found["commands"] if found else None
        if found is None:
            log.warning("couldn't ask Claude Code for its commands in %s", cwd)
        with self.lock:
            self.catalogs[folder] = (time.time(), commands)
        return commands

    def _claude_command(self, key, chat, typed, arg):
        """What to hand Claude for "/typed arg" in this chat, or None (a note says why)."""
        commands = self._catalog(chat["cwd"])
        if commands is None:  # Claude Code couldn't say what it has: hand it over as typed
            return f"/{typed} {arg}".strip()
        command = core.resolve_command(typed, commands, core.command_aliases(commands, OWN_COMMANDS))
        if not command:
            self.note(f"Unknown command /{html.escape(typed)}. /skills lists Claude's, /help the bridge's.")
            return None
        name = command["name"]
        skills = (common.read_json(common.path("claude-session.json")) or {}).get("skills")
        if core.app_only(command, skills) and self._in_app(chat):
            self.note(f"{self._label(key)}\n/{html.escape(name)} is a Claude Code command, so do it in the Claude "
                      "app: a chat open there can't take it from Telegram.")
            return None
        return f"/{name} {arg}".strip()

    def _in_app(self, chat):
        """Is this PC chat open in the Claude app, so the app (not the bridge) gets your message?"""
        with self.lock:
            pc = self.pcs.get(chat.get("source_session")) if chat.get("kind") == "pc" else None
            if not pc:
                return False
            if self._listening(pc) or pc.busy:
                return True
        return self.session_running(pc.sid)

    def _show_skills(self, query):
        with self.lock:
            chat = self.state["chats"].get(self.state["active"] or "") or {}
        commands = self._catalog(chat.get("cwd") or self.cfg.get("default_folder") or os.path.expanduser("~"))
        if commands is None:
            self.note("Couldn't ask Claude Code for its commands. Check that <code>claude</code> runs on your PC.")
            return
        for text in core.skills_messages(commands, core.command_aliases(commands, OWN_COMMANDS), query):
            self.note(text)

    def _show_tools(self):
        with self.lock:
            chat = self.state["chats"].get(self.state["active"] or "") or {}
        cwd = chat.get("cwd") or self.cfg.get("default_folder") or os.path.expanduser("~")
        found = catalog.probe(self.cfg.get("claude_cmd") or ["claude"], cwd, self._claude_env(), services=True)
        session = common.read_json(common.path("claude-session.json")) or {}
        self.note(core.tools_text(session.get("tools"), (found or {}).get("servers")
                                  or session.get("mcp_servers") or []))

    def _remember_session(self, line):
        """Claude's tools and skills, from the start of a task the bridge runs: /tools shows them, and
        they tell a skill from a command only the app can run."""
        if '"init"' not in line:
            return
        try:
            d = json.loads(line)
        except ValueError:
            return
        if d.get("type") == "system" and d.get("subtype") == "init" and d.get("tools"):
            common.write_json(common.path("claude-session.json"), {
                "tools": d["tools"], "skills": d.get("skills") or [], "at": time.time(),
                "mcp_servers": [{"name": s.get("name"), "status": s.get("status")} for s in d.get("mcp_servers") or []]})

    def _handle_update(self, update):
        cq = update.get("callback_query")
        if cq and (cq.get("from") or {}).get("id") == self.owner_id:
            log.info("update %s: button %s", update.get("update_id"), (cq.get("data") or "")[:20])
            self._handle_callback(cq)
            return
        msg = update.get("message")
        if (msg and (msg.get("from") or {}).get("id") == self.owner_id
                and (msg.get("chat") or {}).get("type") == "private"):
            kind = ("command " + (msg.get("text") or "").split()[0][:30] if (msg.get("text") or "").startswith("/")
                    else "photo" if msg.get("photo") else "file" if msg.get("document")
                    else "text" if msg.get("text") else "other")
            log.info("update %s: %s%s", update.get("update_id"), kind,
                     " (reply)" if msg.get("reply_to_message") else "")
            self._handle_message(msg)
        else:
            log.info("update %s: ignored (not from the paired account)", update.get("update_id"))

    def _handle_callback(self, cq):
        data = cq.get("data") or ""
        message_id = (cq.get("message") or {}).get("message_id")
        note = ""
        if data.startswith("ap:"):
            _, aid, choice = (data.split(":", 2) + ["", ""])[:3]
            with self.lock:
                entry = self.pending.get(aid)
                if entry and not entry["event"].is_set():
                    entry["decision"] = choice
                    if choice == "all" and entry.get("pc"):
                        entry["pc"].allow_all = True
                    elif choice == "all" and self.current and self.current.id == entry["run_id"]:
                        self.current.allow_all = True
                    entry["event"].set()
                    note = "Allowed" if choice in ("allow", "all") else "Denied"
                else:
                    note = "This request is no longer waiting."
        elif data.startswith("use:"):
            note = html_to_plain(self._switch(data[4:]))
            text, markup = self._chats_overview()
            self.tg.edit(self.chat_id, message_id, text, markup)
        elif data.startswith("now:"):
            key = data[4:]
            outcome = self._send_now(key) or "Your message already went in."
            self.tg.edit(self.chat_id, message_id, f"{self._label(key)}\n{outcome}")  # the button goes
            note = html_to_plain(outcome)
        elif data.startswith("say:"):
            with self.lock:
                picked = self.choices.pop(data[4:], None)
                if picked and self.choice_msgs.get(picked[0]) == message_id:
                    del self.choice_msgs[picked[0]]
                known = bool(picked and picked[0] in self.state["chats"])
            if known:
                key, answer = picked
                self.tg.edit_markup(self.chat_id, message_id, {"inline_keyboard": [
                    [{"text": f"✓ {answer}"[:60], "callback_data": "x"}]]})
                note = f"Sent: {answer}"
                self._set_active(key)
                self._submit(key, answer)
            else:
                note = "That button has expired. Type your answer instead."
        try:
            self.tg.call("answerCallbackQuery", callback_query_id=cq["id"], text=note[:190] or None)
        except TelegramError:
            pass

    def _handle_message(self, msg):
        command = core.parse_command(msg.get("text") or "")
        if command and self._command(*command):
            return
        with self.lock:
            key = None
            if msg.get("reply_to_message"):
                key = core.chat_for_message(self.state, msg["reply_to_message"].get("message_id"))
            key = key or self.state["active"]
            chat = dict(self.state["chats"][key]) if key in self.state["chats"] else None
        if not chat:
            log.info("no chat selected; sent instructions")
            self.note(NO_CHAT)
            return
        self._set_active(key)
        files = self._save_attachments(msg, chat)
        if files is None:
            return
        prompt = (msg.get("text") or msg.get("caption") or "").strip()
        if command:  # one of Claude's own: /house-taste check this
            prompt = self._claude_command(key, chat, *command)
            if prompt is None:
                return
        if files:
            prompt = (prompt + "\n\n" if prompt else "") + "\n".join(f"[Attached file: {p}]" for p in files)
        if not prompt:
            self.note("I can pass on text, photos and files. That message had none of them.")
            return
        self._submit(key, prompt)

    def _save_attachments(self, msg, chat):
        stamp = time.strftime("%Y%m%d-%H%M%S")
        items = []
        if msg.get("photo"):
            items.append((msg["photo"][-1]["file_id"], f"photo-{stamp}.jpg"))
        if msg.get("document"):
            items.append((msg["document"]["file_id"], msg["document"].get("file_name") or f"file-{stamp}"))
        saved = []
        for file_id, name in items:
            name = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", os.path.basename(name)).strip() or f"file-{stamp}"
            dest = os.path.join(chat["cwd"], "telegram-uploads", name)
            base, ext = os.path.splitext(dest)
            n = 1
            while os.path.exists(dest):
                dest = f"{base}-{n}{ext}"
                n += 1
            try:
                self.tg.download(file_id, dest)
            except (TelegramError, OSError) as e:
                self.send(f"⚠️ Couldn't save {html.escape(name)}: {html.escape(str(e))}. "
                          "Bots can only download files up to 20 MB.")
                return None
            saved.append(dest)
        return saved

    # ------------------------------------------------------------ chats and the pinned "talking to" line

    def _set_active(self, key):
        with self.lock:
            changed = self.state["active"] != key
            if changed:
                self.state["active"] = key
                self.save()
        if changed:
            self._update_pin()

    def _update_pin(self):
        """Keep one pinned message saying which chat your messages go to."""
        with self.lock:
            chat = self.state["chats"].get(self.state["active"] or "")
            pin_id = self.state.get("pin_id")
        if not chat and not pin_id:
            return
        text = (f"📍 Talking to: {core.chat_line(chat)}" if chat
                else "📍 No chat selected. /chats to pick one.")
        if pin_id and self.tg.edit(self.chat_id, pin_id, text):
            return
        msg = self.note(text)
        if not msg:
            return
        try:
            self.tg.call("pinChatMessage", chat_id=self.chat_id, message_id=msg["message_id"],
                         disable_notification=True)
        except TelegramError as e:
            log.warning("pin failed: %s", e)
        with self.lock:
            self.state["pin_id"] = msg["message_id"]
            self.save()

    def _clear_choices(self, key):
        """Answer buttons go away once you answer that chat some other way."""
        with self.lock:
            message_id = self.choice_msgs.pop(key, None)
        if message_id:
            self.tg.edit_markup(self.chat_id, message_id, None)

    # ------------------------------------------------------------ commands

    def _command(self, cmd, arg):
        """The bridge's own commands. False for anything else, which goes to Claude as its command."""
        cmd = {"claudebot_start": "claudebot-start", "claudebot_end": "claudebot-end"}.get(cmd, cmd)
        if cmd == "skills":
            threading.Thread(target=self._show_skills, args=(arg.strip(),), daemon=True).start()
        elif cmd == "tools":
            threading.Thread(target=self._show_tools, daemon=True).start()
        elif cmd in ("start", "help"):
            self.note(HELP)
        elif cmd == "chats":
            self.note(*self._chats_overview())
        elif cmd == "use":
            self.note(self._switch(arg.strip()))
        elif cmd == "new":
            self._new_chat(arg)
        elif cmd == "unlink":
            with self.lock:
                chat = core.remove_chat(self.state, arg.strip())
                self.save()
            self.note(f"Removed chat {html.escape(arg.strip())}: {core.chat_line(chat)}. "
                      "The chat on your PC is untouched." if chat
                      else f"There's no chat {html.escape(arg.strip())}. Send /chats to see the list.")
            if chat:
                self._update_pin()
        elif cmd in ("claudebot-end", "end"):
            with self.lock:
                key = self.state["active"]
                chat = core.remove_chat(self.state, key) if key else None
                self.save()
            self.note(f"🔌 Unlinked {core.chat_line(chat)}. It no longer sends replies here." if chat
                      else "No chat selected, so nothing to unlink. Send /chats to see the list.")
            if chat:
                self._update_pin()
        elif cmd == "claudebot-start":
            self.note("Type <code>/claudebot-start</code> in a Claude Code chat on your PC to link it. "
                      "To start a chat from here instead, send <code>/new D:\\path\\to\\folder</code>.")
        elif cmd == "now":
            self._now(arg.strip())
        elif cmd == "stop":
            self.stop_current()
        elif cmd == "status":
            self.note(self._status())
        elif cmd == "auto":
            choice = arg.strip().lower()
            if choice not in ("on", "off"):
                self.note("Send /auto on or /auto off.")
                return
            with self.lock:
                self.state["auto"] = choice == "on"
                self.save()
            self.note("⚡ Auto-approve is on: Claude won't ask you before anything. /auto off undoes it."
                      if choice == "on" else
                      "🔐 Auto-approve is off: you get Allow / Deny buttons when Claude's safety check flags something.")
        else:
            return False
        return True

    def _switch(self, key):
        with self.lock:
            chat = self.state["chats"].get(key)
        if not chat:
            return f"There's no chat {html.escape(key)}. Send /chats to see the list."
        self._set_active(key)
        return f"Now talking to {core.chat_line(chat)}"

    def _new_chat(self, arg):
        raw = arg.strip().strip('"')
        folder = os.path.expandvars(os.path.expanduser(raw)) if raw else (
            self.cfg.get("default_folder") or os.path.expanduser("~"))
        if not os.path.isdir(folder):
            self.note(f"⚠️ Folder not found: <code>{html.escape(folder)}</code>\nCheck the path and send /new again.")
            return
        with self.lock:
            key = core.add_phone_chat(self.state, os.path.abspath(folder))
            self.save()
            chat = dict(self.state["chats"][key])
        self.note(f"📱 New chat {key}: {core.chat_line(chat)}\nSend a message to start.")
        self._update_pin()

    def _chats_overview(self):
        with self.lock:
            chats = [(k, dict(c)) for k, c in self.state["chats"].items()]
            active = self.state["active"]
        if not chats:
            return NO_CHAT, None
        lines, rows = ["<b>Your chats</b>"], []
        for key, chat in chats:
            icon = "💻" if chat.get("kind") == "pc" else "📱"
            mark = "  ← current" if key == active else ""
            lines.append(f"{key}. {icon} {core.chat_line(chat)}{mark}")
            label = f"{'✓ ' if key == active else ''}{key}. {chat.get('name')}"
            rows.append([{"text": label[:60], "callback_data": f"use:{key}"}])
        lines.append("\n💻 linked from your PC · 📱 started here\nTap a chat to send your messages there.")
        return "\n".join(lines), {"inline_keyboard": rows}

    def _status(self):
        with self.lock:
            task = self.current
            queued = len(self.backlog)
            active = self.state["chats"].get(self.state["active"] or "")
            auto = self.state["auto"]
            busy = task.busy if task else False
            step = task.steps[-1] if task and task.steps else None
        lines = [f"📍 Talking to: {core.chat_line(active)}" if active else "No chat selected."]
        if task and busy:
            lines.append(f"⏳ Working for {core.elapsed_text(time.time() - task.started)} in {task.label}")
            if step:
                lines.append(f"▸ {html.escape(step)}")
        elif task and not task.closing:
            lines.append(f"💤 {task.label} is done and listening for your next message.")
        else:
            lines.append("Nothing running.")
        if queued:
            lines.append(f"🕓 {queued} message{'s' if queued != 1 else ''} queued")
        lines.append("Approvals: never asks (/auto off to change)" if auto
                     else "Approvals: asks only when Claude's safety check flags something")
        return "\n".join(lines)

    def stop_current(self, announce=True):
        with self.lock:
            dropped = len(self.backlog)
            self.backlog.clear()
            task = self.current
            if task:
                task.cancelled = True
                task.closing = True
                task.dropped = dropped
                for entry in self.pending.values():
                    if entry["run_id"] == task.id and not entry["event"].is_set():
                        entry["decision"] = "stopped"
                        entry["event"].set()
        if task and task.proc and task.proc.poll() is None:
            _kill_tree(task.proc)
        if announce and not task:  # a running task reports "Stopped" itself when Claude has exited
            self.note(f"Dropped {dropped} queued message{'s' if dropped != 1 else ''}." if dropped
                      else "Nothing is running.")

    # ------------------------------------------------------------ handing messages to Claude

    def _submit(self, key, text, urgent=False):
        """Give a message to Claude: into the PC chat itself, into this chat's live task, or queue it.
        urgent (/now): interrupt whatever it has to wait for."""
        self._clear_choices(key)
        with self.lock:
            chat = self.state["chats"].get(key) or {}
            pc = self.pcs.get(chat.get("source_session")) if chat.get("kind") == "pc" else None
            in_task = bool(self.current and self.current.key == key and not self.current.closing)
            if pc and not in_task:
                pc.inbox.append(text)
        if pc and not in_task:
            self._route_pc(key, pc, urgent)
            return
        with self.lock:
            task = self.current
            was_busy = bool(task and task.busy)
            joined = bool(task and task.key == key and self._write(task, text))
        if joined:
            log.info("message joined task %s (%s)", task.id[:8], "mid-task" if was_busy else "follow-up")
            if was_busy:
                self._waiting_note(key, "📥 Got it. Claude reads this next.", urgent)
            else:
                self._show_card(task)
            return
        self._enqueue(key, [text], urgent)

    def _now(self, text):
        """/now: send a message to the current chat and interrupt what it has to wait for."""
        with self.lock:
            key = self.state["active"]
            known = key in self.state["chats"]
        if not known:
            self.note(NO_CHAT)
        elif text:
            self._submit(key, text, urgent=True)
        else:
            self.note(f"{self._label(key)}\n"
                      f"{self._send_now(key) or 'Put your message after it, like: /now use blue instead'}")

    def _waiting_note(self, key, text, urgent=False):
        """Your message has to wait for Claude: say so, with a button that sends it now. Urgent: send it now."""
        if urgent:
            self.note(f"{self._label(key)}\n{self._send_now(key) or text}")
        else:
            self.note(f"{self._label(key)}\n{text}",
                      {"inline_keyboard": [[{"text": "⚡ Send now", "callback_data": f"now:{key}"}]]})

    def _send_now(self, key):
        """Send now: messages waiting for this chat go in at once. When the bridge runs Claude, the turn
        it waits for is interrupted, a running command too. In the Claude app, Claude gets them after
        its current step. Returns a note saying what happened, or None if nothing was waiting."""
        with self.lock:
            chat = self.state["chats"].get(key) or {}
            pc = self.pcs.get(chat.get("source_session")) if chat.get("kind") == "pc" else None
            task, target = self.current, None
            if task and not task.closing and not task.cancelled:
                if task.key == key and task.sent - task.done >= 2:  # a turn runs and yours waits behind it
                    target = task
                elif task.busy and any(k == key for k, _ in self.backlog):  # another chat's turn
                    target = task
            in_app = bool(not target and pc and pc.inbox and pc.busy)
            if in_app:
                pc.urgent = True
        if target and self._interrupt(target):
            return ("⚡ Stopped what Claude was doing. Your message is next." if target.key == key
                    else f"⚡ Stopped the task in {target.label}. Your message is next.")
        if in_app:
            self._flag_urgent(pc.sid)
            return "⚡ Claude stops after its current step on your PC, then gets your message."
        return None

    def _interrupt(self, task):
        """End the turn a bridge-run Claude is in, right away (a running command too). The messages it
        already has run next."""
        with self.lock:
            if not task.proc or task.closing or task.cancelled or not task.busy:
                return False
            line = json.dumps({"type": "control_request", "request_id": f"stop-{uuid.uuid4().hex[:8]}",
                               "request": {"subtype": "interrupt"}}) + "\n"
            try:
                task.proc.stdin.write(line)
                task.proc.stdin.flush()
            except (OSError, ValueError):
                return False
            task.interrupts += 1
        log.info("task %s: interrupted for a message sent with Send now", task.id[:8])
        return True

    def _flag_urgent(self, sid):
        """The flag the chat's step hook looks for after each tool call."""
        try:
            os.makedirs(common.path("urgent"), exist_ok=True)
            open(os.path.join(common.path("urgent"), sid), "w").close()
        except OSError as e:
            log.warning("couldn't flag a Send now message: %s", e)

    def _clear_urgent(self, pc):
        pc.urgent = False
        try:
            os.remove(os.path.join(common.path("urgent"), pc.sid))
        except OSError:
            pass

    def _label(self, key):
        with self.lock:
            return core.chat_label(self.state["chats"].get(key) or {"name": "removed chat", "cwd": ""})

    def _enqueue(self, key, texts, urgent=False):
        """Run these messages in a `claude` the bridge starts, after the current task."""
        with self.lock:
            self.backlog.extend((key, t) for t in texts)
            task = self.current
            log.info("queued %d message(s) for chat %s (%d waiting)", len(texts), key, len(self.backlog))
        self.wake.set()
        if task:
            self._waiting_note(key, "🕓 Queued. It starts when the current task ends. /stop cancels it.", urgent)
            self._maybe_close(task)

    def _listening(self, pc):
        return pc.listener is not None and (pc.polling > 0 or time.time() - pc.seen < 5)

    def _route_pc(self, key, pc, urgent=False):
        """Phone messages for a PC chat: the chat's listening hook picks them up; a busy chat gets them
        when its turn ends (or at its next step, with Send now); a chat that isn't open on the PC
        continues in the background."""
        with self.lock:
            if not pc.inbox or key not in self.state["chats"]:
                return
            if self._listening(pc) and not pc.busy:
                self.cond.notify_all()
                return
            busy = pc.busy
        if busy:
            self._waiting_note(key, "🕓 Claude is busy on your PC. Your message goes in when it finishes.", urgent)
            return
        if self.session_running(pc.sid):
            self.note(f"{self._label(key)}\n💤 This chat is open in the Claude app but not listening yet. "
                      "Your message goes in after its next reply on your PC.")
            return
        with self.lock:
            texts, pc.inbox = pc.inbox, []
            urgent = urgent or pc.urgent
            self._clear_urgent(pc)
        if texts:
            log.info("chat %s isn't open on the PC: continuing it in the background", key)
            self._enqueue(key, texts, urgent)

    def session_running(self, sid):
        """Is this chat open in the Claude app (or a terminal) right now? Unsure counts as yes,
        so a message waits rather than two Claudes writing the same conversation."""
        if os.name != "nt":
            return False
        script = ("Get-CimInstance Win32_Process -Filter \"Name='claude.exe' OR Name='node.exe'\" | "
                  "ForEach-Object { $_.CommandLine }")
        try:
            out = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", script],
                                 capture_output=True, text=True, timeout=30, creationflags=CREATE_NO_WINDOW)
        except (OSError, subprocess.TimeoutExpired):
            return True
        if out.returncode != 0:
            return True
        return sid in (out.stdout or "")

    def _write(self, task, text):
        """Send one message into a live Claude. Call with the lock held."""
        if not task.proc or task.closing or task.cancelled:
            return False
        line = json.dumps({"type": "user", "message": {"role": "user", "content": text}}) + "\n"
        try:
            task.proc.stdin.write(line)
            task.proc.stdin.flush()
        except (OSError, ValueError):
            task.closing = True
            return False
        if not task.busy:
            task.started = time.time()
            task.steps = []
            task.events = []
            task.plan_fresh = False
            task.dirty = False
        task.sent += 1
        task.prompt = text
        task.idle_since = None
        return True

    def _maybe_close(self, task, force=False):
        """Let an idle Claude finish: when it's been idle a while, another chat is waiting,
        or the PC chat it copied has moved on."""
        with self.lock:
            if task.closing or task.busy or not task.proc:
                return
            idle_long = task.idle_since is not None and time.time() - task.idle_since >= self.idle_seconds
            others_waiting = any(k != task.key for k, _ in self.backlog)
            if not (force or idle_long or task.stale or others_waiting):
                return
            task.closing = True
            try:
                task.proc.stdin.close()
            except OSError:
                pass
        log.info("task %s: input closed", task.id[:8])

    # ------------------------------------------------------------ running Claude

    def _worker(self):
        while not self.stop_event.is_set():
            with self.lock:
                item = self.backlog.popleft() if self.backlog else None
            if not item:
                self.wake.wait(0.5)
                self.wake.clear()
                continue
            try:
                self._run(*item)
            except Exception:
                log.exception("task failed")
                self.send("⚠️ Something went wrong running that message. Details are in bridge.log.")
            finally:
                with self.lock:
                    self.current = None

    def _run(self, key, text):
        with self.lock:
            chat = dict(self.state["chats"].get(key) or {})
        if not chat:
            return  # the chat was removed while the message waited
        label = core.chat_label(chat)
        # Resume from the folder the conversation's history is stored under (chats can move folders).
        resume = core.resume_args(chat)
        resume_from = common.session_cwd(resume[1]) if resume else None
        cwd = resume_from if resume_from and os.path.isdir(resume_from) else chat["cwd"]
        if not os.path.isdir(cwd):
            self.send(f"{label}\n⚠️ Folder not found: <code>{html.escape(cwd)}</code>")
            return
        task = Task(key, label)
        task.cwd = cwd
        mcp = common.write_mcp_config(task.id)
        cmd = list(self.cfg.get("claude_cmd") or ["claude"]) + [
            "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose",
            "--permission-mode", "auto", "--mcp-config", mcp, "--permission-prompt-tool", common.APPROVE_TOOL,
            "--append-system-prompt", core.PHONE_STYLE,
        ] + core.resume_args(chat)
        env = dict(common.child_env(os.environ, self.persistent_env), CLAUDE_TG_RUN=task.id,
                   TG_BRIDGE_HOME=common.home(), MCP_TOOL_TIMEOUT=str((core.APPROVAL_TIMEOUT + 60) * 1000))
        log.info("task %s start: chat %s in %s, %s", task.id[:8], key, cwd,
                 " ".join(core.resume_args(chat)) or "new conversation")
        with self.lock:
            self.current = task
        proc = subprocess.Popen(
            cmd, cwd=cwd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=env,
            creationflags=CREATE_NO_WINDOW, text=True, encoding="utf-8", errors="replace")
        with self.lock:
            task.proc = proc  # set only now, so nothing closes or writes to it before the first message
            # This message, plus any others for the same chat that arrived meanwhile.
            mine = [text] + [t for k, t in self.backlog if k == key]
            self.backlog = collections.deque((k, t) for k, t in self.backlog if k != key)
            for t in mine:
                self._write(task, t)
            cancelled = task.cancelled
        if cancelled:
            _kill_tree(proc)
        self._show_card(task)
        errors = collections.deque(maxlen=30)
        err_thread = threading.Thread(target=lambda: errors.extend(proc.stderr), daemon=True)
        err_thread.start()
        try:
            for line in proc.stdout:
                self._remember_session(line)
                for step in core.transcript_events(line):
                    if step["kind"] in ("tool", "tool_result"):
                        with self.lock:
                            self._on_tool(task, step)
                result = core.parse_result(line)
                if result:
                    self._on_result(task, result)
        finally:
            proc.wait()
            err_thread.join(2)
            for pipe in (proc.stdin, proc.stdout, proc.stderr):
                try:
                    pipe.close()
                except OSError:
                    pass
            try:
                os.remove(mcp)
            except OSError:
                pass
            self._skip_transcript(chat.get("source_session"))  # don't mirror what this run wrote
        self._on_exit(task, proc.returncode, "".join(errors).strip())

    def _on_result(self, task, event):
        with self.lock:
            task.done += 1
            interrupted = event["is_error"] and task.interrupts > 0  # Send now ended this turn: no reply
            if interrupted:
                task.interrupts -= 1
            card = task.card if task.card not in (None, -1) else None
            if card:
                task.card = None
            events, started = task.events, task.started
            left = core.steps_left(task.plan) if task.plan_fresh else []
            task.events = []
            more = task.busy
            if more:  # another message is already waiting inside Claude: it starts now
                task.started = time.time()
                task.steps = []
                task.plan_fresh = False
            else:
                task.idle_since = time.time()
            live = self.state["chats"].get(task.key)
            if live and event.get("session_id") and not task.stale:
                live["session"] = event["session_id"]
                self.save()
        if interrupted:
            log.info("task %s: turn ended by the interrupt", task.id[:8])
        elif event["is_error"]:
            self._report_error(task, event["text"])
        else:
            self.send_reply(task.key, task.label, event["text"], step=core.next_step(events), left=left)
            self._send_outputs(task.key, events, event["text"], started, task.cwd)
        if card:
            self.tg.delete(self.chat_id, card)
        if more:
            self._show_card(task)

    def _on_exit(self, task, code, stderr):
        with self.lock:
            task.closing = True
            card = task.card if task.card not in (None, -1) else None
            task.card = None
            lost = task.sent - task.done
            for entry in self.pending.values():
                if entry["run_id"] == task.id and not entry["event"].is_set():
                    entry["decision"] = "stopped"
                    entry["event"].set()
        if card:
            self.tg.delete(self.chat_id, card)
        log.info("task %s end: exit %s, %d of %d answered%s", task.id[:8], code, task.done, task.sent,
                 ", stopped" if task.cancelled else "")
        if lost and not task.cancelled:
            log.info("task %s stderr: %s", task.id[:8], stderr[-800:] or "(empty)")
        if task.cancelled:
            extra = (f" Dropped {task.dropped} queued message{'s' if task.dropped != 1 else ''}."
                     if task.dropped else "")
            self.note(f"{task.label}\n⏹ Stopped.{extra}")
        elif lost:
            self._report_error(task, stderr or f"Claude exited with code {code}.")

    def _report_error(self, task, detail):
        detail = detail or "No details."
        if "No conversation found" in detail:
            with self.lock:
                live = self.state["chats"].get(task.key)
                if live:
                    live["session"] = None
                    self.save()
            detail += "\n\nI've reset this chat's link. Send your message again."
        self.send(f"{task.label}\n⚠️ Claude stopped with an error:\n<pre>{html.escape(detail[-1500:])}</pre>")

    # ------------------------------------------------------------ progress card + typing

    def _show_card(self, task):
        with self.lock:
            if task.card is not None or not task.busy or task.cancelled:
                return
            task.card = -1
            text = self._card_text(task, time.time())
        msg = self.note(text)
        with self.lock:
            task.card = msg["message_id"] if msg else None
            task.last_edit = time.time()
            orphan = task.card if task.card and not task.busy else None  # the answer beat the card
            if orphan:
                task.card = None
        if orphan:
            self.tg.delete(self.chat_id, orphan)

    def _ticker(self):
        while not self.stop_event.wait(0.25):
            try:
                task = self.current
                if task and not self._tick_card(task):
                    self._maybe_close(task)
                for pc in list(self.pcs.values()):
                    self._tick_card(pc)
                    self._check_pc(pc)
                self._check_pc_approvals()
            except Exception:
                log.exception("ticker error")

    @staticmethod
    def _card_text(item, now):
        """Call with the lock held. The task list shows while it has steps left or changed this turn."""
        plan = item.plan if item.plan and (item.plan_fresh or core.steps_left(item.plan)) else None
        return core.progress_text(item.label, item.steps, now - item.started, plan)

    def _on_tool(self, item, event):
        """Call with the lock held. A tool call or result from a running turn: it joins the turn's
        events (for the files it made) and updates the card's task list or steps."""
        item.events.append(event)
        if event["kind"] != "tool":
            return
        plan = core.apply_plan(item.plan, event.get("name"), event.get("input"))
        if plan is not None:
            item.plan, item.plan_fresh = plan, True
        if not core.is_plumbing(event.get("name")):
            item.steps.append(event["text"])
        item.dirty = True

    def _tick_card(self, item):
        """Keep a task's or PC turn's card ticking and Telegram's "typing…" on. Returns whether it's busy."""
        now = time.time()
        with self.lock:
            if item.cancelled:
                return True
            busy = item.busy
            edit = None
            if (busy and item.card not in (None, -1) and now - item.last_edit >= EDIT_EVERY
                    and (item.dirty or now - item.last_edit >= REFRESH_EVERY)):
                item.dirty = False
                item.last_edit = now
                edit = (item.card, self._card_text(item, now))
            typing = busy and not item.waiting and now - item.last_typing >= TYPING_EVERY
            if typing:
                item.last_typing = now
        if typing:
            self.tg.typing(self.chat_id)
        if edit:
            self.tg.edit(self.chat_id, *edit)
        return busy

    # ------------------------------------------------------------ replies

    def send_reply(self, key, label, text, silent=False, step=None, left=()):
        """Claude's answer, laid out to scan: a short reply whole; a long one with its recap (or first
        paragraph) on top and the rest folded behind a tap; then steps left undone, and the app's
        next-step question with its answers as buttons."""
        text = (text or "").strip() or "(Claude finished without a written reply.)"
        body, choices = core.extract_choices(text)
        step = step or {}
        choices = step.get("buttons") or choices
        top, folded = core.reply_layout(body, step.get("recap", ""))
        if folded:
            parts = core.split_text(folded, 3000)
            pieces = [(top, parts[0])] + [(None, p) for p in parts[1:]]
        else:
            pieces = [(c, None) for c in core.split_text(top, 3000)]
        attach = len(pieces) > MAX_CHUNKS
        if attach:
            pieces = pieces[:1]
        title = "Full reply" if step.get("recap") else "More"
        tail = [f"◻️ Left: {s}" for s in left]
        ask = step.get("ask")
        markup = None
        if choices:
            rows = []
            with self.lock:
                for answer in choices:
                    token = secrets.token_hex(4)
                    self.choices[token] = (key, answer)
                    rows.append([{"text": answer[:60], "callback_data": f"say:{token}"}])
                while len(self.choices) > 60:
                    self.choices.popitem(last=False)
            markup = {"inline_keyboard": rows}
        sent = []
        for i, (shown, hidden) in enumerate(pieces):
            last = i == len(pieces) - 1
            head = label if len(pieces) == 1 else f"{label} ({i + 1}/{len(pieces)})"
            sections = []  # (HTML, HTML Telegram can't refuse, plain text)
            if shown:
                sections.append((core.md_to_html(shown),) * 2 + (shown,))
            if hidden:
                name = title if i == 0 else "More"
                sections.append((core.fold_html(hidden, name), core.fold_html(hidden, name, flat=True), hidden))
            if last and tail:
                sections.append((html.escape("\n".join(tail)),) * 2 + ("\n".join(tail),))
            if last and ask:
                sections.append((f"<b>{html.escape(ask)}</b>",) * 2 + (ask,))
            rich, simpler, plain = (f"{h}\n" + "\n\n".join(s[n] for s in sections)
                                    for n, h in enumerate((head, head, html_to_plain(head))))
            simpler = simpler if hidden else None
            buttons = markup if last else None
            try:
                if len(html_to_plain(rich)) <= 4096:
                    msg = self.tg.send(self.chat_id, rich, reply_markup=buttons, plain_text=plain, silent=silent,
                                       simpler_html=simpler)
                else:
                    msg = self.tg.call("sendMessage", chat_id=self.chat_id, text=plain[:4096], reply_markup=buttons,
                                       disable_notification=True if silent else None)
                sent.append(msg["message_id"])
                if buttons:
                    with self.lock:
                        self.choice_msgs[key] = msg["message_id"]
            except TelegramError as e:
                log.warning("reply chunk failed: %s", e)
        if attach:
            try:
                doc = self.tg.send_document(self.chat_id, "reply.md", text.encode("utf-8"), silent=True,
                                            caption=f"{label}\nThe whole reply, {len(text):,} characters.")
                sent.append(doc["message_id"])
            except TelegramError as e:
                log.warning("reply file failed: %s", e)
        with self.lock:
            if key in self.state["chats"]:
                for message_id in sent:
                    core.remember_message(self.state, message_id, key)
                self.save()

    @staticmethod
    def _full_path(path, cwd):
        full = path[8:] if path.lower().startswith("file:///") else path
        return os.path.normpath(full if os.path.isabs(full) else os.path.join(cwd or "", full))

    def _send_outputs(self, key, events, final_text, since, cwd):
        """Photos, videos, audio and documents a reply made, links to its artifacts, then the pictures Claude
        looked at as one album. Quiet: the reply buzzed."""
        files, links = core.collect_outputs(events, final_text)
        with self.lock:
            fresh = max(self.reported.get(key, 0), since - FRESH_WINDOW) - 10
        sent, done, left_out = [], set(), []
        for path, source in files:
            full = self._full_path(path, cwd)
            name = os.path.basename(full)
            try:
                size, mtime = os.path.getsize(full), os.path.getmtime(full)
            except OSError:
                log.info("skipped %s: not found", name)
                continue
            kind = core.output_kind(full, explicit=source == "send")
            if not kind or not os.path.isfile(full):
                continue
            if source == "text" and mtime < fresh:  # a file the reply only names goes out if it's new
                log.info("skipped %s: unchanged since the last reply", name)
                continue
            done.add(os.path.normcase(full))
            if size > MAX_UPLOAD or len(sent) >= MAX_OUTPUTS:
                log.info("skipped %s: %s", name, "over Telegram's size limit" if size > MAX_UPLOAD else "too many files")
                left_out.append((full, size))
                continue
            if kind == "photo" and size > MAX_PHOTO:
                kind = "document"
            try:
                with open(full, "rb") as f:
                    data = f.read()
                try:
                    msg = self.tg.send_file(self.chat_id, kind, name, data, caption=html.escape(name), silent=True)
                except TelegramError:
                    if kind == "document":
                        raise
                    kind = "document"
                    msg = self.tg.send_file(self.chat_id, kind, name, data, caption=html.escape(name), silent=True)
                sent.append(msg["message_id"])
                log.info("sent %s %s (%s)", kind, name, _size(size))
            except (OSError, TelegramError) as e:
                log.warning("sending %s failed: %s", name, e)
                left_out.append((full, size))
        for url in links[:3]:
            msg = self.note(f"{self._label(key)}\n✨ Artifact ready",
                            {"inline_keyboard": [[{"text": "Open artifact", "url": url}]]})
            if msg:
                sent.append(msg["message_id"])
        sent += self._send_previews(key, events, fresh, cwd, done)
        if left_out:
            paths = "\n".join(f"<code>{html.escape(p)}</code> · {_size(n)}" for p, n in left_out[:5])
            self.note(f"{self._label(key)}\n📎 Not sent here (Telegram takes {MAX_OUTPUTS} files a reply, up to "
                      f"{MAX_UPLOAD // 1048576} MB each). On your PC:\n{paths}")
        with self.lock:
            self.reported[key] = time.time()
        if sent:
            with self.lock:
                if key in self.state["chats"]:
                    for message_id in sent:
                        core.remember_message(self.state, message_id, key)
                    self.save()

    def _send_previews(self, key, events, fresh, cwd, done):
        """The pictures Claude looked at in this reply (its previews, screenshots) as one quiet album, newest
        last. Pictures it opened that are older than this reply (your references, say) stay out."""
        picked = []
        for p in core.collect_previews(events):
            shown, data = base64.b64decode(p["data"]), None
            if p["path"]:
                full = self._full_path(p["path"], cwd)
                if os.path.normcase(full) in done:
                    continue  # already sent as a file
                try:
                    if os.path.getmtime(full) < fresh:
                        continue
                    if core.output_kind(full) == "photo" and os.path.getsize(full) <= MAX_PHOTO:
                        with open(full, "rb") as f:
                            data = f.read()  # the file itself: sharper than the copy Claude was shown
                except OSError:
                    pass  # a scratch preview already deleted: send what Claude saw
                name = os.path.basename(full)
            else:
                name = f"screenshot-{len(picked) + 1}.{'png' if p['type'] == 'image/png' else 'jpg'}"
            picked.append((name, data, shown))
        picked = picked[-MAX_PREVIEWS:]
        if not picked:
            return []
        caption = f"{self._label(key)}\n👀 What Claude looked at"
        for photos in ([(n, d or s) for n, d, s in picked], [(n, s) for n, d, s in picked]):
            try:
                msgs = self.tg.send_album(self.chat_id, photos, caption=caption, silent=True)
                log.info("sent %d picture(s) Claude looked at", len(photos))
                return [m["message_id"] for m in msgs]
            except TelegramError as e:  # a file Telegram won't take as a photo (too tall, say): try Claude's copies
                log.warning("sending the pictures Claude looked at failed: %s", e)
                if not any(d for n, d, s in picked):
                    break
        return []

    # ------------------------------------------------------------ PC chats: mirrored from their transcripts

    def _pc(self, sid):
        """Call with the lock held."""
        pc = self.pcs.get(sid)
        if not pc:
            pc = self.pcs[sid] = PcSession(sid)
        return pc

    def _attach_transcript(self, sid, path=None):
        """Start following a PC chat's transcript from its current end."""
        found = path if path and os.path.isfile(path) else None
        if not found:
            matches = glob.glob(os.path.join(common.claude_dir(), "projects", "*", f"{sid}.jsonl"))
            found = max(matches, key=os.path.getmtime) if matches else None
        with self.tail_lock, self.lock:
            pc = self._pc(sid)
            if found and found != pc.transcript:
                pc.transcript = found
                try:
                    pc.offset = os.path.getsize(found)
                except OSError:
                    pc.offset = None

    def _skip_transcript(self, sid):
        """Jump to the end of a transcript without mirroring what's there."""
        with self.tail_lock, self.lock:
            pc = self.pcs.get(sid or "")
            if pc and pc.transcript:
                try:
                    pc.offset = os.path.getsize(pc.transcript)
                except OSError:
                    pass

    def _tail(self):
        while not self.stop_event.wait(TAIL_EVERY):
            for sid in list(self.pcs):
                try:
                    self._read_transcript(sid)
                except Exception:
                    log.exception("reading a transcript failed")

    def _read_transcript(self, sid):
        """Mirror what a linked PC chat did since the last read."""
        with self.lock:
            pc = self.pcs.get(sid)
            key = core.find_by_source(self.state, sid)
            ours = bool(self.current and self.current.key == key)  # the bridge's own run writes it now
        if not pc or not key:
            return
        if not pc.transcript:
            self._attach_transcript(sid)
            return
        with self.tail_lock:
            try:
                size = os.path.getsize(pc.transcript)
            except OSError:
                pc.transcript = None  # moved with its chat to another folder: find it again
                return
            if pc.offset is None or size < pc.offset or ours:
                pc.offset = size
                return
            if size == pc.offset:
                return
            with open(pc.transcript, "rb") as f:
                f.seek(pc.offset)
                data = f.read(size - pc.offset)
            end = data.rfind(b"\n")
            if end < 0:
                return
            pc.offset += end + 1
            for raw in data[:end].split(b"\n"):
                for event in core.transcript_events(raw.decode("utf-8", "replace")):
                    self._on_pc_event(key, pc, event)

    def _start_pc_turn(self, pc, label, source, seen=True):
        """Call with the lock held. seen: the turn's start is already in the transcript (not when the
        bridge has just handed over a phone message)."""
        pc.busy = True
        pc.turn_seen = seen
        pc.label = label
        pc.last_input = source
        pc.started = time.time()
        pc.steps, pc.events = [], []
        pc.plan_fresh = False
        pc.dirty = False
        pc.ended_at = None

    def _end_pc_turn(self, pc):
        """Call with the lock held. Returns (card to delete, the turn's events)."""
        card = pc.card if pc.card not in (None, -1) else None
        pc.card = None
        pc.busy = False
        pc.delivered = None
        pc.ended_at = None
        pc.allow_all = False
        events, pc.events = pc.events, []
        self.cond.notify_all()  # a hook waiting to hand over a phone message can now
        return card, events

    def _on_pc_event(self, key, pc, e):
        kind = e["kind"]
        if kind == "prompt" and "the bridge sends your reply to their phone" in e["text"]:
            kind = "wake"  # our own hand-over, if a Claude version records it as a typed message
        with self.lock:
            chat = self.state["chats"].get(key)
            if not chat:
                return
            label = core.chat_label(chat)
            if kind in ("prompt", "wake", "tool", "text"):
                pc.delivered = None  # the chat is working, so it got any message we handed it
            start = kind in ("prompt", "wake") and not pc.busy
            if start:
                self._start_pc_turn(pc, label, "pc" if kind == "prompt" else pc.last_input)
            elif kind == "prompt":
                pc.last_input = "pc"
            if pc.busy and kind in ("prompt", "wake", "tool", "tool_result", "text"):
                pc.turn_seen = True
            if pc.busy and kind in ("tool", "tool_result"):
                self._on_tool(pc, e)
            if kind == "turn_end" and pc.busy and pc.turn_seen:  # Claude Code writes it after the Stop
                pc.ended_at = time.time()                       # hooks, so it can follow a hand-over
            stopped = kind == "interrupted" and pc.busy
            card = self._end_pc_turn(pc)[0] if stopped else None
        if kind == "prompt":
            self._clear_choices(key)
            text = " ".join(e["text"].split())
            text = text if len(text) <= 600 else text[:599] + "…"
            msg = self.note(f"{label}\n💻 You: {html.escape(text)}")
            if msg:
                with self.lock:
                    core.remember_message(self.state, msg["message_id"], key)
                    self.save()
        if start:
            self._show_card(pc)
        if stopped:
            if card:
                self.tg.delete(self.chat_id, card)
            self.note(f"{label}\n⏹ Stopped on your PC.")

    def _finish_pc_turn(self, key, sid, message, forward):
        """A PC chat's turn ended (its Stop hook reported): clear the card, send the reply and its files."""
        self._read_transcript(sid)  # the turn's last steps and files
        with self.lock:
            chat = dict(self.state["chats"].get(key) or {})
            pc = self.pcs.get(sid)
            if not chat or not pc:
                return
            since = pc.started if pc.busy else time.time() - 300
            last = pc.last_input
            left = core.steps_left(pc.plan) if pc.plan_fresh else []
            card, events = self._end_pc_turn(pc)
        if forward:
            log.info("forwarding a PC reply from chat %s", key)
            label = core.chat_label(chat)
            self.send_reply(key, label, core.strip_phone_echo(message), silent=last == "pc",
                            step=core.next_step(events), left=left)
            self._send_outputs(key, events, message, since, chat.get("cwd"))
        if card:
            self.tg.delete(self.chat_id, card)
        # Messages that waited for this turn go in through the chat's next listening hook. If none
        # turns up, the chat was closed or isn't listening: route them again.
        self._route_if_stranded(key, pc, 10)

    def _check_pc(self, pc):
        """A handed-over message that never showed up (the app closed under its hook) goes the other
        way; a turn that ended without its Stop hook reporting is closed."""
        now = time.time()
        with self.lock:
            key = core.find_by_source(self.state, pc.sid)
            lost = pc.delivered if pc.delivered and now - pc.delivered_at > self.delivery_grace else None
            ended = pc.busy and pc.ended_at and now - pc.ended_at > TURN_END_GRACE
            if not (lost or ended):
                return
            if lost:
                pc.inbox = lost + pc.inbox
                if pc.listener:
                    pc.retired.add(pc.listener)
                pc.listener = None
            card = self._end_pc_turn(pc)[0]
        if card:
            self.tg.delete(self.chat_id, card)
        if lost and key:
            log.info("chat %s didn't pick up a phone message; routing it again", key)
            threading.Thread(target=self._route_pc, args=(key, pc), daemon=True).start()

    def _check_pc_approvals(self):
        now = time.time()
        gone = []
        with self.lock:
            for rid, entry in list(self.pending.items()):
                if not entry.get("pc") or entry["event"].is_set():
                    continue
                if entry["polling"] == 0 and now - entry["seen"] > APPROVAL_GONE:
                    self._drop_approval(rid, entry)
                    gone.append(entry)
                elif now - entry["created"] > APPROVAL_GIVE_UP:
                    entry["decision"] = "expired"
                    entry["event"].set()
        for entry in gone:
            if entry["msg"]:
                self.tg.edit(self.chat_id, entry["msg"], f"{entry['label']}\n💻 Answered on your PC: "
                             f"{html.escape(core.action_text(entry['tool'], entry['input']))}")

    def _drop_approval(self, rid, entry):
        """Call with the lock held."""
        if self.pending.pop(rid, None) is entry:
            entry["pc"].waiting -= 1

    # ------------------------------------------------------------ local HTTP (hooks, skills, approvals)

    def http_link(self, p):
        sid = (p.get("session_id") or "").strip()
        if not sid or "CLAUDE_SESSION_ID" in sid:
            return {"text": "✗ Couldn't read this chat's ID. Update Claude Code (claude update) and try again."}
        action = p.get("action")
        if action not in ("start", "end"):
            return {"text": "✗ Unknown action. Use /claudebot-start or /claudebot-end."}
        name = (p.get("name") or "").strip() or None
        bot = self.cfg.get("bot_username") or "your bot"
        with self.lock:
            if action == "end":
                key = core.find_by_source(self.state, sid)
                chat = dict(self.state["chats"][key]) if key else None
                core.unlink_pc_chat(self.state, sid)
            else:
                key, created = core.link_pc_chat(self.state, sid, p.get("cwd") or os.getcwd(), name)
                chat = dict(self.state["chats"][key])
            self.save()
            self.cond.notify_all()  # an unlinked chat's listening hook ends
        if action == "start":
            self._attach_transcript(sid)
        if action == "end":
            if not chat:
                return {"text": "This chat wasn't linked to Telegram."}
            self.note(f"🔌 Unlinked {core.chat_line(chat)}")
            self._update_pin()
            return {"text": f"✓ Unlinked from Telegram. This chat no longer sends replies to @{bot}."}
        self.note(f"🔗 {'Linked' if created else 'Updated'} chat {key}: {core.chat_line(chat)}\n"
                  "Its replies will arrive here, and what you type now goes to it.")
        self._update_pin()
        return {"text": f'✓ Linked to Telegram as "{chat["name"]}". Replies from this chat will go to '
                        f"@{bot}, and you can answer there. Type /claudebot-end to stop."}

    def http_notify(self, p):
        """A PC chat's Stop hook: its turn ended."""
        sid = p.get("session_id")
        with self.lock:
            key = core.find_by_source(self.state, sid)
            forward = bool(key and core.on_pc_reply(self.state, sid, p.get("cwd")))
            self.save()
            task = self.current if key and self.current and self.current.key == key else None
            if task:
                task.stale = True  # the chat is open on the PC again, so the next message goes there
        if key:
            if task:
                self._maybe_close(task)
            threading.Thread(target=self._finish_pc_turn, args=(key, sid, p.get("message") or "", forward),
                             daemon=True).start()
        return {"ok": True}

    def http_listen(self, p):
        """A PC chat's listening hook: hold the request until a phone message arrives for it."""
        sid, lid = p.get("session_id"), p.get("listener")
        with self.lock:
            if not lid or not core.find_by_source(self.state, sid):
                return {"action": "exit"}
            pc = self._pc(sid)
            attach = not pc.transcript
        if attach:
            self._attach_transcript(sid, p.get("transcript_path"))
        with self.lock:
            if lid in pc.retired:
                return {"action": "exit"}
            if pc.listener != lid:  # a newer hook (from the chat's latest turn) takes over
                if pc.listener:
                    pc.retired.add(pc.listener)
                pc.listener = lid
                self.cond.notify_all()
            pc.polling += 1
            try:
                deadline = time.time() + LISTEN_HOLD
                while True:
                    key = core.find_by_source(self.state, sid)
                    if pc.listener != lid or not key:
                        return {"action": "exit"}
                    hold = pc.hold_until - time.time()  # a turn ended for Send now: let it finish ending
                    if pc.inbox and not pc.busy and hold <= 0:
                        texts, pc.inbox = pc.inbox, []
                        self._start_pc_turn(pc, core.chat_label(self.state["chats"][key]), "phone", seen=False)
                        pc.delivered, pc.delivered_at = texts, time.time()
                        self._clear_urgent(pc)
                        break
                    left = deadline - time.time()
                    if left <= 0 or self.stop_event.is_set():
                        return {"action": "wait"}
                    self.cond.wait(min(left, hold) if pc.inbox and not pc.busy else left)
            finally:
                pc.polling -= 1
                pc.seen = time.time()
        log.info("handing %d phone message(s) to PC chat %s", len(texts), key)
        threading.Thread(target=self._show_card, args=(pc,), daemon=True).start()
        return {"action": "deliver", "text": core.phone_delivery(texts)}

    def http_urgent(self, p):
        """A linked PC chat's step hook, right after a tool call, while a Send now message waits: end
        the turn there. The chat's listening hook then hands the message over as the next turn."""
        sid = p.get("session_id")
        with self.lock:
            pc = self.pcs.get(sid)
            key = core.find_by_source(self.state, sid)
            if not (pc and key and pc.urgent and pc.inbox and pc.busy):
                return {}
            pc.urgent = False  # the flag file stays until the message is handed over: the wake hook needs it
            card = self._end_pc_turn(pc)[0]
            pc.hold_until = time.time() + WAKE_DELAY
        log.info("ending PC chat %s's turn for a Send now message", key)
        if card:
            self.tg.delete(self.chat_id, card)
        threading.Thread(target=self._route_if_stranded, args=(key, pc, 20), daemon=True).start()
        return {"stop": True}

    def _route_if_stranded(self, key, pc, after):
        """If no listening hook takes a PC chat's waiting messages within `after` seconds, route them again."""
        if self.stop_event.wait(after):
            return
        with self.lock:
            stranded = bool(pc.inbox) and not pc.busy and not self._listening(pc)
        if stranded:
            self._route_pc(key, pc)

    def http_permission(self, p):
        """A PC chat's PermissionRequest hook: ask on Telegram too. The first answer wins."""
        rid, sid = p.get("request_id"), p.get("session_id")
        tool, tool_input = p.get("tool_name") or "?", p.get("tool_input") or {}
        new = False
        with self.lock:
            key = core.find_by_source(self.state, sid)
            if not key or not rid:
                return {"decision": "none"}
            pc = self._pc(sid)
            entry = self.pending.get(rid)
            if entry is None:
                if pc.allow_all:
                    return {"decision": "allow"}
                label = core.chat_label(self.state["chats"][key])
                entry = {"event": threading.Event(), "decision": None, "run_id": None, "pc": pc, "msg": None,
                         "label": label, "tool": tool, "input": tool_input, "polling": 0,
                         "created": time.time(), "seen": time.time()}
                self.pending[rid] = entry
                pc.waiting += 1
                loud = pc.last_input == "phone"
                new = True
            entry["polling"] += 1
        if new:
            markup = {"inline_keyboard": [
                [{"text": "✅ Allow", "callback_data": f"ap:{rid}:allow"},
                 {"text": "❌ Deny", "callback_data": f"ap:{rid}:deny"}],
                [{"text": "✅ Allow everything this turn", "callback_data": f"ap:{rid}:all"}]]}
            log.info("PC chat %s: asking to %s", key, core.action_text(tool, tool_input)[:80])
            msg = self.send(f"{label}\n{core.approval_text(tool, tool_input)}\n"
                            "<i>Or answer in the app on your PC.</i>", markup, silent=not loud)
            entry["msg"] = msg["message_id"] if msg else None
            if not msg:
                with self.lock:
                    self._drop_approval(rid, entry)
                return {"decision": "none"}
        entry["event"].wait(LISTEN_HOLD)
        with self.lock:
            entry["polling"] -= 1
            entry["seen"] = time.time()
            if not entry["event"].is_set():
                return {"decision": "wait"}
            self._drop_approval(rid, entry)
        decision = entry["decision"]
        outcome = {
            "allow": core.approval_outcome(tool, tool_input, True),
            "all": core.approval_outcome(tool, tool_input, True) + " · and the rest of this turn",
            "deny": core.approval_outcome(tool, tool_input, False),
            "expired": "⌛ Still waiting in the app on your PC: " + core.action_text(tool, tool_input),
        }.get(decision)
        if entry["msg"] and outcome:
            self.tg.edit(self.chat_id, entry["msg"], f"{entry['label']}\n{html.escape(outcome)}")
        if decision in ("allow", "all"):
            return {"decision": "allow"}
        if decision == "deny":
            return {"decision": "deny",
                    "message": "The user denied this on Telegram. Don't retry it; ask what to do instead."}
        return {"decision": "none"}

    def http_approve(self, p):
        tool, tool_input = p.get("tool_name") or "?", p.get("tool_input") or {}
        with self.lock:
            task = self.current
            if not task or task.id != p.get("run_id") or task.cancelled:
                return {"decision": "deny", "reason": "This Telegram task is no longer running."}
            if self.state["auto"] or task.allow_all:
                return {"decision": "allow", "reason": "Auto-approved from Telegram."}
            aid = secrets.token_hex(4)
            entry = {"event": threading.Event(), "decision": None, "run_id": task.id}
            self.pending[aid] = entry
            task.waiting += 1
        text = f"{task.label}\n{core.approval_text(tool, tool_input)}"
        markup = {"inline_keyboard": [
            [{"text": "✅ Allow", "callback_data": f"ap:{aid}:allow"},
             {"text": "❌ Deny", "callback_data": f"ap:{aid}:deny"}],
            [{"text": "✅ Allow everything in this task", "callback_data": f"ap:{aid}:all"}]]}
        log.info("task %s: asking to %s", task.id[:8], core.action_text(tool, tool_input)[:80])
        msg = self.send(text, markup)
        if msg:
            entry["event"].wait(core.APPROVAL_TIMEOUT)
        with self.lock:
            self.pending.pop(aid, None)
            task.waiting -= 1
        decision = entry["decision"] or ("timeout" if msg else "unsent")
        if msg:
            outcome = {
                "allow": core.approval_outcome(tool, tool_input, True),
                "all": core.approval_outcome(tool, tool_input, True) + " · and the rest of this task",
                "deny": core.approval_outcome(tool, tool_input, False),
                "stopped": "⏹ Task stopped",
                "timeout": "⌛ No answer in 10 min, so denied: " + core.action_text(tool, tool_input),
            }.get(decision, decision)
            self.tg.edit(self.chat_id, msg["message_id"], f"{task.label}\n{html.escape(outcome)}")
        if decision in ("allow", "all"):
            return {"decision": "allow", "reason": "Approved on Telegram."}
        reasons = {"deny": "The user denied this on Telegram. Don't retry it; ask what to do instead.",
                   "timeout": "No answer on Telegram within 10 minutes, so this was denied.",
                   "unsent": "Couldn't reach Telegram to ask for approval, so this was denied.",
                   "stopped": "The user stopped this task."}
        return {"decision": "deny", "reason": reasons.get(decision, "Denied.")}


class _Server(ThreadingHTTPServer):
    allow_reuse_address = os.name != "nt"  # on Windows reuse would let a second copy share the port
    daemon_threads = True

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError):  # a hook that was stopped mid-wait: normal
            super().handle_error(request, client_address)


def _make_handler(bridge):
    routes = {"/link": bridge.http_link, "/notify": bridge.http_notify, "/approve": bridge.http_approve,
              "/listen": bridge.http_listen, "/permission": bridge.http_permission, "/urgent": bridge.http_urgent}
    failed = {"/listen": {"action": "exit"}, "/permission": {"decision": "none"},  # leave it to the app
              "/urgent": {"text": ""}}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_POST(self):
            if not secrets.compare_digest(self.headers.get("X-Bridge-Secret") or "", str(bridge.cfg["secret"])):
                return self._reply(403, {"error": "forbidden"})
            route = routes.get(self.path)
            if not route:
                return self._reply(404, {"error": "not found"})
            try:
                payload = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
            except ValueError:
                return self._reply(400, {"error": "bad json"})
            try:
                result = route(payload)
            except Exception:
                log.exception("%s failed", self.path)
                result = failed.get(self.path) or {
                    "decision": "deny", "reason": "The Telegram bridge hit an error.",
                    "text": "✗ The Telegram bridge hit an error. Details are in bridge.log."}
            self._reply(200, result)

        def _reply(self, code, obj):
            body = json.dumps(obj).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    return Handler


def _setup_logging():
    handler = logging.handlers.RotatingFileHandler(common.path("bridge.log"), maxBytes=1_000_000,
                                                   backupCount=2, encoding="utf-8")
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
    root = logging.getLogger()
    root.setLevel(logging.INFO)
    root.addHandler(handler)
    if sys.stdout:
        root.addHandler(logging.StreamHandler(sys.stdout))


def main():
    cfg = common.load_config()
    if not cfg or not cfg.get("bot_token") or not cfg.get("owner_id"):
        print("Not set up yet: run setup.bat first.")
        return 1
    _setup_logging()
    bridge = Bridge(cfg)
    try:
        bridge.start()
    except OSError:
        log.info("Port %s is busy, so the bridge is probably running already. Exiting.", cfg["port"])
        return 0
    with open(common.path("bridge.pid"), "w", encoding="utf-8") as f:
        f.write(str(os.getpid()))
    log.info("Bridge started (pid %s)", os.getpid())
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        bridge.shutdown()
    return 0


if __name__ == "__main__":
    sys.exit(main())

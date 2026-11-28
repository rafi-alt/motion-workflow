"""Pure logic for the Telegram bridge: formatting, parsing and chat state.

Nothing here touches the network, files or processes, so it is all unit-tested.
"""
import html
import json
import os
import re
import urllib.parse

APPROVAL_TIMEOUT = 600  # seconds an Allow / Deny request waits before it counts as Deny

# Added to Claude's instructions for every run started from Telegram.
PHONE_STYLE = """You are replying in Telegram. The user reads on a phone and has ADHD, so every reply must be quick to scan:
- First line: the outcome or answer in one plain sentence. No preamble, no restating the request.
- Then at most 5 short bullets, only if they add something. Bold only the one thing that matters most.
- Keep the whole reply under about 150 words. Put long material (code, diffs, full reports) in a file in the project and say where it is instead of pasting it.
- Ask at most one question per reply. When the user has to choose, end the reply with up to 3 options, each on its own line in double square brackets, written as the user's own reply, 1-4 words, for example:
[[Yes, fix it]]
[[Not now]]"""


def elapsed_text(seconds):
    s = int(seconds)
    return f"{s}s" if s < 60 else f"{s // 60}m {s % 60:02d}s"


# ---------------------------------------------------------------- commands

def parse_command(text):
    """'/use 2' -> ('use', '2'); plain text -> None."""
    if not text or not text.startswith("/"):
        return None
    head, _, rest = text.strip().partition(" ")
    cmd = head[1:].split("@", 1)[0].lower()
    if not cmd:
        return None
    return cmd, rest.strip()


# ---------------------------------------------------------------- labels

def folder_name(cwd):
    return os.path.basename(os.path.normpath(cwd or "")) or (cwd or "")


def chat_label(chat):
    """First line of every bot message: which chat it belongs to."""
    return f"💬 <b>{html.escape(chat.get('name') or folder_name(chat['cwd']))}</b>"


def chat_line(chat):
    """Name plus folder, for lists and the pinned 'talking to' message."""
    name = chat.get("name") or folder_name(chat["cwd"])
    folder = folder_name(chat["cwd"])
    out = f"<b>{html.escape(name)}</b>"
    if folder and folder != name:
        out += f" · {html.escape(folder)}"
    return out


_CHOICE_LINE = re.compile(r"^\s*(?:\[\[[^\[\]\n]{1,60}\]\]\s*)+$")


def extract_choices(text):
    """Split trailing [[option]] lines off a reply. Returns (body, up to 3 options)."""
    lines = (text or "").rstrip().split("\n")
    choices = []
    while lines and _CHOICE_LINE.match(lines[-1]):
        choices = re.findall(r"\[\[([^\[\]\n]{1,60})\]\]", lines.pop()) + choices
    choices = [c.strip() for c in choices if c.strip()]
    if not choices:
        return text, []
    return "\n".join(lines).rstrip(), choices[:3]


def progress_text(label, steps, elapsed, plan=None, show=3):
    """The live 'Working' card. With a task list: the list, current step in bold, and what Claude is
    doing right now. Without one: elapsed time and the last few steps."""
    took = elapsed_text(elapsed)
    if plan:
        done = sum(s["status"] == "completed" for s in plan)
        current = next((i for i, s in enumerate(plan) if s["status"] == "in_progress"), None)
        if done == len(plan):
            head = f"⏳ All steps done · {took}"
        else:
            head = f"⏳ Step {current + 1 if current is not None else done + 1} of {len(plan)} · {took}"
        lines = [label, head, ""]
        for s in plan:
            text = html.escape(_one_line(s["text"], 80))
            if s["status"] == "completed":
                lines.append(f"✅ {text}")
            elif s["status"] == "in_progress":
                lines.append(f"▶️ <b>{text}</b>")
            else:
                lines.append(f"◻️ {text}")
        if steps:
            lines += ["", f"Now: {html.escape(steps[-1])}"]
        return "\n".join(lines)
    lines = [label, f"⏳ Working · {took}"]
    if len(steps) > show:
        lines.append(f"<i>+{len(steps) - show} earlier steps</i>")
    shown = steps[-show:]
    for i, step in enumerate(shown):
        lines.append(f"{'▸' if i == len(shown) - 1 else '✓'} {html.escape(step)}")
    return "\n".join(lines)


# ---------------------------------------------------------------- the app's task list and next-step box

PLAN_TOOL = "mcp__ccd_turn__update_plan"
WRAP_UP_TOOL = "mcp__ccd_turn__wrap_up"
_PLUMBING = {"ToolSearch", "TodoWrite", "TaskCreate", "TaskUpdate", "TaskList", "TaskGet",
             "mcp__ccd_session__mark_chapter"}
_APP_ACTIONS = {"commit": "Commit", "create_pr": "Create PR", "merge": "Merge", "verify": "Verify",
                "fix_ci": "Fix CI", "address_comments": "Address comments", "resolve_conflicts": "Resolve conflicts"}


def is_plumbing(name):
    """Bookkeeping calls (task list, tool loading, chapters): not work worth showing as a step."""
    name = name or ""
    return name in _PLUMBING or name.startswith("mcp__ccd_turn__")


def _items(raw):
    return [{"text": str(i.get("content") or ""), "status": i.get("status") or "pending"}
            for i in raw if isinstance(i, dict)]


def apply_plan(plan, name, inp):
    """The task list after this tool call, or None when the call doesn't change it.
    Steps are {"text", "status"}; status is pending, in_progress or completed."""
    inp = inp or {}
    if name == "TodoWrite" and isinstance(inp.get("todos"), list):
        return _items(inp["todos"])
    if name == PLAN_TOOL and isinstance(inp.get("items"), list):
        return _items(inp["items"])
    if not plan or name not in (PLAN_TOOL, WRAP_UP_TOOL):
        return None
    new = [dict(s) for s in plan]
    current = next((i for i, s in enumerate(new) if s["status"] == "in_progress"), None)
    if name == WRAP_UP_TOOL or inp.get("advance"):
        if current is not None:
            new[current]["status"] = "completed"
        if name == PLAN_TOOL:
            following = next((i for i, s in enumerate(new) if s["status"] == "pending"), None)
            if following is not None:
                new[following]["status"] = "in_progress"
        return new
    for n in inp.get("done") or []:
        if isinstance(n, int) and 1 <= n <= len(new):
            new[n - 1]["status"] = "completed"
    start = inp.get("start")
    if isinstance(start, int) and 1 <= start <= len(new):
        for s in new:
            if s["status"] == "in_progress":
                s["status"] = "pending"
        new[start - 1]["status"] = "in_progress"
    return new


def steps_left(plan):
    return [s["text"] for s in plan or [] if s["status"] != "completed"]


def next_step(events):
    """The app's next-step box, from the turn's last wrap_up call: recap, question and button labels."""
    wrap = next((e for e in reversed(events) if e.get("kind") == "tool" and e.get("name") == WRAP_UP_TOOL), None)
    if not wrap:
        return None
    inp = wrap.get("input") or {}
    actions = inp.get("actions") or []
    if isinstance(actions, str):
        try:
            actions = json.loads(actions)
        except ValueError:
            actions = []
    buttons = []
    for a in actions if isinstance(actions, list) else []:
        if isinstance(a, dict):
            label = _APP_ACTIONS.get(a["action"]) if a.get("action") else a.get("label")
            if label:
                buttons.append(_one_line(label, 60))
    return {"recap": str(inp.get("recap") or "").strip(), "ask": str(inp.get("ask") or "").strip(),
            "buttons": buttons[:3]}


# ---------------------------------------------------------------- reply layout

FOLD_AT = 700  # characters: about 8 lines on a phone. Longer replies fold behind a tap.


def reply_layout(text, recap="", fold_at=FOLD_AT):
    """Split a reply into what shows at once and what folds away behind a tap ("" if nothing folds).
    A long reply shows the recap on top and folds the whole reply; without a recap, the first paragraph."""
    if len(text) <= fold_at:
        return text, ""
    if recap:
        return recap.strip(), text
    head, sep, rest = text.strip().partition("\n\n")
    if not sep or len(head) > fold_at or head.lstrip().startswith(("```", "|")):
        return text, ""
    return head.strip(), rest.strip()


def fold_html(md, title, flat=False):
    """Markdown inside a quote Telegram shows collapsed until you tap it. flat: bold and italic only,
    for when Telegram refuses code or links inside the quote."""
    inner = md_to_html(md)
    return f"<blockquote expandable><b>{html.escape(title)}</b>\n{flatten_html(inner) if flat else inner}</blockquote>"


def flatten_html(s):
    """Only bold and italic kept, for places Telegram allows nothing else (inside a quote).
    Links keep their address in brackets."""
    def link(m):
        url, text = m.group(1), m.group(2)
        return text if html.unescape(text) == html.unescape(url) else f"{text} ({url})"
    s = re.sub(r'<a href="([^"]*)">(.*?)</a>', link, s, flags=re.S)
    return re.sub(r"<(?!/?[bi]>)/?[a-z][^>]*>", "", s)


# ---------------------------------------------------------------- markdown -> Telegram HTML

_FENCE = re.compile(r"```([\w+#.-]*)[^\n]*\n(.*?)```", re.S)
_TABLE = re.compile(r"(?m)(?:^\|.*\|[ \t]*(?:\n|$))+")


def md_to_html(md):
    """Convert the Markdown Claude writes into the HTML subset Telegram accepts."""
    stash = []

    def keep(fragment):
        stash.append(fragment)
        return f"\x00{len(stash) - 1}\x00"

    def esc(s):
        return html.escape(s, quote=False)

    def fence(m):
        lang, code = m.group(1), m.group(2).rstrip("\n")
        cls = f' class="language-{lang}"' if lang else ""
        return keep(f"<pre><code{cls}>{esc(code)}</code></pre>")

    def table(m):
        block = m.group(0)
        trail = "\n" if block.endswith("\n") else ""
        return keep(f"<pre>{esc(block.rstrip(chr(10)))}</pre>") + trail

    text = _FENCE.sub(fence, md)
    text = _TABLE.sub(table, text)
    text = re.sub(r"`([^`\n]+)`", lambda m: keep(f"<code>{esc(m.group(1))}</code>"), text)
    text = re.sub(r"\[([^\]\n]+)\]\((https?://[^)\s]+)\)",
                  lambda m: keep(f'<a href="{html.escape(m.group(2))}">{esc(m.group(1))}</a>'), text)
    text = re.sub(r"\[([^\]\n]+)\]\(([^)\s]+)\)", r"\1", text)  # a file on the PC: just its name
    text = esc(text)
    text = re.sub(r"(?m)^#{1,6}\s+(.+?)\s*#*\s*$", r"<b>\1</b>", text)
    text = re.sub(r"\*\*([^\n]+?)\*\*", r"<b>\1</b>", text)
    text = re.sub(r"(?<![\w*])\*(?![\s*])([^*\n]+?)(?<!\s)\*(?![\w*])", r"<i>\1</i>", text)
    text = re.sub(r"(?m)^(\s*)[-*]\s+", r"\1• ", text)
    return re.sub(r"\x00(\d+)\x00", lambda m: stash[int(m.group(1))], text)


def split_text(text, limit=3000):
    """Split Markdown into chunks <= limit, closing and reopening code fences at the cut."""
    if len(text) <= limit:
        return [text]
    chunks, cur, cur_len = [], [], 0
    in_fence, fence_open = False, ""
    room = max(limit - 8, 1)  # leave space for a closing fence
    for line in text.split("\n"):
        pieces = [line[i:i + room] for i in range(0, len(line), room)] or [""]
        for n, piece in enumerate(pieces):
            glue = 0 if n else 1  # pieces of one long line are joined without newline
            if cur and cur_len + len(piece) + glue > room:
                body = _join(cur)
                if in_fence:
                    body += "\n```"
                chunks.append(body)
                cur = [(fence_open, 1)] if in_fence else []
                cur_len = len(fence_open) + 1 if in_fence else 0
                glue = 1 if cur else 0
            cur.append((piece, glue if cur else 1))
            cur_len += len(piece) + glue
            if n == 0 and piece.lstrip().startswith("```"):
                in_fence, fence_open = (False, "") if in_fence else (True, piece.strip())
    if cur:
        chunks.append(_join(cur))
    return chunks


def _join(parts):
    out = []
    for i, (piece, newline) in enumerate(parts):
        out.append(("\n" if (i and newline) else "") + piece)
    return "".join(out)


# ---------------------------------------------------------------- tool descriptions

def _base(path):
    p = str(path or "").rstrip("/\\")
    return re.split(r"[/\\]", p)[-1] or p


def _one_line(s, n):
    s = " ".join(str(s or "").split())
    return s if len(s) <= n else s[: n - 1] + "…"


def describe_tool(name, inp):
    """Short status line for the 'Working…' message."""
    inp = inp or {}
    if name in ("Bash", "PowerShell"):
        if inp.get("description"):
            return _one_line(inp["description"], 80)
        return "Running " + _one_line(inp.get("command"), 70)
    if name in ("Edit", "MultiEdit", "NotebookEdit"):
        return "Editing " + _base(inp.get("file_path") or inp.get("notebook_path"))
    if name == "Write":
        return "Writing " + _base(inp.get("file_path"))
    if name == "Read":
        return "Reading " + _base(inp.get("file_path"))
    if name in ("Glob", "Grep", "LS"):
        return "Searching files"
    if name == "WebSearch":
        return "Searching the web: " + _one_line(inp.get("query"), 60)
    if name == "WebFetch":
        return "Reading " + _one_line(re.sub(r"^https?://", "", str(inp.get("url", ""))).split("/")[0], 60)
    if name in ("Task", "Agent"):
        return "Sub-agent: " + _one_line(inp.get("description"), 60)
    if name == "TodoWrite":
        return "Updating its task list"
    if name == "Skill":
        return "Loading skill " + _one_line(inp.get("skill"), 40)
    if name and name.startswith("mcp__"):  # mcp__<server>__<tool>: the server is often just an id
        parts = name.split("__")
        server, tool = (parts[1] if len(parts) > 2 else ""), parts[-1].replace("_", " ").replace("-", " ")
        if "browser" in server.lower() or "chrome" in server.lower():
            return f"Browser: {tool}"
        return f"Using {tool}"
    return f"Using {name}"


def action_text(name, inp):
    """Short lowercase description of what a tool call does: 'run git push', 'edit a.css'."""
    inp = inp or {}
    if name in ("Bash", "PowerShell"):
        return "run " + _one_line(inp.get("command"), 60)
    if name in ("Edit", "MultiEdit", "NotebookEdit"):
        return "edit " + _base(inp.get("file_path") or inp.get("notebook_path"))
    if name == "Write":
        return "write " + _base(inp.get("file_path"))
    if name == "WebFetch":
        return "open " + re.sub(r"^https?://", "", str(inp.get("url", ""))).split("/")[0]
    return f"use {name}"


def approval_outcome(name, inp, allowed):
    """What an approval card shrinks to after you tap."""
    return f"{'✅ Allowed' if allowed else '❌ Denied'}: {action_text(name, inp)}"


def _clip(s, n):
    s = str(s or "")
    return s if len(s) <= n else s[:n] + "\n… (cut)"


def approval_text(name, inp):
    """HTML body of an Allow / Deny request."""
    inp = inp or {}
    e = lambda s: html.escape(str(s), quote=False)  # noqa: E731
    if name in ("Bash", "PowerShell"):
        out = f"🔐 <b>Run this command?</b> ({e(name)})\n<pre>{e(_clip(inp.get('command'), 1500))}</pre>"
        if inp.get("description"):
            out += f"\n{e(_one_line(inp['description'], 200))}"
        return out
    if name == "Write":
        return (f"🔐 <b>Write this file?</b>\n<code>{e(inp.get('file_path'))}</code>\n"
                f"<pre>{e(_clip(inp.get('content'), 600))}</pre>")
    if name == "Edit":
        diff = f"- {_clip(inp.get('old_string'), 400)}\n+ {_clip(inp.get('new_string'), 400)}"
        return f"🔐 <b>Edit this file?</b>\n<code>{e(inp.get('file_path'))}</code>\n<pre>{e(diff)}</pre>"
    if name in ("MultiEdit", "NotebookEdit"):
        path = inp.get("file_path") or inp.get("notebook_path")
        return f"🔐 <b>Edit this file?</b>\n<code>{e(path)}</code>"
    if name == "WebFetch":
        return f"🔐 <b>Open this web page?</b>\n{e(inp.get('url'))}"
    body = json.dumps(inp, ensure_ascii=False, indent=1)
    return f"🔐 <b>Use {e(name)}?</b>\n<pre>{e(_clip(body, 800))}</pre>"


# ---------------------------------------------------------------- claude stream-json

def parse_result(line):
    """The end of a turn in `claude -p` stream-json output: the reply text, or None for any other line."""
    try:
        d = json.loads(line)
    except (ValueError, TypeError):
        return None
    if not isinstance(d, dict) or d.get("type") != "result":
        return None
    return {"text": d.get("result") or "", "is_error": bool(d.get("is_error")), "session_id": d.get("session_id")}


# ---------------------------------------------------------------- chat state

def new_state():
    return {"chats": {}, "active": None, "next_id": 1, "auto": False, "msg_map": {}, "offset": 0}


def _new_key(state):
    key = str(state["next_id"])
    state["next_id"] += 1
    return key


def find_by_source(state, session_id):
    for key, chat in state["chats"].items():
        if session_id and chat.get("source_session") == session_id:
            return key
    return None


def link_pc_chat(state, session_id, cwd, name=None):
    """Link a Claude Code chat on the PC. Returns (key, created)."""
    key = find_by_source(state, session_id)
    created = key is None
    if created:
        key = _new_key(state)
        state["chats"][key] = {"kind": "pc", "name": name or folder_name(cwd), "cwd": cwd,
                               "source_session": session_id, "session": None}
    else:
        chat = state["chats"][key]
        if name:
            chat["name"] = name
        if cwd:
            chat["cwd"] = cwd
    # The PC turn that ran /claudebot-start will itself finish; don't forward that reply.
    state["chats"][key]["skip_notify"] = True
    state["active"] = key
    return key, created


def unlink_pc_chat(state, session_id):
    key = find_by_source(state, session_id)
    if key:
        remove_chat(state, key)
    return key


def add_phone_chat(state, cwd, name=None):
    key = _new_key(state)
    state["chats"][key] = {"kind": "phone", "name": name or folder_name(cwd), "cwd": cwd,
                           "source_session": None, "session": None}
    state["active"] = key
    return key


def remove_chat(state, key):
    chat = state["chats"].pop(key, None)
    if state.get("active") == key:
        state["active"] = None
    for mid in [m for m, k in state["msg_map"].items() if k == key]:
        del state["msg_map"][mid]
    return chat


def remember_message(state, message_id, key, cap=300):
    m = state["msg_map"]
    m[str(message_id)] = key
    while len(m) > cap:
        del m[next(iter(m))]


def chat_for_message(state, message_id):
    key = state["msg_map"].get(str(message_id))
    return key if key in state["chats"] else None


def on_pc_reply(state, session_id, cwd=None):
    """A Claude Code chat on the PC finished a reply. Returns the chat key to notify, or None."""
    key = find_by_source(state, session_id)
    if not key:
        return None
    chat = state["chats"][key]
    if cwd:
        chat["cwd"] = cwd
    if chat.pop("skip_notify", False):
        return None
    return key


def resume_args(chat):
    if chat.get("kind") == "pc" and chat.get("source_session"):
        return ["--resume", chat["source_session"]]  # the PC chat's own conversation, never a copy
    if chat.get("session"):
        return ["--resume", chat["session"]]
    return []


# ---------------------------------------------------------------- transcripts, outputs, phone messages

def _block_text(content):
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "\n".join(b.get("text", "") for b in content if isinstance(b, dict) and b.get("type") == "text")
    return ""


def _block_images(content):
    """(media type, base64 data) of each picture in a tool result: what Claude saw."""
    images = []
    for b in content if isinstance(content, list) else []:
        if isinstance(b, dict) and b.get("type") == "image":
            src = b.get("source") or {}
            data = src.get("data") or b.get("data")
            if data:
                images.append((src.get("media_type") or b.get("mimeType") or "image/png", data))
    return images


def transcript_events(line):
    """What one line of a Claude transcript (or of its stream-json output) means for the chat."""
    try:
        d = json.loads(line)
    except (ValueError, TypeError):
        return []
    if not isinstance(d, dict) or d.get("isSidechain") or d.get("isMeta"):
        return []
    t = d.get("type")
    if t == "system" and d.get("subtype") in ("stop_hook_summary", "turn_duration"):
        return [{"kind": "turn_end"}]
    content = (d.get("message") or {}).get("content")
    events = []
    if t == "assistant" and isinstance(content, list):
        for b in content:
            if not isinstance(b, dict):
                continue
            if b.get("type") == "text" and b.get("text", "").strip():
                events.append({"kind": "text", "text": b["text"]})
            elif b.get("type") == "tool_use":
                events.append({"kind": "tool", "id": b.get("id"), "name": b.get("name"), "input": b.get("input"),
                               "text": describe_tool(b.get("name"), b.get("input"))})
        return events
    if t != "user":
        return []
    if isinstance(content, list):
        for b in content:
            if isinstance(b, dict) and b.get("type") == "tool_result":
                event = {"kind": "tool_result", "id": b.get("tool_use_id"), "text": _block_text(b.get("content"))}
                images = _block_images(b.get("content"))
                if images:
                    event["images"] = images
                events.append(event)
        if events:
            return events
    text = _block_text(content).strip()
    if text.startswith("<task-notification>"):
        return [{"kind": "wake"}]
    if text.startswith("[Request interrupted"):
        return [{"kind": "interrupted"}]
    if not text or text.startswith(("<", "Caveat:")):
        return []
    return [{"kind": "prompt", "text": text}]


_KINDS = {
    ".png": "photo", ".jpg": "photo", ".jpeg": "photo", ".webp": "photo", ".gif": "animation",
    ".mp4": "video", ".mov": "video", ".webm": "video", ".m4v": "video",
    ".mp3": "audio", ".m4a": "audio", ".ogg": "audio", ".wav": "document",
    ".pdf": "document", ".svg": "document", ".docx": "document", ".pptx": "document", ".xlsx": "document",
    ".key": "document", ".csv": "document", ".zip": "document", ".psd": "document", ".ai": "document",
    ".fig": "document", ".aep": "document", ".prproj": "document", ".blend": "document", ".glb": "document",
}
_ARTIFACT_URL = re.compile(r"https://claude\.ai/(?:code/)?artifact/[\w-]+")
_EXTS = "|".join(sorted((e[1:] for e in _KINDS), key=len, reverse=True))
_PATH_IN_TEXT = re.compile(
    r"\]\(<([^>\n]+)>\)"  # [name](<D:/a folder/x.png>)
    r"|\]\(([^)\s]+)\)"  # [name](D:/folder/x.png)
    r"|`([^`\n]+)`"  # `D:\a folder\x.mp4`
    rf"|(?<![\w/\\])([A-Za-z]:[\\/][^\n<>\"'`|*?]*?\.(?:{_EXTS}))(?!\w)",  # D:\a folder\x.mp4, up to its extension
    re.IGNORECASE)


def output_kind(path, explicit=False):
    """How a file goes to Telegram: photo, animation, video, audio, document, or None (not sent).
    Files Claude explicitly sends you always go, as a document if nothing better fits."""
    kind = _KINDS.get(os.path.splitext(str(path or ""))[1].lower())
    return kind or ("document" if explicit else None)


def collect_outputs(events, final_text=""):
    """Files and links one reply produced. Files are (path, source): write, send or text."""
    files, links, names = [], [], {}
    for e in events:
        if e["kind"] == "tool":
            name, inp = e.get("name"), e.get("input") or {}
            names[e.get("id")] = name
            if name == "Write" and inp.get("file_path"):
                files.append((inp["file_path"], "write"))
            elif name == "SendUserFile":
                files += [(f, "send") for f in inp.get("files") or [] if isinstance(f, str)]
        elif e["kind"] == "tool_result" and names.get(e.get("id")) == "Artifact":
            links += _ARTIFACT_URL.findall(e.get("text") or "")
    for m in _PATH_IN_TEXT.finditer(final_text or ""):
        p = re.sub(r":\d+$", "", next(g for g in m.groups() if g).strip())
        p = urllib.parse.unquote(p) if "%" in p else p
        if not p.startswith(("http:", "https:", "#")) and output_kind(p):
            files.append((p, "text"))
    seen, unique = set(), []
    for p, source in files:
        k = os.path.normcase(os.path.normpath(p))
        if k not in seen:
            seen.add(k)
            unique.append((p, source))
    return unique, list(dict.fromkeys(links))


def collect_previews(events):
    """Pictures Claude looked at in one reply (its own previews, screenshots), in the order of its last
    look at each. Each is {"path": the file it opened, or None, "type": media type, "data": base64}."""
    calls, found = {}, {}
    for e in events:
        if e["kind"] == "tool":
            calls[e.get("id")] = (e.get("name"), e.get("input") or {})
        elif e["kind"] == "tool_result" and e.get("images"):
            name, inp = calls.get(e.get("id"), (None, {}))
            path = inp.get("file_path") if name == "Read" else None
            if path and "telegram-uploads" in re.split(r"[\\/]", path):
                continue  # you sent it from your phone
            for kind, data in e["images"]:
                k = os.path.normcase(os.path.normpath(path)) if path else data
                found.pop(k, None)  # a second look moves it to the end
                found[k] = {"path": path, "type": kind, "data": data}
    return list(found.values())


def phone_delivery(messages):
    """What the PC chat's Claude receives when you message it from Telegram."""
    text = "\n\n".join(m.strip() for m in messages)
    quote = " / ".join(" ".join(m.split()) for m in messages)
    quote = quote if len(quote) <= 100 else quote[:99] + "…"
    return (f"{text}\n\n(Answer it here as usual: the bridge sends your reply to their phone. "
            f"Start your reply with this line, so the message also shows in this chat:\n> 📱 {quote})")


def strip_phone_echo(text):
    """Drop the '> 📱 …' line Claude starts a PC reply with, since Telegram already shows your message."""
    lines = (text or "").lstrip().split("\n")
    if not (lines and lines[0].startswith(">") and "📱" in lines[0]):
        return text
    i = 0
    while i < len(lines) and lines[i].startswith(">"):
        i += 1
    return "\n".join(lines[i:]).strip()


# ---------------------------------------------------------------- Claude's "/" commands on Telegram

MENU_LIMIT = 100  # Telegram's "/" menu holds at most this many
_BRIDGE_OWN = ("claudebot-start", "claudebot-end")  # linking is the bridge's job, not a message to Claude


def tg_command(name):
    """A Claude command's name the way Telegram allows: a-z, 0-9 and _. 'design-review' -> 'design_review'."""
    return re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")


def _listed(commands):
    return [c for c in commands if not c["name"].startswith("_") and c["name"] not in _BRIDGE_OWN]


def command_aliases(commands, reserved=()):
    """{what you can type after "/" on Telegram: Claude's command name}. A plugin's skill also answers to
    its own name ('brainstorming' for 'superpowers:brainstorming') when nothing else has it. A name the
    bridge uses itself gets 'claude_' in front ('/claude_status')."""
    aliases = {}

    def add(alias, name):
        alias = f"claude_{alias}" if alias in reserved else alias
        if alias and alias not in aliases:
            aliases[alias] = name

    listed = _listed(commands)
    for c in listed:
        add(tg_command(c["name"]), c["name"])
    for c in listed:
        for short in [c["name"].split(":", 1)[1]] if ":" in c["name"] else []:
            add(tg_command(short), c["name"])
        for short in c.get("aliases") or []:
            add(tg_command(short), c["name"])
    return aliases


def resolve_command(typed, commands, aliases):
    """The Claude command you meant by "/typed", or None."""
    name = typed.lower()
    for c in _listed(commands):
        if c["name"].lower() == name:
            return c
    name = aliases.get(tg_command(typed))
    return next((c for c in commands if c["name"] == name), None)


def menu_name(name, aliases):
    """The shortest name Telegram can show for this command (32 characters at most), or None."""
    fits = [a for a, n in aliases.items() if n == name and len(a) <= 32]
    return min(fits, key=len) if fits else None


def short_description(command, limit=80):
    """The first sentence of a command's description, without its '(user)' style tags."""
    d = re.sub(r"^\([^)]*\)\s*", "", command.get("description") or "")
    d = re.sub(r"(\s*\([^()]*\))+\s*$", "", d)
    d = " ".join(re.split(r"(?<=[.!?])\s", d, maxsplit=1)[0].split()).rstrip(".")
    return (d if len(d) <= limit else d[:limit - 1].rstrip() + "…") or command["name"]


def command_menu(own, commands, aliases, usage, limit=MENU_LIMIT):
    """Telegram's "/" menu: the bridge's own commands, then Claude's, the ones you use most first."""
    menu = list(own)
    listed = _listed(commands)
    for c in sorted(listed, key=lambda c: (-usage.get(c["name"], 0), listed.index(c))):
        alias = menu_name(c["name"], aliases)
        if alias and len(menu) < limit:
            menu.append((alias, short_description(c)))
    return menu


def _group(command):
    name = command["name"]
    if ":" in name:
        return name.split(":", 1)[0].replace("-", " ").capitalize()
    if command.get("builtin"):
        return "Claude Code"
    return "gstack" if "(gstack)" in (command.get("description") or "") else "Yours"


def _tap(command, aliases):
    """A name you tap to send, or, when Telegram can't make it a command, one you tap to copy."""
    name = command["name"]
    alias = menu_name(name, aliases)
    if alias:
        return f"/{alias}"
    short = name.split(":", 1)[-1]
    typed = short if aliases.get(tg_command(short)) == name else name
    return f"<code>/{html.escape(typed)}</code>"


def _pack(header, blocks, limit=4000):
    """Blocks of HTML in as few messages as fit Telegram's 4096 characters."""
    messages, current = [], header
    for block in blocks:
        while len(block) > limit:  # one huge group: split it at a separator
            cut = block.rfind(" · ", 0, limit - 20)
            if current:
                messages.append(current)
            messages.append(block[:cut] + "</blockquote>")
            block, current = "<blockquote expandable>" + block[cut + 3:], ""
        if current and len(current) + len(block) + 2 > limit:
            messages.append(current)
            current = ""
        current = f"{current}\n\n{block}" if current else block
    return messages + ([current] if current else [])


def skills_messages(commands, aliases, query=""):
    """/skills: Claude's commands and skills in groups, or the ones matching a word. Tap one to run it."""
    listed = _listed(commands)
    if query:
        words = query.lower().split()
        hits = [c for c in listed
                if all(w in (c["name"] + " " + (c.get("description") or "")).lower() for w in words)]
        hits.sort(key=lambda c: (not all(w in c["name"].lower() for w in words), listed.index(c)))
        if not hits:
            return [f"Nothing matches “{html.escape(query)}”. Send /skills for the whole list."]
        lines = [f"{_tap(c, aliases)} — {html.escape(short_description(c), quote=False)}" for c in hits[:20]]
        more = f"\n…and {len(hits) - 20} more. Add a word to narrow it." if len(hits) > 20 else ""
        return [f"<b>{len(hits)} match “{html.escape(query)}”</b>\n" + "\n".join(lines) + more]
    groups = {}
    for c in listed:
        groups.setdefault(_group(c), []).append(c)
    middle = sorted(g for g in groups if g not in ("Yours", "gstack", "Claude Code"))
    blocks = [f"<blockquote expandable><b>{html.escape(g)}</b> · {len(groups[g])}\n"
              + " · ".join(_tap(c, aliases) for c in groups[g]) + "</blockquote>"
              for g in ["Yours"] + middle + ["gstack", "Claude Code"] if g in groups]
    header = (f"<b>Claude's commands</b> · {len(listed)}\nTap one to run it in the current chat. "
              "<code>/skills word</code> finds one.")
    return _pack(header, blocks)


def app_only(command, skills):
    """A Claude Code command (not a skill): the Claude app runs it, so it can't reach a chat open there.
    skills: the skill names Claude reported, or None when not known yet."""
    return bool(command.get("builtin") and skills is not None and command["name"] not in skills)


def _server_name(name):
    return re.sub(r"^(claude\.ai |plugin:[^:]+:)", "", name)


def tools_text(tools, servers, own_tool="mcp__tgbridge__approve"):
    """/tools: the services Claude can reach and the tools it has, by where they come from.
    tools: names from Claude's last run from Telegram, or None when not known yet."""
    marks = {"connected": "✅", "needs-auth": "⚠️", "failed": "❌"}
    notes = {"needs-auth": ": needs sign-in (type /mcp in the Claude app)", "failed": ": failed to start",
             "pending": ": still connecting", "disabled": ": turned off"}
    lines = ["<b>Connected services</b>"]
    for s in servers:
        status = s.get("status")
        lines.append(f"{marks.get(status, '…')} {html.escape(_server_name(s['name']))}{notes.get(status, '')}")
    if not servers:
        lines.append("None.")
    if tools is None:
        lines.append("\nClaude's own tools (Read, Bash, Edit…) show here after it runs a task from Telegram.")
    else:
        own_server = own_tool.split("__")[1]
        builtin = [t for t in tools if not t.startswith("mcp__")]
        by_server = {}
        for t in tools:
            parts = t.split("__")
            if t.startswith("mcp__") and len(parts) >= 3 and parts[1] != own_server:
                by_server.setdefault(parts[1], []).append(parts[2])
        lines.append(f"\n<blockquote expandable><b>Claude Code</b> · {len(builtin)}\n"
                     + html.escape(" · ".join(builtin)) + "</blockquote>")
        for server, names in by_server.items():
            label = re.sub(r"^claude_ai_", "", server).replace("_", " ")
            lines.append(f"<blockquote expandable><b>{html.escape(label)}</b> · {len(names)}\n"
                         + html.escape(" · ".join(names)) + "</blockquote>")
    lines.append("\nClaude picks its tools itself, so there's nothing to tap here.")
    return "\n".join(lines)

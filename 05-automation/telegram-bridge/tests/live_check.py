"""Manual check against the REAL Claude CLI (uses a little of your Claude usage). Telegram is faked.

  python tests/live_check.py            STEPS=1,3 python tests/live_check.py   runs only those steps

1. round trip: a phone-sized answer, progress card removed
2. approval: an "ask" rule in project settings reaches the Telegram buttons; Allow lets it run
3. a message sent while Claude works joins the same task
4. /claudebot-start and /claudebot-end through real Claude (project-level copies of the commands)
5. a PC chat that isn't open continues its own conversation in the background (no copy)
6. one chat on both ends: a real Claude chat with the real hooks, as the Claude app runs it. A phone message
   wakes it, its reply comes back without the echo line, a typed prompt is mirrored, a file it writes is
   sent, and an approval it asks for is answered from Telegram; then Send now reaches it mid-turn
7. Send now interrupts a task the bridge runs: the waiting message is answered at once, no error shown
8. which task list tool Claude has when the bridge runs it (so its card can show the list)
9. a picture Claude opens arrives as a preview, and a file it names in a folder with spaces is sent
10. Claude's own "/" commands: the menu, /skills, a skill and a Claude Code command run from Telegram, /tools
"""
import json
import logging
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time

TESTS = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(TESTS)
sys.path.insert(0, APP)
sys.path.insert(0, TESTS)

from fake_telegram import OWNER, FakeTelegram  # noqa: E402
from test_bridge import free_port  # noqa: E402

QUIET = ("⏳", "🔐", "📥", "🕓", "📍", "New chat", "💻 You:")


def step(name):
    print(f"\n=== {name}", flush=True)


def wait_call(tg, mark, test, method="sendMessage", timeout=240):
    """First `method` call after call index `mark` whose params pass test."""
    deadline = time.time() + timeout
    with tg.cond:
        while time.time() < deadline:
            for m, p in tg.calls[mark:]:
                if m == method and test(p):
                    return p
            tg.cond.wait(0.2)
    sent = [p.get("text", "")[:120] for m, p in tg.calls[mark:] if m == "sendMessage"]
    raise AssertionError(f"no matching {method} within {timeout}s; sent since: {sent}")


def answer_after(tg, mark, needle="💬", timeout=240):
    return wait_call(tg, mark, lambda p: needle in (p.get("text") or "")
                     and not any(s in p.get("text", "") for s in QUIET), timeout=timeout)


def png(path, rgb, size=64):
    """A plain one-colour PNG, standard library only."""
    import struct
    import zlib
    rows = b"".join(b"\x00" + bytes(rgb) * size for _ in range(size))

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
                + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b""))


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # emoji in the output, also when it goes to a file
    logging.basicConfig(level=logging.INFO, format="  [bridge] %(message)s")
    home = tempfile.mkdtemp(prefix="tglive-")
    work = os.path.join(home, "project")
    os.makedirs(os.path.join(work, ".claude"))
    with open(os.path.join(work, ".claude", "settings.json"), "w", encoding="utf-8") as f:
        json.dump({"permissions": {"ask": ["Bash(echo approval-ok:*)"]}}, f)
    os.environ["TG_BRIDGE_HOME"] = home
    tg = FakeTelegram()
    claude_exe = shutil.which("claude")
    cfg = {"bot_token": tg.token, "bot_username": "testbot", "owner_id": OWNER, "chat_id": OWNER,
           "port": free_port(), "secret": "live", "default_folder": work, "api_base": tg.base,
           "claude_cmd": [claude_exe], "poll_timeout": 1, "idle_seconds": 20}
    with open(os.path.join(home, "config.json"), "w", encoding="utf-8") as f:
        json.dump(cfg, f)
    import bridge
    import common
    import install
    b = bridge.Bridge(cfg)
    b.start()
    steps = os.environ.get("STEPS", "1,2,3,4,5,6,7,8").split(",")

    def say(text):
        mark = len(tg.calls)
        tg.push_message(text)
        return mark

    try:
        say(f"/new {work}")
        if "1" in steps:
            step("1. round trip")
            mark = say("In two short sentences: what is a hash map?")
            answer = answer_after(tg, mark)
            print(answer["text"])
            card = wait_call(tg, mark, lambda p: "⏳ Working" in (p.get("text") or ""))
            wait_call(tg, mark, lambda p: p.get("message_id") == card["_message_id"], "deleteMessage", 10)
            print("progress card shown quietly, then removed:", bool(card.get("disable_notification")))

        if "2" in steps:
            step("2. approval through the permission prompt tool")
            mark = say("Use the Bash tool to run exactly: echo approval-ok 42 . Then tell me the output.")
            ask = wait_call(tg, mark, lambda p: "🔐" in (p.get("text") or ""))
            print("approval card:", ask["text"][:200].replace("\n", " | "))
            tg.push_callback(ask["reply_markup"]["inline_keyboard"][0][0]["callback_data"])
            print("answer:", answer_after(tg, mark)["text"][:300])
            edit = wait_call(tg, mark, lambda p: p.get("message_id") == ask["_message_id"], "editMessageText", 10)
            print("card shrank to:", edit["text"].replace("\n", " | "))

        if "3" in steps:
            step("3. a message sent mid-task joins it")
            mark = say("Use the Bash tool to run: sleep 15 && echo slept . Then report the output in one line.")
            wait_call(tg, mark, lambda p: "⏳ Working" in (p.get("text") or ""))
            time.sleep(4)
            pid = b.current.proc.pid
            say("Also, what is 17+25? Answer in one line.")
            print("note:", wait_call(tg, mark, lambda p: "📥" in (p.get("text") or ""))["text"].replace("\n", " | "))
            first = answer_after(tg, mark)
            print("first answer:", first["text"][:200].replace("\n", " | "))
            first_at = next(i for i, (_, p) in enumerate(tg.calls) if p is first)
            second = answer_after(tg, first_at + 1)
            print("second answer:", second["text"][:200].replace("\n", " | "))
            print("same Claude process:", b.current is not None and b.current.proc.pid == pid)

        if "4" in steps:
            step("4. /claudebot-start and /claudebot-end through real Claude")
            for name, text in install.skill_texts(os.path.join(APP, "link.py")).items():
                os.makedirs(os.path.join(work, ".claude", "skills", name), exist_ok=True)
                with open(os.path.join(work, ".claude", "skills", name, "SKILL.md"), "w", encoding="utf-8") as f:
                    f.write(text)

            def claude(*args):
                out = subprocess.run([claude_exe, "-p", *args, "--output-format", "json"], cwd=work,
                                     capture_output=True, text=True, encoding="utf-8", timeout=240)
                return json.loads(out.stdout or "{}") or {"result": out.stderr}

            mark = len(tg.calls)
            started = claude("/claudebot-start Live test")
            print("start said:", started.get("result", "")[:200])
            wait_call(tg, mark, lambda p: "🔗" in (p.get("text") or ""), timeout=30)
            ended = claude("/claudebot-end", "--resume", started["session_id"])
            print("end said:", ended.get("result", "")[:200])
            print("linked PC chats left:", [c["name"] for c in b.state["chats"].values() if c["kind"] == "pc"])

        if "5" in steps:
            step("5. a closed PC chat continues its own conversation")
            out = subprocess.run([claude_exe, "-p", "Remember this word for later: kiwi. Reply with just OK.",
                                  "--output-format", "json"], cwd=work, capture_output=True, text=True,
                                 encoding="utf-8", timeout=240)
            original = json.loads(out.stdout)["session_id"]
            b.session_running = lambda sid: False  # as if the Claude app were closed
            mark = len(tg.calls)
            b.http_link({"action": "start", "session_id": original, "cwd": work, "name": "Closed chat"})
            b.http_notify({"session_id": original, "cwd": work, "message": ""})  # the linking turn ends
            b.stop_current(announce=False)
            time.sleep(2)
            mark = say("Which word did I ask you to remember? Answer with just the word.")
            print("answer:", answer_after(tg, mark)["text"][:200].replace("\n", " | "))
            with b.lock:
                key = b.state["active"]
                print("still the same conversation:", b.state["chats"][key]["session"] == original)
            del b.session_running

        if "6" in steps:
            step("6. one chat on both ends, through the real hooks")
            with open(os.path.join(work, ".claude", "settings.json"), "w", encoding="utf-8") as f:
                json.dump(install.add_hooks({"permissions": {"ask": ["Bash(echo approval-ok:*)"],
                                                             "allow": ["Bash(python -c:*)"]}},
                                            common.hook_command), f)
            env = common.child_env(os.environ, set())
            app = subprocess.Popen(
                [claude_exe, "--input-format", "stream-json", "--output-format", "stream-json", "--verbose",
                 "--permission-prompt-tool", "stdio", "--permission-mode", "acceptEdits",
                 "--setting-sources", "project", "--model", "claude-haiku-5-5"],
                cwd=work, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env=env,
                text=True, encoding="utf-8", errors="replace")
            lines, results = [], []

            def read():
                for raw in app.stdout:
                    try:
                        d = json.loads(raw)
                    except ValueError:
                        continue
                    lines.append(d)
                    if d.get("type") == "result":
                        results.append(d.get("result") or "")

            threading.Thread(target=read, daemon=True).start()

            def type_in_app(text):
                app.stdin.write(json.dumps({"type": "user", "message": {"role": "user", "content": text}}) + "\n")
                app.stdin.flush()

            def wait_for(test, timeout=240):
                deadline = time.time() + timeout
                while time.time() < deadline:
                    if test():
                        return
                    time.sleep(0.3)
                raise AssertionError("timed out")

            try:
                type_in_app("Reply with just: ready")
                wait_for(lambda: any(d.get("session_id") for d in lines))
                sid = next(d["session_id"] for d in lines if d.get("session_id"))
                b.http_link({"action": "start", "session_id": sid, "cwd": work, "name": "App chat"})
                wait_for(lambda: len(results) >= 1)
                wait_for(lambda: b.pcs[sid].polling > 0, 60)
                print("the chat is listening after its first reply")

                mark = say("What is 6 times 7? Answer in one line.")
                wait_for(lambda: len(results) >= 2)
                print("reply in the app:", results[1][:160].replace("\n", " | "))
                answer = answer_after(tg, mark)
                print("reply on Telegram:", answer["text"][:160].replace("\n", " | "))
                print("echo line only in the app:", "📱" in results[1] and "📱" not in answer["text"])
                print("buzzed (asked from the phone):", not answer.get("disable_notification"))

                mark = len(tg.calls)
                type_in_app("Reply with just: blue")
                mirror = wait_call(tg, mark, lambda p: "💻 You:" in (p.get("text") or ""), timeout=60)
                print("mirrored:", mirror["text"].replace("\n", " | "))
                answer = answer_after(tg, mark)
                print("reply:", answer["text"].replace("\n", " | "), "| quiet:",
                      bool(answer.get("disable_notification")))

                mark = say("Use the Write tool to create table.csv in the current folder containing the line a,b . "
                           "Then say done.")
                doc = wait_call(tg, mark, lambda p: b"table.csv" in p.get("_multipart", b""), "sendDocument")
                print("file sent to Telegram:", bool(doc))

                mark = say("Use the Bash tool to run exactly: echo approval-ok 42 . Then tell me the output.")
                ask = wait_call(tg, mark, lambda p: "🔐" in (p.get("text") or ""))
                print("approval card:", ask["text"][:200].replace("\n", " | "))
                tg.push_callback(ask["reply_markup"]["inline_keyboard"][0][0]["callback_data"])
                print("answer:", answer_after(tg, mark)["text"][:200].replace("\n", " | "))
                print("the app was told the request is settled:",
                      any(d.get("type") == "control_cancel_request" for d in lines))

                step("6b. Send now stops the app chat after its current step and sends the message")
                wait_for(lambda: len(results) >= 5)  # ready, 42, blue, the CSV, the approval
                done_before = len(results)
                for i in range(8):
                    with open(os.path.join(work, f"note{i}.txt"), "w", encoding="utf-8") as f:
                        f.write(f"note {i}\n")
                type_in_app("Use the Read tool eight times, one call per message and never in parallel, on "
                            "note0.txt to note7.txt in this folder, in order. After all eight, reply with just: finished")
                wait_for(lambda: b.pcs[sid].busy, 60)
                mark = say("Stop reading the notes and reply with just: pineapple")
                note = wait_call(tg, mark, lambda p: "🕓" in (p.get("text") or ""), timeout=60)
                tg.push_callback(note["reply_markup"]["inline_keyboard"][0][0]["callback_data"])
                wait_for(lambda: any("pineapple" in r.lower() or "finished" in r.lower() for r in results[done_before:]))
                answer = answer_after(tg, mark, "pineapple", timeout=60)
                print("reply on Telegram:", answer["text"][:120].replace("\n", " | "))
                reads = sum(1 for d in lines if d.get("type") == "assistant"
                            for c in d["message"]["content"] if c.get("type") == "tool_use"
                            and c.get("name") == "Read" and "note" in json.dumps(c.get("input")))
                print("reply in the app:", results[-1][:160].replace("\n", " | "))
                print("Claude did what it said:", "pineapple" in results[-1].lower(), "| notes read:", reads,
                      "of 8")
            finally:
                app.stdin.close()
                try:
                    app.wait(30)
                except subprocess.TimeoutExpired:
                    app.kill()
        if "7" in steps:
            step("7. Send now interrupts a task the bridge runs")
            say(f"/new {work}")
            time.sleep(1)
            mark = say("Use the Bash tool to run exactly: python -c \"import time; time.sleep(60)\" . "
                       "Then report the output in one line.")
            card = wait_call(tg, mark, lambda p: "⏳ Working" in (p.get("text") or ""))
            wait_call(tg, mark, lambda p: p.get("message_id") == card["_message_id"], "editMessageText", 60)
            time.sleep(4)  # the command is running
            started = time.time()
            mark = say("Reply with just: mango")
            note = wait_call(tg, mark, lambda p: "📥" in (p.get("text") or ""), timeout=30)
            tg.push_callback(note["reply_markup"]["inline_keyboard"][0][0]["callback_data"])
            answer = answer_after(tg, mark)
            print("answer:", answer["text"][:120].replace("\n", " | "), f"after {time.time() - started:.0f}s")
            print("no error shown:", not any("⚠️" in (p.get("text") or "") for m, p in tg.calls[mark:]))

        if "8" in steps:
            step("8. the task list tool Claude has when the bridge runs it")
            out = subprocess.run([claude_exe, "-p", "Reply with just: ok", "--output-format", "stream-json",
                                  "--verbose", "--model", "claude-haiku-5-5"], cwd=work, capture_output=True,
                                 text=True, encoding="utf-8", timeout=240)
            init = next(json.loads(x) for x in out.stdout.splitlines() if '"subtype":"init"' in x.replace(" ", ""))
            print("task list tools:", [t for t in init.get("tools", []) if "Todo" in t or t.startswith("Task")])

        if "9" in steps:
            step("9. a picture Claude opens comes as a preview; a file it names in a spaced folder is sent")
            say(f"/new {work}")
            time.sleep(1)
            folder = os.path.join(work, "client work")
            os.makedirs(folder, exist_ok=True)
            looked, named = os.path.join(folder, "kv sheet.png"), os.path.join(folder, "final still.png")
            png(looked, (220, 30, 30))
            png(named, (30, 30, 220))
            mark = say(f"Use the Read tool to look at the image {looked} . Then reply in one line: say its main "
                       f"colour, and give this path in backticks: {named}")
            answer = answer_after(tg, mark)
            print("answer:", answer["text"][:160].replace("\n", " | "))
            sent = wait_call(tg, mark, lambda p: b"final still.png" in p.get("_multipart", b""), "sendPhoto", 30)
            print("named file sent:", bool(sent))
            preview = wait_call(tg, mark, lambda p: "👀".encode() in p.get("_multipart", b""), "sendPhoto", 30)
            print("preview sent with its caption:", b"kv sheet.png" in preview["_multipart"])

        if "10" in steps:
            step("10. Claude's own / commands from Telegram: the menu, /skills, a skill, a Claude Code command, /tools")
            skill = os.path.join(work, ".claude", "skills", "say-kiwi")
            os.makedirs(skill, exist_ok=True)
            with open(os.path.join(skill, "SKILL.md"), "w", encoding="utf-8") as f:
                f.write("---\nname: say-kiwi\ndescription: Replies with a fruit. Use only when asked by name.\n---\n\n"
                        "Reply with just the word: kiwi\n")
            menu = wait_call(tg, 0, lambda p: len(p.get("commands", [])) > 20, "setMyCommands", 60)
            print("menu:", len(menu["commands"]), "commands, first:", [c["command"] for c in menu["commands"][:12]])
            say(f"/new {work}")
            time.sleep(1)
            mark = say("/skills kiwi")
            print("/skills kiwi:", wait_call(tg, mark, lambda p: "kiwi" in (p.get("text") or "")
                                             and "match" in p["text"], timeout=60)["text"].replace("\n", " | "))
            mark = say("/say_kiwi")
            print("/say_kiwi answer:", answer_after(tg, mark)["text"][:120].replace("\n", " | "))
            mark = say("/context")
            print("/context answer:", answer_after(tg, mark, timeout=120)["text"][:200].replace("\n", " | "))
            mark = say("/tools")
            tools = wait_call(tg, mark, lambda p: "Connected services" in (p.get("text") or ""), timeout=60)
            print("/tools:", tools["text"][:400].replace("\n", " | "))
    finally:
        b.shutdown()
        tg.close()
        time.sleep(1)
        shutil.rmtree(home, ignore_errors=True)


if __name__ == "__main__":
    main()

"""Integration tests: the real bridge, hook.py, link.py and approve_mcp.py against a fake Telegram
and a fake claude."""
import base64
import html
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import unittest
import unittest.mock

TESTS = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(TESTS)
sys.path.insert(0, APP)
sys.path.insert(0, TESTS)

from fake_telegram import OWNER, FakeTelegram  # noqa: E402


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def pid(msg):
    """Which fake claude process wrote this reply."""
    return re.search(r"pid=(\d+)", msg["text"]).group(1)


class BridgeTest(unittest.TestCase):
    def setUp(self):
        self.home = tempfile.mkdtemp(prefix="tgbridge-")
        self.work = os.path.join(self.home, "project")
        os.makedirs(self.work)
        os.environ["TG_BRIDGE_HOME"] = self.home
        os.environ["CLAUDE_CONFIG_DIR"] = os.path.join(self.home, "claude")  # where transcripts live
        self.tg = FakeTelegram()
        self.cfg = {
            "bot_token": self.tg.token, "bot_username": "testbot", "owner_id": OWNER, "chat_id": OWNER,
            "port": free_port(), "secret": "s3cret", "default_folder": self.work,
            "api_base": self.tg.base, "claude_cmd": [sys.executable, os.path.join(TESTS, "fake_claude.py")],
            "poll_timeout": 1,
        }
        with open(os.path.join(self.home, "config.json"), "w", encoding="utf-8") as f:
            json.dump(self.cfg, f)
        import bridge
        self.bridge = bridge.Bridge(self.cfg)
        self.bridge.session_running = lambda sid: False  # no Claude app chats in tests unless a test says so
        self.bridge.start()
        self.hooks = []

    def tearDown(self):
        for proc in self.hooks:
            if proc.poll() is None:
                proc.kill()
            proc.communicate()
        self.bridge.shutdown()
        self.tg.close()
        os.environ.pop("TG_BRIDGE_HOME", None)
        os.environ.pop("CLAUDE_CONFIG_DIR", None)
        shutil.rmtree(self.home, ignore_errors=True)

    # ------------------------------------------------------------ helpers

    def run_script(self, name, *args, stdin=""):
        return subprocess.run([sys.executable, os.path.join(APP, name), *args], input=stdin,
                              capture_output=True, text=True, encoding="utf-8", cwd=self.work, timeout=30)

    def say(self, text, **kw):
        return self.tg.push_message(text, **kw)

    def reply_containing(self, needle, timeout=15):
        return self.tg.wait_for(lambda p: needle in (p.get("text") or ""), timeout)

    def edit_of(self, message_id, needle, method="editMessageText", timeout=15):
        return self.tg.wait_for(lambda p: p.get("message_id") == message_id
                                and needle in json.dumps(p, ensure_ascii=False), timeout, method)

    def wait_until(self, condition, timeout=15):
        deadline = time.time() + timeout
        while time.time() < deadline:
            if condition():
                return
            time.sleep(0.05)
        self.fail("condition not met in time")

    def new_phone_chat(self, folder=None):
        self.say(f"/new {folder or self.work}")
        self.reply_containing("New chat")

    def second_folder(self):
        other = os.path.join(self.home, "other")
        os.makedirs(other)
        return other

    # PC chats: a transcript file like Claude Code keeps, and the hooks Claude Code would run.

    def link(self, sid, name="Kite deck"):
        folder = os.path.join(os.environ["CLAUDE_CONFIG_DIR"], "projects", "D--project")
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, f"{sid}.jsonl")
        open(path, "a").close()
        self.run_script("link.py", "start", sid, name)
        self.reply_containing("🔗")
        self.wait_until(lambda: self.bridge.pcs.get(sid) and self.bridge.pcs[sid].offset is not None)
        self.stop(sid, path, "✓ Linked to Telegram")  # the turn that ran /claudebot-start ends
        self.wait_until(lambda: "skip_notify" not in self.bridge.state["chats"]["1"])
        return path

    def append(self, path, *entries):
        with open(path, "a", encoding="utf-8") as f:
            for e in entries:
                f.write(json.dumps(e) + "\n")

    def prompt(self, text):
        return {"type": "user", "message": {"role": "user", "content": text}}

    def assistant(self, *blocks):
        return {"type": "assistant", "message": {"content": list(blocks)}}

    def hook(self, event, payload):
        proc = subprocess.Popen([sys.executable, os.path.join(APP, "hook.py"), event], stdin=subprocess.PIPE,
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, cwd=self.work)
        proc.stdin.write(json.dumps(payload).encode("utf-8"))
        proc.stdin.close()
        self.hooks.append(proc)
        return proc

    def finish(self, proc, timeout=15):
        """Wait for a hook; return (exit code, stdout, stderr) as text."""
        out, err = proc.communicate(timeout=timeout)
        return proc.returncode, out.decode("utf-8"), err.decode("utf-8")

    def listen(self, sid, transcript):
        proc = self.hook("listen", {"session_id": sid, "transcript_path": transcript, "cwd": self.work})
        self.wait_until(lambda: proc.poll() is not None or self.bridge.pcs[sid].polling > 0)  # waiting, or done
        return proc

    def stop(self, sid, transcript, message):
        code, _, _ = self.finish(self.hook("stop", {"session_id": sid, "transcript_path": transcript,
                                                     "cwd": self.work, "last_assistant_message": message}))
        self.assertEqual(code, 0)

    # ------------------------------------------------------------ startup and access

    def test_startup_message_is_sent_quietly(self):
        msg = self.reply_containing("PC is online")
        self.assertTrue(msg.get("disable_notification"))

    def test_startup_sets_the_command_menu(self):
        menu = self.tg.wait_for(lambda p: True, method="setMyCommands")
        names = [c["command"] for c in menu["commands"]]
        for name in ("chats", "new", "stop", "status", "end", "help"):
            self.assertIn(name, names)
        for name in names:
            self.assertRegex(name, r"^[a-z0-9_]{1,32}$")  # Telegram rejects hyphens in the menu

    def test_messages_from_strangers_are_ignored(self):
        self.say("hello", user=999)
        time.sleep(1.5)
        self.assertEqual([p for p in self.tg.sent() if p.get("chat_id") == 999], [])
        self.assertEqual(self.tg.sent("editMessageText"), [])

    def test_message_without_a_chat_explains_what_to_do(self):
        self.say("hello")
        self.reply_containing("/claudebot-start")

    # ------------------------------------------------------------ talking to Claude

    def test_phone_chat_round_trip_stays_in_one_live_session(self):
        self.new_phone_chat()
        self.say("hello")
        first = self.reply_containing("echo: hello")
        self.assertTrue(first["text"].startswith("💬 <b>project</b>\n"), first["text"])
        self.assertIn("resume=None", first["text"])
        self.assertIn("mode=auto", first["text"])
        self.assertIn("style=True", first["text"])
        self.assertFalse(first.get("disable_notification"))  # answers buzz
        self.say("again")
        second = self.reply_containing("echo: again")
        self.assertEqual(pid(first), pid(second))

    def test_after_idle_the_next_message_resumes_the_session(self):
        self.bridge.idle_seconds = 0.5
        self.new_phone_chat()
        self.say("hello")
        first = self.reply_containing("echo: hello")
        self.wait_until(lambda: self.bridge.current is None)
        session = self.bridge.state["chats"]["1"]["session"]
        self.say("again")
        second = self.reply_containing("echo: again")
        self.assertIn(f"resume={session} fork=False", second["text"])
        self.assertNotEqual(pid(first), pid(second))

    def test_message_sent_while_working_joins_the_task(self):
        self.new_phone_chat()
        self.say("sleep 2")
        self.tg.wait_for(lambda p: "Working" in (p.get("text") or ""))
        self.say("and this")
        note = self.reply_containing("📥")
        self.assertTrue(note.get("disable_notification"))
        first = self.reply_containing("echo: sleep 2")
        second = self.reply_containing("echo: and this")
        self.assertEqual(pid(first), pid(second))

    def test_message_for_another_chat_waits_for_the_current_task(self):
        self.new_phone_chat()
        self.new_phone_chat(self.second_folder())
        self.say("sleep 2")  # chat 2
        self.tg.wait_for(lambda p: "Working" in (p.get("text") or ""))
        self.say("/use 1")
        self.say("hi")
        note = self.reply_containing("🕓")
        self.assertTrue(note.get("disable_notification"))
        first = self.reply_containing("echo: sleep 2")
        second = self.reply_containing("echo: hi")
        self.assertTrue(second["text"].startswith("💬 <b>project</b>\n"), second["text"])
        self.assertNotEqual(pid(first), pid(second))

    def test_progress_card_shows_steps_then_disappears(self):
        self.new_phone_chat()
        self.say("sleep 3")
        card = self.tg.wait_for(lambda p: "⏳ Working" in (p.get("text") or ""))
        self.assertTrue(card.get("disable_notification"))
        self.assertTrue(card["text"].startswith("💬 <b>project</b>\n"), card["text"])
        self.edit_of(card["_message_id"], "▸ Reading slow.txt")
        self.tg.wait_for(lambda p: p.get("action") == "typing", method="sendChatAction")
        self.reply_containing("echo: sleep 3")
        self.tg.wait_for(lambda p: p.get("message_id") == card["_message_id"], method="deleteMessage")

    def test_choices_become_buttons(self):
        self.new_phone_chat()
        self.say("choices please")
        reply = self.reply_containing("echo: choices please")
        self.assertNotIn("[[", reply["text"])
        buttons = [b for row in reply["reply_markup"]["inline_keyboard"] for b in row]
        self.assertEqual([b["text"] for b in buttons], ["Yes", "No"])
        self.tg.push_callback(buttons[0]["callback_data"], message_id=reply["_message_id"])
        self.edit_of(reply["_message_id"], "✓ Yes", method="editMessageReplyMarkup")
        self.reply_containing("echo: Yes |")

    def test_stop_cancels_a_running_task(self):
        self.new_phone_chat()
        self.say("sleep please")
        self.tg.wait_for(lambda p: "Working" in (p.get("text") or ""))
        time.sleep(0.5)
        self.say("/stop")
        self.reply_containing("Stopped", timeout=20)

    def test_attached_file_is_saved_and_passed_to_claude(self):
        self.new_phone_chat()
        self.tg.push_message(caption="use this brief", document=("brief.txt", b"brand: blue"))
        answer = self.reply_containing("echo: use this brief")
        saved = os.path.join(self.work, "telegram-uploads", "brief.txt")
        self.assertIn(f"[Attached file: {saved}]", answer["text"])
        self.assertTrue(os.path.isfile(saved))
        with open(saved, "rb") as f:
            self.assertEqual(f.read(), b"brand: blue")

    # ------------------------------------------------------------ approvals

    def ask_for_approval(self):
        self.new_phone_chat()
        self.say("please run something")
        return self.tg.wait_for(lambda p: "reply_markup" in p and "Run this command?" in p.get("text", ""))

    def test_approval_allow(self):
        ask = self.ask_for_approval()
        self.assertIn("echo hi", ask["text"])
        self.assertFalse(ask.get("disable_notification"))  # approvals buzz
        self.tg.push_callback(ask["reply_markup"]["inline_keyboard"][0][0]["callback_data"])
        self.reply_containing("decision=allow")
        self.edit_of(ask["_message_id"], "✅ Allowed: run echo hi")

    def test_approval_deny(self):
        ask = self.ask_for_approval()
        self.tg.push_callback(ask["reply_markup"]["inline_keyboard"][0][1]["callback_data"])
        self.reply_containing("decision=deny")
        self.edit_of(ask["_message_id"], "❌ Denied: run echo hi")

    def test_auto_mode_skips_approval(self):
        self.new_phone_chat()
        self.say("/auto on")
        self.reply_containing("Auto-approve is on")
        self.say("please run something")
        self.reply_containing("decision=allow")
        self.assertFalse([p for p in self.tg.sent() if "Run this command?" in (p.get("text") or "")])

    # ------------------------------------------------------------ chats

    def test_link_notify_and_answer_from_phone(self):
        out = self.run_script("link.py", "start", "pc-1", "Kite deck")
        self.assertIn('Linked to Telegram as "Kite deck"', out.stdout)
        self.assertIn("/claudebot-end", out.stdout)
        self.reply_containing("🔗")

        # The PC turn that ran /claudebot-start is not forwarded...
        stop = json.dumps({"session_id": "pc-1", "cwd": self.work, "last_assistant_message": "linked!"})
        self.run_script("hook.py", "stop", stdin=stop)
        # ...but the next PC reply is, labelled with the chat name, and it buzzes.
        stop = json.dumps({"session_id": "pc-1", "cwd": self.work,
                           "last_assistant_message": "**Slide 4** updated"})
        self.run_script("hook.py", "stop", stdin=stop)
        note = self.reply_containing("Slide 4")
        self.assertTrue(note["text"].startswith("💬 <b>Kite deck</b>\n"), note["text"])
        self.assertIn("<b>Slide 4</b>", note["text"])
        self.assertFalse(note.get("disable_notification"))
        self.assertFalse([p for p in self.tg.sent() if "linked!" in (p.get("text") or "")])

        # With the Claude app closed, replying continues that same conversation in the background.
        self.say("make it blue", reply_to=note["_message_id"])
        answer = self.reply_containing("echo: make it blue")
        self.assertIn("resume=pc-1 fork=False", answer["text"])
        self.assertIn("Kite deck", answer["text"])

    def test_unlinked_pc_chats_send_nothing(self):
        stop = json.dumps({"session_id": "never-linked", "cwd": self.work, "last_assistant_message": "secret"})
        self.run_script("hook.py", "stop", stdin=stop)
        time.sleep(1)
        self.assertFalse([p for p in self.tg.sent() if "secret" in (p.get("text") or "")])

    def test_start_without_name_uses_folder_name(self):
        out = self.run_script("link.py", "start", "pc-3", "")
        self.assertIn('Linked to Telegram as "project"', out.stdout)

    def test_claudebot_end_in_pc_chat_unlinks(self):
        self.run_script("link.py", "start", "pc-2", "")
        out = self.run_script("link.py", "end", "pc-2")
        self.assertIn("Unlinked", out.stdout)
        self.assertEqual(self.bridge.state["chats"], {})

    def test_claudebot_end_in_telegram_unlinks_current_chat(self):
        self.run_script("link.py", "start", "pc-4", "Kite deck")
        self.say("/claudebot-end")
        self.reply_containing("Unlinked")
        self.assertEqual(self.bridge.state["chats"], {})

    def test_end_is_a_short_alias(self):
        self.run_script("link.py", "start", "pc-5", "Kite deck")
        self.say("/end")
        self.reply_containing("Unlinked")
        self.assertEqual(self.bridge.state["chats"], {})

    def test_chats_lists_buttons_and_use_switches(self):
        self.new_phone_chat()
        self.new_phone_chat(self.second_folder())
        self.say("/chats")
        listing = self.tg.wait_for(lambda p: "reply_markup" in p and "Your chats" in p.get("text", ""))
        buttons = [b for row in listing["reply_markup"]["inline_keyboard"] for b in row]
        self.assertEqual(len(buttons), 2)
        self.say("/use 1")
        self.reply_containing("Now talking to")
        self.assertEqual(self.bridge.state["active"], "1")

    def test_pin_shows_the_current_chat(self):
        self.new_phone_chat()
        pin = self.tg.wait_for(lambda p: True, method="pinChatMessage")
        self.assertTrue(pin.get("disable_notification"))
        pinned = next(p for p in self.tg.sent() if p.get("_message_id") == pin["message_id"])
        self.assertIn("<b>project</b>", pinned["text"])
        self.new_phone_chat(self.second_folder())
        self.edit_of(pin["message_id"], "<b>other</b>")
        self.assertEqual(len(self.tg.sent("pinChatMessage")), 1)

    def test_status_when_idle(self):
        self.new_phone_chat()
        self.say("/status")
        self.reply_containing("Nothing running")

    def test_new_with_missing_folder_says_so(self):
        self.say("/new Z:\\does\\not\\exist")
        self.reply_containing("Folder not found")

    # ------------------------------------------------------------ PC chats: one conversation on both ends

    def test_phone_message_goes_into_the_listening_pc_chat(self):
        transcript = self.link("pc-1")
        listener = self.listen("pc-1", transcript)
        self.say("make the logo blue")
        code, _, err = self.finish(listener)
        self.assertEqual(code, 2)  # exit 2 is what wakes the chat in the Claude app
        self.assertIn("make the logo blue", err)
        self.assertIn("> 📱 make the logo blue", err)
        card = self.tg.wait_for(lambda p: "⏳ Working" in (p.get("text") or ""))
        self.assertTrue(card.get("disable_notification"))
        self.stop("pc-1", transcript, "> 📱 make the logo blue\n\nDone: the logo is **blue**.")
        reply = self.reply_containing("Done: the logo is")
        self.assertTrue(reply["text"].startswith("💬 <b>Kite deck</b>\nDone"), reply["text"])  # echo line dropped
        self.assertFalse(reply.get("disable_notification"))  # you asked from the phone, so it buzzes
        self.tg.wait_for(lambda p: p.get("message_id") == card["_message_id"], method="deleteMessage")
        self.assertFalse([p for p in self.tg.sent() if "🕓" in (p.get("text") or "")])

    def test_the_last_turns_late_end_marker_does_not_end_the_next_turn(self):
        import bridge
        grace, bridge.TURN_END_GRACE = bridge.TURN_END_GRACE, 0.5
        self.addCleanup(setattr, bridge, "TURN_END_GRACE", grace)
        transcript = self.link("pc-1")
        listener = self.listen("pc-1", transcript)
        self.say("make the hero")
        self.assertEqual(self.finish(listener)[0], 2)
        # Claude Code writes the previous turn's end only after its Stop hooks ran: after the hand-over.
        self.append(transcript, {"type": "system", "subtype": "stop_hook_summary"},
                    self.prompt("<task-notification>📱 make the hero</task-notification>"))
        time.sleep(2)
        self.assertTrue(self.bridge.pcs["pc-1"].busy)

    def test_listener_for_an_unlinked_chat_ends_at_once(self):
        code, _, _ = self.finish(self.hook("listen", {"session_id": "nobody", "cwd": self.work}), timeout=10)
        self.assertEqual(code, 0)

    def test_newer_listener_replaces_the_older_one(self):
        transcript = self.link("pc-1")
        first = self.listen("pc-1", transcript)
        old = self.bridge.pcs["pc-1"].listener
        self.hook("listen", {"session_id": "pc-1", "transcript_path": transcript, "cwd": self.work})
        self.wait_until(lambda: self.bridge.pcs["pc-1"].listener not in (None, old))
        self.assertEqual(self.finish(first)[0], 0)

    def test_message_waits_while_the_pc_chat_is_busy(self):
        transcript = self.link("pc-1")
        self.append(transcript, self.prompt("tweak the header"))
        self.reply_containing("💻")
        self.say("also the footer")
        note = self.reply_containing("🕓")
        self.assertTrue(note.get("disable_notification"))
        self.stop("pc-1", transcript, "Header done.")
        self.reply_containing("Header done.")
        code, _, err = self.finish(self.listen("pc-1", transcript))
        self.assertEqual(code, 2)
        self.assertIn("also the footer", err)

    def test_pc_activity_is_mirrored(self):
        transcript = self.link("pc-1")
        self.append(transcript, self.prompt("make the button round"))
        mirror = self.reply_containing("💻")
        self.assertIn("make the button round", mirror["text"])
        self.assertTrue(mirror.get("disable_notification"))
        card = self.tg.wait_for(lambda p: "⏳ Working" in (p.get("text") or ""))
        self.append(transcript, self.assistant(
            {"type": "text", "text": "Rounding it."},
            {"type": "tool_use", "id": "t1", "name": "Edit", "input": {"file_path": "D:\\p\\button.css"}}))
        self.edit_of(card["_message_id"], "▸ Editing button.css")
        self.stop("pc-1", transcript, "The button is round now.")
        reply = self.reply_containing("The button is round now.")
        self.assertTrue(reply.get("disable_notification"))  # you typed it on the PC, so no buzz
        self.tg.wait_for(lambda p: p.get("message_id") == card["_message_id"], method="deleteMessage")

    def test_outputs_are_sent(self):
        transcript = self.link("pc-1")
        hero, cut = os.path.join(self.work, "hero.png"), os.path.join(self.work, "cut.mp4")
        for path in (hero, cut):
            with open(path, "wb") as f:
                f.write(b"fake media")
        self.append(transcript, self.prompt("make the hero and a cut"))
        self.reply_containing("💻")
        self.append(transcript,
                    self.assistant({"type": "tool_use", "id": "w1", "name": "Write", "input": {"file_path": hero}}),
                    self.assistant({"type": "tool_use", "id": "a1", "name": "Artifact",
                                    "input": {"file_path": os.path.join(self.work, "page.html")}}),
                    {"type": "user", "message": {"content": [{"type": "tool_result", "tool_use_id": "a1",
                                                               "content": "https://claude.ai/code/artifact/abc-1"}]}})
        self.stop("pc-1", transcript, f"Made the hero and the cut: {cut}")
        photo = self.tg.wait_for(lambda p: True, method="sendPhoto")
        self.assertIn(b"hero.png", photo["_multipart"])
        video = self.tg.wait_for(lambda p: True, method="sendVideo")
        self.assertIn(b"cut.mp4", video["_multipart"])
        link = self.tg.wait_for(lambda p: "https://claude.ai/code/artifact/abc-1" in json.dumps(p))
        self.assertIn("reply_markup", link)

    # ------------------------------------------------------------ files and previews from replies

    def look(self, tid, name, inp, data):
        """Claude opens or screenshots a picture: the call and its result with the image, as the transcript has them."""
        return [self.assistant({"type": "tool_use", "id": tid, "name": name, "input": inp}),
                {"type": "user", "message": {"content": [{"type": "tool_result", "tool_use_id": tid, "content": [
                    {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg",
                                                 "data": base64.b64encode(data).decode()}}]}]}}]

    def make(self, name, data=b"fake media", age=0):
        path = os.path.join(self.work, name)
        with open(path, "wb") as f:
            f.write(data)
        if age:
            os.utime(path, (time.time() - age, time.time() - age))
        return path

    def start_turn(self, transcript, text="check the renders"):
        self.append(transcript, self.prompt(text))
        self.reply_containing(f"💻 You: {text}")

    def test_paths_with_spaces_in_the_reply_are_sent(self):
        transcript = self.link("pc-1")
        os.makedirs(os.path.join(self.work, "client work"))
        still = self.make(os.path.join("client work", "kv still 02.png"))
        self.start_turn(transcript)
        self.stop("pc-1", transcript, f"02 is ready:\n\n`{still}` (1:20)")
        photo = self.tg.wait_for(lambda p: True, method="sendPhoto")
        self.assertIn(b"kv still 02.png", photo["_multipart"])

    def test_a_render_that_finished_just_before_the_turn_is_sent(self):
        transcript = self.link("pc-1")
        cut = self.make("cut 02.mp4", age=1800)  # a background render, done 30 minutes ago
        self.start_turn(transcript)
        self.stop("pc-1", transcript, f"The cut is ready: `{cut}`")
        video = self.tg.wait_for(lambda p: True, method="sendVideo")
        self.assertIn(b"cut 02.mp4", video["_multipart"])

    def test_a_file_already_reported_is_not_sent_again(self):
        transcript = self.link("pc-1")
        old = self.make("old.png", age=60)
        self.start_turn(transcript, "make it")
        self.stop("pc-1", transcript, f"Made `{old}`")
        self.tg.wait_for(lambda p: b"old.png" in p["_multipart"], method="sendPhoto")
        new = self.make("new.png")
        self.start_turn(transcript, "and another")
        self.stop("pc-1", transcript, f"Both are here: `{old}` and `{new}`")
        self.tg.wait_for(lambda p: b"new.png" in p["_multipart"], method="sendPhoto")
        self.assertEqual(len([p for p in self.tg.sent("sendPhoto") if b"old.png" in p["_multipart"]]), 1)

    def test_files_over_the_telegram_limit_are_listed_with_their_size(self):
        import bridge
        transcript = self.link("pc-1")
        film = self.make("film.mp4", b"x" * 3 * 1024 * 1024)
        self.start_turn(transcript)
        with unittest.mock.patch.object(bridge, "MAX_UPLOAD", 1024 * 1024):
            self.stop("pc-1", transcript, f"The film is rendered: `{film}`")
            note = self.reply_containing("📎")
        self.assertIn(html.escape(film), note["text"])
        self.assertIn("3 MB", note["text"])
        self.assertTrue(note.get("disable_notification"))

    def test_a_failed_upload_does_not_stop_the_rest(self):
        transcript = self.link("pc-1")
        first, second = self.make("first.png"), self.make("second.png")
        self.tg.garble = lambda method, params: b"first.png" in params.get("_multipart", b"")
        self.start_turn(transcript)
        with self.assertLogs("bridge", "INFO") as logs:
            self.stop("pc-1", transcript, f"Made `{first}` and `{second}`")
            self.wait_until(lambda: any("sent photo second.png" in line for line in logs.output))
        self.assertTrue(any("sending first.png failed" in line for line in logs.output))

    def test_what_claude_looked_at_comes_as_one_quiet_album(self):
        transcript = self.link("pc-1")
        sheet = self.make("kv_sheet_02.jpg", b"the real sheet")
        ref = self.make("client ref.jpg", b"your old reference", age=2 * 86400)
        self.start_turn(transcript)
        self.append(transcript,
                    *self.look("r1", "Read", {"file_path": sheet}, b"small sheet"),
                    *self.look("r2", "Read", {"file_path": ref}, b"small ref"),
                    *self.look("b1", "mcp__Claude_Browser__computer", {"action": "screenshot"}, b"the page"))
        self.stop("pc-1", transcript, "02 looks right.")
        album = self.tg.wait_for(lambda p: True, method="sendMediaGroup")["_multipart"]
        self.assertIn(b"the real sheet", album)  # the file itself, sharper than what Claude was shown
        self.assertIn(b"the page", album)
        self.assertNotIn(b"your old reference", album)
        self.assertNotIn(b"small ref", album)
        media = json.loads(re.search(rb'name="media"\r\n\r\n(.*?)\r\n--', album, re.S).group(1))
        self.assertEqual(len(media), 2)
        self.assertIn("👀", media[0]["caption"])
        self.assertIn(b'name="disable_notification"\r\n\r\ntrue', album)

    def test_one_picture_comes_as_a_photo(self):
        transcript = self.link("pc-1")
        self.start_turn(transcript)
        self.append(transcript, *self.look("b1", "mcp__Claude_Browser__computer", {"action": "screenshot"}, b"page"))
        self.stop("pc-1", transcript, "The page looks right.")
        photo = self.tg.wait_for(lambda p: b"page" in p["_multipart"], method="sendPhoto")
        self.assertIn("👀".encode(), photo["_multipart"])

    def test_the_album_keeps_the_last_ten_pictures(self):
        transcript = self.link("pc-1")
        self.start_turn(transcript)
        shots = []
        for i in range(1, 13):
            shots += self.look(f"b{i}", "mcp__Claude_Browser__computer", {"action": "screenshot"}, b"shot-%02d" % i)
        self.append(transcript, *shots)
        self.stop("pc-1", transcript, "Checked every breakpoint.")
        album = self.tg.wait_for(lambda p: True, method="sendMediaGroup")["_multipart"]
        self.assertIn(b"shot-12", album)
        self.assertIn(b"shot-03", album)
        self.assertNotIn(b"shot-02", album)

    # ------------------------------------------------------------ Claude's "/" commands

    def test_the_menu_holds_claudes_commands_too(self):
        menu = self.tg.wait_for(lambda p: any(c["command"] == "house_taste" for c in p["commands"]),
                                method="setMyCommands")
        names = [c["command"] for c in menu["commands"]]
        self.assertEqual(names[0], "chats")
        for name in ("skills", "tools", "brainstorming", "design_review", "compact"):
            self.assertIn(name, names)
        self.assertLessEqual(len(names), 100)

    def test_skills_lists_claudes_commands_and_finds_one(self):
        self.new_phone_chat()
        self.say("/skills")
        listing = self.reply_containing("Claude's commands")["text"]
        self.assertIn("/house_taste", listing)
        self.assertIn("/brainstorming", listing)
        self.say("/skills design")
        self.assertIn("/design_review", self.reply_containing("match “design”")["text"])

    def test_a_claude_command_runs_in_the_current_chat(self):
        self.new_phone_chat()
        self.say("/design_review the hero")
        self.reply_containing("echo: /design-review the hero")
        self.say("/superpowers:brainstorming a logo")
        self.reply_containing("echo: /superpowers:brainstorming a logo")

    def test_an_unknown_command_says_where_the_lists_are(self):
        self.new_phone_chat()
        self.say("/nope")
        self.assertIn("/skills", self.reply_containing("Unknown command /nope")["text"])

    def test_a_skill_goes_into_a_chat_open_in_the_app(self):
        transcript = self.link("pc-1")
        listener = self.listen("pc-1", transcript)
        self.say("/house_taste check the deck")
        code, _, err = self.finish(listener)
        self.assertEqual(code, 2)
        self.assertIn("/house-taste check the deck", err)

    def test_claude_code_commands_stay_in_the_app_for_a_chat_open_there(self):
        import common
        common.write_json(common.path("claude-session.json"), {"skills": ["house-taste"], "tools": ["Bash"]})
        transcript = self.link("pc-1")
        self.listen("pc-1", transcript)
        self.say("/compact")
        self.assertIn("in the Claude app", self.reply_containing("Claude Code command")["text"])

    def test_tools_shows_services_then_claudes_own_tools(self):
        self.new_phone_chat()
        self.say("/tools")
        before = self.reply_containing("Connected services")["text"]
        self.assertIn("✅ Google Drive", before)
        self.assertIn("⚠️ Adobe", before)
        self.assertIn("show here after", before)
        self.say("hello")  # a task from Telegram: Claude reports its tools
        self.reply_containing("echo: hello")
        self.say("/tools")
        after = self.tg.wait_for(lambda p: "Connected services" in (p.get("text") or "") and "Bash" in p["text"])
        self.assertNotIn("tgbridge", after["text"])

    def test_pc_approval_on_telegram(self):
        self.link("pc-1")
        hook = self.hook("permission", {"session_id": "pc-1", "tool_name": "Bash",
                                        "tool_input": {"command": "git push"}, "hook_event_name": "PermissionRequest"})
        ask = self.tg.wait_for(lambda p: "reply_markup" in p and "Run this command?" in p.get("text", ""))
        self.assertIn("in the app", ask["text"])  # you can answer on either end
        self.tg.push_callback(ask["reply_markup"]["inline_keyboard"][0][0]["callback_data"])
        code, out, _ = self.finish(hook)
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(out)["hookSpecificOutput"]["decision"]["behavior"], "allow")
        self.edit_of(ask["_message_id"], "✅ Allowed: run git push")

    def test_pc_denial_on_telegram(self):
        self.link("pc-1")
        hook = self.hook("permission", {"session_id": "pc-1", "tool_name": "Bash",
                                        "tool_input": {"command": "git push"}, "hook_event_name": "PermissionRequest"})
        ask = self.tg.wait_for(lambda p: "reply_markup" in p and "Run this command?" in p.get("text", ""))
        self.tg.push_callback(ask["reply_markup"]["inline_keyboard"][0][1]["callback_data"])
        code, out, _ = self.finish(hook)
        self.assertEqual(json.loads(out)["hookSpecificOutput"]["decision"]["behavior"], "deny")

    def test_approval_for_an_unlinked_chat_is_left_to_the_app(self):
        code, out, _ = self.finish(self.hook("permission", {"session_id": "nobody", "tool_name": "Bash",
                                                            "tool_input": {"command": "ls"}}), timeout=10)
        self.assertEqual((code, out.strip()), (0, ""))

    def test_pc_turn_stopped_in_the_app(self):
        transcript = self.link("pc-1")
        self.append(transcript, self.prompt("redo the grid"))
        card = self.tg.wait_for(lambda p: "⏳ Working" in (p.get("text") or ""))
        self.append(transcript, self.prompt("[Request interrupted by user]"))
        self.tg.wait_for(lambda p: p.get("message_id") == card["_message_id"], method="deleteMessage")
        self.assertTrue(self.reply_containing("Stopped").get("disable_notification"))

    def test_message_the_app_never_picked_up_runs_in_the_background(self):
        self.bridge.delivery_grace = 1  # the app closed under the listener: no turn shows up
        transcript = self.link("pc-1")
        listener = self.listen("pc-1", transcript)
        self.say("make the logo blue")
        self.assertEqual(self.finish(listener)[0], 2)
        answer = self.reply_containing("echo: make the logo blue")
        self.assertIn("resume=pc-1 fork=False", answer["text"])

    def test_phone_task_outputs_are_sent(self):
        self.new_phone_chat()
        self.say("draw a picture")
        self.reply_containing("echo: draw a picture")
        photo = self.tg.wait_for(lambda p: True, method="sendPhoto")
        self.assertIn(b"picture.png", photo["_multipart"])

    # ------------------------------------------------------------ layout: task list, folded replies, next step

    PLAN = "mcp__ccd_turn__update_plan"

    def plan_call(self, *steps):
        return self.assistant({"type": "tool_use", "id": "p1", "name": self.PLAN, "input": {"items": [
            {"content": text, "status": status} for text, status in steps]}})

    def wrap_up(self, **inp):
        return self.assistant({"type": "tool_use", "id": "w1", "name": "mcp__ccd_turn__wrap_up", "input": inp})

    def test_pc_card_shows_the_task_list(self):
        transcript = self.link("pc-1")
        self.append(transcript, self.prompt("render 09"))
        card = self.tg.wait_for(lambda p: "⏳ Working" in (p.get("text") or ""))
        self.append(transcript, self.plan_call(("Check renders", "in_progress"), ("Upload", "pending")),
                    self.assistant({"type": "tool_use", "id": "t1", "name": "Read", "input": {"file_path": "D:\\p\\edl.txt"}}))
        edit = self.tg.wait_for(lambda p: p.get("message_id") == card["_message_id"]
                                and "Now: Reading edl.txt" in p.get("text", ""), method="editMessageText")
        self.assertIn("⏳ Step 1 of 2", edit["text"])
        self.assertIn("▶️ <b>Check renders</b>\n◻️ Upload", edit["text"])
        self.assertNotIn("plan", edit["text"])  # the bookkeeping call itself isn't a step

    def test_long_pc_reply_shows_the_recap_and_folds_the_rest(self):
        transcript = self.link("pc-1")
        self.append(transcript, self.prompt("render 09"))
        self.reply_containing("💻")
        self.append(transcript, self.plan_call(("Check renders", "in_progress"), ("Upload", "pending")),
                    self.wrap_up(recap="09 is rendered and checked.", ask="Upload it now?",
                                 actions=[{"label": "Yes, upload"}, {"label": "Not now"}]))
        self.stop("pc-1", transcript, "Rendered 09.\n\n" + "Detail line. " * 80)
        reply = self.reply_containing("09 is rendered and checked.")
        self.assertTrue(reply["text"].startswith("💬 <b>Kite deck</b>\n09 is rendered and checked.\n\n"
                                                 "<blockquote expandable><b>Full reply</b>\nRendered 09."), reply["text"])
        self.assertTrue(reply["text"].endswith("</blockquote>\n\n◻️ Left: Upload\n\n<b>Upload it now?</b>"),
                        reply["text"])
        buttons = [b for row in reply["reply_markup"]["inline_keyboard"] for b in row]
        self.assertEqual([b["text"] for b in buttons], ["Yes, upload", "Not now"])
        self.tg.push_callback(buttons[0]["callback_data"], message_id=reply["_message_id"])
        self.reply_containing("echo: Yes, upload |")  # the answer goes into the chat

    def test_short_pc_reply_is_shown_whole_with_the_question(self):
        transcript = self.link("pc-1")
        self.append(transcript, self.prompt("make it blue"))
        self.reply_containing("💻")
        self.append(transcript, self.wrap_up(recap="The logo is blue.", ask="Ship it?",
                                             actions=[{"label": "Ship it"}]))
        self.stop("pc-1", transcript, "Done: the logo is blue.")
        reply = self.reply_containing("Done: the logo is blue.")
        self.assertEqual(reply["text"], "💬 <b>Kite deck</b>\nDone: the logo is blue.\n\n<b>Ship it?</b>")

    def test_folded_reply_telegram_refuses_is_sent_simpler(self):
        self.tg.refuse = lambda m, p: "<blockquote" in (p.get("text") or "") and "<code>" in p.get("text", "")
        transcript = self.link("pc-1")
        self.append(transcript, self.prompt("explain"))
        self.reply_containing("💻")
        self.stop("pc-1", transcript, "Short answer.\n\n" + "See `kv.py` for the detail. " * 40)
        reply = self.reply_containing("Short answer.")
        self.assertIn("<blockquote expandable><b>More</b>\nSee kv.py for the detail.", reply["text"])
        self.assertTrue(self.tg.refused)

    def test_phone_task_card_shows_its_task_list_and_folds_a_long_reply(self):
        self.new_phone_chat()
        self.say("todo long sleep 3")
        card = self.tg.wait_for(lambda p: "⏳ Working" in (p.get("text") or ""))
        self.edit_of(card["_message_id"], "▶️ <b>Read the brief</b>")
        reply = self.reply_containing("echo: todo long sleep 3")
        self.assertIn("<blockquote expandable><b>More</b>\nMore detail.", reply["text"])

    # ------------------------------------------------------------ send now: interrupt a busy Claude

    def payload(self, sid, transcript=None):
        return {"session_id": sid, "transcript_path": transcript, "cwd": self.work,
                "hook_event_name": "PostToolUse", "tool_name": "Bash"}

    def step_hook(self, sid):
        """The PostToolUse hook Claude Code runs after each step. True if it ends the turn."""
        code, out, _ = self.finish(self.hook("step", self.payload(sid)))
        self.assertEqual(code, 0)
        return json.loads(out) == {"continue": False, "stopReason": "📱 Stopped for your message from Telegram"} \
            if out.strip() else False

    def tap(self, msg, text):
        button = next(b for row in msg["reply_markup"]["inline_keyboard"] for b in row if b["text"] == text)
        self.tg.push_callback(button["callback_data"], message_id=msg["_message_id"])

    def test_send_now_stops_a_busy_pc_chat_and_sends_the_message(self):
        transcript = self.link("pc-1")
        self.append(transcript, self.prompt("render all 12 videos"))
        card = self.tg.wait_for(lambda p: "⏳ Working" in (p.get("text") or ""))
        self.assertFalse(self.step_hook("pc-1"))  # nothing waiting: the turn goes on
        self.say("stop, only render 09")
        note = self.reply_containing("🕓")
        self.tap(note, "⚡ Send now")
        self.edit_of(note["_message_id"], "current step")
        # After the next tool call Claude Code runs both: the background hook listens, the other ends the turn.
        wake = self.hook("wake", self.payload("pc-1", transcript))
        self.assertTrue(self.step_hook("pc-1"))
        code, _, err = self.finish(wake)
        self.assertEqual(code, 2)  # wakes the chat with your message as a new turn
        self.assertIn("> 📱 stop, only render 09", err)
        self.tg.wait_for(lambda p: p.get("message_id") == card["_message_id"], method="deleteMessage")
        self.assertFalse(self.step_hook("pc-1"))  # once

    def test_now_command_on_a_busy_pc_chat(self):
        transcript = self.link("pc-1")
        self.append(transcript, self.prompt("render all 12 videos"))
        self.reply_containing("💻")
        self.say("/now only render 09")
        note = self.reply_containing("⚡")
        self.assertNotIn("reply_markup", note)
        self.assertTrue(self.step_hook("pc-1"))

    def test_step_hooks_ignore_chats_without_a_waiting_message(self):
        self.assertFalse(self.step_hook("not-linked"))
        transcript = self.link("pc-1")
        code, _, _ = self.finish(self.hook("wake", self.payload("pc-1", transcript)), timeout=10)
        self.assertEqual(code, 0)

    def test_send_now_interrupts_a_phone_task(self):
        self.new_phone_chat()
        self.say("sleep 30")
        card = self.tg.wait_for(lambda p: "⏳ Working" in (p.get("text") or ""))
        self.edit_of(card["_message_id"], "Reading slow.txt")  # Claude is in its long step
        self.say("use blue")
        note = self.reply_containing("📥")
        self.tap(note, "⚡ Send now")
        self.edit_of(note["_message_id"], "Stopped")
        self.reply_containing("echo: use blue", timeout=10)  # well before the 30 s step would end
        self.assertFalse([p for p in self.tg.sent() if "⚠️" in (p.get("text") or "")
                          or "echo: sleep 30" in (p.get("text") or "")])

    def test_now_command_interrupts_another_chats_task(self):
        self.new_phone_chat()
        self.say("sleep 30")
        card = self.tg.wait_for(lambda p: "⏳ Working" in (p.get("text") or ""))
        self.edit_of(card["_message_id"], "Reading slow.txt")
        self.new_phone_chat(self.second_folder())
        self.say("/now hello")
        self.reply_containing("⚡ Stopped")
        self.reply_containing("echo: hello", timeout=10)

    def test_open_pc_chat_that_isnt_listening_keeps_the_message(self):
        self.bridge.session_running = lambda sid: True
        self.link("pc-1")
        self.say("hello there")
        note = self.reply_containing("💤")
        self.assertTrue(note.get("disable_notification"))
        self.assertFalse([p for p in self.tg.sent() if "echo:" in (p.get("text") or "")])


if __name__ == "__main__":
    unittest.main()

import json
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import core  # noqa: E402


class ParseCommand(unittest.TestCase):
    def test_command_with_argument(self):
        self.assertEqual(core.parse_command("/use 2"), ("use", "2"))

    def test_hyphenated_command(self):
        self.assertEqual(core.parse_command("/claudebot-end"), ("claudebot-end", ""))

    def test_command_addressed_to_bot_username(self):
        self.assertEqual(core.parse_command("/chats@yourbot"), ("chats", ""))

    def test_plain_text_is_not_a_command(self):
        self.assertIsNone(core.parse_command("make the logo bigger"))

    def test_folder_argument_keeps_spaces(self):
        self.assertEqual(core.parse_command("/new <project>"),
                         ("new", "<project>"))


class ChatLabel(unittest.TestCase):
    def test_label_is_just_the_name(self):
        chat = {"name": "Kite deck", "cwd": "<code>/project-kite-pitch-deck"}
        self.assertEqual(core.chat_label(chat), "💬 <b>Kite deck</b>")

    def test_label_falls_back_to_folder_name(self):
        self.assertEqual(core.chat_label({"name": "", "cwd": "<project>"}), "💬 <b>insurer</b>")

    def test_label_escapes_html(self):
        chat = {"name": "a<b>", "cwd": "D:\\x"}
        self.assertIn("a&lt;b&gt;", core.chat_label(chat))

    def test_chat_line_adds_folder_when_different(self):
        chat = {"name": "Kite deck", "cwd": "<code>/project-kite-pitch-deck"}
        self.assertEqual(core.chat_line(chat), "<b>Kite deck</b> · project-kite-pitch-deck")
        self.assertEqual(core.chat_line({"name": "insurer", "cwd": "D:\\insurer"}), "<b>insurer</b>")


class Choices(unittest.TestCase):
    def test_trailing_options_become_buttons(self):
        body, choices = core.extract_choices("Fixed the header.\n\nShip it?\n[[Yes, ship it]]\n[[Not yet]]")
        self.assertEqual(body, "Fixed the header.\n\nShip it?")
        self.assertEqual(choices, ["Yes, ship it", "Not yet"])

    def test_options_on_one_line(self):
        self.assertEqual(core.extract_choices("Pick one\n[[A]] [[B]] [[C]]"), ("Pick one", ["A", "B", "C"]))

    def test_at_most_three(self):
        _, choices = core.extract_choices("x\n[[1]] [[2]] [[3]] [[4]]")
        self.assertEqual(choices, ["1", "2", "3"])

    def test_options_in_the_middle_stay_text(self):
        text = "Use [[wiki links]] here.\nDone."
        self.assertEqual(core.extract_choices(text), (text, []))

    def test_no_options(self):
        self.assertEqual(core.extract_choices("Done."), ("Done.", []))


class ProgressCard(unittest.TestCase):
    def test_no_steps_yet(self):
        self.assertEqual(core.progress_text("💬 <b>x</b>", [], 3), "💬 <b>x</b>\n⏳ Working · 3s")

    def test_steps_done_and_current(self):
        out = core.progress_text("💬 <b>x</b>", ["Reading a.py", "Editing a.py"], 65)
        self.assertEqual(out, "💬 <b>x</b>\n⏳ Working · 1m 05s\n✓ Reading a.py\n▸ Editing a.py")

    def test_long_runs_show_last_three_steps(self):
        out = core.progress_text("L", [f"step {i}" for i in range(1, 8)], 10)
        self.assertIn("+4 earlier steps", out)
        self.assertNotIn("step 4\n", out)
        self.assertTrue(out.endswith("▸ step 7"))

    def test_steps_are_escaped(self):
        self.assertIn("a&lt;b", core.progress_text("L", ["a<b"], 1))

    def test_plan_with_the_current_step(self):
        plan = [{"text": "Check renders", "status": "completed"}, {"text": "Fix <KV> script", "status": "in_progress"},
                {"text": "Upload", "status": "pending"}]
        out = core.progress_text("L", ["Reading a.py", "Editing kv.py"], 125, plan)
        self.assertEqual(out, "L\n⏳ Step 2 of 3 · 2m 05s\n\n✅ Check renders\n▶️ <b>Fix &lt;KV&gt; script</b>\n"
                              "◻️ Upload\n\nNow: Editing kv.py")

    def test_plan_before_any_step(self):
        plan = [{"text": "A", "status": "pending"}, {"text": "B", "status": "pending"}]
        self.assertEqual(core.progress_text("L", [], 3, plan), "L\n⏳ Step 1 of 2 · 3s\n\n◻️ A\n◻️ B")

    def test_plan_all_done(self):
        plan = [{"text": "A", "status": "completed"}]
        self.assertTrue(core.progress_text("L", [], 3, plan).startswith("L\n⏳ All steps done · 3s"))


class Plan(unittest.TestCase):
    UPDATE = "mcp__ccd_turn__update_plan"

    def plan(self, *statuses):
        return [{"text": f"s{i + 1}", "status": s} for i, s in enumerate(statuses)]

    def test_items_replace_the_plan(self):
        new = core.apply_plan(self.plan("completed"), self.UPDATE, {"items": [
            {"content": "Find brief", "status": "in_progress"}, {"content": "Build deck", "status": "pending"}]})
        self.assertEqual(new, [{"text": "Find brief", "status": "in_progress"},
                               {"text": "Build deck", "status": "pending"}])

    def test_advance_moves_to_the_next_step(self):
        new = core.apply_plan(self.plan("completed", "in_progress", "pending"), self.UPDATE, {"advance": True})
        self.assertEqual([s["status"] for s in new], ["completed", "completed", "in_progress"])

    def test_advance_after_the_last_step_finishes_it(self):
        new = core.apply_plan(self.plan("completed", "in_progress"), self.UPDATE, {"advance": True})
        self.assertEqual([s["status"] for s in new], ["completed", "completed"])

    def test_done_and_start_by_number(self):
        new = core.apply_plan(self.plan("in_progress", "pending", "pending", "pending"), self.UPDATE,
                              {"done": [1, 2], "start": 4})
        self.assertEqual([s["status"] for s in new], ["completed", "completed", "pending", "in_progress"])

    def test_wrap_up_finishes_the_current_step(self):
        new = core.apply_plan(self.plan("completed", "in_progress", "pending"), "mcp__ccd_turn__wrap_up",
                              {"recap": "x"})
        self.assertEqual([s["status"] for s in new], ["completed", "completed", "pending"])

    def test_todo_write(self):
        new = core.apply_plan(None, "TodoWrite", {"todos": [
            {"content": "Run tests", "status": "in_progress", "activeForm": "Running tests"}]})
        self.assertEqual(new, [{"text": "Run tests", "status": "in_progress"}])

    def test_other_tools_and_no_plan_change_nothing(self):
        self.assertIsNone(core.apply_plan(self.plan("pending"), "Bash", {"command": "ls"}))
        self.assertIsNone(core.apply_plan(None, self.UPDATE, {"advance": True}))

    def test_steps_left(self):
        self.assertEqual(core.steps_left(self.plan("completed", "in_progress", "pending")), ["s2", "s3"])
        self.assertEqual(core.steps_left(None), [])

    def test_plumbing_is_not_a_step(self):
        for name in (self.UPDATE, "mcp__ccd_turn__wrap_up", "ToolSearch", "TodoWrite",
                     "mcp__ccd_session__mark_chapter"):
            self.assertTrue(core.is_plumbing(name), name)
        for name in ("Bash", "Edit", "mcp__Claude_Browser__navigate"):
            self.assertFalse(core.is_plumbing(name), name)


class NextStep(unittest.TestCase):
    def wrap(self, **inp):
        return {"kind": "tool", "name": "mcp__ccd_turn__wrap_up", "input": inp}

    def test_recap_question_and_buttons(self):
        events = [{"kind": "tool", "name": "Bash", "input": {}},
                  self.wrap(recap="09 is on Drive.", ask="Upload 10 next?",
                            actions=[{"label": "Yes, do it"}, {"label": "Not now"}])]
        self.assertEqual(core.next_step(events), {"recap": "09 is on Drive.", "ask": "Upload 10 next?",
                                                  "buttons": ["Yes, do it", "Not now"]})

    def test_app_actions_get_readable_names_and_app_only_ones_are_dropped(self):
        step = core.next_step([self.wrap(recap="r", ask="Commit?",
                                         actions=[{"action": "commit"}, {"action": "archive"}])])
        self.assertEqual(step["buttons"], ["Commit"])

    def test_the_last_wrap_up_wins(self):
        step = core.next_step([self.wrap(recap="old"), self.wrap(recap="new")])
        self.assertEqual(step, {"recap": "new", "ask": "", "buttons": []})

    def test_no_wrap_up(self):
        self.assertIsNone(core.next_step([{"kind": "tool", "name": "Bash", "input": {}}]))


class ReplyLayout(unittest.TestCase):
    LONG = "First paragraph, the gist.\n\n" + "More detail here. " * 60

    def test_short_reply_is_shown_whole(self):
        self.assertEqual(core.reply_layout("Done.", recap="Recap."), ("Done.", ""))

    def test_long_reply_with_a_recap_folds_the_whole_reply(self):
        self.assertEqual(core.reply_layout(self.LONG, recap="It's done."), ("It's done.", self.LONG))

    def test_long_reply_without_a_recap_keeps_the_first_paragraph_on_top(self):
        top, folded = core.reply_layout(self.LONG)
        self.assertEqual(top, "First paragraph, the gist.")
        self.assertTrue(folded.startswith("More detail here."))

    def test_long_reply_starting_with_code_is_not_folded(self):
        text = "```\ncode\n```\n\n" + "x " * 600
        self.assertEqual(core.reply_layout(text), (text, ""))

    def test_fold_html(self):
        self.assertEqual(core.fold_html("**a** `b`", "Full reply"),
                         "<blockquote expandable><b>Full reply</b>\n<b>a</b> <code>b</code></blockquote>")

    def test_flatten_keeps_only_bold_and_italic(self):
        html = '<b>a</b> <code>x&lt;y</code> <a href="https://e.com/p">site</a>\n<pre><code class="language-py">z</code></pre>'
        self.assertEqual(core.flatten_html(html), "<b>a</b> x&lt;y site (https://e.com/p)\nz")


class ApprovalOutcome(unittest.TestCase):
    def test_command(self):
        self.assertEqual(core.approval_outcome("Bash", {"command": "git push"}, True), "✅ Allowed: run git push")

    def test_denied_edit(self):
        self.assertEqual(core.approval_outcome("Edit", {"file_path": "D:\\a\\b.css"}, False), "❌ Denied: edit b.css")


class MarkdownToHtml(unittest.TestCase):
    def test_bold(self):
        self.assertEqual(core.md_to_html("**Done**"), "<b>Done</b>")

    def test_code_block_is_escaped_and_not_formatted(self):
        out = core.md_to_html("```html\n<div>**x**</div>\n```")
        self.assertEqual(out, '<pre><code class="language-html">&lt;div&gt;**x**&lt;/div&gt;</code></pre>')

    def test_inline_code_is_escaped(self):
        self.assertEqual(core.md_to_html("use `a<b`"), "use <code>a&lt;b</code>")

    def test_heading_becomes_bold(self):
        self.assertEqual(core.md_to_html("## Summary"), "<b>Summary</b>")

    def test_link(self):
        self.assertEqual(core.md_to_html("[docs](https://example.com/a?b=1&c=2)"),
                         '<a href="https://example.com/a?b=1&amp;c=2">docs</a>')

    def test_link_to_a_file_on_the_pc_shows_just_its_name(self):
        self.assertEqual(core.md_to_html("See [bridge.py](bridge.py:42) and [x](D:\\a\\x.md)."),
                         "See bridge.py and x.")

    def test_bullets(self):
        self.assertEqual(core.md_to_html("- one\n- two"), "• one\n• two")

    def test_plain_text_is_escaped(self):
        self.assertEqual(core.md_to_html("1 < 2 & 3 > 2"), "1 &lt; 2 &amp; 3 &gt; 2")

    def test_table_is_monospaced(self):
        out = core.md_to_html("| a | b |\n|---|---|\n| 1 | 2 |")
        self.assertTrue(out.startswith("<pre>| a | b |"))
        self.assertTrue(out.endswith("| 1 | 2 |</pre>"))


class SplitText(unittest.TestCase):
    def test_short_text_is_one_chunk(self):
        self.assertEqual(core.split_text("hello", 100), ["hello"])

    def test_chunks_respect_limit(self):
        text = "\n".join(f"line {i} " + "x" * 50 for i in range(200))
        chunks = core.split_text(text, 1000)
        self.assertGreater(len(chunks), 1)
        for c in chunks:
            self.assertLessEqual(len(c), 1000)

    def test_no_text_is_lost(self):
        text = "\n".join(f"line {i}" for i in range(500))
        chunks = core.split_text(text, 300)
        self.assertEqual("\n".join(chunks), text)

    def test_code_fence_is_closed_and_reopened_across_chunks(self):
        text = "intro\n```python\n" + "\n".join(f"print({i})" for i in range(200)) + "\n```\nend"
        chunks = core.split_text(text, 500)
        self.assertGreater(len(chunks), 1)
        for c in chunks:
            fences = [ln for ln in c.split("\n") if ln.strip().startswith("```")]
            self.assertEqual(len(fences) % 2, 0, c)
        self.assertTrue(chunks[1].startswith("```python"))

    def test_very_long_line_is_hard_split(self):
        chunks = core.split_text("y" * 2500, 1000)
        self.assertTrue(all(len(c) <= 1000 for c in chunks))
        self.assertEqual("".join(chunks), "y" * 2500)


class DescribeTool(unittest.TestCase):
    def test_bash_uses_description(self):
        self.assertEqual(core.describe_tool("Bash", {"command": "npm test", "description": "Run tests"}),
                         "Run tests")

    def test_bash_without_description_shows_command(self):
        self.assertEqual(core.describe_tool("Bash", {"command": "npm test"}), "Running npm test")

    def test_edit_shows_file_name(self):
        self.assertEqual(core.describe_tool("Edit", {"file_path": "D:\\site\\index.html"}), "Editing index.html")

    def test_unknown_tool(self):
        self.assertEqual(core.describe_tool("mcp__16de83b3-d412__font_search", {}), "Using font search")
        self.assertEqual(core.describe_tool("mcp__Claude_Browser__navigate", {}), "Browser: navigate")


class ApprovalText(unittest.TestCase):
    def test_command_is_shown_escaped(self):
        out = core.approval_text("Bash", {"command": "echo <hi> && rm x"})
        self.assertIn("Run this command?", out)
        self.assertIn("echo &lt;hi&gt; &amp;&amp; rm x", out)

    def test_edit_shows_path_and_change(self):
        out = core.approval_text("Edit", {"file_path": "D:\\a.css", "old_string": "red", "new_string": "blue"})
        self.assertIn("D:\\a.css", out)
        self.assertIn("- red", out)
        self.assertIn("+ blue", out)

    def test_long_command_is_truncated(self):
        out = core.approval_text("Bash", {"command": "x" * 5000})
        self.assertLess(len(out), 2500)


class StreamResult(unittest.TestCase):
    def test_result(self):
        line = json.dumps({"type": "result", "subtype": "success", "result": "Done", "is_error": False,
                           "session_id": "s2"})
        self.assertEqual(core.parse_result(line), {"text": "Done", "is_error": False, "session_id": "s2"})

    def test_other_lines_are_not_results(self):
        self.assertIsNone(core.parse_result(json.dumps({"type": "system", "subtype": "init", "session_id": "s1"})))
        self.assertIsNone(core.parse_result(json.dumps({"type": "assistant", "message": {"content": []}})))
        self.assertIsNone(core.parse_result("not json"))


class ChatState(unittest.TestCase):
    def setUp(self):
        self.state = core.new_state()

    def test_linking_creates_active_pc_chat(self):
        key, created = core.link_pc_chat(self.state, "sess-1", "D:\\proj", None)
        self.assertTrue(created)
        self.assertEqual(self.state["active"], key)
        self.assertEqual(self.state["chats"][key]["name"], "proj")
        self.assertEqual(self.state["chats"][key]["kind"], "pc")

    def test_linking_twice_renames_instead_of_duplicating(self):
        k1, _ = core.link_pc_chat(self.state, "sess-1", "D:\\proj", None)
        k2, created = core.link_pc_chat(self.state, "sess-1", "D:\\proj", "Kite deck")
        self.assertEqual(k1, k2)
        self.assertFalse(created)
        self.assertEqual(self.state["chats"][k1]["name"], "Kite deck")
        self.assertEqual(len(self.state["chats"]), 1)

    def test_unlink_removes_and_clears_active(self):
        key, _ = core.link_pc_chat(self.state, "sess-1", "D:\\proj", None)
        self.assertEqual(core.unlink_pc_chat(self.state, "sess-1"), key)
        self.assertEqual(self.state["chats"], {})
        self.assertIsNone(self.state["active"])

    def test_keys_are_not_reused(self):
        k1 = core.add_phone_chat(self.state, "D:\\a")
        core.remove_chat(self.state, k1)
        k2 = core.add_phone_chat(self.state, "D:\\b")
        self.assertNotEqual(k1, k2)

    def test_first_pc_reply_after_linking_is_skipped(self):
        key, _ = core.link_pc_chat(self.state, "sess-1", "D:\\proj", None)
        self.assertIsNone(core.on_pc_reply(self.state, "sess-1"))
        self.assertEqual(core.on_pc_reply(self.state, "sess-1"), key)

    def test_pc_reply_from_unlinked_chat_is_ignored(self):
        self.assertIsNone(core.on_pc_reply(self.state, "other"))

    def test_pc_chat_continues_its_own_conversation_not_a_copy(self):
        key, _ = core.link_pc_chat(self.state, "sess-1", "D:\\proj", None)
        self.assertEqual(core.resume_args(self.state["chats"][key]), ["--resume", "sess-1"])

    def test_resume_args_for_phone_chats(self):
        self.assertEqual(core.resume_args({"kind": "phone", "session": None, "source_session": None}), [])
        self.assertEqual(core.resume_args({"kind": "phone", "session": "s", "source_session": None}),
                         ["--resume", "s"])

    def test_message_map_finds_chat_and_is_capped(self):
        key = core.add_phone_chat(self.state, "D:\\a")
        for i in range(10):
            core.remember_message(self.state, i, key, cap=5)
        self.assertEqual(len(self.state["msg_map"]), 5)
        self.assertEqual(core.chat_for_message(self.state, 9), key)
        self.assertIsNone(core.chat_for_message(self.state, 0))

    def test_message_map_forgets_removed_chat(self):
        key = core.add_phone_chat(self.state, "D:\\a")
        core.remember_message(self.state, 42, key)
        core.remove_chat(self.state, key)
        self.assertIsNone(core.chat_for_message(self.state, 42))


def line(obj):
    return json.dumps(obj)


class TranscriptEvents(unittest.TestCase):
    """One reader for both Claude's transcript files and its stream-json output."""

    def kinds(self, obj):
        return [e["kind"] for e in core.transcript_events(line(obj))]

    def test_typed_prompt(self):
        events = core.transcript_events(line({"type": "user", "message": {"role": "user", "content": "make it blue"}}))
        self.assertEqual(events, [{"kind": "prompt", "text": "make it blue"}])

    def test_prompt_given_as_blocks(self):
        events = core.transcript_events(line({"type": "user", "message": {"content": [
            {"type": "text", "text": "look at this"}, {"type": "image", "source": {}}]}}))
        self.assertEqual(events, [{"kind": "prompt", "text": "look at this"}])

    def test_hook_wake_is_not_a_typed_prompt(self):
        self.assertEqual(self.kinds({"type": "user", "message": {
            "content": "<task-notification>\n<summary>Message from Telegram</summary>\n</task-notification>"}}),
            ["wake"])

    def test_meta_commands_and_side_chains_are_skipped(self):
        self.assertEqual(self.kinds({"type": "user", "isMeta": True, "message": {"content": "x"}}), [])
        self.assertEqual(self.kinds({"type": "user", "message": {
            "content": "<command-name>/claudebot-start</command-name>"}}), [])
        self.assertEqual(self.kinds({"type": "assistant", "isSidechain": True, "message": {
            "content": [{"type": "text", "text": "x"}]}}), [])

    def test_assistant_text_and_tool(self):
        events = core.transcript_events(line({"type": "assistant", "message": {"content": [
            {"type": "thinking", "thinking": "hmm"},
            {"type": "text", "text": "Checking the logo."},
            {"type": "tool_use", "id": "t1", "name": "Read", "input": {"file_path": "D:\\p\\logo.svg"}}]}}))
        self.assertEqual(events, [
            {"kind": "text", "text": "Checking the logo."},
            {"kind": "tool", "id": "t1", "name": "Read", "input": {"file_path": "D:\\p\\logo.svg"},
             "text": "Reading logo.svg"}])

    def test_tool_result(self):
        events = core.transcript_events(line({"type": "user", "message": {"content": [
            {"type": "tool_result", "tool_use_id": "t1", "content": [{"type": "text", "text": "done"}]}]}}))
        self.assertEqual(events, [{"kind": "tool_result", "id": "t1", "text": "done"}])

    def test_tool_result_keeps_the_images_claude_saw(self):
        events = core.transcript_events(line({"type": "user", "message": {"content": [
            {"type": "tool_result", "tool_use_id": "t1", "content": [
                {"type": "text", "text": "Took a screenshot"},
                {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": "QUJD"}}]}]}}))
        self.assertEqual(events, [{"kind": "tool_result", "id": "t1", "text": "Took a screenshot",
                                   "images": [("image/jpeg", "QUJD")]}])

    def test_interruption(self):
        self.assertEqual(self.kinds({"type": "user", "message": {"content": "[Request interrupted by user]"}}),
                         ["interrupted"])
        self.assertEqual(self.kinds({"type": "user", "message": {"content": [
            {"type": "text", "text": "[Request interrupted by user for tool use]"}]}}), ["interrupted"])

    def test_turn_end(self):
        self.assertEqual(self.kinds({"type": "system", "subtype": "stop_hook_summary"}), ["turn_end"])

    def test_junk_is_ignored(self):
        self.assertEqual(core.transcript_events("not json"), [])
        self.assertEqual(self.kinds({"type": "attachment", "attachment": {}}), [])


class Outputs(unittest.TestCase):
    def tool(self, name, inp, tid="t1"):
        return {"kind": "tool", "id": tid, "name": name, "input": inp, "text": ""}

    def test_written_and_sent_files(self):
        files, links = core.collect_outputs([
            self.tool("Write", {"file_path": "D:\\p\\hero.png"}),
            self.tool("SendUserFile", {"files": ["D:\\p\\deck.pdf", "D:\\p\\notes.txt"]}, "t2")])
        self.assertEqual(files, [("D:\\p\\hero.png", "write"), ("D:\\p\\deck.pdf", "send"),
                                 ("D:\\p\\notes.txt", "send")])
        self.assertEqual(links, [])

    def test_artifact_link_comes_from_its_result(self):
        _, links = core.collect_outputs([
            self.tool("Artifact", {"file_path": "D:\\p\\page.html"}, "a1"),
            {"kind": "tool_result", "id": "a1", "text": "Published https://claude.ai/code/artifact/abc-123 (private)"}])
        self.assertEqual(links, ["https://claude.ai/code/artifact/abc-123"])

    def test_paths_mentioned_in_the_reply(self):
        files, _ = core.collect_outputs([], "Saved [the cut](D:\\p\\cut.mp4) and D:\\p\\still.jpg, see core.py:42")
        self.assertEqual(files, [("D:\\p\\cut.mp4", "text"), ("D:\\p\\still.jpg", "text")])

    def test_paths_with_spaces_in_code_bold_and_links(self):
        text = ("**02 is ready.**\n\n`<project>` (1:20, 184 MB)\n"
                "**`<project>`** and [the board](<<project>"
                "also [cut](D:/client%20work%20folder/cut%201.mov) and `design/shots/main view.png`")
        files, _ = core.collect_outputs([], text)
        self.assertEqual(files, [("<project>", "text"),
                                 ("<project>", "text"),
                                 ("<project>", "text"),
                                 ("<project>", "text"),
                                 ("design/shots/main view.png", "text")])

    def test_bare_path_with_spaces_ends_at_its_extension(self):
        files, _ = core.collect_outputs([], "Saved to <project>")
        self.assertEqual(files, [("<project>", "text")])

    def test_folders_and_code_are_not_files(self):
        files, _ = core.collect_outputs([], "They're all in `<project>` "
                                            "and `python -I kv_sheet.py 02 out` ran fine.")
        self.assertEqual(files, [])

    def test_each_file_once(self):
        files, _ = core.collect_outputs([self.tool("Write", {"file_path": "D:\\p\\a.png"})], "Made D:\\p\\a.png")
        self.assertEqual(files, [("D:\\p\\a.png", "write")])

    def test_kinds(self):
        self.assertEqual(core.output_kind("a.PNG"), "photo")
        self.assertEqual(core.output_kind("a.gif"), "animation")
        self.assertEqual(core.output_kind("a.mp4"), "video")
        self.assertEqual(core.output_kind("a.mp3"), "audio")
        self.assertEqual(core.output_kind("a.pdf"), "document")
        self.assertIsNone(core.output_kind("a.py"))  # code edits aren't sent
        self.assertEqual(core.output_kind("a.py", explicit=True), "document")  # unless Claude sent it to you


class Previews(unittest.TestCase):
    def tool(self, tid, name, inp):
        return {"kind": "tool", "id": tid, "name": name, "input": inp, "text": ""}

    def seen(self, tid, data, kind="image/jpeg"):
        return {"kind": "tool_result", "id": tid, "text": "", "images": [(kind, data)]}

    def test_images_claude_opened_or_screenshotted_in_order(self):
        previews = core.collect_previews([
            self.tool("r1", "Read", {"file_path": "D:\\p\\kv_sheet_02.jpg"}), self.seen("r1", "AAA"),
            self.tool("b1", "mcp__Claude_Browser__computer", {"action": "screenshot"}), self.seen("b1", "BBB", "image/png"),
            self.tool("e1", "Edit", {"file_path": "D:\\p\\kv.py"}), {"kind": "tool_result", "id": "e1", "text": "ok"}])
        self.assertEqual(previews, [{"path": "D:\\p\\kv_sheet_02.jpg", "type": "image/jpeg", "data": "AAA"},
                                    {"path": None, "type": "image/png", "data": "BBB"}])

    def test_an_image_opened_twice_counts_once_at_its_last_look(self):
        previews = core.collect_previews([
            self.tool("r1", "Read", {"file_path": "D:\\p\\sheet.jpg"}), self.seen("r1", "OLD"),
            self.tool("b1", "mcp__Claude_Browser__computer", {"action": "screenshot"}), self.seen("b1", "SHOT"),
            self.tool("b2", "mcp__Claude_Browser__computer", {"action": "screenshot"}), self.seen("b2", "SHOT"),
            self.tool("r2", "Read", {"file_path": "D:\\P\\Sheet.jpg"}), self.seen("r2", "NEW")])
        self.assertEqual([p["data"] for p in previews], ["SHOT", "NEW"])

    def test_photos_you_sent_from_telegram_are_not_sent_back(self):
        previews = core.collect_previews([
            self.tool("r1", "Read", {"file_path": "D:\\p\\telegram-uploads\\photo_1.jpg"}), self.seen("r1", "AAA")])
        self.assertEqual(previews, [])


CMDS = [
    {"name": "house-taste", "description": "The user's own design taste. Load before visual work. (user)"},
    {"name": "design-review", "description": "Designer's eye QA: finds visual issues and fixes them. (gstack) (user)"},
    {"name": "claudebot-start", "description": "Link this chat to Telegram. (user)", "argumentHint": "[name]"},
    {"name": "_gstack-command", "description": "Router for the gstack skill suite. (gstack) (user)"},
    {"name": "superpowers:brainstorming", "description": "(Superpowers) You MUST use this before any creative work - "
                                                         "building features. Then more.", "aliases": ["brainstorming"]},
    {"name": "adobe-for-creativity:adobe-before-and-after-image-edit", "description": "Builds a labeled comparison."},
    {"name": "compact", "description": "Free up context by summarizing the conversation so far", "builtin": True},
    {"name": "dataviz", "description": "Use this skill whenever you are about to create ANY chart.", "builtin": True},
    {"name": "status", "description": "Show Claude Code status", "builtin": True},
]
OWN = {"chats", "status", "help", "skills", "tools"}


class ClaudeCommands(unittest.TestCase):
    def setUp(self):
        self.aliases = core.command_aliases(CMDS, OWN)

    def test_names_telegram_allows(self):
        self.assertEqual(core.tg_command("design-review"), "design_review")
        self.assertEqual(core.tg_command("superpowers:brainstorming"), "superpowers_brainstorming")

    def test_what_each_command_answers_to(self):
        self.assertEqual(self.aliases["design_review"], "design-review")
        self.assertEqual(self.aliases["brainstorming"], "superpowers:brainstorming")
        self.assertEqual(self.aliases["superpowers_brainstorming"], "superpowers:brainstorming")
        self.assertEqual(self.aliases["claude_status"], "status")  # /status stays the bridge's
        self.assertNotIn("status", self.aliases)
        self.assertNotIn("claudebot_start", self.aliases)  # the bridge handles linking itself
        self.assertFalse(any("gstack_command" in a for a in self.aliases))  # internal

    def test_typed_names_find_the_command(self):
        for typed in ("design-review", "design_review", "brainstorming", "superpowers:brainstorming",
                      "superpowers_brainstorming", "adobe-before-and-after-image-edit"):
            self.assertIsNotNone(core.resolve_command(typed, CMDS, self.aliases), typed)
        self.assertEqual(core.resolve_command("brainstorming", CMDS, self.aliases)["name"], "superpowers:brainstorming")
        self.assertIsNone(core.resolve_command("nope", CMDS, self.aliases))
        self.assertIsNone(core.resolve_command("claudebot-start", CMDS, self.aliases))

    def test_menu_puts_the_bridge_first_then_what_you_use_most(self):
        menu = core.command_menu([("chats", "Switch chat")], CMDS, self.aliases,
                                 {"design-review": 5, "superpowers:brainstorming": 9}, limit=5)
        self.assertEqual([name for name, _ in menu], ["chats", "brainstorming", "design_review", "house_taste", "compact"])
        self.assertEqual(dict(menu)["brainstorming"], "You MUST use this before any creative work - building features")
        self.assertEqual(dict(menu)["design_review"], "Designer's eye QA: finds visual issues and fixes them")
        for name, description in core.command_menu([], CMDS, self.aliases, {}):
            self.assertRegex(name, r"^[a-z0-9_]{1,32}$")
            self.assertTrue(1 <= len(description) <= 256)

    def test_skills_lists_every_command_by_group(self):
        text = "\n".join(core.skills_messages(CMDS, self.aliases))
        for group, entry in (("Yours", "/house_taste"), ("gstack", "/design_review"), ("Superpowers", "/brainstorming"),
                             ("Adobe for creativity", "<code>/adobe-before-and-after-image-edit</code>"),
                             ("Claude Code", "/compact"), ("Claude Code", "/claude_status")):
            self.assertIn(f"<b>{group}</b>", text)
            self.assertIn(entry, text)
        self.assertNotIn("gstack-command", text)
        self.assertNotIn("claudebot", text)

    def test_a_long_list_is_split_to_fit_telegram(self):
        many = [{"name": f"skill-number-{i:03d}", "description": "x"} for i in range(400)]
        messages = core.skills_messages(many, core.command_aliases(many, OWN))
        self.assertGreater(len(messages), 1)
        self.assertTrue(all(len(m) <= 4096 for m in messages))
        self.assertIn("/skill_number_399", "".join(messages))

    def test_skills_word_finds_matching_commands(self):
        text = "\n".join(core.skills_messages(CMDS, self.aliases, "design"))
        self.assertLess(text.index("/design_review"), text.index("/house_taste"))  # name matches first
        self.assertIn("/house_taste — The user's own design taste", text)
        self.assertNotIn("/compact", text)
        self.assertIn("Nothing matches", "\n".join(core.skills_messages(CMDS, self.aliases, "zebra")))

    def test_tools_by_where_they_come_from(self):
        text = core.tools_text(
            ["Bash", "Read", "mcp__claude_ai_Google_Drive__search", "mcp__claude_ai_Google_Drive__fetch",
             "mcp__tgbridge__approve"],
            [{"name": "claude.ai Google Drive", "status": "connected"},
             {"name": "plugin:adobe-for-creativity:Adobe", "status": "needs-auth"},
             {"name": "blender", "status": "failed"}])
        for part in ("✅ Google Drive", "⚠️ Adobe", "❌ blender", "Bash · Read", "Google Drive</b> · 2"):
            self.assertIn(part, text)
        self.assertNotIn("tgbridge", text)
        self.assertIn("show here after", core.tools_text(None, []))

    def test_app_only_commands(self):
        compact, dataviz = CMDS[6], CMDS[7]
        self.assertTrue(core.app_only(compact, ["dataviz", "house-taste"]))
        self.assertFalse(core.app_only(dataviz, ["dataviz", "house-taste"]))  # a skill: Claude loads it
        self.assertFalse(core.app_only(compact, None))  # not known yet: let Claude say


class PhoneMessages(unittest.TestCase):
    def test_delivery_asks_claude_to_quote_the_message(self):
        text = core.phone_delivery(["make the logo blue"])
        self.assertTrue(text.startswith("make the logo blue\n"))
        self.assertIn("> 📱 make the logo blue", text)

    def test_several_waiting_messages_arrive_together(self):
        text = core.phone_delivery(["first", "second"])
        self.assertTrue(text.startswith("first\n\nsecond\n"))
        self.assertIn("> 📱 first / second", text)

    def test_long_message_quote_is_shortened(self):
        self.assertIn("> 📱 " + "x" * 99 + "…", core.phone_delivery(["x" * 300]))

    def test_echo_line_is_dropped_on_telegram(self):
        self.assertEqual(core.strip_phone_echo("> 📱 make it blue\n\nDone: the logo is blue."),
                         "Done: the logo is blue.")
        self.assertEqual(core.strip_phone_echo("No echo here.\n> 📱 quoted later"), "No echo here.\n> 📱 quoted later")


if __name__ == "__main__":
    unittest.main()

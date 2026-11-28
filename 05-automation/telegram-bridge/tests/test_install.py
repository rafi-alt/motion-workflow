import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import install  # noqa: E402

HOOK = '"C:/Python/python.exe" "<code>/claude-telegram-bridge/hook.py" '


def cmd(event, hook=HOOK):
    return hook + event


OURS = {
    "Stop": [{"hooks": [
        {"type": "command", "command": cmd("stop"), "timeout": 10},
        {"type": "command", "command": cmd("listen"), "timeout": 86400, "asyncRewake": True,
         "rewakeMessage": install.REWAKE_MESSAGE, "rewakeSummary": "📱 Message from Telegram"}]}],
    "PermissionRequest": [{"matcher": "*", "hooks": [
        {"type": "command", "command": cmd("permission"), "timeout": 3600}]}],
    "PostToolUse": [{"matcher": "*", "hooks": [
        {"type": "command", "command": cmd("step"), "timeout": 10},
        {"type": "command", "command": cmd("wake"), "timeout": 86400, "asyncRewake": True,
         "rewakeMessage": install.REWAKE_MESSAGE, "rewakeSummary": "📱 Message from Telegram"}]}],
}


class Hooks(unittest.TestCase):
    def test_adds_reply_listen_approval_and_send_now_hooks(self):
        self.assertEqual(install.add_hooks({}, cmd), {"hooks": OURS})

    def test_keeps_other_settings_and_hooks(self):
        other = {"hooks": [{"type": "command", "command": "notify-send done"}]}
        settings = {"theme": "auto", "hooks": {"Stop": [other], "PreToolUse": [{"matcher": "Bash"}]}}
        out = install.add_hooks(settings, cmd)
        self.assertEqual(out["theme"], "auto")
        self.assertEqual(out["hooks"]["Stop"], [other] + OURS["Stop"])
        self.assertEqual(out["hooks"]["PreToolUse"], [{"matcher": "Bash"}])
        self.assertEqual(out["hooks"]["PermissionRequest"], OURS["PermissionRequest"])

    def test_running_twice_does_not_duplicate(self):
        self.assertEqual(install.add_hooks(install.add_hooks({}, cmd), cmd), {"hooks": OURS})

    def test_old_install_is_replaced(self):
        old = {"hooks": {"Stop": [{"hooks": [{"type": "command", "timeout": 10,
                                              "command": cmd("stop", HOOK.replace("D:/Software/Code", "E:/old"))}]}]}}
        self.assertEqual(install.add_hooks(old, cmd), {"hooks": OURS})

    def test_remove_leaves_other_hooks(self):
        other = {"hooks": [{"type": "command", "command": "notify-send done"}]}
        out = install.remove_hooks(install.add_hooks({"hooks": {"Stop": [other]}}, cmd))
        self.assertEqual(out, {"hooks": {"Stop": [other]}})

    def test_remove_cleans_up_empty_sections(self):
        self.assertEqual(install.remove_hooks(install.add_hooks({"theme": "auto"}, cmd)), {"theme": "auto"})


FAKE_TOKEN = "123456789:AAH" + "x" * 32


class ExtractToken(unittest.TestCase):
    def test_bare_token(self):
        self.assertEqual(install.extract_token(FAKE_TOKEN), FAKE_TOKEN)

    def test_token_inside_botfather_text(self):
        text = f"Use this token to access the HTTP API:\n{FAKE_TOKEN}\nKeep your token secure"
        self.assertEqual(install.extract_token(text), FAKE_TOKEN)

    def test_control_characters_and_quotes_are_dropped(self):
        self.assertEqual(install.extract_token(f'\x16"{FAKE_TOKEN}"\r'), FAKE_TOKEN)

    def test_not_a_token(self):
        self.assertIsNone(install.extract_token("hello"))


class CodeMatches(unittest.TestCase):
    def test_exact(self):
        self.assertTrue(install.code_matches("161307", "161307"))

    def test_spaces_and_extra_text(self):
        self.assertTrue(install.code_matches("code: 161 307", "161307"))

    def test_wrong_code(self):
        self.assertFalse(install.code_matches("161308", "161307"))

    def test_empty(self):
        self.assertFalse(install.code_matches("", "161307"))


class SkillTexts(unittest.TestCase):
    def setUp(self):
        self.skills = install.skill_texts("<code>/claude-telegram-bridge\\link.py")

    def test_two_commands(self):
        self.assertEqual(sorted(self.skills), ["claudebot-end", "claudebot-start"])

    def test_start_passes_session_id_and_name(self):
        text = self.skills["claudebot-start"]
        self.assertIn("name: claudebot-start", text)
        self.assertIn("disable-model-invocation: true", text)
        self.assertIn('python "<code>/claude-telegram-bridge/link.py" start ${CLAUDE_SESSION_ID} "$ARGUMENTS"',
                      text)

    def test_end_passes_session_id(self):
        text = self.skills["claudebot-end"]
        self.assertIn("name: claudebot-end", text)
        self.assertIn('python "<code>/claude-telegram-bridge/link.py" end ${CLAUDE_SESSION_ID}', text)


if __name__ == "__main__":
    unittest.main()

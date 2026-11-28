import json
import os
import shutil
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import common  # noqa: E402


class SessionCwd(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp(prefix="tgcommon-")
        os.environ["CLAUDE_CONFIG_DIR"] = self.dir

    def tearDown(self):
        os.environ.pop("CLAUDE_CONFIG_DIR", None)
        shutil.rmtree(self.dir, ignore_errors=True)

    def transcript(self, project_dir, sid, cwds):
        folder = os.path.join(self.dir, "projects", project_dir)
        os.makedirs(folder, exist_ok=True)
        with open(os.path.join(folder, f"{sid}.jsonl"), "w", encoding="utf-8") as f:
            for cwd in cwds:
                f.write(json.dumps({"type": "user", "cwd": cwd}) + "\n")

    def test_single_folder(self):
        self.transcript("D--work-site", "s1", ["D:\\work\\site"])
        self.assertEqual(common.session_cwd("s1"), "D:\\work\\site")

    def test_moved_session_uses_folder_its_history_is_stored_under(self):
        # The app moved the chat from a scratch folder to the project; the history moved with it.
        self.transcript("D--Software-Code-claude-telegram-bridge", "s2",
                        ["~\\scratch_1", "<code>/claude-telegram-bridge"])
        self.assertEqual(common.session_cwd("s2"), "<code>/claude-telegram-bridge")

    def test_falls_back_to_latest_folder(self):
        self.transcript("some-truncated-name-abc123", "s3", ["D:\\a", "D:\\b"])
        self.assertEqual(common.session_cwd("s3"), "D:\\b")

    def test_unknown_session(self):
        self.assertIsNone(common.session_cwd("nope"))


class ChildEnv(unittest.TestCase):
    ENV = {"PATH": "C:\\bin", "CLAUDECODE": "1", "CLAUDE_PID": "33360",
           "CLAUDE_CODE_SESSION_ID": "81639d40", "CLAUDE_CODE_ENTRYPOINT": "claude-desktop",
           "CLAUDE_AGENT_SDK_VERSION": "0.3", "CLAUDE_CODE_GIT_BASH_PATH": "C:\\git\\bash.exe",
           "CLAUDE_CONFIG_DIR": "D:\\claude", "ANTHROPIC_API_KEY": "k", "MCP_CONNECTION_NONBLOCKING": "true"}

    def test_drops_variables_of_the_launching_claude_session(self):
        env = common.child_env(self.ENV, persistent=set())
        for name in ("CLAUDECODE", "CLAUDE_PID", "CLAUDE_CODE_SESSION_ID", "CLAUDE_CODE_ENTRYPOINT",
                     "CLAUDE_AGENT_SDK_VERSION", "MCP_CONNECTION_NONBLOCKING"):
            self.assertNotIn(name, env)

    def test_keeps_everything_else(self):
        env = common.child_env(self.ENV, persistent=set())
        for name in ("PATH", "CLAUDE_CONFIG_DIR", "ANTHROPIC_API_KEY"):
            self.assertEqual(env[name], self.ENV[name])

    def test_keeps_claude_settings_saved_in_windows(self):
        env = common.child_env(self.ENV, persistent={"CLAUDE_CODE_GIT_BASH_PATH"})
        self.assertEqual(env["CLAUDE_CODE_GIT_BASH_PATH"], "C:\\git\\bash.exe")


if __name__ == "__main__":
    unittest.main()

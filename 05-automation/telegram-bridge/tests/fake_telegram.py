"""A tiny stand-in for the Telegram Bot API, for integration tests."""
import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

OWNER = 111


class FakeTelegram:
    def __init__(self, token="TEST:TOKEN"):
        self.token = token
        self.updates = []
        self.calls = []  # (method, params)
        self.files = {}  # file_path -> bytes
        self.refuse = None  # (method, params) -> True to answer 400, like Telegram refusing bad HTML
        self.refused = []
        self.garble = None  # (method, params) -> True to answer with a non-JSON error page
        self._next_update = 1
        self._next_msg = 100
        self.cond = threading.Condition()
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                prefix = f"/file/bot{fake.token}/"
                if self.path.startswith(prefix) and self.path[len(prefix):] in fake.files:
                    body = fake.files[self.path[len(prefix):]]
                    self.send_response(200)
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                else:
                    self.send_response(404)
                    self.end_headers()

            def do_POST(self):
                prefix = f"/bot{fake.token}/"
                if not self.path.startswith(prefix):
                    self._reply(401, {"ok": False, "error_code": 401, "description": "Unauthorized"})
                    return
                method = self.path[len(prefix):]
                raw = self.rfile.read(int(self.headers.get("Content-Length", 0)))
                if "multipart" in (self.headers.get("Content-Type") or ""):
                    params = {"_multipart": raw}
                else:
                    params = json.loads(raw or b"{}")
                if fake.garble and fake.garble(method, params):  # like a proxy's HTML error page
                    body = b"<html><body>413 Request Entity Too Large</body></html>"
                    self.send_response(413)
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                    return
                if fake.refuse and fake.refuse(method, params):
                    with fake.cond:
                        fake.refused.append((method, params))
                    self._reply(400, {"ok": False, "error_code": 400, "description": "Bad Request: can't parse"})
                    return
                result = fake.handle(method, params)
                self._reply(200, {"ok": True, "result": result})

            def _reply(self, code, payload):
                body = json.dumps(payload).encode()
                self.send_response(code)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.server.daemon_threads = True
        self.base = f"http://127.0.0.1:{self.server.server_address[1]}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def close(self):
        self.server.shutdown()
        self.server.server_close()

    # ------------------------------------------------------------ API

    def handle(self, method, params):
        with self.cond:
            self.calls.append((method, params))
            self.cond.notify_all()
        if method == "getUpdates":
            offset = params.get("offset", 0)
            deadline = time.time() + min(params.get("timeout", 0), 1)
            with self.cond:
                while True:
                    ready = [u for u in self.updates if u["update_id"] >= offset]
                    if ready or time.time() >= deadline:
                        return ready
                    self.cond.wait(0.05)
        if method.startswith("send") and method != "sendChatAction":
            with self.cond:
                self._next_msg += 1
                params["_message_id"] = self._next_msg
                msg = {"message_id": self._next_msg, "chat": {"id": params.get("chat_id", OWNER)},
                       "text": params.get("text", "")}
                return [msg] if method == "sendMediaGroup" else msg  # an album answers with its messages
        if method == "getMe":
            return {"id": 1, "is_bot": True, "username": "testbot"}
        if method == "getFile":
            return {"file_id": params["file_id"], "file_path": params["file_id"]}
        return True

    # ------------------------------------------------------------ test helpers

    def _push(self, update):
        with self.cond:
            update["update_id"] = self._next_update
            self._next_update += 1
            self.updates.append(update)
            self.cond.notify_all()
        return update

    def push_message(self, text=None, user=OWNER, reply_to=None, document=None, caption=None):
        msg = {"message_id": 5000 + self._next_update, "from": {"id": user},
               "chat": {"id": user, "type": "private"}, "date": int(time.time())}
        if text is not None:
            msg["text"] = text
        if caption is not None:
            msg["caption"] = caption
        if reply_to is not None:
            msg["reply_to_message"] = {"message_id": reply_to}
        if document is not None:
            name, data = document
            self.files[name] = data
            msg["document"] = {"file_id": name, "file_name": name}
        return self._push({"message": msg})

    def push_callback(self, data, user=OWNER, message_id=1):
        return self._push({"callback_query": {"id": f"cb{self._next_update}", "from": {"id": user},
                                              "data": data,
                                              "message": {"message_id": message_id,
                                                          "chat": {"id": user}}}})

    def sent(self, method="sendMessage"):
        with self.cond:
            return [p for m, p in self.calls if m == method]

    def wait_for(self, predicate, timeout=15, method="sendMessage"):
        """Wait for a call of `method` whose params satisfy predicate; return those params."""
        deadline = time.time() + timeout
        with self.cond:
            while time.time() < deadline:
                for m, p in self.calls:
                    if m == method and predicate(p):
                        return p
                self.cond.wait(0.05)
        raise AssertionError(f"no {method} matched within {timeout}s; sent: "
                             + json.dumps([p.get("text") for m, p in self.calls if m == method],
                                          ensure_ascii=False)[:3000])

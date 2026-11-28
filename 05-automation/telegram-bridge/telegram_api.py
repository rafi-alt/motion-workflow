"""Minimal Telegram Bot API client (standard library only).

The bot token is part of every request URL, so URLs are never logged or put in errors.
"""
import html
import json
import logging
import os
import re
import time
import urllib.error
import urllib.request
import uuid


log = logging.getLogger("bridge")


class TelegramError(Exception):
    def __init__(self, description, code=None, retry_after=None):
        super().__init__(description)
        self.code = code
        self.retry_after = retry_after


def html_to_plain(text):
    return html.unescape(re.sub(r"<[^>]+>", "", text))


class Telegram:
    def __init__(self, token, base="https://api.telegram.org"):
        self._api = f"{base}/bot{token}/"
        self._files = f"{base}/file/bot{token}/"

    def _open(self, req, timeout):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            with e:
                return e.read()
        except (urllib.error.URLError, OSError) as e:
            reason = getattr(e, "reason", None) or e.__class__.__name__
            raise TelegramError(f"network error: {reason}") from None

    def call(self, method, _http_timeout=30, **params):
        body = json.dumps({k: v for k, v in params.items() if v is not None}).encode("utf-8")
        for attempt in range(2):
            req = urllib.request.Request(self._api + method, body, {"Content-Type": "application/json"})
            raw = self._open(req, _http_timeout)
            try:
                data = json.loads(raw.decode("utf-8"))
            except ValueError:
                raise TelegramError(f"{method}: unreadable response") from None
            if data.get("ok"):
                return data.get("result")
            retry = (data.get("parameters") or {}).get("retry_after")
            if data.get("error_code") == 429 and retry and retry <= 30 and attempt == 0:
                time.sleep(retry)
                continue
            raise TelegramError(f"{method}: {data.get('description')}", data.get("error_code"), retry)

    def send(self, chat_id, html_text, reply_markup=None, plain_text=None, silent=False, simpler_html=None):
        """Send HTML; if Telegram can't parse it, try simpler_html, then plain text. silent: no sound or buzz."""
        quiet = True if silent else None
        for text in (html_text, simpler_html):
            if text is None:
                continue
            try:
                return self.call("sendMessage", chat_id=chat_id, text=text, parse_mode="HTML",
                                 link_preview_options={"is_disabled": True}, reply_markup=reply_markup,
                                 disable_notification=quiet)
            except TelegramError as e:
                if e.code != 400:
                    raise
                log.info("Telegram refused the HTML (%s); sending it simpler", e)
        return self.call("sendMessage", chat_id=chat_id, text=plain_text or html_to_plain(html_text),
                         link_preview_options={"is_disabled": True}, reply_markup=reply_markup,
                         disable_notification=quiet)

    def edit(self, chat_id, message_id, html_text, reply_markup=None):
        """True if the message now shows this text (also when it already did)."""
        try:
            self.call("editMessageText", chat_id=chat_id, message_id=message_id, text=html_text,
                      parse_mode="HTML", link_preview_options={"is_disabled": True}, reply_markup=reply_markup)
            return True
        except TelegramError as e:
            return "not modified" in str(e)  # a deleted message etc. is not worth failing over

    def edit_markup(self, chat_id, message_id, reply_markup=None):
        """Swap a message's buttons; None removes them."""
        try:
            self.call("editMessageReplyMarkup", chat_id=chat_id, message_id=message_id, reply_markup=reply_markup)
        except TelegramError:
            pass

    def typing(self, chat_id):
        try:
            self.call("sendChatAction", chat_id=chat_id, action="typing")
        except TelegramError:
            pass

    def delete(self, chat_id, message_id):
        try:
            self.call("deleteMessage", chat_id=chat_id, message_id=message_id)
        except TelegramError:
            pass

    def send_document(self, chat_id, filename, data, caption=None, silent=False):
        return self.send_file(chat_id, "document", filename, data, caption, silent)

    _UPLOADS = {"photo": "sendPhoto", "video": "sendVideo", "audio": "sendAudio",
                "animation": "sendAnimation", "document": "sendDocument"}

    def send_file(self, chat_id, kind, filename, data, caption=None, silent=False):
        """Upload a photo, video, audio, animation or document. Telegram shows each kind its own way."""
        fields = (("chat_id", str(chat_id)), ("caption", caption), ("parse_mode", "HTML" if caption else None),
                  ("disable_notification", "true" if silent else None),
                  ("supports_streaming", "true" if kind == "video" else None))
        return self._upload(self._UPLOADS[kind], fields, [(kind, filename, data)])

    def send_album(self, chat_id, photos, caption=None, silent=False):
        """Up to 10 photos as one album, with the caption under it. photos: [(filename, bytes)].
        Returns the messages it made."""
        if len(photos) == 1:
            return [self.send_file(chat_id, "photo", *photos[0], caption=caption, silent=silent)]
        media = [{"type": "photo", "media": f"attach://p{i}"} for i in range(len(photos))]
        if caption:
            media[0].update(caption=caption, parse_mode="HTML")
        fields = (("chat_id", str(chat_id)), ("media", json.dumps(media)),
                  ("disable_notification", "true" if silent else None))
        return self._upload("sendMediaGroup", fields, [(f"p{i}", name, data) for i, (name, data) in enumerate(photos)])

    def _upload(self, method, fields, files):
        boundary = uuid.uuid4().hex
        parts = []
        for name, value in fields:
            if value is not None:
                parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'
                             .encode("utf-8"))
        for field, filename, data in files:
            filename = filename.replace('"', "_")
            parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{field}"; filename="{filename}"\r\n'
                         f"Content-Type: application/octet-stream\r\n\r\n".encode("utf-8") + data + b"\r\n")
        parts.append(f"--{boundary}--\r\n".encode("utf-8"))
        req = urllib.request.Request(self._api + method, b"".join(parts),
                                     {"Content-Type": f"multipart/form-data; boundary={boundary}"})
        try:
            data = json.loads(self._open(req, 300).decode("utf-8"))
        except ValueError:
            raise TelegramError(f"{method}: unreadable response") from None
        if not data.get("ok"):
            raise TelegramError(f"{method}: {data.get('description')}", data.get("error_code"))
        return data["result"]

    def download(self, file_id, dest):
        info = self.call("getFile", file_id=file_id)
        try:
            with urllib.request.urlopen(self._files + info["file_path"], timeout=120) as r:
                raw = r.read()
        except (urllib.error.URLError, OSError):
            raise TelegramError("file download failed") from None
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, "wb") as f:
            f.write(raw)
        return dest

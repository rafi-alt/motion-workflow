"""Print a compact, ordered view of _chat.json: date dividers, time, sender, kind, text."""
import json
import re
import sys

sys.stdout.reconfigure(encoding="utf-8")
chat = json.load(open(sys.argv[1], encoding="utf-8"))
TIME = re.compile(r"(\d{1,2}:\d{2}\s?(?:AM|PM))", re.I)
sender = "?"
for n, c in enumerate(chat):
    if "divider" in c:
        print(f"\n--- {c['divider']} ---")
        continue
    pre = c.get("pre") or ""
    m = re.match(r"\[(.*?), (.*?)\] (.*?): $", pre)
    labels = c.get("labels") or []
    who = next((l.replace("Open chat details for ", "") for l in labels if l.startswith("Open chat details for ")), None)
    if m:
        sender = m.group(3)
    elif who:
        sender = who
    elif "You:" in labels:
        sender = "Rifat Hossain The designer"
    text = c.get("text") or ""
    times = TIME.findall(text)
    if m:
        date = m.group(2)
    t = (m.group(1) if m else (times[-1] if times else "")) + " " + (date if "date" in dir() else "")
    body = text
    for x in (times[-1:] if times else []):
        body = body.rsplit(x, 1)[0]
    body = re.sub(r"\s+", " ", body).strip()
    icons = c.get("icons") or []
    kind = []
    if c.get("images"):
        kind.append(f"img x{len(c['images'])}")
    if any("video" in i or "media-play" in i for i in icons) or "Play video" in labels:
        kind.append("VIDEO")
    if any("ptt" in i or "audio" in i or "voice" in i for i in icons) or any("voice message" in l.lower() for l in labels):
        kind.append("VOICE")
    if any("document" in i or "doc-" in i for i in icons) or any(l.startswith("Download") for l in labels):
        kind.append("DOC")
    extra = "" if kind else f" icons={icons[:5]} labels={[l for l in labels if not l.startswith(('Open chat', 'Forward', 'Read', 'React'))][:4]}"
    print(f"{n:3} {t:>19}{sender[:22]:22} [{' '.join(kind) or '-'}] {body[:230]}{extra}")

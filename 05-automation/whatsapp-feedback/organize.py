"""Sort a harvested WhatsApp folder: name pictures by order/time/sender/caption, file voice notes, videos and
sheets into folders, and write a readable chat.txt. Usage: python organize.py <folder>"""
import json
import re
import shutil
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
base = Path(sys.argv[1])
chat = json.load(open(base / "_chat.json", encoding="utf-8"))
dl = base / "_downloads"
dirs = {k: base / k for k in ("frames with notes", "voice notes", "videos", "sheets")}
for d in dirs.values():
    d.mkdir(exist_ok=True)

TIME = re.compile(r"(\d{1,2}:\d{2}\s?(?:AM|PM))", re.I)
safe = lambda s: re.sub(r'[\\/:*?"<>|\r\n]+', " ", s).strip()[:70]
date, sender, lines, pic = "", "?", [], 0
for c in chat:
    if "divider" in c:
        continue
    pre = c.get("pre") or ""
    m = re.match(r"\[(.*?), (.*?)\] (.*?): $", pre)
    labels = c.get("labels") or []
    if m:
        date, sender = m.group(2), m.group(3)
    elif "You:" in labels:
        sender = "Rifat Hossain The designer"
    text = re.sub(r"\s+", " ", c.get("text") or "").strip()
    times = TIME.findall(text)
    t = m.group(1) if m else (times[-1] if times else "")
    body = text.rsplit(times[-1], 1)[0].strip() if times else text
    if body.startswith(sender):
        body = body[len(sender):].strip()
    who = "You" if sender == "Rifat Hossain The designer" else sender.replace(" ( T. T. P.)", "")
    for im in c.get("images") or []:
        if not im.get("file"):
            continue
        pic += 1
        src = base / im["file"]
        mm = re.match(r"(\d+)/(\d+)/\d+", date)
        stamp = f"{int(mm.group(2)):02d} Nov {t.replace(':', '.')}" if mm else t
        name = f"{pic:02d} {stamp} {who} - {safe(body) or 'no note'}{src.suffix}"
        if src.exists():
            shutil.copy2(src, dirs["frames with notes"] / name)
        body = f"[picture {pic:02d}] {body}"
    lines.append(f"{date:>10} {t:>8}  {who}: {body}")

(base / "chat.txt").write_text("\n".join(lines), encoding="utf-8")
for f in dl.glob("*.ogg"):
    shutil.move(str(f), dirs["voice notes"] / f.name.replace("WhatsApp Ptt", "the client voice note"))
for f in dl.glob("*.xlsx"):
    shutil.move(str(f), dirs["sheets"] / f.name)
for f in list(dl.glob("*.mp4")) + list(dl.rglob("Shafi videos*/*.mp4")):
    shutil.move(str(f), dirs["videos"] / f.name.replace("WhatsApp Video", "Shafi video"))
print({k: len(list(v.iterdir())) for k, v in dirs.items()}, "pictures named:", pic)

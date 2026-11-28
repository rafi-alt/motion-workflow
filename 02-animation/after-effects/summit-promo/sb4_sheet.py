"""v4 style frames -> captioned review sheets (2 x 2), plus full-size copies, into the project's review folder."""
import json, shutil, sys, textwrap
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).parent
OUT = Path(sys.argv[1]); (OUT / "v4 style frames").mkdir(parents=True, exist_ok=True)
frames = json.loads((HERE / "html" / "frames.json").read_text(encoding="utf-8"))
FD = Path(r"~\AppData\Local\Microsoft\Windows\Fonts")
f_title = ImageFont.truetype(str(FD / "Switzer-Semibold.otf"), 26)
f_note = ImageFont.truetype(str(FD / "Switzer-Regular.otf"), 20)
TW, TH, PAD, CAP = 960, 540, 32, 160
per, cols = 4, 2
for s in range(0, len(frames), per):
    chunk = frames[s:s + per]
    rows = (len(chunk) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * TW + (cols + 1) * PAD, rows * (TH + CAP) + (rows + 1) * PAD - CAP // 4), (8, 7, 10))
    d = ImageDraw.Draw(sheet)
    for k, fr in enumerate(chunk):
        x, y = PAD + (k % cols) * (TW + PAD), PAD + (k // cols) * (TH + CAP + PAD)
        src = HERE / "shots" / f"{fr['id']}.png"
        shutil.copy2(src, OUT / "v4 style frames" / f"{fr['id']}.png")
        sheet.paste(Image.open(src).convert("RGB").resize((TW, TH), Image.LANCZOS), (x, y))
        d.text((x, y + TH + 14), fr["scene"], font=f_title, fill=(242, 90, 30))
        lines = textwrap.wrap(fr["note"], 94)
        if len(lines) > 4: print("NOTE TOO LONG", fr["id"], len(lines))
        for j, line in enumerate(lines[:4]):
            d.text((x, y + TH + 52 + j * 25), line, font=f_note, fill=(200, 196, 206))
    p = OUT / f"v4 style frames {s // per + 1} - 23 Nov.jpg"
    sheet.save(p, quality=90); print(p)

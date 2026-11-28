# Contact sheet of the raw shoot photos for each colourway, labelled by DSC number, to pick real reference angles.
import os
from PIL import Image, ImageDraw
SRC = r"<project>"
OUT = r"<project>"
sets = {
 "90T beige short": "02528 02535 02541 02545 02551 02552 02566 02575 02627",
 "90T beige long": "02632 02640 02644 02679 02687 02700",
 "90K black short": "02470 02488 02497 02504 02522",
 "90K black long": "02346 02353 02374 02383 02417 02424 02429 02438 02443",
 "MB line-b black": "02241 02248 02258 02262 02271",
 "MR line-b oxblood": "02109 02124 02132 02166 02172",
 "NO line-a olive": "02708 02719 02732 02736 02740 02744 02766 03043 03049",
 "NT line-a taupe": "02281 02291 02309 03057 03062",
 "CB central black": "02790 02791 02795 02804 02849 02854",
}
files = {f.split(".")[0].replace("DSC", "").split("-")[0]: f for f in os.listdir(SRC)}
TW, TH = 150, 266
rows = list(sets.items()); cols = max(len(v.split()) for v in sets.values())
sheet = Image.new("RGB", (160 + cols * (TW + 6), len(rows) * (TH + 24)), "white"); d = ImageDraw.Draw(sheet)
for r, (name, nums) in enumerate(rows):
    y = r * (TH + 24); d.text((4, y + TH // 2), name, fill="black")
    for c, n in enumerate(nums.split()):
        f = files.get(n)
        if not f: continue
        im = Image.open(os.path.join(SRC, f)).convert("RGB"); im.thumbnail((TW, TH))
        x = 160 + c * (TW + 6); sheet.paste(im, (x, y)); d.text((x, y + TH + 4), n, fill="black")
sheet.save(OUT, quality=85); print(OUT, sheet.size)

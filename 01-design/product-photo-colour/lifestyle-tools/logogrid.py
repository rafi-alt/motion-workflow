# Zoom sheet for placing logo boxes: each region enlarged 5x with a grid every 10 source px, labelled in source pixels.
#   python -I logogrid.py <out.jpg> <id>=<src>@x0,y0,x1,y1 [...]
import sys
from PIL import Image, ImageDraw

K = 5
out, items = sys.argv[1], sys.argv[2:]
tiles = []
for it in items:
    sid, rest = it.split("=", 1)
    src, box = rest.rsplit("@", 1)
    x0, y0, x1, y1 = [int(v) for v in box.split(",")]
    im = Image.open(src).convert("RGB").crop((x0, y0, x1, y1)).resize(((x1 - x0) * K, (y1 - y0) * K), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    for x in range((x0 // 10 + 1) * 10, x1, 10):
        d.line(((x - x0) * K, 0, (x - x0) * K, im.height), fill=(255, 0, 0) if x % 50 == 0 else (255, 160, 0), width=1)
        if x % 20 == 0: d.text(((x - x0) * K + 2, 2), str(x), fill=(255, 255, 0))
    for y in range((y0 // 10 + 1) * 10, y1, 10):
        d.line((0, (y - y0) * K, im.width, (y - y0) * K), fill=(255, 0, 0) if y % 50 == 0 else (0, 200, 255), width=1)
        d.text((2, (y - y0) * K + 2), str(y), fill=(255, 255, 0))
    tiles.append((sid, im))
W = max(t.width for _, t in tiles)
H = sum(t.height + 22 for _, t in tiles)
s = Image.new("RGB", (W, H), (30, 30, 30)); d = ImageDraw.Draw(s); y = 0
for sid, t in tiles:
    d.text((4, y + 4), sid, fill=(255, 255, 255)); s.paste(t, (0, y + 20)); y += t.height + 22
s.save(out, quality=88)
print(out, s.size)

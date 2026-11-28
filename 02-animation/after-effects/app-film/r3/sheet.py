"""Contact sheet of rendered frames, each labelled with its film frame. python -X utf8 sheet.py DIR OUT COLS THUMB_W"""
import os, re, sys
from PIL import Image, ImageDraw
src, out, cols, tw = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
names = sorted(n for n in os.listdir(src) if n.endswith(".tif"))
if not names:
    sys.exit("no frames in " + src)
th = tw * 3 // 4
rows = (len(names) + cols - 1) // cols
sheet = Image.new("RGB", (cols * (tw + 4) + 4, rows * (th + 4) + 4), (70, 70, 74))
for i, n in enumerate(names):
    im = Image.open(os.path.join(src, n)).convert("RGB").resize((tw, th), Image.LANCZOS)
    f = int(re.search(r"(\d+)\.tif$", n).group(1))
    ImageDraw.Draw(im).text((6, 4), str(f), fill=(255, 255, 0))
    sheet.paste(im, (4 + (i % cols) * (tw + 4), 4 + (i // cols) * (th + 4)))
sheet.save(out, quality=88)
print(out, len(names), "frames")

# Review sheet for one colourway: the real studio packshot first, then every generated frame, labelled by file name.
#   python -I qc_sheet.py <CODE> [out.jpg] [--glob "*_v1*"]
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(HERE)
code = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 and not sys.argv[2].startswith("--") else os.path.join(BASE, "qc", "sheet-%s.jpg" % code)
pat = sys.argv[sys.argv.index("--glob") + 1] if "--glob" in sys.argv else "*.jpg"
files = [os.path.join(BASE, "refs", code, "bag-1-front.jpg")] + sorted(
    f for f in glob.glob(os.path.join(BASE, "generated", code, pat)) if f.lower().endswith((".jpg", ".png")))
TH, TW, COLS, PAD, LAB = 640, 480, 4, 12, 30
font = ImageFont.truetype("arial.ttf", 20)
rows = (len(files) + COLS - 1) // COLS
sheet = Image.new("RGB", (COLS * (TW + PAD) + PAD, rows * (TH + LAB + PAD) + PAD), (236, 233, 228))
d = ImageDraw.Draw(sheet)
for i, f in enumerate(files):
    im = Image.open(f).convert("RGB")
    im.thumbnail((TW, TH))
    x, y = PAD + (i % COLS) * (TW + PAD), PAD + (i // COLS) * (TH + LAB + PAD)
    sheet.paste(im, (x + (TW - im.width) // 2, y))
    d.text((x, y + TH + 4), "REAL BAG" if i == 0 else os.path.splitext(os.path.basename(f))[0], fill=(20, 20, 20), font=font)
os.makedirs(os.path.dirname(out), exist_ok=True)
sheet.save(out, quality=86)
print(out, sheet.size, len(files) - 1, "frames")

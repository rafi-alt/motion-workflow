"""Slides side by side at half size with a 100-unit grid, for reading positions off them.

    python build/plan_sheet.py 1 2 3 [folder]     ->  out/plan-1-2-3.png
Lines every 100 units (labelled), so a point on the sheet reads straight off in slide units.
"""
import os, sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = sys.argv[1:]
folder = "out"
if args and not args[-1].isdigit():
    folder = args.pop()
nums = [int(a) for a in args]
k = 0.5
w, h = int(1080 * k), int(1350 * k)
sheet = Image.new("RGB", (len(nums) * (w + 10), h), (0, 0, 0))
font = ImageFont.truetype(os.path.join(ROOT, "assets", "fonts", "FunnelSans.ttf"), 13)
for i, n in enumerate(nums):
    im = Image.open(os.path.join(ROOT, folder, "slide-%02d.png" % n)).convert("RGB").resize((w, h), Image.LANCZOS)
    d = ImageDraw.Draw(im, "RGBA")
    for u in range(100, 1350, 100):
        d.line([(0, u * k), (w, u * k)], fill=(255, 0, 255, 90), width=1)
        d.text((2, u * k + 1), str(u), font=font, fill=(255, 0, 255, 255))
    for u in range(100, 1080, 100):
        d.line([(u * k, 0), (u * k, h)], fill=(0, 255, 255, 90), width=1)
        d.text((u * k + 2, 2), str(u), font=font, fill=(0, 255, 255, 255))
    sheet.paste(im, (i * (w + 10), 0))
out = os.path.join(ROOT, "out", "plan-" + "-".join(str(n) for n in nums) + ".png")
sheet.save(out)
print(out, sheet.size)

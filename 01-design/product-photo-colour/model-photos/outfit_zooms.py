"""Before/after zooms of the joins (v28 | new), full-size crops scaled to 560 px.
  python outfit_zooms.py <v28 full.jpg> <new full.jpg> <out.jpg>"""
import sys
from PIL import Image, ImageDraw
v, c = Image.open(sys.argv[1]), Image.open(sys.argv[2])
boxes = {'neckline': (950, 0, 2050, 900), 'strap, left shoulder': (500, 300, 1150, 1000), 'bag, right end': (1900, 2250, 2500, 3000),
         'hem and slit': (650, 2900, 2050, 3750), 'left hand': (250, 2500, 1000, 3250), 'label': (1300, 2380, 1900, 2620)}
tiles = []
for k, b in boxes.items():
    w, h = b[2] - b[0], b[3] - b[1]; sc = 560 / max(w, h); tw, th = int(w * sc), int(h * sc)
    t = Image.new('RGB', (tw * 2 + 10, th + 30), 'white'); d = ImageDraw.Draw(t)
    t.paste(v.crop(b).resize((tw, th), Image.LANCZOS), (0, 30)); t.paste(c.crop(b).resize((tw, th), Image.LANCZOS), (tw + 10, 30))
    d.text((5, 8), k + '   (v28 | new)', fill='black'); tiles.append(t)
s = Image.new('RGB', (max(t.width for t in tiles), sum(t.height for t in tiles)), 'white'); y = 0
for t in tiles: s.paste(t, (0, y)); y += t.height
s.save(sys.argv[3], quality=88)

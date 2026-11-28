"""Review board for an outfit change: v28 | new (whole frame), then 100% crops of the joins.
  python outfit_board.py <v28 full.jpg> <new full.jpg> <out.jpg>
Crops per photo (full-size px, square, shown at 100%)."""
import sys, os
from PIL import Image, ImageDraw, ImageFont

CROPS = {
    'nineties-taupe-1': [('neckline', (1180, 700, 1646, 1166)), ('hand on the dress', (560, 2560, 1026, 3026)),
                         ('label and clips', (1500, 2350, 1966, 2816))],
    'nineties-taupe-2': [('neckline, left strap', (1100, 700, 1450, 1050)), ('right strap by the bag strap', (1950, 600, 2300, 950)),
                         ('bracelet on the bag', (1300, 2480, 1650, 2830)), ('left clip and bag rim', (880, 2480, 1230, 2830))],
}
vp, np_, out = sys.argv[1:4]
key = next(k for k in CROPS if k in os.path.basename(vp))
v, c = Image.open(vp).convert('RGB'), Image.open(np_).convert('RGB')
try:
    font = ImageFont.truetype('segoeui.ttf', 18)
except OSError:
    font = ImageFont.load_default()
M, G, CAP = 20, 30, 34                 # margin, gap, caption height
W1 = 700; H1 = W1 * v.height // v.width
crops = CROPS[key]; n = len(crops)
W = 2 * W1 + G + 2 * M
cs = (W - 2 * M - (n - 1) * M) // n     # crop tile size
B = Image.new('RGB', (W, M + CAP + H1 + M + CAP + cs + M), 'white'); d = ImageDraw.Draw(B)
for i, (im, lab) in enumerate([(v, 'v28 (approved, label v3)'), (c, 'satin dress')]):
    x = M + i * (W1 + G)
    d.text((x, M + 6), lab, fill=(30, 30, 30), font=font)
    B.paste(im.resize((W1, H1), Image.LANCZOS), (x, M + CAP))
y = M + CAP + H1 + M
for i, (lab, b) in enumerate(crops):
    x = M + i * (cs + M)
    d.text((x, y + 6), lab + ' (100%)', fill=(30, 30, 30), font=font)
    cx, cy = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2     # true 100%: a tile-sized crop round the box centre
    B.paste(c.crop((cx - cs // 2, cy - cs // 2, cx - cs // 2 + cs, cy - cs // 2 + cs)), (x, y + CAP))
B.save(out, quality=90)
print('board', B.size, 'crop tiles', cs, 'px')

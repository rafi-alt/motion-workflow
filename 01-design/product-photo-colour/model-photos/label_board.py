"""Before/after board for the label: v28 | new | the real bag (DSC02627), same letter size, 3x nearest from full size,
plus the web file (1440 px) at 100%.
  python label_board.py <v28 full.jpg> <new full.jpg> <new web.jpg> <out.jpg> [taupe-1|taupe-2]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from bb_color import load_real_srgb

v28, new, web, outp = sys.argv[1:5]
name = sys.argv[5] if len(sys.argv) > 5 else 'taupe-1'
# tab box (full-size px), logo_fix3 scale, web crop (full-size px)
G = {'taupe-1': ((1400, 2445, 1790, 2545), 1.040, (1250, 2330, 1950, 2700)),
     'taupe-2': ((1180, 2835, 1755, 2950), 1.360, (1050, 2700, 1880, 3140))}
box, s, wbox = G[name]
k = 3 if name == 'taupe-1' else 2
f = ImageFont.truetype('arial.ttf', 26)
S = load_real_srgb(r'<project>')
sw, sh = (box[2] - box[0]) / s, (box[3] - box[1]) / s
real = S[int(552.4 - sh / 2):int(552.4 + sh / 2), int(1067 - sw / 2):int(1067 + sw / 2)]
real = Image.fromarray((np.clip(cv2.resize(real, (box[2] - box[0], box[3] - box[1]), interpolation=cv2.INTER_CUBIC), 0, 1) * 255 + .5).astype(np.uint8))
tiles = [('v28 (sent)', Image.open(v28).convert('RGB').crop(box)), ('new', Image.open(new).convert('RGB').crop(box)),
         ('real bag, photo DSC02627', real)]
wb = tuple(round(c * 1440 / 3000) for c in wbox)
webc = Image.open(web).convert('RGB').crop(wb)
W = (box[2] - box[0]) * k
H = sum((box[3] - box[1]) * k + 44 for _ in tiles) + webc.height + 44
B = Image.new('RGB', (max(W, webc.width) + 20, H + 10), 'white'); d = ImageDraw.Draw(B); y = 6
for lab, t in tiles:
    d.text((10, y + 6), lab + '   (full size, %d%%)' % (k * 100), fill=(20, 20, 20), font=f)
    B.paste(t.resize((t.width * k, t.height * k), Image.NEAREST), (10, y + 40)); y += t.height * k + 44
d.text((10, y + 6), 'new, web file at 100%', fill=(20, 20, 20), font=f); B.paste(webc, (10, y + 40))
B.save(outp, quality=90)
print('wrote', outp, B.size)

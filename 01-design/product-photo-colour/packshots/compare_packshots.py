r"""Before/after sheet: each coloured bag's five views, current packshots over v2, beside a real shoot photo read in true
colour (BT.2020 -> sRGB). Cropped to the bag so the colour is readable.
  python -I compare_packshots.py  ->  ..\checks\before-after-packshots.jpg
"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from bb_color import load_real_srgb

ROOT = r'<project>'
OLD = ROOT + 'bag-brand-studio-angles-shadows-v1-misread/'; NEW = ROOT + 'bag-brand-studio-angles-shadows-v2/'
SHOOT = ROOT + 'M & S/product photo/'
VIEWS = ['1-front-0', '2-turned-45', '3-side-90', '4-rear-135', '5-back-180']
ROWS = [('line-b-burgundy', '02124'), ('halfmoon-oxblood', '02040'), ('halfmoon-mustard', '01950'),
        ('line-a-olive', '02719'), ('line-a-taupe', '02281'), ('nineties-cream', '02545')]
REP = json.load(open(NEW + 'scripts/report.json'))
TW, TH, PAD, LAB = 230, 260, 10, 24
font = ImageFont.truetype('arial.ttf', 15); big = ImageFont.truetype('arial.ttf', 20)


def bbox(a, pad=0.06):
    m = (a.min(-1) < 225) | (a.max(-1).astype(int) - a.min(-1) > 25)
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8); k = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
    x, y, w, h = st[k, :4]; px, py = w * pad, h * pad
    return [max(0, int(x - px)), max(0, int(y - py)), min(a.shape[1], int(x + w + px)), min(a.shape[0], int(y + h + py))]


def tile(im, box):
    """Crop to the box, then to the tile's aspect around the box's lower part (the bag body, not only the handles)."""
    im = im.crop(box); w, h = im.size; r = TW / TH
    if w / h > r: nw = round(h * r); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else: nh = round(w / r); im = im.crop((0, h - nh, w, h))
    return im.resize((TW, TH), Image.LANCZOS)


W = PAD + 6 * (TW + PAD) + PAD * 2
H = 52 + len(ROWS) * (2 * (TH + LAB) + 3 * PAD) + 34
sheet = Image.new('RGB', (W, H), (240, 237, 232)); d = ImageDraw.Draw(sheet)
d.text((PAD, 16), "Studio packshots  ·  now (upper row) vs true-colour v2 (lower row)  ·  'off' = a*b* distance from the real shoot's median",
       fill=(25, 22, 20), font=big)
y = 52
for name, dsc in ROWS:
    r8 = (load_real_srgb(SHOOT + f'DSC{dsc}.avif') * 255 + 0.5).clip(0, 255).astype(np.uint8)
    sheet.paste(tile(Image.fromarray(r8), bbox(r8)), (PAD, y))
    d.text((PAD, y + TH + 3), f'{name} · real {dsc}', fill=(25, 22, 20), font=font)
    olds = [Image.open(OLD + f'{name}/bag-brand-{name}-{v}.jpg').convert('RGB') for v in VIEWS]
    news = [Image.open(NEW + f'{name}/bag-brand-{name}-{v}.jpg').convert('RGB') for v in VIEWS]
    boxes = [bbox(np.asarray(o)) for o in olds]
    rows = {r['view']: r for r in REP[name]['views']}
    for i, v in enumerate(VIEWS):
        x = PAD + (i + 1) * (TW + PAD) + PAD
        sheet.paste(tile(olds[i], boxes[i]), (x, y)); sheet.paste(tile(news[i], boxes[i]), (x, y + TH + LAB + PAD))
        tag = v.split('-', 1)[1] + (' (AI)' if i in (1, 2, 3) else '')
        d.text((x, y + TH + 3), f'{tag} · off {rows[v]["dab_before"]:.1f}', fill=(110, 104, 98), font=font)
        d.text((x, y + 2 * TH + LAB + PAD + 3), f'v2 · off {rows[v]["dab_after"]:.1f}', fill=(25, 22, 20), font=font)
    y += 2 * (TH + LAB) + 3 * PAD
d.text((PAD, H - 28), "Black bags (central, line-b, nineties) read neutral either way: copied unchanged.  Half-moon 'off' is measured on the leather only.",
       fill=(110, 104, 98), font=font)
os.makedirs(NEW + 'checks', exist_ok=True)
out = NEW + 'checks/before-after-packshots.jpg'; sheet.save(out, quality=90); print(out, sheet.size)

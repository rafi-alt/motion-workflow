# Before/after sheet for the true-colour pass: for each coloured select, the bag in the current final vs finals-v2,
# next to a real shoot photo of the same bag read in true colour (BT.2020 -> sRGB). Bag crops, so the colour is readable.
#   python -I compare_v2.py [--in finals] [--v2 finals-v2]  ->  qc\v2\before-after-lifestyle.jpg
import json, os, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bb_color import load_real_srgb

HERE = os.path.dirname(os.path.abspath(__file__)); BASE = os.path.dirname(HERE)
arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
A = os.path.join(BASE, arg("--in", "finals")); B = os.path.join(BASE, arg("--v2", "finals-v2"))
SHOOT = r"<project>"
NAMES = {"90T": "nineties-taupe", "MR": "line-b-burgundy", "NO": "line-a-olive"}
REAL = {"90T": "DSC02545", "MR": "DSC02132", "NO": "DSC02736"}
M = json.load(open(os.path.join(B, "measure.json")))


def pad(box, W, H, k=0.12):
    x0, y0, x1, y1 = box; px, py = (x1 - x0) * k, (y1 - y0) * k
    return max(0, round(x0 - px)), max(0, round(y0 - py)), min(W, round(x1 + px)), min(H, round(y1 + py))


def real_box(rgb8):
    """Bounding box of the bag on the white shoot background."""
    a = rgb8.astype(int); m = (a.min(-1) < 225) | (a.max(-1) - a.min(-1) > 25)
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8); k = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
    x, y, w, h = st[k, :4]; return pad((x, y, x + w, y + h), a.shape[1], a.shape[0], 0.06)
TW, TH, PAD, LAB = 300, 375, 14, 50
font = ImageFont.truetype("arial.ttf", 17); big = ImageFont.truetype("arial.ttf", 22)
ab = lambda v, t: float(np.hypot(v[1] - t[1], v[2] - t[2]))


def fit(im, box=None, bottom=False):
    if box: im = im.crop(box)
    w, h = im.size; r = TW / TH
    if w / h > r: nw = round(h * r); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = round(w / r); top = h - nh if bottom else (h - nh) // 2   # bottom: the bag body, not its handles
        im = im.crop((0, top, w, top + nh))
    return im.resize((TW, TH), Image.LANCZOS)


rows = []
for code, name in NAMES.items():
    ids = sorted(k for k in M if k.startswith(code + "-"))
    f = REAL[code]
    r8 = (load_real_srgb(SHOOT + f + ".avif") * 255 + 0.5).clip(0, 255).astype(np.uint8)
    tiles = [(fit(Image.fromarray(r8), real_box(r8), bottom=True), "Real shoot %s" % f[3:], "true colour")]
    for sid in ids:
        fa = Image.open(os.path.join(A, name, "bag-brand-vol1-%s.jpg" % sid)).convert("RGB")
        fb = Image.open(os.path.join(B, name, "bag-brand-vol1-%s.jpg" % sid)).convert("RGB")
        t = M[sid]["target"]; box = pad(M[sid]["bag_box_final"], *fa.size)
        tiles.append((fit(fa, box), "%s now" % sid, "off true: %.1f" % ab(M[sid]["final_in"], t)))
        tiles.append((fit(fb, box), "%s v2" % sid, "off true: %.1f" % ab(M[sid]["final_out"], t)))
    # wrap long rows: the real photo, then up to 3 pairs per line
    first, pairs = tiles[0], [tiles[i:i + 2] for i in range(1, len(tiles), 2)]
    for i in range(0, len(pairs), 3):
        rows.append([first if i == 0 else None] + [t for p in pairs[i:i + 3] for t in p])
cols = max(len(r) for r in rows)
W = PAD + cols * (TW + PAD) + 2 * PAD; H = 64 + len(rows) * (TH + LAB + PAD) + PAD + 30
sheet = Image.new("RGB", (W, H), (240, 237, 232)); d = ImageDraw.Draw(sheet)
d.text((PAD, 20), "Volume I lifestyle  ·  bag colour now vs true-colour v2  ·  'off true' = a*b* distance from the real shoot's median",
       fill=(25, 22, 20), font=big)
for r, row in enumerate(rows):
    y = 64 + r * (TH + LAB + PAD); x = PAD
    for k, t in enumerate(row):
        if k > 0 and k % 2 == 1: x += 2 * PAD // 2   # a little air before each now/v2 pair
        if t:
            im, l1, l2 = t; sheet.paste(im, (x, y))
            d.text((x, y + TH + 5), l1, fill=(25, 22, 20), font=font); d.text((x, y + TH + 26), l2, fill=(110, 104, 98), font=font)
        x += TW + PAD
d.text((PAD, H - 30), "Lightness is left to each scene (only 0.35 of the L* gap is closed); MR-02 stays light because the frame's set is bright.",
       fill=(110, 104, 98), font=font)
out = os.path.join(BASE, "qc", "v2", "before-after-lifestyle.jpg"); sheet.save(out, quality=90); print(out, sheet.size)

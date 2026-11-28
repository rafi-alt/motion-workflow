"""Cut every separate kite out of the sky photos (kites on a pale blue sheet over plum).

Writes one RGBA PNG per kite to build/kites/ and a numbered contact sheet, so the eight designs
can be picked by eye for compose_sky.py.  Run:  python build/cut_kites.py
"""
import os, sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C

OUT = os.path.join(ROOT, "build", "kites")
ERODE = 9          # px a kite is eroded by before labelling, so corner contacts and strings let go


def cut(name):
    a = C.f32(Image.open(C.raw(name)))
    h, w = a.shape[:2]
    mx = np.maximum(a.max(2), 1e-3)
    lum = a @ C.LUMA
    sat = (mx - a.min(2)) / mx
    # the pale blue sheet, lit or in shadow: more blue than red, and blue not below green (a dark
    # green patch on a kite also has more blue than red)
    sky = C.smooth((a[..., 2] - a[..., 0]) / mx, 0.04, 0.10) * C.smooth((a[..., 2] - a[..., 1]) / mx, -0.02, 0.02)
    rows = np.nonzero(sky.mean(1) > 0.35)[0]
    cols = np.nonzero(sky.mean(0) > 0.30)[0]
    top, tear, left, right = int(rows.min()), int(rows.max()), int(cols.min()), int(cols.max())
    # the dark sheet under the blue one. On the blue sheet itself nothing dark is sheet: a dark
    # patch there is part of a kite (the plum kite, the green diamond)
    plum = C.smooth(0.30 - lum, 0.0, 0.06) * (1 - sky)
    plum[top + 6:tear - 4, left + 6:right + 1] = 0
    # the white torn fringe is neither sheet: drop it where plain sky is above it and plain plum below
    band = np.zeros((h, w), bool)
    band[max(tear - 12, 0):tear + 12] = True
    fringe = band & (sat < 0.16) & (lum > 0.55) & (np.roll(sky, 16, 0) > 0.5) & (np.roll(plum, -16, 0) > 0.5)
    thing = C.blur8(np.clip(1 - sky - plum, 0, 1) * ~fringe, 0.8)
    # kites that touch at a corner or share a string: erode until they part, label, then grow back
    solid = Image.fromarray(((thing > 0.5) * 255).astype(np.uint8), "L")
    core = np.asarray(solid.filter(ImageFilter.MinFilter(2 * ERODE + 1))) > 127
    lab, n = C.components(core)
    mask = thing > 0.35
    for _ in range(90):                                              # far enough to regrow the tails
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            near = np.roll(lab, (dy, dx), (0, 1))
            grow = (lab == 0) & mask & (near > 0)
            lab[grow] = near[grow]
    kites = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(ys) < 6000:                                            # loose string ends, scraps
            continue
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        if x0 <= 2 or y0 <= 2 or x1 >= w - 2 or y1 >= h - 2:          # cut off by the frame
            continue
        pad = 6
        y0, y1, x0, x1 = max(y0 - pad, 0), min(y1 + pad, h), max(x0 - pad, 0), min(x1 + pad, w)
        own = C.blur8((lab == i).astype(np.float32), 1.0)
        kites.append(np.dstack([a[y0:y1, x0:x1], (thing * np.clip(own * 1.6, 0, 1))[y0:y1, x0:x1]]))
    return kites


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    tiles = []
    for name in ("sky_a", "sky_b"):
        for i, k in enumerate(cut(name)):
            im = Image.fromarray((np.clip(k, 0, 1) * 255).astype(np.uint8), "RGBA")
            tag = f"{name}_{i}"
            im.save(os.path.join(OUT, tag + ".png"))
            tiles.append((tag, im))
    cell = 230
    sheet = Image.new("RGB", (cell * 6, cell * ((len(tiles) + 5) // 6)), (215, 239, 255))
    d = ImageDraw.Draw(sheet)
    for j, (tag, im) in enumerate(tiles):
        t = im.copy()
        t.thumbnail((cell - 30, cell - 40))
        x, y = (j % 6) * cell, (j // 6) * cell
        sheet.paste(t, (x + 15, y + 30), t)
        d.text((x + 8, y + 6), f"{tag}  {im.width}x{im.height}", fill=(53, 30, 40))
    sheet.save(os.path.join(OUT, "_sheet.png"))
    print(len(tiles), "kites cut")

    # the eight designs, by eye from the sheet. The jade-diamond and split kites overlap in the
    # photo, so that one tile is divided along a hand-drawn line (x as a function of y).
    PICK = {"wasabi": "sky_b_1", "band": "sky_a_1", "border": "sky_a_2", "panels": "sky_a_4",
            "stripes": "sky_a_5", "dots": "sky_a_6"}
    for name, tag in PICK.items():
        dict(tiles)[tag].save(os.path.join(OUT, "k_" + name + ".png"))
    pair = np.asarray(dict(tiles)["sky_a_3"], np.float32) / 255
    yy, xx = np.mgrid[:pair.shape[0], :pair.shape[1]]
    line = np.where(yy < 202, 240 + (yy - 80) * (148 - 240) / (202 - 80), 148 + (yy - 202) * (162 - 148) / (365 - 202))
    for name, side in (("diamond", xx < line), ("split", xx >= line)):
        part = pair.copy()
        part[..., 3] *= side
        ys, xs = np.nonzero(part[..., 3] > 0.3)
        part = part[max(ys.min() - 6, 0):ys.max() + 7, max(xs.min() - 6, 0):xs.max() + 7]
        Image.fromarray((part * 255).astype(np.uint8), "RGBA").save(os.path.join(OUT, "k_" + name + ".png"))
    print("named:", sorted(f for f in os.listdir(OUT) if f.startswith("k_")))

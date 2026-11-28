"""Cut slide 06's kite out of its photograph, without its string, for slide 07.

Slide 07 shows the same kite again, small and high ("Your kite is fine"), with a new string that
runs to the logo. So the photo's own string, its shadow on the tissue and its knot are lifted off
first (as build/retie_string.py does), then everything that is kite (tissue, bamboo, ribbon tail)
is cut from the plum ground.

Run:  python build/cut_hero_kite.py     ->  build/kites/hero_kite.png (RGBA) and hero_kite.json
      (where the spine and the bow cross, in the cut-out's own pixels)
"""
import json, os, sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import retie_string as R

OUT = os.path.join(R.ROOT, "build", "kites", "hero_kite.png")
TAIL_END = (910.0, 770.0)     # where the ribbon tail is snipped, in the photo's pixels (it runs off the photo at 928)
TAIL_SNIP = (0.34, 0.94)      # the snip's normal: the ribbon runs down and right here, the cut slants across it


def main():
    a = np.asarray(Image.open(R.SRC).convert("RGB"), np.float32) / 255
    ts, offs = R.ridge(a, R.KNOT, R.HAND)
    a = R.lift(a, R.KNOT, R.HAND, half=3.6, away=8.0, ts=ts, offs=offs)       # the photo's string
    a = R.lift(a, R.KNOT, R.HAND, half=5.0, away=10.0, ts=ts, offs=offs)
    a = R.lift(a, *R.OLD_SHADOW, half=2.6, away=6.0)                          # its shadow on the tissue
    a = R.lift(a, *R.OLD_THREAD, half=2.6, away=6.0)
    yy, xx = np.mgrid[:a.shape[0], :a.shape[1]].astype(np.float32)
    w = np.clip((16 - np.hypot(xx - R.KNOT[0], yy - R.KNOT[1])) / 3, 0, 1)[..., None]          # its knot, on the spine
    along = 0.5 * (R.sample(a, xx + R.SPINE[0] * 30, yy + R.SPINE[1] * 30) + R.sample(a, xx - R.SPINE[0] * 30, yy - R.SPINE[1] * 30))
    a = a * (1 - w) + along * w

    mx = np.maximum(a.max(2), 1e-3)
    yg = (np.minimum(a[..., 0], a[..., 1]) - a[..., 2]) / mx                  # yellow-green tissue, tan bamboo
    green = a[..., 1] / np.maximum(a[..., 0], 1e-3)                           # skin is much redder than it is green
    kite = ((yg > 0.16) & (green > 0.78)).astype(np.uint8) * 255
    kite[820:, :330] = 0                                                      # the hand's corner of the photo
    m = Image.fromarray(kite, "L").filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(7))    # close gaps at the sticks
    m = np.asarray(m.filter(ImageFilter.MinFilter(3)), np.float32) / 255      # one pixel in: no plum fringe
    # the photo's right edge cuts the ribbon tail off square: end it with a clean slanted snip instead
    m[((xx - TAIL_END[0]) * TAIL_SNIP[0] + (yy - TAIL_END[1]) * TAIL_SNIP[1] > 0) & (xx > TAIL_END[0] - 60) & (yy > TAIL_END[1] - 60)] = 0
    blur = lambda v, s: np.asarray(Image.fromarray((np.clip(v, 0, 1) * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(s)), np.float32) / 255
    alpha = np.clip((blur(m, 1.6) - 0.30) / 0.40, 0, 1)                       # a smooth outline: the mask's pixel steps are gone
    # colour: near the outline, anything that is not kite-coloured (plum caught by the closing, the
    # soft edge itself) takes the colour of the kite beside it; inside, every thread and shadow stays
    rim = blur(m, 3.0) < 0.97
    lit = a @ np.array([0.299, 0.587, 0.114], np.float32) > 0.30               # a dark rim pixel is ground or shadow, not kite
    good = ((kite > 0) & lit & (m > 0.5) | (~rim & (m > 0.5))).astype(np.float32)
    den = blur(good, 2.0)
    out = np.dstack([blur(a[..., i] * good, 2.0) for i in range(3)]) / np.maximum(den, 1e-3)[..., None]
    keep = np.where(den > 0.06, good, 1.0)[..., None]
    rgb = a * keep + out * (1 - keep)

    ys, xs = np.nonzero(alpha > 0.02)
    x0, y0, x1, y1 = xs.min() - 4, ys.min() - 4, min(xs.max() + 5, a.shape[1]), ys.max() + 5
    rgba = np.dstack([rgb, alpha])[y0:y1, x0:x1]
    Image.fromarray(np.clip(rgba * 255 + 0.5, 0, 255).astype(np.uint8), "RGBA").save(OUT)
    info = {"joint": [R.JOINT[0] - float(x0), R.JOINT[1] - float(y0)], "size": [int(x1 - x0), int(y1 - y0)]}
    json.dump(info, open(OUT.replace(".png", ".json"), "w"))
    print("wrote", OUT, info)


if __name__ == "__main__":
    main()

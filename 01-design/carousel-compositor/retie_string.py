"""Slide 06: tie the kite's line where the spine and the bow cross.

Nano Banana tied it on the spine below the joint and would not move it (two edits; the second only
added noise). The user asked for it at the crossing of the two sticks, so this does it by hand on
the clean take: the old line and its shadow on the tissue are lifted off (every pixel on them is
replaced by the mean of its two neighbours a few pixels to either side), then a new line is laid
from the joint to the same fingers, with its shadow on the tissue.

Run:  python build/retie_string.py            assets/raw/high_a2.jpg -> assets/raw/high_fix.png
"""
import math, os, sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(ROOT, "assets", "raw", "high_a2.jpg"), os.path.join(ROOT, "assets", "raw", "high_fix.png")
# all in the photo's own pixels (928 x 1152)
JOINT = (532.5, 171.0)        # where the bow passes over the spine, bound with thread
KNOT = (571.7, 265.8)         # where the line is tied now, on the spine
HAND = (223.5, 871.0)         # where the line meets the fingers
OLD_SHADOW = ((572.5, 272.0), (529.0, 466.0))      # the old line's shadow on the tissue
OLD_THREAD = ((573.5, 268.0), (600.0, 294.0))      # a short loose thread left beside the old knot
SPINE = (0.374, 0.927)        # the spine's direction, for patching the old knot
SHADOW_DIR = (-0.209, 0.978)  # which way a line's shadow runs on the tissue
SHADOW_LEN = 276.0            # ... and how far, from the joint to the kite's lower edge
STRING = (0.93, 0.92, 0.88)


def sample(a, x, y):
    """Bilinear sample of a (H, W, 3) at float coordinates (arrays)."""
    h, w = a.shape[:2]
    x, y = np.clip(x, 0, w - 1.001), np.clip(y, 0, h - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    return (a[y0, x0] * (1 - fx) * (1 - fy) + a[y0, x0 + 1] * fx * (1 - fy)
            + a[y0 + 1, x0] * (1 - fx) * fy + a[y0 + 1, x0 + 1] * fx * fy)


def ridge(a, p0, p1, reach=7):
    """The line as it really runs between p0 and p1: every few pixels along the way, how far to one side
    of the straight p0-p1 its brightest pixel sits. It sags a little, so one fitted line misses parts of it."""
    lum = (a @ np.array([0.299, 0.587, 0.114], np.float32))[..., None].repeat(3, 2)
    (x0, y0), (x1, y1) = p0, p1
    n = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / n, (y1 - y0) / n
    nx, ny = -uy, ux
    ts, offs = [], []
    for t in np.arange(0, n, 2.0):
        o = np.arange(-reach, reach + 0.01, 0.5)
        v = sample(lum, x0 + ux * t + nx * o, y0 + uy * t + ny * o)[:, 0]
        k = int(v.argmax())
        if v[k] - np.median(v) > 0.08:                # a clear bright ridge
            ts.append(t)
            offs.append(o[k])
    ts, offs = np.array(ts), np.array(offs)
    pad = np.pad(offs, 4, mode="edge")
    offs = np.median(np.lib.stride_tricks.sliding_window_view(pad, 9), axis=1)        # single bad samples out
    print(f"line found on {len(ts)} samples; it strays {offs.min():+.1f} .. {offs.max():+.1f} px from the straight")
    return ts, offs


def lift(a, p0, p1, half=3.2, away=7.5, ts=None, offs=None):
    """Take a thin line off the picture: every pixel within `half` of it becomes the mean of the two
    pixels `away` to either side of it. With ts/offs the line is followed where it strays."""
    (x0, y0), (x1, y1) = p0, p1
    n = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / n, (y1 - y0) / n
    nx, ny = -uy, ux
    yy, xx = np.mgrid[:a.shape[0], :a.shape[1]].astype(np.float32)
    t = (xx - x0) * ux + (yy - y0) * uy
    d = (xx - x0) * nx + (yy - y0) * ny
    if ts is not None:
        d = d - np.interp(t, ts, offs).astype(np.float32)
    w = np.clip((half + 1 - np.abs(d)), 0, 1) * (t > -2) * (t < n + 1)
    px, py = xx - d * nx, yy - d * ny                  # the pixel's foot on the line
    side = 0.5 * (sample(a, px + nx * away, py + ny * away) + sample(a, px - nx * away, py - ny * away))
    return a * (1 - w[..., None]) + side * w[..., None]


def main():
    a = np.asarray(Image.open(SRC).convert("RGB"), np.float32) / 255
    ts, offs = ridge(a, KNOT, HAND)
    a = lift(a, KNOT, HAND, half=3.6, away=8.0, ts=ts, offs=offs)       # the old line, followed where it sags
    a = lift(a, KNOT, HAND, half=5.0, away=10.0, ts=ts, offs=offs)      # ... and once more, wider, for what was left
    h0 = HAND
    a = lift(a, *OLD_SHADOW, half=2.6, away=6.0)       # its shadow on the tissue
    a = lift(a, *OLD_THREAD, half=2.6, away=6.0)
    # the old knot, on the spine: patched from further along the spine on both sides
    yy, xx = np.mgrid[:a.shape[0], :a.shape[1]].astype(np.float32)
    w = np.clip((16 - np.hypot(xx - KNOT[0], yy - KNOT[1])) / 3, 0, 1)[..., None]
    along = 0.5 * (sample(a, xx + SPINE[0] * 30, yy + SPINE[1] * 30) + sample(a, xx - SPINE[0] * 30, yy - SPINE[1] * 30))
    a = a * (1 - w) + along * w

    ss = 4
    h, wd = a.shape[:2]
    # the new line's shadow on the tissue, from the joint to the kite's lower edge
    sh = Image.new("L", (wd * ss, h * ss), 0)
    end = (JOINT[0] + SHADOW_DIR[0] * SHADOW_LEN, JOINT[1] + SHADOW_DIR[1] * SHADOW_LEN)
    ImageDraw.Draw(sh).line([(JOINT[0] * ss, JOINT[1] * ss), (end[0] * ss, end[1] * ss)], fill=255, width=round(2.6 * ss))
    sh = np.asarray(sh.resize((wd, h), Image.BOX).filter(ImageFilter.GaussianBlur(0.9)), np.float32) / 255
    a *= 1 - 0.16 * sh[..., None]
    # the new line: a little thicker at the kite, which is nearer the lens, than at the hand
    im = Image.new("L", (wd * ss, h * ss), 0)
    d = ImageDraw.Draw(im)
    n = math.hypot(h0[0] - JOINT[0], h0[1] - JOINT[1])
    ux, uy = (h0[0] - JOINT[0]) / n, (h0[1] - JOINT[1]) / n
    nx, ny = -uy, ux
    w0, w1 = 1.15, 0.80                                # half widths at the kite and at the hand
    d.polygon([((JOINT[0] + nx * w0) * ss, (JOINT[1] + ny * w0) * ss), ((h0[0] + nx * w1) * ss, (h0[1] + ny * w1) * ss),
               ((h0[0] - nx * w1) * ss, (h0[1] - ny * w1) * ss), ((JOINT[0] - nx * w0) * ss, (JOINT[1] - ny * w0) * ss)], fill=255)
    for r, (ox, oy) in ((3.4, (0, 0)), (2.4, (2.2, -1.6)), (2.2, (-1.8, 2.0))):      # the knot, wound round the joint
        d.ellipse([(JOINT[0] + ox - r) * ss, (JOINT[1] + oy - r) * ss, (JOINT[0] + ox + r) * ss, (JOINT[1] + oy + r) * ss], fill=255)
    al = np.asarray(im.resize((wd, h), Image.BOX), np.float32)[..., None] / 255
    a = a * (1 - al) + np.array(STRING, np.float32) * al
    Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8), "RGB").save(OUT)
    print("wrote", OUT)


if __name__ == "__main__":
    main()

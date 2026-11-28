"""Cut the ink illustrations out of the YT cover (black ink on yellow -> RGBA)."""
import json, sys
import numpy as np
from PIL import Image

SRC = r"<project>"
OUT = r"<project>"

P = np.asarray(Image.open(SRC).convert("RGB")).astype(np.float32)
H, W, _ = P.shape
yy, xx = np.mgrid[0:H, 0:W]

# Colour-to-alpha against the yellow background (min alpha that reproduces the pixel).
Y = np.array([255.0, 255.0, 30.0])
a_dark = np.clip((Y[:2] - P[..., :2]) / Y[:2], 0, 1).max(-1)          # darker than bg in R/G
a_light = np.clip((P[..., 2] - 90.0) / (255.0 - 90.0), 0, 1)           # bluer/whiter than bg
A = np.maximum(a_dark, a_light)
A = np.clip((A - 0.12) / 0.88, 0, 1)                                   # drop bg texture noise
safe = np.maximum(A, 1e-3)[..., None]
F = np.clip((P - (1 - A[..., None]) * Y) / safe, 0, 255)

def inrect(x0, y0, x1, y1):
    return (xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1)

# cup sits right of the laptop's screen edge (edge runs ~ (135,755) -> (195,980))
edge = 135 + (yy - 755) * (60.0 / 225.0)
cup = inrect(160, 805, 284, 962) & (xx > edge + 3) & (xx < 281 - (yy - 805) * 0.12)
skyline = inrect(2500, 625, W, 770) & ~((xx < 2545) & (yy > 752))
parts = {
    "laptop": (inrect(0, 655, 470, 982) & ~cup, (0, 655, 470, 982)),
    "cup": (cup, (160, 805, 284, 962)),
    "skyline": (skyline, (2500, 625, W, 770)),
    "van": (inrect(2085, 745, W, 982) & ~skyline & ~((xx < 2150) & (yy < 800)), (2085, 745, W, 982)),
    "trail": (inrect(1925, 700, 2076, 796), (1925, 700, 2076, 796)),
    "plane": (inrect(2076, 686, 2144, 740), (2076, 686, 2144, 740)),
    "crown": (inrect(1084, 562, 1142, 614), (1084, 562, 1142, 614)),
    "sparks": (inrect(1124, 628, 1172, 688), (1124, 628, 1172, 688)),
}
rects = {}
for name, (mask, (x0, y0, x1, y1)) in parts.items():
    a = (A * mask)[y0:y1, x0:x1]
    rgba = np.dstack([F[y0:y1, x0:x1], a[..., None] * 255]).round().astype(np.uint8)
    Image.fromarray(rgba, "RGBA").save(OUT + name + ".png")
    rects[name] = [x0, y0, x1, y1]
# title letters: shear by the italic slant so letters separate into clean columns
T = (1260, 605, 1940, 840)
ta = A[T[1]:T[3], T[0]:T[2]] > 0.5
best = None
for slant in np.arange(0.0, 0.45, 0.01):
    sx = (np.arange(ta.shape[1])[None, :] + (np.arange(ta.shape[0])[:, None] - ta.shape[0]) * slant).round().astype(int)
    sx -= sx.min()
    prof = np.bincount(sx[ta], minlength=sx.max() + 1)
    cover = (prof > 0).sum()
    if best is None or cover < best[0]:
        best = (cover, slant, sx, prof)
_, slant, sx, prof = best
ink = prof > 0
segs, start = [], None
for i, v in enumerate(list(ink) + [False]):
    if v and start is None: start = i
    if not v and start is not None: segs.append((start, i)); start = None
segs = [g for g in segs if g[1] - g[0] > 8]
print("slant", round(float(slant), 2), "letters", len(segs))
for k, (a0, a1) in enumerate(segs):
    m = np.zeros_like(A, dtype=bool)
    m[T[1]:T[3], T[0]:T[2]] = (sx >= a0 - 2) & (sx < a1 + 2)
    m &= A > 0
    ys, xs = np.nonzero(m)
    x0, y0, x1, y1 = xs.min() - 2, ys.min() - 2, xs.max() + 3, ys.max() + 3
    a = (A * m)[y0:y1, x0:x1]
    rgba = np.dstack([F[y0:y1, x0:x1], a[..., None] * 255]).round().astype(np.uint8)
    Image.fromarray(rgba, "RGBA").save(OUT + "letter_%d.png" % (k + 1))
    rects["letter_%d" % (k + 1)] = [int(x0), int(y0), int(x1), int(y1)]

def dark_bbox(x0, y0, x1, y1, thr=0.5, excl=None):
    m = A[y0:y1, x0:x1] > thr
    if excl is not None: m &= ~excl[y0:y1, x0:x1]
    ys, xs = np.nonzero(m)
    return [int(xs.min() + x0), int(ys.min() + y0), int(xs.max() + x0 + 1), int(ys.max() + y0 + 1)]
crown_area = (xx > 1080) & (yy < 690)
rects["face_banner"] = dark_bbox(800, 540, 1124, 935, excl=crown_area)
rects["divider"] = dark_bbox(1190, 630, 1225, 870)
rects["tagline"] = dark_bbox(1255, 838, 1915, 905)
tm = A[838:905, 1255:1915] > 0.85
rects["tagline_rgb"] = [int(v) for v in P[838:905, 1255:1915][tm].mean(0)]
w = np.asarray(Image.open(r"<project>").convert("RGBA")).astype(np.float32)
dk = (w[..., 3] > 128) & (w[..., :3].mean(-1) < 128)
ys, xs = np.nonzero(dk)
rects["face_ai_png"] = [int(xs.min()), int(ys.min()), int(xs.max() + 1), int(ys.max() + 1), w.shape[1], w.shape[0]]
json.dump(rects, open(OUT + "rects.json", "w"), indent=1)

if len(sys.argv) > 1:  # contact sheet over magenta for checking edges
    sheet = Image.new("RGBA", (900, 420), (255, 0, 255, 255))
    x = 0
    for n in ["cup", "crown", "sparks", "plane", "trail", "skyline"]:
        im = Image.open(OUT + n + ".png")
        sheet.alpha_composite(im, (x, 0)); x += im.width + 10
    lap = Image.open(OUT + "laptop.png").resize((235, 164))
    van = Image.open(OUT + "van.png").resize((291, 118))
    sheet.alpha_composite(lap, (0, 200)); sheet.alpha_composite(van, (250, 200))
    sheet.save(sys.argv[1])
print(rects)

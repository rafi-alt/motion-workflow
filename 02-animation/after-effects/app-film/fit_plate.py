"""Fit the vector verse (text/shaped.json) to the approved Blender hold, frame 248. Read-only on the plate.
Writes fit.json: the scale, baseline and stroke that make the After Effects verse match the plate, plus the pixel difference."""
import json, sys
from pathlib import Path
import fitz, numpy as np

ROOT = Path(r"<project>")
items = json.load(open(ROOT / "text/shaped.json", encoding="utf-8"))
page = {e["id"]: e for e in items["pages"]["right"]}
items = items["items"]
WORDS = ["1:2:1", "1:2:2", "1:2:3", "1:2:4", "1:2:m"]
X0, X1, Y0, Y1 = 360, 1700, 620, 940

pix = fitz.Pixmap(str(ROOT / "renders/final_intro_hover/frames/Moonapp_intro_0248.png"))
if pix.n != 3:
    pix = fitz.Pixmap(fitz.csRGB, pix)
rgb = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.h, pix.w, 3)
L = rgb.mean(axis=2) / 255.0
ink = L > 0.5
print("plate", pix.w, pix.h, "ink bbox x", np.where(ink.any(0))[0][[0, -1]], "y", np.where(ink.any(1))[0][[0, -1]])
print("letter colour median", np.median(rgb[ink], axis=0))
print("background max", rgb[~ink].max(), "at far corner", rgb[5, 5])
Lt = np.median(L[ink])
target = np.clip(L / Lt, 0, 1)[Y0:Y1, X0:X1]


def render(s, tx, ty, stroke, dxs=None):
    doc = fitz.open()
    pg = doc.new_page(width=2048, height=1536)
    sh = pg.new_shape()
    for wi, w in enumerate(WORDS):
        ox = page[w]["x"] + (dxs[wi] if dxs else 0.0)
        for c in items[w]["contours"]:
            for seg in c:
                pts = [fitz.Point(tx + s * (ox + p[0]), ty - s * p[1]) for p in seg]
                sh.draw_bezier(*pts)
    sh.finish(color=(0, 0, 0) if stroke > 0 else None, fill=(0, 0, 0), width=max(stroke, 0.01), lineJoin=1, lineCap=1, closePath=True)
    sh.commit()
    p = pg.get_pixmap(dpi=72, alpha=False, clip=fitz.Rect(X0, Y0, X1, Y1), colorspace=fitz.csGRAY)
    return 1 - np.frombuffer(p.samples, dtype=np.uint8).reshape(p.h, p.w) / 255.0


def err(s, tx, ty, st, dxs=None):
    return float(((render(s, tx, ty, st, dxs) - target) ** 2).mean())


xs = np.where(ink[Y0:Y1].any(0))[0]
xmin, xmax = xs[0], xs[-1]
left = page["1:2:m"]["x"] + items["1:2:m"]["bbox"][0]
right = page["1:2:1"]["x"] + items["1:2:1"]["bbox"][2]
s = (xmax - xmin) / (right - left)
tx = xmin - s * left
ys = np.where(ink[:, X0:X1].any(1))[0]
top = max(items[w]["bbox"][3] for w in WORDS)
ty = ys[0] + s * top
st = 3.0
best = err(s, tx, ty, st)
print("start", s, tx, ty, st, best)
steps = {"s": 2e-4, "tx": 2.0, "ty": 2.0, "st": 1.0}
for it in range(40):
    improved = False
    for k in steps:
        for sign in (1, -1):
            trial = dict(s=s, tx=tx, ty=ty, st=st)
            trial[k] += sign * steps[k]
            if k == "st" and trial[k] < 0:
                continue
            e = err(trial["s"], trial["tx"], trial["ty"], trial["st"])
            if e < best:
                best, s, tx, ty, st = e, trial["s"], trial["tx"], trial["ty"], trial["st"]
                improved = True
                break
    if not improved:
        for k in steps:
            steps[k] *= 0.5
        if steps["tx"] < 0.04:
            break
print("fit s=%.6f tx=%.3f ty=%.3f stroke=%.3f mse=%.6f" % (s, tx, ty, st, best))
d = np.abs(render(s, tx, ty, st) - target)
print("mean abs diff %.4f  max %.3f  pixels over 25%%: %d of %d ink pixels" % (d.mean(), d.max(), (d > 0.25).sum(), (target > 0.5).sum()))
out = {"scale": s, "tx": tx, "ty": ty, "stroke": st, "mse": best, "letter_rgb": [float(v) for v in np.median(rgb[ink], axis=0)]}
pos = {}
for w in WORDS:
    b = items[w]["bbox"]
    pos[w] = {"cx": tx + s * (page[w]["x"] + (b[0] + b[2]) / 2), "cy": ty - s * (b[1] + b[3]) / 2}
out["word_centres"] = pos
Path(ROOT / "AE/scripts/fit.json").write_text(json.dumps(out, indent=1), encoding="utf-8")
print(json.dumps(pos, indent=0))
# Side by side check image: plate on top, vector below.
v = render(s, tx, ty, st)
stack = np.vstack([target, v, np.clip(np.abs(v - target) * 3, 0, 1)])
g = (stack * 255).astype(np.uint8)
fitz.Pixmap(fitz.csGRAY, g.shape[1], g.shape[0], g.tobytes(), False).save(str(ROOT / "AE/boards/_fit_check.png"))

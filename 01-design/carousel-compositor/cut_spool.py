"""Cut the user's realistic spool out of its white background.

assets/raw/spool_real.jpg is the picture the user made in Gemini themselves (25 Nov: the reel in the
perspective of their sketch, shadowless, on white) and placed on slide 05: "Lay it out here like this and
don't use the bitmap use the real image with the realistic version."

White twine on a white ground: the twine is cream, a little darker than the paper white, so the key is
"how far from pure white" on the darkest channel, closed over the twine's own highlights. The rim of every
cut-out carries the white of the old background; those rim pixels take the colour of the nearest pixel
inside instead, so nothing glows on the plum sheet.

Writes build/kites/spool.png (RGBA, the picture's own 1377 x 768 frame) and spool.json:
  the centre line and thickness of the loose twine where it leaves the frame on the right (the drawn
  string carries on from there), and the outline's bounds.
Run:  python build/cut_spool.py
"""
import json, os

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "raw", "spool_real.jpg")
DEST = os.path.join(ROOT, "build", "kites", "spool.png")


def cut():
    a = np.asarray(Image.open(SRC).convert("RGB"), np.float32)
    h, w = a.shape[:2]
    far = 255 - a.min(2)                                  # how far from paper white (the darkest channel)
    solid = far > 13                                      # surely the object
    m = Image.fromarray((solid * 255).astype(np.uint8), "L")
    m = m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))       # close over the twine's highlights
    core = np.asarray(m, np.float32) / 255
    soft = np.clip((far - 4.0) / 9.0, 0, 1)               # the soft rim
    alpha = np.maximum(core * np.clip((far - 2.0) / 6.0, 0, 1), soft * core)
    # specks of JPEG noise far from the object: keep only what touches something solid
    big = np.asarray(Image.fromarray((solid * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(9)), np.float32) / 255
    alpha *= big
    alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255
    alpha = np.clip((alpha - 0.22) / 0.78, 0, 1)          # drawn in by a third of a pixel: the outermost pixel is half background
    # Rim pixels take the colour of the nearest pixel that is well inside. "Well inside": two pixels in from the
    # edge, because a dark edge (the wood) mixed half with the white background still counts as object above,
    # and would stand as a pale dotted line round the wood on the plum sheet.
    inside = np.asarray(Image.fromarray(((alpha > 0.96) * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(5)), np.float32) > 127
    rgb = a.copy()
    filled = inside.copy()
    for _ in range(6):
        if filled.all():
            break
        acc = np.zeros_like(rgb)
        cnt = np.zeros((h, w), np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            src = np.roll(np.roll(filled, dy, 0), dx, 1)
            acc += np.roll(np.roll(rgb, dy, 0), dx, 1) * src[..., None]
            cnt += src
        new = (~filled) & (cnt > 0)
        rgb[new] = acc[new] / cnt[new][:, None]
        filled |= new
    out = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
    os.makedirs(os.path.dirname(DEST), exist_ok=True)
    Image.fromarray(out, "RGBA").save(DEST)

    # the loose twine near the right edge: its middle and thickness column by column
    ys = np.arange(h, dtype=np.float32)
    line = []
    for x in range(w - 150, w):
        col = alpha[:, x]
        if col.sum() < 2:
            continue
        mid = float((col * ys).sum() / col.sum())
        line.append((x + 0.5, mid + 0.5, float(col.sum())))
    yy, xx = np.nonzero(alpha > 0.5)
    info = {"size": [w, h], "bounds": [int(xx.min()), int(yy.min()), int(xx.max()) + 1, int(yy.max()) + 1],
            "twine": [[round(v, 2) for v in p] for p in line[::10] + line[-1:]]}
    json.dump(info, open(DEST.replace(".png", ".json"), "w"), indent=1)
    thick = np.median([p[2] for p in line])
    print("spool cut:", (w, h), "bounds", info["bounds"], " twine at the right edge: y %.1f, %.1f px thick" % (line[-1][1], thick))
    return out


if __name__ == "__main__":
    out = cut()
    # a look at it on the plum sheet colour, whole and the rim at 3x
    plum = np.array((53, 30, 40), np.float32)
    al = out[..., 3:4].astype(np.float32) / 255
    on = (out[..., :3] * al + plum * (1 - al)).astype(np.uint8)
    Image.fromarray(on, "RGB").save("<scratch>")
    Image.fromarray(on, "RGB").crop((560, 360, 1000, 660)).resize((1320, 900), Image.LANCZOS).save("<scratch>")

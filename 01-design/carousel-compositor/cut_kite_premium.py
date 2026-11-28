"""Cut the new kite for slide 05 out of Gemini's studio white.

27 Nov 2026, the user: "make the kite dominant and premium kite", then "genrate a diff kite in gemini dont re
use it" (not slide 06's kite). Prompt: build/prompts/kite_premium_a.txt; picture: assets/raw/kite_premium_a.jpg
(928 x 1152): a patang of Wasabi tissue with a plum border folded over every edge, a bamboo spine and bow lashed
with white thread where they cross, a tail tab and a curling ribbon tail.

The studio white is not even (249 at the top left, 226 at the bottom right), so it is first fitted as a smooth
surface from the plain grey-white pixels, and everything is measured against it: how much darker than the
white the picture is in its darkest channel. The kite's outline is what is darker by more than 22; inside it,
everything is kite (the white lashing too). The rim takes its colour from two pixels inside, so nothing of the
white shows on the blue sky.

Writes build/kites/kite_premium.png (RGBA, the picture's frame) and kite_premium.json: the joint (where the
sticks cross, at the lashing) and the size.
Run:  python build/cut_kite_premium.py
"""
import json, os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "raw", "kite_premium_a.jpg")
DEST = os.path.join(ROOT, "build", "kites", "kite_premium.png")
JOINT = (462.0, 325.8)                         # the lashing's middle, read off the picture at 4x


def background(a):
    """The studio white as a quadratic surface per channel, fitted to the plain grey-white pixels."""
    h, w = a.shape[:2]
    mx, mn = a.max(2), a.min(2)
    plain = (mn > 200) & ((mx - mn) < 10)
    ys, xs = np.nonzero(plain)
    pick = np.random.default_rng(1).choice(len(ys), min(len(ys), 40000), replace=False)
    ys, xs = ys[pick], xs[pick]
    u, v = xs / w, ys / h
    basis = lambda u, v: np.stack([np.ones_like(u), u, v, u * u, u * v, v * v], -1)
    yy, xx = np.mgrid[:h, :w]
    full = basis(xx / w, yy / h)
    return np.dstack([full @ np.linalg.lstsq(basis(u, v), a[ys, xs, c], rcond=None)[0] for c in range(3)])


def cut():
    a = np.asarray(Image.open(SRC).convert("RGB"), np.float32)
    h, w = a.shape[:2]
    bg = background(a)
    d = (bg - a).max(2)                                    # how much darker than the white, in the darkest channel
    # Gemini left a soft grey shadow under the ribbon and the lower right edges. The kite has colour (tissue,
    # plum border, cream bamboo); the shadow has none, so grey does not count as kite (the white lashing is
    # inside the outline and comes back with the fill)
    sat = (a.max(2) - a.min(2)) / np.maximum(a.max(2), 1.0)
    grey = np.clip((0.20 - sat) / 0.06, 0, 1)             # the shadow picks up a little warmth from the tissue: up to 0.14
    d = d * (1 - grey)
    solid = d > 22
    # inside the outline everything is kite: flood the outside from the corners, the rest is the kite
    m = Image.fromarray(np.where(solid, 255, 0).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    for corner in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        ImageDraw.floodfill(m, corner, 128)
    inside = np.asarray(m) != 128
    # keep only the biggest piece (the kite), so no speck of the white's grain comes along
    soft = np.clip((d - 6.0) / 16.0, 0, 1)
    rim = np.asarray(Image.fromarray(inside.astype(np.uint8) * 255, "L").filter(ImageFilter.MaxFilter(5)), np.float32) / 255
    alpha = np.maximum(inside.astype(np.float32), soft * rim)
    alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(0.5)), np.float32) / 255
    alpha = np.clip((alpha - 0.15) / 0.85, 0, 1)
    # rim pixels take the colour of the nearest pixel well inside
    well = np.asarray(Image.fromarray(((alpha > 0.97) * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(5)), np.float32) > 127
    rgb, filled = a.copy(), well.copy()
    for _ in range(6):
        acc, cnt = np.zeros_like(rgb), np.zeros((h, w), np.float32)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            src = np.roll(np.roll(filled, dy, 0), dx, 1)
            acc += np.roll(np.roll(rgb, dy, 0), dx, 1) * src[..., None]
            cnt += src
        new = (~filled) & (cnt > 0)
        rgb[new] = acc[new] / cnt[new][:, None]
        filled |= new
    out = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
    Image.fromarray(out, "RGBA").save(DEST)
    ys, xs = np.nonzero(alpha > 0.5)
    info = {"joint": list(JOINT), "size": [w, h], "bounds": [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1]}
    json.dump(info, open(DEST.replace(".png", ".json"), "w"))
    print("kite cut:", (w, h), "bounds", info["bounds"])
    return out


if __name__ == "__main__":
    out = cut()
    sky = np.array((215, 239, 255), np.float32)            # a look at it on the blue sheet
    al = out[..., 3:4].astype(np.float32) / 255
    on = (out[..., :3] * al + sky * (1 - al)).astype(np.uint8)
    Image.fromarray(on, "RGB").save("<scratch>")

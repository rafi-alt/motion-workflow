"""Cut Gemini's backlit kite out of its sky, for slide 07's sixth version.

Prompt: build/prompts/kite_light_a.txt; picture: assets/raw/kite_light_a.jpg (928 x 1152). A patang flat
to the camera with the sun behind it: the tissue glows, the spine and the bow are dark against it, the
paper-tape patches (tissue doubled) are darker. The sky is an even pale blue, so the kite is keyed off it
by colour distance from the sky round it, holes filled, and the sky un-mixed from its soft edge.

Writes build/kites/kite_light.png (RGBA) and kite_light.json: where the spine and the bow cross, and the
kite's top (nose) and lowest point (the ribbon's end), in the cut-out's own pixels.
Run:  python build/cut_kite_light.py
"""
import json, os, sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import compose as C
from compose_rise import boxblur

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets", "raw", "kite_light_a.jpg")
DEST = os.path.join(ROOT, "build", "kites", "kite_light.png")
JOINT = (460.8, 398.5)        # the lashing where the spine crosses the bow, read off a 4x crop
LASHING = 14.0                # px round it: the thread there came out green; it takes the sticks' brown


def main():
    a = np.asarray(Image.open(SRC).convert("RGB"), np.float32) / 255
    h, w = a.shape[:2]
    # the sky, as it is round the kite: blue-dominant pixels, spread smoothly under the kite
    skyish = ((a[..., 2] > a[..., 1] + 0.03) & (a[..., 2] > a[..., 0] + 0.10)).astype(np.float32)
    den = boxblur(skyish, 40)
    bg = np.dstack([boxblur(a[..., i] * skyish, 40) for i in range(3)]) / np.maximum(den, 1e-4)[..., None]
    # how much of a pixel is kite: by how yellow it is (sky -0.2, a half-and-half edge 0.2, tissue and
    # sticks 0.5). A colour distance from the sky counted half-sky edge pixels as solid kite, and yellow
    # over blue came out as a lime rim.
    yg = (np.minimum(a[..., 0], a[..., 1]) - a[..., 2]) / np.maximum(a.max(2), 1e-3)
    alpha = np.clip((yg + 0.15) / 0.62, 0, 1)
    # inside the outline everything is kite, the sun's white-hot spot in the tissue too
    m = Image.fromarray((alpha > 0.5).astype(np.uint8) * 255, "L").filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    out = m.copy()
    ImageDraw.floodfill(out, (0, 0), 128)
    inside = (np.asarray(out) != 128).astype(np.uint8) * 255
    core = np.asarray(Image.fromarray(inside, "L").filter(ImageFilter.MinFilter(7)), np.float32) / 255
    near = np.asarray(Image.fromarray(inside, "L").filter(ImageFilter.MaxFilter(5)), np.float32) / 255
    alpha = np.maximum(alpha, core) * near
    # un-mix the sky from the soft edge
    al = alpha[..., None]
    fg = np.where(al > 0.04, (a - (1 - al) * bg) / np.maximum(al, 0.04), a)
    fg = np.clip(fg, 0, 1)
    # the lashing: green thread is not in the brief or the palette; it takes the sticks' dark brown
    yy, xx = np.mgrid[:h, :w].astype(np.float32)
    near = np.hypot(xx - JOINT[0], yy - JOINT[1]) < LASHING
    green = near & (fg[..., 1] > fg[..., 0] + 0.02) & (fg[..., 1] > fg[..., 2] + 0.02)
    lum = fg @ C.LUMA
    fg[green] = np.array((0.36, 0.28, 0.14), np.float32) * (0.6 + 0.8 * lum[green, None])

    ys, xs = np.nonzero(alpha > 0.02)
    x0, y0, x1, y1 = xs.min() - 4, ys.min() - 4, min(xs.max() + 5, w), min(ys.max() + 5, h)
    rgba = np.dstack([fg, alpha])[y0:y1, x0:x1]
    Image.fromarray(np.clip(rgba * 255 + 0.5, 0, 255).astype(np.uint8), "RGBA").save(DEST)
    info = {"joint": [JOINT[0] - x0, JOINT[1] - y0], "top": float(ys.min() - y0), "bottom": float(ys.max() - y0),
            "left": float(xs.min() - x0), "right": float(xs.max() - x0), "size": [int(x1 - x0), int(y1 - y0)]}
    json.dump(info, open(DEST.replace(".png", ".json"), "w"))
    print("wrote", DEST, info)


if __name__ == "__main__":
    main()

"""Slide 06, "I didn't change / Someone held on": the kite is the hero.

Seen from above and close: a beautiful wasabi kite, large and high over the plum ground, its line
tied where the spine and the bow cross and running down to a small hand far below. The photograph
(assets/raw/high_*.jpg, Nano Banana from words only: prompt HIGH in build/gemini_gen.py) is put on
the brand's colours by the cover's own pipeline (build/compose_photo.py), then lit, dotted and set.

Run:  python build/layout.py; render build/type_s06.html to .png at 2x (title to .txt); then
      python build/compose_held.py [photo]         ->  out/slide-06.png

Rejected before this: the same kite shown twice on two sheets (out/slide-06-v1.png), and a hand
tearing through the page with orange behind it (out/slide-06-v2.png).
"""
import json, math, os, random, sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C
import compose_photo as P

# how the photo sits in the frame (zoom 1 = cover fit; dx, dy shift it right / down in units).
# "flat": its own unevenness is divided out and the sheet goes to Plum Noir; "skin": a hand is in it.
SHOT = {"name": "high_fix", "zoom": 1.0, "dx": 0.0, "dy": 0.0, "light": "flat", "skin": True}
# The light. One pool over the kite; the ground sinks toward Ink away from it. "lit" and
# "dark" are multiples of Plum Noir at the centre and far away, "reach" how wide the pool is (units).
POOL = {"at": (520.0, 600.0), "reach": 640.0, "lit": 1.30, "dark": 0.56}


def slide(name=None):
    rng = random.Random(9)
    sc = dict(SHOT, name=name or SHOT["name"])
    canvas, busy, _ = P.rebrand(P.scene(sc), sc)
    lum = canvas @ C.LUMA
    tex = np.clip(lum / np.maximum(C.lowpass(lum, 260 * S / 2), 1e-3), 0.6, 1.4)

    yy, xx = np.mgrid[:C.CH, :C.CW]                                      # depth: light on the kite, dark beyond it
    light = np.exp(-((xx / S - POOL["at"][0]) ** 2 + (yy / S - POOL["at"][1]) ** 2) / (2 * POOL["reach"] ** 2)).astype(np.float32)
    canvas *= (POOL["dark"] + (POOL["lit"] - POOL["dark"]) * light)[..., None]
    np.maximum(canvas, P.INKf * 0.9, out=canvas)
    np.clip(canvas, 0, 1, out=canvas)

    P.dot_field(canvas, tex, busy, light)
    C.type_layer(canvas, tex, os.path.join(ROOT, "build", "type_s06.png"))    # cloud type, wasabi logo
    sheet = C.wasabi_sheet()
    title = open(os.path.join(ROOT, "build", "type_s06.txt"), encoding="utf-8").read()
    info = json.loads(title[title.index("{"):title.rindex("}") + 1])
    if "slot" in S06:
        s = S06["slot"]
        left, base = info["slots"][0]
        P.word(canvas, sheet, s["text"], left, base + s["rows"] * s["pitch"], s["pitch"], rng)
    ic = S06["icon"]
    P.word(canvas, sheet, P.SWIPE, ic["right"] - len(C.GLYPHS[P.SWIPE][0]) * ic["pitch"], ic["baseline"], ic["pitch"], rng)

    im = Image.fromarray(np.clip(canvas * 255 + 0.5, 0, 255).astype(np.uint8), "RGB")
    im.save(os.path.join(C.OUT, "slide-06@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(C.OUT, "slide-06.png"))
    P.guides(small).save(os.path.join(C.OUT, "slide-06-guides.png"))
    print("wrote", os.path.join(C.OUT, "slide-06.png"))


if __name__ == "__main__":
    args = sys.argv[1:]
    for key, val in zip(("zoom", "dx", "dy"), args[1:]):
        SHOT[key] = float(val)
    slide(args[0] if args else None)

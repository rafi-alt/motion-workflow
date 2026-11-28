"""Slide 07, FIRST VERSION (kept for the record; the slide is build/compose_end.py now): "Look at the string / Your kite is fine / We build the system behind your
content / We hold the string".

The picture answers who holds it: two hands (we) on a kite reel (the system), the string running up
from the reel to the kite, small and high. Two photographs were shot from words only (Nano Banana,
build/gemini_gen.py): end_sky, the sky sheet torn over the plum ground as on slide 02, and
end_ground, the same scene on the plum ground alone as on slide 06.

Run:  python build/layout.py; render build/type_s07_v1.html to .png at 2x (title to .txt); then
      python build/compose_end_v1.py [photo]       ->  out/slide-07-v1.png
"""
import json, math, os, random, sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C
import compose_photo as P
import compose_sky as K
import compose_pinch as N

# letters the last pixel word needs ("string"), on the same 5-wide dot matrix as the rest
C.GLYPHS.update({
    "t": [".#...", ".#...", "####.", ".#...", ".#...", ".#..#", "..##."],
    "r": [".....", ".....", "#.##.", "##..#", "#....", "#....", "#...."],
})

# the photo, and how it sits in the frame (zoom 1 = cover fit; dx, dy shift it right / down in units)
SHOT = {"name": "end_sky", "zoom": 1.0, "dx": 0.0, "dy": 0.0, "light": "flat", "skin": True}
POOL = {"at": (540.0, 700.0), "reach": 640.0, "lit": 1.30, "dark": 0.56}     # the plum-only version: one pool over the reel


def read_horizon(soft):
    """Where the sky sheet ends on every pixel column (px): the lowest pale-blue pixel in that column.
    None if the photo has no sky sheet."""
    bluish = ((soft[..., 2] - soft[..., 0]) > 0.05) & (soft @ C.LUMA > 0.45)
    bluish = np.asarray(Image.fromarray((bluish * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(9)), np.float32) > 127
    if bluish.mean() < 0.08:
        return None
    rows = np.arange(C.CH, dtype=np.float32)[:, None]
    last = (bluish * rows).max(0)
    k = 15                                                             # a running median keeps single bad columns out
    last = np.median(np.lib.stride_tricks.sliding_window_view(np.pad(last, k, mode="edge"), 2 * k + 1), axis=1)
    return last + 4


def two_sheets(a, soft, horizon):
    """Sky sheet to Cool Blue, ground sheet to Plum Noir, both evenly lit; the kite's tissue to Wasabi;
    hands, reel, string and every shadow as shot. Returns the sky mask, the tear zone, what is not plain paper."""
    lum, slum = a @ C.LUMA, soft @ C.LUMA
    yy = np.arange(C.CH, dtype=np.float32)[:, None]
    blue = np.clip(horizon[None, :] - yy + 0.5, 0, 1)
    near = np.abs(yy - horizon[None, :]) < 14 * S
    mx = np.maximum(soft.max(2), 1e-3)
    rb = (soft[..., 0] - soft[..., 2]) / mx
    tissue = C.smooth((np.minimum(soft[..., 0], soft[..., 1]) - soft[..., 2]) / mx, 0.14, 0.28) \
        * C.smooth(soft[..., 1] / np.maximum(soft[..., 0], 1e-3), 0.86, 0.94)        # as green as it is red: not skin, not wood
    busy = np.zeros(lum.shape, np.float32)

    sky = blue > 0.99
    m = np.median(soft[sky][::17], axis=0)
    ml = float(m @ C.LUMA)
    thing = C.smooth(rb, -0.14, -0.06)                                               # anything not blue
    plain = (sky & (thing < 0.05) & (np.abs(soft - m).max(2) / ml < 0.10)).astype(np.float32)
    den = C.lowpass(plain, 110)
    even = (C.lowpass(lum * plain, 110) + 0.05 * ml) / (den + 0.05)                 # eases to the sheet's own level where little is plain
    w = (blue * (1 - thing) * (1 - near))[..., None]
    a[:] = a * (1 - w) + a * np.clip((K.COOLf / m)[None, None, :] * (ml / np.maximum(even, 1e-3))[..., None], 0.75, 1.30) * w
    busy = np.maximum(busy, sky * (1 - plain))

    ground = blue < 0.01
    dark = ground & (slum < np.percentile(slum[ground], 60))                         # the sheet itself: most of the ground
    g = np.median(soft[dark][::17], axis=0)
    gl = float(g @ C.LUMA)
    thing = np.maximum(np.maximum(C.smooth(rb, 0.36, 0.46) * (slum > 0.07), C.smooth(slum / gl, 1.5, 1.9)), tissue)   # skin, wood, string
    plain = (ground & (thing < 0.05) & (np.abs(soft - g).max(2) / max(gl, 0.10) < 0.22)).astype(np.float32)
    # the ground is evenly lit as shot and half of it lies under hands, reel and their shadows: one gain, no levelling
    # (levelling from the little plain paper left drew pale islands on it)
    w = ((1 - blue) * (1 - thing) * (1 - near))[..., None]
    a[:] = a * (1 - w) + a * np.clip(C.PLUMf / g, 0.45, 1.6)[None, None, :] * w
    busy = np.maximum(busy, ground * np.maximum(thing, C.smooth(1 - slum / gl, 0.30, 0.45)))   # things and their shadows; the dots may sit on the rest

    lit = (tissue > 0.6) & (slum > 0.55)
    if lit.sum() > 500:
        k = np.clip(C.WASABIf / np.percentile(a[lit][::7], 80, axis=0), 0.90, 1.12)
        a[:] = a * (1 - tissue[..., None]) + np.clip(a * k, 0, 1) * tissue[..., None]
    return blue, near, busy


def slide(name=None):
    rng = random.Random(9)
    sc = dict(SHOT, name=name or SHOT["name"])
    raw = P.scene(sc)
    soft = np.dstack([C.blur8(raw[..., i], 1.5 * S) for i in range(3)])
    horizon = read_horizon(soft)
    mask = C.f32(Image.open(os.path.join(ROOT, "build", "type_s07_v1.png")))
    if horizon is None:                                      # the plum ground alone: the cover's pipeline, as on slide 06
        canvas, busy, _ = P.rebrand(raw, sc)
        lum = canvas @ C.LUMA
        tex = np.clip(lum / np.maximum(C.lowpass(lum, 260 * S / 2), 1e-3), 0.6, 1.4)
        yy, xx = np.mgrid[:C.CH, :C.CW]
        light = np.exp(-((xx / S - POOL["at"][0]) ** 2 + (yy / S - POOL["at"][1]) ** 2) / (2 * POOL["reach"] ** 2)).astype(np.float32)
        canvas *= (POOL["dark"] + (POOL["lit"] - POOL["dark"]) * light)[..., None]
        np.maximum(canvas, P.INKf * 0.9, out=canvas)
        np.clip(canvas, 0, 1, out=canvas)
        P.dot_field(canvas, tex, busy, light)
        C.type_layer(canvas, tex, os.path.join(ROOT, "build", "type_s07_v1.png"))    # cloud type, wasabi logo
    else:                                                    # sky over ground
        print("horizon (units):", round(float(np.median(horizon)) / S))
        canvas = raw.copy()
        blue, near, busy = two_sheets(canvas, soft, horizon)
        N.dot_field(canvas, busy, near, blue < 0.5)          # wasabi dots on the ground, plum dots on the sky
        K.light(canvas, blue)
        ink = C.PLUMf * blue[..., None] + C.CLOUDf * (1 - blue[..., None])       # plum ink on the sky, cloud on the ground
        for ch in (0, 1):                                    # the words, then the logo (it sits on the sky)
            al = mask[..., ch:ch + 1]
            canvas[:] = canvas * (1 - al) + ink * al

    title = open(os.path.join(ROOT, "build", "type_s07_v1.txt"), encoding="utf-8").read()
    info = json.loads(title[title.index("{"):title.rindex("}") + 1])
    s = S07_V1["slot"]
    left, base = info["slots"][0]
    P.word(canvas, C.wasabi_sheet(), s["text"], left, base + s["rows"] * s["pitch"], s["pitch"], rng)
    # no swipe mark: this is the last slide

    im = Image.fromarray(np.clip(canvas * 255 + 0.5, 0, 255).astype(np.uint8), "RGB")
    im.save(os.path.join(C.OUT, "slide-07-v1@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(C.OUT, "slide-07-v1.png"))
    P.guides(small).save(os.path.join(C.OUT, "slide-07-v1-guides.png"))
    print("wrote", os.path.join(C.OUT, "slide-07-v1.png"))


if __name__ == "__main__":
    args = sys.argv[1:]
    for key, val in zip(("zoom", "dx", "dy"), args[1:]):
        SHOT[key] = float(val)
    slide(args[0] if args else None)

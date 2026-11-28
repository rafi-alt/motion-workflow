"""Slides 02 and 03 as collages.

Here the kites are cut out of their photographs and laid, with the shadows they cast, onto the
plum sheet over the type. That frees the layout from the photo: the type can be the landscape
(slide 02) or a table (slide 03), and the kites can be any size.
Run:  python build/layout.py, render build/type_s02.html and type_s03.html to .png at 2x and
      save each page title to .txt, then  python build/compose_collage.py 02   (or 03)
"""
import json, math, os, random, sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C
import compose_photo as P
import compose_sky as K

C.GLYPHS.update({                # letters the readings need, same 5-wide dot matrix
    "z": [".....", ".....", "#####", "...#.", "..#..", ".#...", "#####"],
    "r": [".....", ".....", "#.##.", "##..#", "#....", "#....", "#...."],
    "t": [".#...", ".#...", "####.", ".#...", ".#...", ".#..#", "..##."],
    "h": ["#....", "#....", "#.##.", "##..#", "#...#", "#...#", "#...#"],
})

# how each slide's cut-out sits: photo, size against a full-frame fit, and where its box goes
PLACE = {
    "02": {"photo": "s02_a", "scale": 0.56, "right": W - 34, "top": -46},     # the flock, leaving by the top edge
    # the heap of all eight, lit, where the falling word lands, under a strip of empty sky
    "03": {"photo": "heap8_b", "scale": 0.46, "left": 430, "bottom": H + 30, "light": 430.0, "sky": SKY_STRIP},
}


# The plum kite has plum tissue on a plum sheet: no colour test can find it, so its four
# corners are given here, in the photo's own pixels.
SAME_AS_SHEET = {"heap8_b": [(282, 507), (436, 559), (368, 696), (229, 661)]}


def lift(name):
    """Cut everything that is not sheet out of an evenly lit photo.
    Returns colour, alpha, and the shadow it casts on the sheet (1 = none), at photo size."""
    a = C.f32(Image.open(C.raw(name)))
    lum = a @ C.LUMA
    yg = (np.minimum(a[..., 0], a[..., 1]) - a[..., 2]) / np.maximum(a.max(2), 1e-3)
    # not sheet: anything yellow, or clearly brighter than the sheet (orange, jade, white, bamboo, string).
    # Plum tissue cannot be told from the plum sheet, and need not be: it lands on the same plum.
    bright = C.smooth(lum / float(np.median(lum[::7, ::7])), 1.45, 2.0)
    green = C.smooth((a[..., 1] - a[..., 0]) / np.maximum(a.max(2), 1e-3), 0.08, 0.20)   # a dark green patch is kite too
    thing = np.maximum(np.maximum(C.smooth(yg, 0.12, 0.26), bright), green)
    if name in SAME_AS_SHEET:                            # a kite the colour of the sheet, outlined by hand
        im = Image.new("L", (a.shape[1], a.shape[0]), 0)
        ImageDraw.Draw(im).polygon(SAME_AS_SHEET[name], fill=255)
        thing = np.maximum(thing, np.asarray(im, np.float32) / 255)
    thing = C.blur8(thing, 1.2)
    is_sheet = thing < 0.04
    med_l = float(np.median(a[is_sheet][::11], axis=0) @ C.LUMA)
    plain = (is_sheet & (np.abs(lum / med_l - 1) < 0.30)).astype(np.float32)
    low = C.lowpass(lum * plain, 300) / np.maximum(C.lowpass(plain, 300), 0.05)
    a = a / np.clip(low / med_l, 0.75, 1.35)[..., None]             # even out the photo's own light
    dark = 1 - np.clip((a @ C.LUMA) / med_l, 0, 1)                  # how much darker than plain sheet
    near = C.smooth(C.blur8(thing, 34), 0.004, 0.05)                # a cast shadow lies next to its object;
    shadow = 1 - dark * C.smooth(dark, 0.07, 0.20) * near           # further out it is the photo's own vignette
    shadow = np.where(thing > 0.5, 1.0, shadow)
    tissue = (yg > 0.45) & (lum > 0.55)                             # wasabi tissue only, not orange or jade
    wk = (C.smooth(yg, 0.36, 0.52) * C.smooth(a[..., 1] - a[..., 0], -0.06, 0.02))[..., None]
    rgb = a * (1 - wk) + np.clip(a * np.clip(C.WASABIf / np.percentile(a[tissue][::7], 80, axis=0), 0.9, 1.12), 0, 1) * wk
    rgb[..., 2] -= wk[..., 0] * 0.7 * np.maximum(rgb[..., 2] - 0.6 * rgb[..., 1], 0)
    return np.clip(rgb, 0, 1), C.smooth(thing, 0.22, 0.70), C.blur8(shadow, 1.0)


def lay(canvas, rgb, alpha, shadow, where):
    """Lay a lifted photo's contents on the canvas: its shadow first (multiplied), then itself."""
    ys, xs = np.nonzero(alpha > 0.3)
    m = 70                                               # room around the objects for their shadows
    t, b = max(ys.min() - m, 0), min(ys.max() + m, alpha.shape[0])
    l, r = max(xs.min() - m, 0), min(xs.max() + m, alpha.shape[1])
    edge = np.ones(alpha.shape, np.float32)              # fade the shadow layer out toward the box edge
    edge[t:b, l:r] = 0
    shadow = 1 - (1 - shadow) * (1 - C.blur8(edge, 22))
    k = max(C.CW / alpha.shape[1], C.CH / alpha.shape[0]) * where["scale"]        # photo px -> canvas px
    size = (round((r - l) * k), round((b - t) * k))

    def fit(arr, mode):
        im = Image.fromarray((np.clip(arr[t:b, l:r], 0, 1) * 255).astype(np.uint8), mode)
        return np.asarray(im.resize(size, Image.LANCZOS), np.float32) / 255

    col, al, sh = fit(rgb, "RGB"), fit(alpha, "L")[..., None], fit(shadow, "L")[..., None]
    x = where["left"] * S if "left" in where else where["right"] * S - size[0]
    y = where["top"] * S if "top" in where else where["bottom"] * S - size[1]
    win = C.clip(int(round(x)), int(round(y)), size[0], size[1])
    pool = C.blur8(np.pad(al[..., 0], int(40 * S)), 13 * S)[..., None]     # the heap sits in its own shade
    wide = C.clip(int(round(x - 40 * S + 7 * S)), int(round(y - 40 * S + 11 * S)), pool.shape[1], pool.shape[0])
    if wide:
        c, p = wide
        canvas[c] *= 1 - 0.5 * pool[p]
    if win:
        c, p = win
        canvas[c] *= sh[p]
        canvas[c] = canvas[c] * (1 - al[p]) + col[p] * al[p]
    return x / S, y / S, size[0] / S, size[1] / S


def spot(canvas, cx, cy, reach, sky=None):
    """One light over (cx, cy) units: the sheet falls off into the dark around it, as on the cover.
    A sky strip, if there is one, is not lit by it: it just sits dimmer than on slide 02."""
    yy, xx = np.mgrid[:C.CH, :C.CW]
    r2 = (xx / S - cx) ** 2 + (yy / S - cy) ** 2
    pool = np.clip(0.42 + 0.70 * np.exp(-r2 / (2 * reach ** 2)), 0, 1.10)
    if sky is not None:
        pool = pool * (1 - sky) + 0.80 * sky
    canvas *= pool[..., None]
    np.maximum(canvas, P.INKf * 0.9, out=canvas)                           # the dark stays Ink


def lit_dots(canvas, cells):
    """Dot-field dots at full strength: the leaders between a label and its reading."""
    r = 3.4 * S
    n = int(r) * 2 + 6
    g = np.arange(n) - n / 2 + 0.5
    for col, row in cells:
        cx, cy = C.cell_xy(col, row)
        a = np.clip(r + 0.5 - np.hypot(*np.meshgrid(g - (cx - round(cx)), g - (cy - round(cy)))), 0, 1)[..., None]
        win = C.window(cx, cy, n, n)
        if win:
            c, p = win
            canvas[c] = canvas[c] * (1 - a[p]) + C.WASABIf * a[p]


def tumble(canvas, sheet, ch, x, baseline, pitch, turn, rng):
    """One paper-pixel letter turned about the middle of its x-height (clockwise, degrees).
    Unturned, its left edge is at x and its baseline at `baseline` (units)."""
    g = C.GLYPHS[ch]
    p, t = pitch * S, math.radians(turn)
    wide = len(g[0]) * p
    cx, cy = x * S + wide / 2, baseline * S - 2.5 * p
    for r, line in enumerate(g):
        for c, on in enumerate(line):
            if on != "#":
                continue
            dx, dy = (c + 0.5) * p - wide / 2, 2.5 * p - (6.5 - r) * p
            al, (qx, qy) = C.quad(cx + dx * math.cos(t) - dy * math.sin(t), cy + dx * math.sin(t) + dy * math.cos(t),
                                  p * 0.9, turn + rng.uniform(-4, 4), 0.8, rng)
            C.cast(canvas, al, qx, qy, 2.2 * S, 3.0 * S, 1.7 * S, 0.5)
            sy, sx = rng.randrange(sheet.shape[0] - al.shape[0]), rng.randrange(sheet.shape[1] - al.shape[1])
            C.paste(canvas, np.dstack([sheet[sy:sy + al.shape[0], sx:sx + al.shape[1]], al]), qx, qy)


def cols(text):
    return sum(len(C.GLYPHS[ch][0]) + 1 for ch in text) - 1


def main(key):
    rng = random.Random(9)
    layout = {"02": S02, "03": S03}[key]
    kind = "type_s" + key
    canvas, tex = C.ground()
    info = json.loads((lambda t: t[t.index("{"):t.rindex("}") + 1])(
        open(os.path.join(ROOT, "build", kind + ".txt"), encoding="utf-8").read()))

    blue = None
    if "sky" in PLACE[key]:                              # a strip of the sky from slide 02, empty now
        blue, white = K.sky_sheet(canvas, tex, rng, PLACE[key]["sky"])
        K.dot_field(canvas, tex, blue, white)
    else:
        C.dots(canvas, tex, set(), rng)
    box = lay(canvas, *lift(PLACE[key]["photo"]), PLACE[key])
    print("cut-out sits at (x, y, w, h):", [round(v) for v in box])
    if "light" in PLACE[key]:                            # depth: a pool of light on the cut-out, dark beyond it
        spot(canvas, box[0] + box[2] * 0.5, box[1] + box[3] * 0.42, PLACE[key]["light"], blue)

    # type goes on after the light, as on the cover, so it stays at full strength in the dark
    m = C.f32(Image.open(os.path.join(ROOT, "build", kind + ".png")))
    grain = (0.93 + 0.07 * np.clip(tex, 0.6, 1.4))[..., None]
    for ch, col in ((0, C.CLOUDf), (1, C.WASABIf if blue is None else C.PLUMf)):   # the logo is plum ink on sky
        a = m[..., ch:ch + 1]
        canvas[:] = canvas * (1 - a) + col * grain * a
    sheet = C.wasabi_sheet()
    if "slot" in layout:                                 # a paper-pixel word set inside the headline
        s = layout["slot"]
        left, base = info["slots"][0]
        P.word(canvas, sheet, s["text"], left, base + s["rows"] * s["pitch"], s["pitch"], rng)
    if "falling" in layout:                              # a word that has left the line: one letter at a time
        f = layout["falling"]
        x0, y0 = info["boxes"][1][2] + f["gap"], layout["headline"]["baseline"][1]
        for ch, (dx, dy, turn) in zip(f["text"], f["steps"]):
            tumble(canvas, sheet, ch, x0 + dx, y0 + dy, f["pitch"], turn, rng)
    rd = layout.get("readings")
    if rd:                                               # label ..... reading: the dot field, lit, is the leader
        for i, (value, row) in enumerate(zip(rd["values"], rd["rows"])):
            x0 = info["boxes"][2 + i][2] + 26
            x1 = rd["right"] - cols(value) * rd["pitch"] - 26
            lit_dots(canvas, [(col, row) for col in range(COLS) if x0 <= (col + 0.5) * CELL <= x1])
            P.word(canvas, sheet, value, rd["right"] - cols(value) * rd["pitch"], gy(row + 0.5) + 4, rd["pitch"], rng)

    ic = layout["icon"]
    P.word(canvas, sheet, P.SWIPE, ic["right"] - len(C.GLYPHS[P.SWIPE][0]) * ic["pitch"], ic["baseline"], ic["pitch"], rng)

    name = "slide-" + key
    im = Image.fromarray(np.clip(canvas * 255 + 0.5, 0, 255).astype(np.uint8), "RGB")
    im.save(os.path.join(C.OUT, name + "@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(C.OUT, name + ".png"))
    P.guides(small).save(os.path.join(C.OUT, name + "-guides.png"))
    print("wrote", os.path.join(C.OUT, name + ".png"))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "03")

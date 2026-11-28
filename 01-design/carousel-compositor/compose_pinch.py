"""Slide 04, the turn: the string runs across sheets of paper that change colour, and a hand picks it up.

Four sheets lie side by side: three narrow ones under the string (Persimmon, Jade, Cloud) and a wide
Plum one, more than half the slide, where the hand lands. Two steps:

  1. mock:   the hand and string are cut out of assets/raw/hand_a.jpg and laid on four flat sheets.
             That collage is only the reference handed to Nano Banana (build/gemini_gen.py s04_*),
             which re-shoots it as one real photograph.
             python build/compose_pinch.py mock            ->  assets/refs/s04_mock_<order>.png
  2. slide:  the photograph fills the slide; dots, type, the paper-pixel word and the swipe mark go on it.
             python build/layout.py; render build/type_s04.html to .png at 2x; then
             python build/compose_pinch.py slide <photo>   ->  out/slide-04.png
"""
import json, math, os, random, sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C
import compose_photo as P


def f(rgb):
    return np.array(rgb, np.float32) / 255


# every paper: its colour, and the colour a full shadow takes on it (a multiplier)
PAPER = {
    "persimmon": {"rgb": f((255, 92, 52)), "shade": (0.36, 0.30, 0.38)},
    "jade": {"rgb": f((174, 184, 160)), "shade": (0.36, 0.36, 0.42)},
    "cloud": {"rgb": C.CLOUDf, "shade": (0.50, 0.49, 0.57)},
    "plum": {"rgb": C.PLUMf, "shade": (0.30, 0.30, 0.34)},
}
# left to right; the last sheet is the wide one under the hand
ORDERS = {
    "A": ["persimmon", "jade", "cloud", "plum"],       # as sketched by the client
    "B": ["cloud", "jade", "persimmon", "plum"],       # light to dark toward the hand
    "C": ["persimmon", "cloud", "jade", "plum"],
}
# where one sheet ends and the next begins: x at mid-height (units) and a lean (degrees), because
# sheets laid by hand are never quite parallel. The hand's sheet takes 1080 - 520 = 560 units (52 %).
SEAMS = [(130.0, 0.6), (315.0, -0.5), (520.0, 0.4)]

# the photo, the point in it where the fingers close on the string (photo px), where that point
# sits on the slide (units), and how many units one photo px becomes
SCENE = {"photo": "hand_a", "pinch": (930, 302), "at": (630.0, 780.0), "scale": 1.02}
REFS = os.path.join(ROOT, "assets", "refs")


def cut(name):
    """Hand and string off the plum sheet: colour, alpha, and how deep their shadow is (0 = none, 1 = full)."""
    a = C.f32(Image.open(C.raw(name)))
    lum = a @ C.LUMA
    mx = np.maximum(a.max(2), 1e-3)
    med = float(np.median(lum))
    skin = C.smooth((a[..., 0] - a[..., 2]) / mx, 0.36, 0.46) * (lum > 0.05)      # redder than the sheet
    bright = C.smooth(lum / med, 1.7, 2.1)                                        # string, nails, highlights
    thing = np.maximum(skin, bright)
    im = Image.fromarray((thing * 255).astype(np.uint8), "L")
    thing = np.asarray(im.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5)), np.float32) / 255
    thing = C.blur8(thing, 0.8)
    alpha = C.smooth(thing, 0.35, 0.80)

    # the sheet's own light, measured where it is plain, so a shadow is "darker than the sheet right here"
    plain = ((thing < 0.04) & (np.abs(lum / med - 1) < 0.30)).astype(np.float32)
    low = C.lowpass(lum * plain, 240) / np.maximum(C.lowpass(plain, 240), 0.05)
    dark = 1 - np.clip(lum / np.maximum(low, 1e-3), 0, 1)
    depth = np.clip(dark * C.smooth(dark, 0.22, 0.40) / 0.80, 0, 1)
    depth = C.blur8(np.where(thing > 0.5, 0.0, depth), 0.9)

    # the cut edge still carries plum from the old sheet: push the inside colour out over it
    inside = np.asarray(Image.fromarray(((thing > 0.75) * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(3)),
                        np.float32) / 255
    den = C.blur8(inside, 2.2)
    out = np.dstack([C.blur8(a[..., i] * inside, 2.2) for i in range(3)]) / np.maximum(den, 1e-3)[..., None]
    w = np.where(den > 0.06, inside, 1.0)[..., None]
    return np.clip(a * w + out * (1 - w), 0, 1), alpha, depth


def sheets(tex, order):
    """Four sheets side by side, each lying on the edge of the one to its right. Returns the canvas,
    which sheet every pixel belongs to, and the shadow colour for every pixel."""
    yy, xx = np.mgrid[:C.CH, :C.CW]
    x, y = xx / S, yy / S
    idx = np.zeros((C.CH, C.CW), np.int32)
    lip = np.ones((C.CH, C.CW), np.float32)
    for sx, lean in SEAMS:
        d = x - (sx + math.tan(math.radians(lean)) * (y - H / 2))
        idx += d > 0
        lip *= 1 - 0.42 * np.exp(-np.clip(d, 0, None) / 2.6) * (d > 0)      # the upper sheet's edge shades the lower
    canvas = np.empty((C.CH, C.CW, 3), np.float32)
    shade = np.empty((C.CH, C.CW, 3), np.float32)
    for i, name in enumerate(order):
        g = np.roll(tex, (i * 397 * S % C.CH, i * 211 * S % C.CW), (0, 1))  # every sheet has its own grain
        g = g if name == "plum" else np.clip(g, 0.7, 1.3) ** 0.5
        m = idx == i
        canvas[m] = (PAPER[name]["rgb"] * g[..., None])[m]
        shade[m] = PAPER[name]["shade"]
    canvas *= lip[..., None]
    return canvas, idx, shade


def lay(canvas, rgb, alpha, depth, shade):
    """Scale the cut-out so its pinch lands on SCENE["at"]; shadow first, then the things."""
    k = SCENE["scale"] * S
    thing = C.transform(np.dstack([rgb, alpha]), scale=k)
    sh = C.transform(np.dstack([np.zeros_like(rgb), depth]), scale=k)[..., 3]
    x0 = int(round(SCENE["at"][0] * S - SCENE["pinch"][0] * k))
    y0 = int(round(SCENE["at"][1] * S - SCENE["pinch"][1] * k))
    win = C.clip(x0, y0, thing.shape[1], thing.shape[0])
    if win:
        c, p = win
        canvas[c] *= 1 - sh[p][..., None] * (1 - shade[c])
        al = thing[p][..., 3:4]
        canvas[c] = canvas[c] * (1 - al) + thing[p][..., :3] * al


def mock(tex, order):
    canvas, _, shade = sheets(tex, ORDERS[order])
    lay(canvas, *cut(SCENE["photo"]), shade)
    yy, xx = np.mgrid[:C.CH, :C.CW]                                          # one light, upper left, a gentle fall-off
    canvas *= (0.84 + 0.20 * np.exp(-((xx / S - 330) ** 2 + (yy / S - 360) ** 2) / (2 * 720.0 ** 2)))[..., None]
    im = Image.fromarray(np.clip(canvas * 255 + 0.5, 0, 255).astype(np.uint8), "RGB").resize((W, H), Image.LANCZOS)
    im.save(os.path.join(REFS, f"s04_mock_{order}.png"))
    return im


# ---------------------------------------------------------------- step 2: the slide, on the photograph
# "lit" and "dark" are how far the plum sheet rises above and sinks below
# Plum Noir; "reach" is how wide the pool is (units). More contrast = more depth, less of the brand colour.
LIGHT = {"sun": (330.0, 360.0), "dim": 0.86,               # light sheets: 1.04 under the light, `dim` far from it
         "pool": (640.0, 740.0), "reach": 430.0,           # plum sheet: a pool of light where the hand lands,
         "lit": 1.40, "dark": 0.78}                        # `lit` x Plum Noir at its centre, `dark` far from it
BANDS = ((30, 150), (1215, 1335))                          # rows (units) with nothing on the sheets: seams are read here


def fit(path):
    """The photograph, covering the slide."""
    im = Image.open(path).convert("RGB")
    k = max(C.CW / im.width, C.CH / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    l, t = (im.width - C.CW) // 2, (im.height - C.CH) // 2
    return C.f32(im.crop((l, t, l + C.CW, t + C.CH))).copy()


def read_sheets(a, order):
    """Where the sheets meet in the photo, which sheet every pixel is on, and each sheet's colour as shot."""
    nominal = np.array([PAPER[n]["rgb"] for n in order])
    ends = []
    for y0, y1 in BANDS:
        col = np.median(a[int(y0 * S):int(y1 * S)], axis=0)                           # one colour per column
        cls = np.argmin(((col[:, None, :] - nominal[None]) ** 2).sum(2), axis=1)
        ends.append([float((cls < i).sum()) for i in range(1, len(order))])           # px
    yt, yb = (sum(b) / 2 * S for b in BANDS)
    yy, xx = np.mgrid[:C.CH, :C.CW]
    idx = np.zeros((C.CH, C.CW), np.int32)
    near = np.zeros((C.CH, C.CW), bool)
    for xt, xb in zip(*ends):
        d = xx - (xt + (xb - xt) * (yy - yt) / (yb - yt))
        idx += d > 0
        near |= np.abs(d) < 9 * S
    top = a[int(BANDS[0][0] * S):int(BANDS[0][1] * S)]
    shot = [np.median(top[:, int(l + 8 * S):int(r - 8 * S)].reshape(-1, 3), axis=0)
            for l, r in zip([0] + ends[0], ends[0] + [C.CW])]
    print("seams (units) top", [round(v / S) for v in ends[0]], "bottom", [round(v / S) for v in ends[1]])
    return idx, near, shot


def fill(v, default):
    """A profile with gaps (NaN) closed by its neighbours."""
    ok = np.isfinite(v)
    if not ok.any():
        return np.full(v.shape, default, np.float32)
    return np.interp(np.arange(v.size), np.nonzero(ok)[0], v[ok]).astype(np.float32)


def field(lum, plain, ml):
    """How bright one sheet's plain paper is at every pixel. The reference handed to Nano Banana had
    tone steps along rows and columns and the photo kept them, so rows are levelled first, then
    columns, then whatever smooth unevenness is left."""
    ys, xs = np.nonzero(plain > 0)
    x0, x1 = xs.min(), xs.max() + 1
    L = np.where(plain[:, x0:x1] > 0, lum[:, x0:x1], np.nan)
    with np.errstate(all="ignore"):
        rows = fill(np.nanmedian(L, axis=1), ml)
        cols = fill(np.nanmedian(L / rows[:, None], axis=0), 1.0)
    base = np.full(lum.shape, ml, np.float32)
    base[:, x0:x1] = rows[:, None] * cols[None, :]
    den = C.lowpass(plain, 28)
    rest = np.where(den > 0.08, C.lowpass(lum / base * plain, 28) / np.maximum(den, 1e-3), 1.0)
    return base * rest


def rebrand(a, tex, order, idx, shot):
    """Every sheet to its exact brand colour and evenly lit, keeping the shadows, the hand and the string.
    Returns the mask of everything that is not plain paper, and of what is held above the plum sheet."""
    soft = np.dstack([C.blur8(a[..., i], 1.5 * S) for i in range(3)])
    lum, slum = a @ C.LUMA, soft @ C.LUMA
    grain = tex / np.maximum(C.lowpass(tex, 30 * S), 1e-3)                            # the set's paper tooth, no creases
    busy = np.zeros((C.CH, C.CW), np.float32)
    held = np.zeros((C.CH, C.CW), np.float32)
    for i, name in enumerate(order):
        inside = idx == i
        m = shot[i]
        ml = float(m @ C.LUMA)
        dev = np.abs(soft - m).max(2) / max(ml, 0.10)
        plain = (inside & (dev < 0.16)).astype(np.float32)
        gain = (PAPER[name]["rgb"] / m)[None, None, :] * (ml / np.maximum(field(lum, plain, ml), 1e-3))[..., None]
        w = inside.astype(np.float32)
        if name == "plum":            # the hand and the lifted string are on this sheet: redder or far brighter than it
            mx = np.maximum(soft.max(2), 1e-3)
            obj = np.maximum(C.smooth((soft[..., 0] - soft[..., 2]) / mx, 0.36, 0.46) * (slum > 0.07),
                             C.smooth(slum / ml, 1.5, 1.9))
            obj = Image.fromarray((obj * inside * 255).astype(np.uint8), "L")
            obj = obj.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.MinFilter(13))   # close the highlights
            held = C.blur8(np.asarray(obj, np.float32) / 255, 0.8 * S)
            w = w * (1 - held)
        g = np.roll(grain, (i * 397 * S % C.CH, i * 211 * S % C.CW), (0, 1))
        g = (g if name == "plum" else np.clip(g, 0.7, 1.3) ** 0.5) * plain + (1 - plain)
        a[:] = a * (1 - w[..., None]) + a * np.clip(gain, 0.7, 1.35) * g[..., None] * w[..., None]
        busy = np.maximum(busy, inside * (1 - plain))
    return busy, held


def light(a, plum, skin):
    yy, xx = np.mgrid[:C.CH, :C.CW]
    x, y = xx / S, yy / S
    sun = LIGHT["dim"] + (1.04 - LIGHT["dim"]) * np.exp(-((x - LIGHT["sun"][0]) ** 2 + (y - LIGHT["sun"][1]) ** 2) / (2 * 720.0 ** 2))
    pool = LIGHT["dark"] + (LIGHT["lit"] - LIGHT["dark"]) * np.exp(
        -((x - LIGHT["pool"][0]) ** 2 + (y - LIGHT["pool"][1]) ** 2) / (2 * LIGHT["reach"] ** 2))
    pool = pool * (1 - skin) + 1.0 * skin                                             # the hand keeps the photo's own light
    a *= np.where(plum, pool, sun)[..., None]


def dot_field(a, busy, near, plum):
    """The brand's dot grid: wasabi on the plum sheet, quiet plum ink on the light ones; none on the
    hand, the string, their shadows or the seams."""
    keep_out = (C.blur8(busy, 17.0 * S) > 0.02) | near              # about 30 units clear, as on slide 01
    r = C.GRID_DOT * S
    n = int(r) * 2 + 6
    g = np.arange(n) - n / 2 + 0.5
    for row in range(ROWS):
        for col in range(COLS):
            cx, cy = C.cell_xy(col, row)
            iy, ix = min(int(cy), C.CH - 1), min(int(cx), C.CW - 1)
            if keep_out[iy, ix]:
                continue
            on_plum = plum[iy, ix]
            d = np.hypot(*np.meshgrid(g - (cx - round(cx)), g - (cy - round(cy))))
            al = np.clip(r + 0.5 - d, 0, 1) * (C.GRID_DOT_ALPHA if on_plum else 0.22)
            win = C.window(cx, cy, n, n)
            if win:
                c, p = win
                al = al[p][..., None]
                a[c] = a[c] * (1 - al) + (C.WASABIf if on_plum else C.PLUMf) * al


def slide(photo, order):
    rng = random.Random(9)
    tex = C.ground()[1]
    a = fit(C.raw(photo))
    names = ORDERS[order]
    idx, near, shot = read_sheets(a, names)
    plum = idx == names.index("plum")
    busy, skin = rebrand(a, tex, names, idx, shot)
    dot_field(a, busy, near, plum)
    light(a, plum, skin)

    m = C.f32(Image.open(os.path.join(ROOT, "build", "type_s04.png")))
    info = json.loads((lambda t: t[t.index("{"):t.rindex("}") + 1])(
        open(os.path.join(ROOT, "build", "type_s04.txt"), encoding="utf-8").read()))
    on_plum = plum[..., None].astype(np.float32)
    two_tone = C.CLOUDf * on_plum + C.PLUMf * (1 - on_plum)          # ink changes where the paper does
    for ch, ink in ((2, two_tone), (0, two_tone), (1, two_tone)):    # the big word, the sentence, the logo
        al = m[..., ch:ch + 1]
        a[:] = a * (1 - al) + ink * al

    sheet = C.wasabi_sheet()
    s = S04["slot"]
    left, base = info["slots"][0]
    P.word(a, sheet, s["text"], left, base + s["rows"] * s["pitch"], s["pitch"], rng)
    ic = S04["icon"]
    P.word(a, sheet, P.SWIPE, ic["right"] - len(C.GLYPHS[P.SWIPE][0]) * ic["pitch"], ic["baseline"], ic["pitch"], rng)

    im = Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8), "RGB")
    im.save(os.path.join(C.OUT, "slide-04@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(C.OUT, "slide-04.png"))
    P.guides(small).save(os.path.join(C.OUT, "slide-04-guides.png"))
    print("wrote", os.path.join(C.OUT, "slide-04.png"))


if __name__ == "__main__":
    args = sys.argv[1:] or ["mock"]
    if args[0] == "slide":
        slide(args[1] if len(args) > 1 else "strips_b2", args[2] if len(args) > 2 else "B")
        sys.exit()
    tex = C.ground()[1]
    if args[0] == "mock":
        row = Image.new("RGB", (len(ORDERS) * 540 + (len(ORDERS) - 1) * 12, 675), (23, 13, 18))
        for i, order in enumerate(args[1:] or ORDERS):
            row.paste(mock(tex, order).resize((540, 675), Image.LANCZOS), (i * 552, 0))
        row.save(r"<scratch>")
        print("wrote the mocks to", REFS)

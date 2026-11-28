"""Slide 02: two fields. Pale blue paper is the sky, torn over the burgundy sheet, the ground.

Everything is placed here: the sky sheet and its torn edge are drawn, the eight kites (cut out
of the sky photos by cut_kites.py, one of each design) are scattered by hand at different
heights with shadows to match, and one light source falls off across both sheets for depth.
Run:  python build/cut_kites.py once; python build/layout.py; render build/type_s02.html to .png
      at 2x and save the page title to .txt; then  python build/compose_sky.py  ->  out/slide-02.png
"""
import json, math, os, random, sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C
import compose_photo as P

COOLf = np.array((215, 239, 255), np.float32) / 255      # --sky  Cool Blue  #D7EFFF
HORIZON = 742.0            # where the sky sheet is torn off: 92 above the headline's cap-top
SUN = (400.0, 300.0)       # the light's centre on the slide; it falls off from here
SHADE = np.array((0.50, 0.53, 0.60), np.float32)         # a kite's shadow on the blue sheet: darker, a little greyer

# The eight kites: design, centre x, y (units), size (1 = 165 units across), turn (deg), height
# above the paper (units; it sets how far the shadow falls and how soft it is).
# Approved by the user on 24 Nov. They should look lost: no two pointing the same way, no row, no flock.
KITES = [
    ("wasabi",  455, 300, 1.05,  -22, 46),
    ("band",    868, 196, 0.90,   38, 36),
    ("border",  705, 520, 0.80,  152, 26),
    ("panels",  246, 566, 0.95,  -78, 40),
    ("stripes", 1004, 600, 0.85,  84, 30),
    ("dots",    596,  92, 0.72, -132, 20),
    ("diamond", 104, 338, 0.80,  112, 28),
    ("split",   452, 618, 0.76, -164, 22),
]
# Each kite's line, held by nobody: where it drifts to from the kite's centre (dx, dy in units)
# and how far it bows sideways on the way. No two lines agree on a direction either.
LINES = {
    "wasabi": (-150, 170, 60), "band": (120, 150, -50), "border": (170, -60, 44), "panels": (-120, -150, -56),
    "stripes": (-130, 60, 40), "dots": (-170, 90, -48), "diamond": (110, 150, 52), "split": (190, 40, -42),
}


def torn_edge(rng, horizon=HORIZON):
    """Height of the tear for every pixel column, and how wide the white fibre is below it (px)."""
    x = np.arange(C.CW) / S
    y = horizon + 5 * (x / W - 0.5)                                    # a slight lean
    for amp, wave in ((5.0, 310), (2.6, 96), (1.3, 31), (0.7, 11)):
        y += amp * np.sin(2 * math.pi * (x / wave + rng.random()))
    grit = np.random.default_rng(rng.randrange(1 << 30))
    y += np.convolve(grit.normal(0, 0.9, C.CW), np.ones(5) / 5, "same")
    fibre = 3.0 + 2.2 * np.abs(np.convolve(grit.normal(0, 1, C.CW), np.ones(9) / 9, "same")) * 3 + grit.random(C.CW) * 1.6
    return y * S, fibre * S


def sky_sheet(canvas, tex, rng, horizon=HORIZON):
    """Lay the pale blue sheet over the top of the plum one, torn along its lower edge."""
    edge, fibre = torn_edge(rng, horizon)
    yy = np.arange(C.CH)[:, None]
    blue = np.clip(edge[None, :] - yy + 0.5, 0, 1)                     # 1 above the tear
    white = np.clip(edge[None, :] + fibre[None, :] - yy + 0.5, 0, 1)   # blue plus its white torn core
    # the sheet's shadow on the plum, thrown down and to the right
    sh = C.blur8(np.roll(white, (int(11 * S), int(6 * S)), (0, 1)), 6.5 * S)
    canvas *= (1 - 0.78 * np.clip(sh - white, 0, 1))[..., None]
    core = C.CLOUDf * (0.86 + 0.14 * np.random.default_rng(3).random((C.CH, C.CW, 1), np.float32))
    canvas[:] = canvas * (1 - white[..., None]) + core * white[..., None]
    paper = COOLf * (np.clip(tex, 0.7, 1.3) ** 0.5)[..., None]         # the same paper grain, in blue
    canvas[:] = canvas * (1 - blue[..., None]) + paper * blue[..., None]
    return blue, white


def dot_field(canvas, tex, blue, white):
    """The brand dot field on both sheets: wasabi on the ground, quiet plum ink on the sky."""
    r = C.GRID_DOT * S
    n = int(r) * 2 + 6
    g = np.arange(n) - n / 2 + 0.5
    for row in range(ROWS):
        for col in range(COLS):
            cx, cy = C.cell_xy(col, row)
            iy, ix = min(int(cy), C.CH - 1), min(int(cx), C.CW - 1)
            on_sky = blue[iy, ix] > 0.99
            if not on_sky and white[min(iy + int(14 * S), C.CH - 1), ix] > 0.01:      # too near the tear
                continue
            d = np.hypot(*np.meshgrid(g - (cx - round(cx)), g - (cy - round(cy))))
            a = np.clip(r + 0.5 - d, 0, 1) * (0.20 if on_sky else C.GRID_DOT_ALPHA)
            ink = C.PLUMf if on_sky else C.WASABIf * (0.9 + 0.1 * float(tex[iy, ix]))
            win = C.window(cx, cy, n, n)
            if win:
                c, p = win
                a = a[p][..., None]
                canvas[c] = canvas[c] * (1 - a) + ink * a


def fly(canvas, blue):
    """Lay the kites on the sky: every shadow first, then every kite, so no shadow covers a kite."""
    placed = []
    for name, x, y, size, turn, lift in KITES:
        im = np.asarray(Image.open(os.path.join(ROOT, "build", "kites", "k_" + name + ".png")), np.float32) / 255
        body = max(im.shape[0], im.shape[1]) / 1.55                    # px across the diamond in the photo
        placed.append((C.transform(im, scale=165 * size * S / body, turn=turn), x, y, lift))
    for (name, x, y, *_), (_, _, _, lift) in zip(KITES, placed):       # the loose lines, under the kites
        dx, dy, bow = LINES[name]
        n = math.hypot(dx, dy)
        mid = (x + dx / 2 - dy / n * bow, y + dy / 2 + dx / n * bow)
        end = (x + dx, y + dy)
        tail = (end[0] + dy / n * bow * 0.5, end[1] - dx / n * bow * 0.5)   # the free end curls back
        C.thread(canvas, C.bezier((x, y), mid, end, tail, 60), 2.4, lift * 0.25)
    for k, x, y, lift in placed:
        pad = int(lift * 0.5 * S) + 4
        sh = C.blur8(np.pad(k[..., 3], pad), (1.2 + lift * 0.11) * S) * 0.92
        win = C.window((x + lift * 0.62) * S, (y + lift * 0.95) * S, sh.shape[1], sh.shape[0])
        if win:
            c, p = win
            canvas[c] *= 1 - (sh[p] * blue[c])[..., None] * (1 - SHADE)        # shadows fall on the sky sheet only
    for k, x, y, lift in placed:
        C.paste(canvas, k, x * S, y * S)


def light(canvas, blue):
    """One light, high over the sky's upper left: both sheets fall off from it, the ground more."""
    yy, xx = np.mgrid[:C.CH, :C.CW]
    r2 = ((xx / S - SUN[0]) ** 2 + (yy / S - SUN[1]) ** 2)
    pool = np.exp(-r2 / (2 * 640.0 ** 2))
    sky = 0.66 + 0.40 * pool                                           # 1.06 under the light, 0.66 far from it
    ground = 0.46 + 0.66 * np.exp(-r2 / (2 * 760.0 ** 2))              # the lower sheet sinks into the dark
    canvas *= np.clip(sky * blue + ground * (1 - blue), 0, 1.08)[..., None]


def main():
    rng = random.Random(9)
    canvas, tex = C.ground()
    blue, white = sky_sheet(canvas, tex, rng)
    dot_field(canvas, tex, blue, white)
    fly(canvas, blue)
    light(canvas, blue)
    np.maximum(canvas, P.INKf * 0.9, out=canvas)                       # the dark stays Ink, never dead black

    # type on top of the light, as on the cover: headline and caption in cloud, the logo in plum on the sky
    m = C.f32(Image.open(os.path.join(ROOT, "build", "type_s02.png")))
    grain = (0.93 + 0.07 * np.clip(tex, 0.6, 1.4))[..., None]
    for ch, col in ((0, C.CLOUDf), (1, C.PLUMf)):
        a = m[..., ch:ch + 1]
        canvas[:] = canvas * (1 - a) + col * grain * a
    sheet = C.wasabi_sheet()
    s = S02["slot"]
    title = open(os.path.join(ROOT, "build", "type_s02.txt"), encoding="utf-8").read()
    left, base = json.loads(title[title.index("{"):title.rindex("}") + 1])["slots"][0]
    P.word(canvas, sheet, s["text"], left, base + s["rows"] * s["pitch"], s["pitch"], rng)
    ic = S02["icon"]
    P.word(canvas, sheet, P.SWIPE, ic["right"] - len(C.GLYPHS[P.SWIPE][0]) * ic["pitch"], ic["baseline"], ic["pitch"], rng)

    im = Image.fromarray(np.clip(canvas * 255 + 0.5, 0, 255).astype(np.uint8), "RGB")
    im.save(os.path.join(C.OUT, "slide-02@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(C.OUT, "slide-02.png"))
    P.guides(small).save(os.path.join(C.OUT, "slide-02-guides.png"))
    print("wrote", os.path.join(C.OUT, "slide-02.png"))


if __name__ == "__main__":
    main()

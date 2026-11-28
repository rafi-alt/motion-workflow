"""Slide 07, the reveal (fourth version): "Look at the string / Your kite is fine / We build the system
behind your content / We hold the string", and the name.

The kite is the hero, at about slide 06's size and in its posture ("the actual kite should be looking
bigger than the logo"). The name is the small thing that holds its line, where slide 06 had the hand:
a card cut from wasabi paper, the line dropping between the K's shoulder and the P of PROJECT into the
K's crotch (the tie the user liked). Sheets of the brand's colours, as on slide 04 ("use different type
of colors you did previously to make it pop"):
    plum     the ground. Kite, string and the name stay on it: a white string only reads on dark paper.
    CARD     a sheet torn into the top left corner: the headline and its line.
    FOOT     the sheet under the ground, bared where the ground sheet is torn off along the bottom:
             the last line, margin to margin.
Nothing is photographed new: the sheets are the set's own paper in other inks, the kite is cut from
slide 06's photograph (build/cut_hero_kite.py). build/layout.py, slide 07, has the geometry and the type.

Run:  python build/cut_hero_kite.py                       (once)
      bash build/render_type.sh type_s07                  (the type mask, at 2x)
      python build/compose_end.py [card colour] [foot colour] [pixel colour]     ->  out/slide-07.png

Earlier versions: build/compose_end_v1.py (hands on a reel), build/_s07_v2 (all plum), build/_s07_v3
(colour sheets, the name at full width and the kite small).
"""
import json, math, os, random, sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C
import compose_photo as P

# letters the last pixel word needs ("string"), on the same 5-wide dot matrix as the rest
C.GLYPHS.update({
    "t": [".#...", ".#...", "####.", ".#...", ".#...", ".#..#", "..##."],
    "r": [".....", ".....", "#.##.", "##..#", "#....", "#....", "#...."],
})


def f(rgb):
    return np.array(rgb, np.float32) / 255


# every paper: its colour, and the multiplier a full shadow puts on it
PAPER = {
    "cool": {"rgb": f((215, 239, 255)), "shade": f((128, 135, 153))},          # Cool Blue  #D7EFFF
    "persimmon": {"rgb": f((255, 92, 52)), "shade": f((92, 77, 97))},          # Persimmon  #FF5C34
    "jade": {"rgb": f((174, 184, 160)), "shade": f((92, 92, 107))},            # Jade       #AEB8A0
    "cloud": {"rgb": C.CLOUDf, "shade": f((128, 125, 145))},                   # Cloud      #F8F9F3
    "wasabi": {"rgb": C.WASABIf, "shade": f((110, 110, 120))},                 # Wasabi     #E9F056
    "plum": {"rgb": C.PLUMf, "shade": f((77, 77, 87))},                        # Plum Noir  #351E28
}
CARD, FOOT = "cool", "persimmon"       # the copy's sheet and the last line's sheet
PIXELS = "cloud"                       # the paper the word "string" is cut from: the string's own white

# TODO(human): the light of the reveal. One pool on the ground; it sinks toward Ink away from it. "at" is
# its centre, "reach" how wide it is (units); "lit" and "dark" are multiples of Plum Noir at the centre
# and far away. Tighter and darker is more theatre; wider and flatter is calmer.
POOL = {"at": (600.0, 700.0), "reach": 640.0, "lit": 1.32, "dark": 0.46}
SUN = (0.22, 0.975)        # which way shadows fall on the page: down and a little right, as on slide 06
HEIGHT = 200.0             # how far from the kite its shadow lands (units): the kite is high over the page
STRING = (3.4, 3.0)        # the line's width at the K and at the kite (units)


def on_canvas(patch, left, top):
    """A patch whose top-left is at (left, top) px, as a full-canvas layer."""
    full = np.zeros((C.CH, C.CW) + patch.shape[2:], np.float32)
    win = C.clip(left, top, patch.shape[1], patch.shape[0])
    if win:
        c, p = win
        full[c] = patch[p]
    return full


def moved(mask, off):
    """A full-canvas mask pushed `off` units along SUN: where its shadow lands."""
    return np.roll(mask, (round(off * SUN[1] * S), round(off * SUN[0] * S)), (0, 1))


def shade(canvas, alpha, off, sigma, strength):
    """Multiply the soft shadow of a full-canvas mask into the canvas, `off` units along SUN."""
    canvas *= 1 - 0.8 * (C.blur8(moved(alpha, off), sigma * S) * strength)[..., None]


def paper(colour):
    """The set's paper (the wasabi sheet's own grain) in another colour: stock for paper pixels."""
    a = C.f32(Image.open(C.raw("wasabi_sheet")))
    lum = a @ C.LUMA
    return np.clip(colour * ((lum / np.maximum(C.lowpass(lum, 200), 1e-3))[..., None] ** 1.15), 0, 1).astype(np.float32)


def word(canvas, sheet, text, x, baseline, pitch, rng):
    """A word in paper pixels (as compose.bits), its small shadows falling along SUN like everything else here."""
    p = pitch * S
    col = 0
    for chm in text:
        g = C.GLYPHS[chm]
        for r, row in enumerate(g):
            for c, on in enumerate(row):
                if on != "#":
                    continue
                cx = x * S + (col + c + 0.5) * p + rng.uniform(-0.35, 0.35)
                cy = baseline * S - (6.5 - r) * p + rng.uniform(-0.35, 0.35)
                a, (px, py) = C.quad(cx, cy, p * 0.9, rng.uniform(-4, 4), 0.4, rng)
                C.cast(canvas, a, px, py, 1.6 * SUN[0] * S, 1.6 * SUN[1] * S, 0.8 * S, 0.55)
                sy, sx = rng.randrange(sheet.shape[0] - a.shape[0]), rng.randrange(sheet.shape[1] - a.shape[1])
                tone = sheet[sy:sy + a.shape[0], sx:sx + a.shape[1]] * rng.uniform(0.95, 1.02)
                C.paste(canvas, np.dstack([np.clip(tone, 0, 1), a]), px, py)
        col += len(g[0]) + 1


def tear(rng, at, n, rough=1.0):
    """A torn edge, n px long: for every px along it, where the tear lies across it (px) and how wide the
    bared fibre is (px). `at` is its mean position in units."""
    x = np.arange(n) / S
    y = np.full(n, at, np.float64)
    for amp, wave in ((5.0, 310), (2.6, 96), (1.3, 31), (0.7, 11)):
        y += rough * amp * np.sin(2 * math.pi * (x / wave + rng.random()))
    grit = np.random.default_rng(rng.randrange(1 << 30))
    y += np.convolve(grit.normal(0, 0.9, n), np.ones(5) / 5, "same")
    fibre = 3.0 + 2.2 * np.abs(np.convolve(grit.normal(0, 1, n), np.ones(9) / 9, "same")) * 3 + grit.random(n) * 1.6
    return (y * S).astype(np.float32), (fibre * S).astype(np.float32)


def sheets(canvas, tex, light, rng):
    """Lay the two coloured sheets. The footer sheet lies UNDER the ground: the ground sheet is torn off
    along the bottom and shades it. The headline's sheet lies ON the ground, torn along its right and
    lower edges. Returns where each shows (card, foot) and a mask of every torn edge."""
    yy = np.arange(C.CH, dtype=np.float32)[:, None]
    xx = np.arange(C.CW, dtype=np.float32)[None, :]
    # every sheet has its own grain: the ground's, turned over (a rolled copy would show a seam where it wraps)
    grain = lambda k: (np.clip(tex[::-1, :] if k == 1 else tex[:, ::-1], 0.7, 1.3) ** 0.5)[..., None]

    # the footer sheet, bared below the ground sheet's torn edge
    edge, fibre = tear(rng, FOOT7, C.CW)
    ground = np.clip(edge[None, :] - yy + 0.5, 0, 1)                    # 1 on the ground sheet
    ground_core = np.clip(edge[None, :] + fibre[None, :] - yy + 0.5, 0, 1)
    under = PAPER[FOOT]["rgb"] * grain(1) * (0.90 + 0.12 * light)[..., None]
    canvas[:] = canvas * ground[..., None] + under * (1 - ground[..., None])
    sh = np.clip(C.blur8(moved(ground_core, 11.0), 5.5 * S) - ground_core, 0, 1)      # the ground sheet's shadow on it
    canvas *= 1 - (0.95 * sh)[..., None] * (1 - PAPER[FOOT]["shade"])
    core = (0.62 * C.PLUMf + 0.38 * C.CLOUDf) * (0.84 + 0.16 * np.random.default_rng(5).random((C.CH, C.CW, 1), np.float32))
    fringe = (ground_core - ground)[..., None]                           # dark paper tears paler
    canvas[:] = canvas * (1 - fringe) + core * fringe
    foot = 1 - ground_core

    # the headline's sheet, in the top left corner, lying on the ground
    low, low_f = tear(rng, CARD7["bottom"], C.CW)
    side, side_f = tear(rng, CARD7["right"], C.CH, 0.7)
    card = np.clip(low[None, :] - yy + 0.5, 0, 1) * np.clip(side[:, None] - xx + 0.5, 0, 1)
    card_core = np.clip(low[None, :] + low_f[None, :] - yy + 0.5, 0, 1) * np.clip((side + side_f)[:, None] - xx + 0.5, 0, 1)
    sh = np.clip(C.blur8(moved(card_core, 12.0), 6.5 * S) - card_core, 0, 1)
    canvas *= (1 - 0.78 * sh)[..., None]
    white = C.CLOUDf * (0.86 + 0.14 * np.random.default_rng(3).random((C.CH, C.CW, 1), np.float32))
    canvas[:] = canvas * (1 - card_core[..., None]) + white * card_core[..., None]
    top = PAPER[CARD]["rgb"] * grain(2) * (0.93 + 0.10 * light)[..., None]
    canvas[:] = canvas * (1 - card[..., None]) + top * card[..., None]

    edges = np.maximum(ground_core - ground, card_core - card)
    edges = np.maximum(edges, np.maximum(np.abs(np.gradient(card, axis=0)), np.abs(np.gradient(card, axis=1))) * 4)
    edges = np.maximum(edges, np.abs(np.gradient(ground, axis=0)) * 4)
    return card, foot, np.clip(edges, 0, 1)


def dot_field(canvas, tex, light, card, foot, busy):
    """The brand dot field on all three sheets: wasabi on the ground, quiet plum ink on the coloured ones."""
    keep_out = C.blur8(busy, P.DOT_CLEARANCE * 0.5 * S) > 0.035
    r = C.GRID_DOT * S
    n = int(r) * 2 + 6
    g = np.arange(n) - n / 2 + 0.5
    for row in range(ROWS):
        for col in range(COLS):
            cx, cy = C.cell_xy(col, row)
            iy, ix = min(int(cy), C.CH - 1), min(int(cx), C.CW - 1)
            if keep_out[iy, ix]:
                continue
            if card[iy, ix] > 0.99 or foot[iy, ix] > 0.99:
                ink, strength = C.PLUMf, (0.20 if card[iy, ix] > 0.99 else 0.26)
            else:
                ink = C.WASABIf * (0.9 + 0.1 * float(tex[iy, ix]))
                strength = C.GRID_DOT_ALPHA * (0.3 + 0.7 * float(light[iy, ix]))
            d = np.hypot(*np.meshgrid(g - (cx - round(cx)), g - (cy - round(cy))))
            a = np.clip(r + 0.5 - d, 0, 1) * strength
            win = C.window(cx, cy, n, n)
            if win:
                c, p = win
                a = a[p][..., None]
                canvas[c] = canvas[c] * (1 - a) + ink * a


def kite():
    """Slide 06's kite, cut out: its lit tissue on brand Wasabi, scaled and turned, then placed so that
    the crossing of its sticks lands on JOINT7. Returns its colour layer and its alpha."""
    path = os.path.join(ROOT, "build", "kites", "hero_kite.png")
    a = np.asarray(Image.open(path), np.float32) / 255
    info = json.load(open(path.replace(".png", ".json")))
    rgb, al = a[..., :3].copy(), a[..., 3]
    yg = (np.minimum(rgb[..., 0], rgb[..., 1]) - rgb[..., 2]) / np.maximum(rgb.max(2), 1e-3)
    tissue = (al > 0.9) & (yg > 0.35) & (rgb @ C.LUMA > 0.45)
    rgb = np.clip(rgb * np.clip(0.97 * C.WASABIf / np.percentile(rgb[tissue][::7], 80, axis=0), 0.9, 1.35), 0, 1)
    rgb[..., 2] -= 0.7 * np.maximum(rgb[..., 2] - 0.6 * rgb[..., 1], 0)        # highlights stay yellow-green
    k = KITE7["scale"] * S
    cut = C.transform(np.dstack([rgb, al]), scale=k, turn=KITE7["turn"])
    w0, h0 = round(a.shape[1] * k), round(a.shape[0] * k)                      # its size before the turn
    t = math.radians(KITE7["turn"])                                            # PIL turns counter-clockwise
    dx, dy = info["joint"][0] * k - w0 / 2, info["joint"][1] * k - h0 / 2
    jx = cut.shape[1] / 2 + dx * math.cos(t) + dy * math.sin(t)
    jy = cut.shape[0] / 2 - dx * math.sin(t) + dy * math.cos(t)
    layer = on_canvas(cut, round(JOINT7[0] * S - jx), round(JOINT7[1] * S - jy))
    return layer[..., :3], layer[..., 3]


def line(p0, p1, w0, w1, ss=4):
    """Anti-aliased mask of a straight line from p0 to p1 (units) whose width runs from w0 to w1."""
    (x0, y0), (x1, y1) = (p0[0] * S, p0[1] * S), (p1[0] * S, p1[1] * S)
    d = math.hypot(x1 - x0, y1 - y0)
    nx, ny = -(y1 - y0) / d, (x1 - x0) / d
    a, b = w0 * S / 2, w1 * S / 2
    pts = [(x0 + nx * a, y0 + ny * a), (x1 + nx * b, y1 + ny * b), (x1 - nx * b, y1 - ny * b), (x0 - nx * a, y0 - ny * a)]
    left, top = int(min(p[0] for p in pts)) - 4, int(min(p[1] for p in pts)) - 4
    w, h = int(max(p[0] for p in pts)) + 5 - left, int(max(p[1] for p in pts)) + 5 - top
    im = Image.new("L", (w * ss, h * ss), 0)
    ImageDraw.Draw(im).polygon([((x - left) * ss, (y - top) * ss) for x, y in pts], fill=255)
    return on_canvas(np.asarray(im.resize((w, h), Image.BOX), np.float32) / 255, left, top)


def along(p0, p1):
    """0 at p0, 1 at p1, for every pixel: how far along the line from p0 to p1 it lies."""
    yy, xx = np.mgrid[:C.CH, :C.CW].astype(np.float32)
    dx, dy = (p1[0] - p0[0]) * S, (p1[1] - p0[1]) * S
    return np.clip(((xx - p0[0] * S) * dx + (yy - p0[1] * S) * dy) / (dx * dx + dy * dy), 0, 1)


def slide():
    rng = random.Random(9)
    canvas, tex = C.ground()
    yy, xx = np.mgrid[:C.CH, :C.CW]
    light = np.exp(-((xx / S - POOL["at"][0]) ** 2 + (yy / S - POOL["at"][1]) ** 2) / (2 * POOL["reach"] ** 2)).astype(np.float32)
    canvas *= (POOL["dark"] + (POOL["lit"] - POOL["dark"]) * light)[..., None]
    np.maximum(canvas, P.INKf * 0.9, out=canvas)
    card, foot, edges = sheets(canvas, tex, light, rng)

    mask = C.f32(Image.open(os.path.join(ROOT, "build", "type_s07.png")))
    if mask.shape[:2] != (C.CH, C.CW):
        raise ValueError(f"type mask is {mask.shape[1]}x{mask.shape[0]}, expected {C.CW}x{C.CH}")
    name = mask[..., 1]                                        # the logo, as cut by Chromium from its own SVG
    kite_rgb, kite_al = kite()
    # the line: from where the kite's sticks cross, straight into the K's crotch (and a little under the card)
    under = (NOTCH7[0] - 8 * LEAN7, NOTCH7[1] + 8)
    cord = line(under, JOINT7, *STRING)
    dot_field(canvas, tex, light, card, foot, np.maximum(np.maximum(name, kite_al), np.maximum(cord, edges)))

    # shadows, far ones first. The kite is over the page: its shadow lands HEIGHT away, tail and all, as on
    # slide 06. It takes the colour of whatever paper it falls on.
    sh = (C.blur8(moved(kite_al, HEIGHT), 7.0 * S) * 0.62)[..., None]
    tint = np.where(card[..., None] > 0.5, PAPER[CARD]["shade"], np.where(foot[..., None] > 0.5, PAPER[FOOT]["shade"], 0.2))
    canvas *= 1 - sh * (1 - tint)
    # The line's shadow starts under the line at the K and leaves it as the line climbs; it fades out
    # inside the K's crotch.
    landing = (JOINT7[0] + HEIGHT * SUN[0], JOINT7[1] + HEIGHT * SUN[1])
    t = along(NOTCH7, landing)
    cast = line(NOTCH7, landing, STRING[0], STRING[0])
    u = np.clip(t / 0.12, 0, 1)
    cast = ((1 - u) * C.blur8(cast, 0.9 * S) + u * C.blur8(cast, 3.0 * S)) * np.clip(1 - t / 0.14, 0, 1)
    canvas *= 1 - 0.8 * (0.6 * cast)[..., None]

    # the kite, lit by the same pool
    lit = np.clip(0.82 + 0.20 * light, 0, 1.0)[..., None]
    canvas[:] = canvas * (1 - kite_al[..., None]) + np.clip(kite_rgb * lit, 0, 1) * kite_al[..., None]
    # the line over the kite's tissue throws a thin shadow on it
    on_kite = np.roll(cord, (round(2.2 * SUN[1] * S), round(2.2 * SUN[0] * S)), (0, 1)) * kite_al
    canvas *= 1 - 0.30 * C.blur8(on_kite, 0.7 * S)[..., None]
    ply = 0.92 + 0.08 * np.sin((xx + yy) * (2 * math.pi / (2.3 * S)))          # cotton, lightly twisted
    canvas[:] = canvas * (1 - cord[..., None]) + C.CLOUDf * ply[..., None] * cord[..., None]

    # the name: a card of wasabi paper lying on the ground. Two shadows: the card's own thickness, and
    # the little light it keeps off the paper around it.
    shade(canvas, name, 8.0, 7.0, 0.34)
    shade(canvas, name, 3.0, 1.5, 0.64)
    sheet = C.wasabi_sheet()
    ys, xs = np.nonzero(name > 0.02)
    top, left = ys.min(), xs.min()
    h, w = ys.max() + 1 - top, xs.max() + 1 - left
    sy, sx = (sheet.shape[0] - h) // 2, (sheet.shape[1] - w) // 2
    tone = on_canvas(sheet[sy:sy + h, sx:sx + w], left, top)
    b = 2                                                      # the card's edge: lit where it faces the light, dark on the far side
    side = -b if SUN[0] < 0 else b                             # which side the light is on
    hi = np.clip(name - np.roll(name, (b, side), (0, 1)), 0, 1)
    lo = np.clip(name - np.roll(name, (-b, -side), (0, 1)), 0, 1)
    tone = np.clip(tone * (0.955 + 0.045 * light + 0.05 * hi - 0.17 * lo)[..., None], 0, 1)
    canvas[:] = canvas * (1 - name[..., None]) + tone * name[..., None]

    # the words: plum ink on the coloured sheets, cloud ink on the ground; both take a little of the paper's grain
    ink = mask[..., 0:1]
    on_sheet = np.maximum(card, foot)[..., None]
    colour = (C.PLUMf * on_sheet + C.CLOUDf * (1 - on_sheet)) * (0.94 + 0.06 * np.clip(tex, 0.6, 1.4))[..., None]
    canvas[:] = canvas * (1 - ink) + colour * ink
    title = open(os.path.join(ROOT, "build", "type_s07.txt"), encoding="utf-8").read()
    info = json.loads(title[title.index("{"):title.rindex("}") + 1])
    s = S07["slot"]
    left, base = info["slots"][0]
    word(canvas, paper(PAPER[PIXELS]["rgb"]), s["text"], left, base + s["rows"] * s["pitch"], s["pitch"], rng)
    # no swipe mark: this is the last slide

    np.clip(canvas, 0, 1, out=canvas)
    im = Image.fromarray((canvas * 255 + 0.5).astype(np.uint8), "RGB")
    im.save(os.path.join(C.OUT, "slide-07@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(C.OUT, "slide-07.png"))
    P.guides(small).save(os.path.join(C.OUT, "slide-07-guides.png"))
    print("wrote", os.path.join(C.OUT, "slide-07.png"))


if __name__ == "__main__":
    args = sys.argv[1:]
    if len(args) > 0:
        CARD = args[0]
    if len(args) > 1:
        FOOT = args[1]
    if len(args) > 2:
        PIXELS = args[2]
    slide()

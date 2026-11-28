"""Compose slide 01 of the Project Kite carousel.

Paper comes from photographs (assets/raw, made with Nano Banana); everything that is
"bitmap" is placed here in 40-unit paper pixels: the pixel kite, its dots, the bitmap type.
Run:  python build/layout.py, render build/type_s01.html to build/type_s01.png at 2x,
      then python build/compose.py  ->  out/slide-01-v3.png (1080x1350), @2x and -guides
"""
import glob, math, os, random, sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403

CW, CH = W * S, H * S
RAW = os.path.join(ROOT, "assets", "raw")
OUT = os.path.join(ROOT, "out")
NAME = "slide-01-v3"
LUMA = np.array([0.299, 0.587, 0.114], np.float32)
PLUMf, WASABIf, CLOUDf, JADEf = (np.array(c, np.float32) / 255 for c in (PLUM, WASABI, CLOUD, JADE))
STICKf = JADEf * 0.93                         # the sticks: jade, a pale bamboo on plum and on wasabi

# The kite has crashed nose-down. One character per cell, nose first:
# # = paper square still on the frame, x = knocked loose, o = torn off (flung, or in the pile)
# It is 13 cells wide and 21 long (a golden box), widest 8 rows from the nose (8 : 13).
KITE_W, KITE_H, SPAR_ROW = 13, 21, 8
BREAK_ROW = 12                    # the spine snapped here: rows 12-20 are the tail half
# LEAN tilts the whole kite; FOLD is the angle of the snap.
LEAN, FOLD = 20.0, -40.0          # the nose half leans 20 deg right; the tail half has snapped back 40 deg
NOSE = (V2, H + 66.0)             # the nose is buried under the bottom edge, on the golden vertical
# Every "o" in the map moves one square out of the kite; the script keeps the total at the
# number of cells drawn.
KITE = [
    "......o......",
    ".....ooo.....",
    "....ooxoo....",
    "....o#x#o....",
    "...o##x##o...",
    "..####x####..",
    ".###########.",
    "#############",
    "############x",
    ".##########o.",
    ".#x######oo#.",
    "..##xo#xooo..",
    "..ox##o#xoo..",
    "...#####o#...",
    "...##x###o...",
    "....#####....",
    "....##o##....",
    ".....###.....",
    ".....#x#.....",
    "......#......",
    "......#......",
]
TAIL = "#xo"                      # the three bows on the tail string, nearest the kite first

# Squares thrown out by the impact: x, y (units), turn (deg), lift (units above the paper)
FLUNG = [
    (520, 1268, -28, 7), (396, 1196, 41, 10), (340, 1238, -12, 9), (430, 960, 63, 13),
    (236, 930, 22, 15), (372, 816, -33, 17), (150, 760, 18, 19), (900, 1290, 19, 7),
    (1010, 1262, -36, 9), (1046, 1060, 54, 13), (1020, 900, -21, 16), (1040, 720, 33, 18),
]

# 5-wide dot-matrix letters on a 9-row box (rows 0-6 above the baseline, 7-8 descender)
GLYPHS = {
    "n": [".....", ".....", "#.##.", "##..#", "#...#", "#...#", "#...#"],
    "i": [".#.", "...", "##.", ".#.", ".#.", ".#.", "###"],
    "e": [".....", ".....", ".###.", "#...#", "#####", "#....", ".###."],
    "s": [".....", ".....", ".####", "#....", ".###.", "....#", "####."],
    "c": [".....", ".....", ".###.", "#....", "#....", "#...#", ".###."],
    "o": [".....", ".....", ".###.", "#...#", "#...#", "#...#", ".###."],
    "d": ["....#", "....#", ".##.#", "#..##", "#...#", "#...#", ".####"],
    "a": [".....", ".....", ".###.", "....#", ".####", "#...#", ".####"],
    "g": [".....", ".....", ".####", "#...#", "#...#", "#...#", ".####", "....#", ".###."],
    ".": [".", ".", ".", ".", ".", ".", "#"],
    " ": ["...", "...", "...", "...", "...", "...", "..."],
}


# ---------------------------------------------------------------- helpers
def raw(name):
    hits = glob.glob(os.path.join(RAW, name + ".*"))
    if not hits:
        raise FileNotFoundError(f"assets/raw/{name}.* is missing: run build/gemini_gen.py {name}")
    return hits[0]


def f32(im):
    return np.asarray(im.convert("RGB"), dtype=np.float32) / 255.0


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def blur8(a, sigma):
    """Gaussian blur of a 0..1 mask (8-bit is enough for masks and shadows)."""
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8), "L")
    return np.asarray(im.filter(ImageFilter.GaussianBlur(sigma)), np.float32) / 255


def lowpass(a, sigma):
    """Float low-pass for lighting correction: 8-bit would band on dark paper."""
    k = 16
    h, w = a.shape
    hh, ww = h // k * k, w // k * k
    small = a[:hh, :ww].reshape(hh // k, k, ww // k, k).mean((1, 3))
    s = sigma / k
    r = int(3 * s) + 1
    x = np.arange(-r, r + 1)
    g = np.exp(-x * x / (2 * s * s))
    g /= g.sum()
    p = np.pad(small, r, mode="reflect")
    p = np.apply_along_axis(lambda v: np.convolve(v, g, "valid"), 1, p)
    p = np.apply_along_axis(lambda v: np.convolve(v, g, "valid"), 0, p)
    return np.asarray(Image.fromarray(p.astype(np.float32), "F").resize((w, h), Image.BICUBIC))


def to_pil(rgba):
    """Float straight-alpha RGBA -> premultiplied 8-bit PIL image (safe to resize/rotate)."""
    pm = np.dstack([rgba[..., :3] * rgba[..., 3:4], rgba[..., 3:4]])
    return Image.fromarray(np.clip(pm * 255 + 0.5, 0, 255).astype(np.uint8), "RGBa")


def from_pil(im):
    a = np.asarray(im, np.float32) / 255
    al = a[..., 3:4]
    return np.dstack([np.where(al > 1e-3, a[..., :3] / np.maximum(al, 1e-3), 0), al])


def transform(rgba, scale=1.0, turn=0.0):
    im = to_pil(rgba)
    if scale != 1.0:
        im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)
    if turn:
        im = im.rotate(turn, Image.BICUBIC, expand=True)
    return from_pil(im)


def clip(x0, y0, w, h):
    """Clip a w x h patch whose top-left is (x0, y0) px to the canvas: canvas and patch slices."""
    xa, ya, xb, yb = max(x0, 0), max(y0, 0), min(x0 + w, CW), min(y0 + h, CH)
    if xa >= xb or ya >= yb:
        return None
    return (slice(ya, yb), slice(xa, xb)), (slice(ya - y0, yb - y0), slice(xa - x0, xb - x0))


def window(cx, cy, w, h):
    return clip(int(round(cx - w / 2)), int(round(cy - h / 2)), w, h)


def cell_xy(col, row):
    """Centre of a grid cell, in px."""
    return (col + 0.5) * CELL * S, (Y0 + (row + 0.5) * CELL) * S


def paste(canvas, rgba, cx, cy):
    win = window(cx, cy, rgba.shape[1], rgba.shape[0])
    if win:
        c, p = win
        a = rgba[p][..., 3:4]
        canvas[c] = canvas[c] * (1 - a) + rgba[p][..., :3] * a


def cast(canvas, alpha, cx, cy, dx, dy, sigma, strength):
    """Multiply a soft shadow of `alpha` into the canvas, offset toward bottom-right."""
    pad = int(3 * sigma) + 2
    sh = blur8(np.pad(alpha, pad), sigma) * strength
    win = window(cx + dx, cy + dy, sh.shape[1], sh.shape[0])
    if win:
        c, p = win
        canvas[c] *= 1 - 0.8 * sh[p][..., None]


def quad(cx, cy, side, turn=0.0, jitter=0.0, rng=None, ss=4):
    """Anti-aliased alpha patch of a (slightly hand-cut) square. Returns alpha, patch centre."""
    half = side / 2
    t = math.radians(turn)
    pts = []
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        px = sx * half + (rng.uniform(-jitter, jitter) if rng else 0)
        py = sy * half + (rng.uniform(-jitter, jitter) if rng else 0)
        pts.append((px * math.cos(t) - py * math.sin(t), px * math.sin(t) + py * math.cos(t)))
    n = int(math.ceil(side * 1.5 + 2 * jitter)) + 4
    n += n % 2
    ox, oy = cx - round(cx), cy - round(cy)        # sub-pixel position
    g = (np.arange(n * ss) + 0.5) / ss - n / 2
    X, Y = np.meshgrid(g - ox, g - oy)
    inside = np.ones_like(X, bool)
    for i in range(4):
        (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % 4]
        inside &= (x2 - x1) * (Y - y1) - (y2 - y1) * (X - x1) >= 0
    alpha = inside.reshape(n, ss, n, ss).mean((1, 3)).astype(np.float32)
    return alpha, (round(cx), round(cy))


# ---------------------------------------------------------------- paper
def ground():
    """Plum sheet: the photo's fibre and creases, re-inked to exactly Plum Noir."""
    im = Image.open(raw("ground_plum")).convert("RGB")
    sc = max(CW / im.width, CH / im.height)
    im = im.resize((round(im.width * sc), round(im.height * sc)), Image.LANCZOS)
    l, t = (im.width - CW) // 2, (im.height - CH) // 2
    lum = f32(im.crop((l, t, l + CW, t + CH))) @ LUMA
    tex = lum / np.maximum(lowpass(lum, 260 * S / 2), 1e-3)      # ~1.0, carries fibre + creases
    tex = np.clip(tex, 0.55, 1.9) ** GROUND_CONTRAST
    return PLUMf * tex[..., None], tex


def key_wasabi(im):
    """Cut wasabi paper off a neutral grey card by colour."""
    a = f32(im)
    yg = (np.minimum(a[..., 0], a[..., 1]) - a[..., 2]) / np.maximum(a.max(2), 1e-3)
    alpha = smooth(yg, 0.20, 0.40)
    alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(3)), np.float32) / 255
    bg = np.median(a[alpha < 0.02][::7], axis=0)
    al = alpha[..., None]
    fg = np.clip((a - (1 - al) * bg) / np.maximum(al, 0.05), 0, 1)       # un-mix grey from the edges
    ref = np.percentile(fg[alpha > 0.95][::5], 80, axis=0)
    fg = np.clip(fg * np.clip(WASABIf / ref, 0.6, 1.7), 0, 1)             # lit paper = brand wasabi
    return np.dstack([fg, alpha]).astype(np.float32)


def components(mask):
    """4-connected labels of a small boolean mask (pure Python flood fill)."""
    h, w = mask.shape
    m = mask.tolist()
    lab = [[0] * w for _ in range(h)]
    n = 0
    for y in range(h):
        for x in range(w):
            if m[y][x] and not lab[y][x]:
                n += 1
                lab[y][x] = n
                stack = [(y, x)]
                while stack:
                    cy, cx = stack.pop()
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < h and 0 <= nx < w and m[ny][nx] and not lab[ny][nx]:
                            lab[ny][nx] = n
                            stack.append((ny, nx))
    return np.array(lab, np.int32), n


def loose_pieces():
    """Every separate square on the loose-squares photo, cut out and scaled to one grid cell."""
    rgba = key_wasabi(Image.open(raw("squares_loose")))
    k = 6
    lab, n = components(rgba[::k, ::k, 3] > 0.5)
    found = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        found.append((len(ys), ys.min() * k, ys.max() * k + k, xs.min() * k, xs.max() * k + k))
    med = float(np.median([f[0] for f in found if f[0] > 20]))
    pieces = []
    pad = 3 * k
    for area, y0, y1, x0, x1 in found:
        if not 0.5 * med < area < 1.7 * med:          # specks, or two pieces touching
            continue
        crop = rgba[max(y0 - pad, 0):y1 + pad, max(x0 - pad, 0):x1 + pad]
        side = math.sqrt(float(crop[..., 3].sum()))
        lum = (crop[..., :3] @ LUMA)[crop[..., 3] > 0.9]
        pieces.append((float(lum.std()), side, crop))
    side_med = float(np.median([p[1] for p in pieces]))
    sc = CELL * S * 0.97 / side_med
    pieces.sort(key=lambda p: p[0])                    # flattest first, most curled last
    return [transform(p[2], scale=sc) for p in pieces]


def wasabi_sheet():
    a = f32(Image.open(raw("wasabi_sheet")))
    lum = a @ LUMA
    tex = lum / np.maximum(lowpass(lum, 200), 1e-3)
    return np.clip(WASABIf * (tex[..., None] ** 1.15), 0, 1).astype(np.float32)


# ---------------------------------------------------------------- layers
def dots(canvas, tex, ghosts, rng):
    """The brand dot field: a faint dot in every empty cell, a full glue dot where a square was."""
    for row in range(ROWS):
        for col in range(COLS):
            ghost = (col, row) in ghosts
            r = (GHOST_DOT * rng.uniform(0.95, 1.06) if ghost else GRID_DOT) * S
            cx, cy = cell_xy(col, row)
            n = int(r) * 2 + 6
            g = np.arange(n) - n / 2 + 0.5
            d = np.hypot(*np.meshgrid(g - (cx - round(cx)), g - (cy - round(cy))))
            a = np.clip(r + 0.5 - d, 0, 1) * (1.0 if ghost else GRID_DOT_ALPHA)
            win = window(cx, cy, n, n)
            if win:
                c, p = win
                a = a[p][..., None]
                canvas[c] = canvas[c] * (1 - a) + WASABIf * (0.9 + 0.1 * tex[c][..., None]) * a


def type_layer(canvas, tex, mask_path):
    """Logo, headline and caption from the Chromium-rendered mask: R = cloud ink, G = wasabi ink."""
    m = f32(Image.open(mask_path))
    if m.shape[:2] != (CH, CW):
        raise ValueError(f"type mask is {m.shape[1]}x{m.shape[0]}, expected {CW}x{CH}")
    grain = (0.93 + 0.07 * np.clip(tex, 0.6, 1.4))[..., None]      # ink takes a little of the paper
    for ch, col in ((0, CLOUDf), (1, WASABIf)):
        a = m[..., ch:ch + 1]
        canvas[:] = canvas * (1 - a) + col * grain * a


def bits(canvas, sheet, text, x, baseline, rng):
    """Bitmap type set in tiny paper squares."""
    p = TEXT_BIT * S
    col = 0
    for chm in text:
        g = GLYPHS[chm]
        for r, line in enumerate(g):
            for c, on in enumerate(line):
                if on != "#":
                    continue
                cx = x * S + (col + c + 0.5) * p + rng.uniform(-0.35, 0.35)
                cy = baseline * S - (6.5 - r) * p + rng.uniform(-0.35, 0.35)
                a, (px, py) = quad(cx, cy, p * 0.9, rng.uniform(-4, 4), 0.4, rng)
                cast(canvas, a, px, py, 0.9 * S, 1.1 * S, 0.7 * S, 0.5)
                sy, sx = rng.randrange(sheet.shape[0] - a.shape[0]), rng.randrange(sheet.shape[1] - a.shape[1])
                tone = sheet[sy:sy + a.shape[0], sx:sx + a.shape[1]] * rng.uniform(0.94, 1.03)
                paste(canvas, np.dstack([np.clip(tone, 0, 1), a]), px, py)
        col += len(g[0]) + 1
    return (col - 1) * TEXT_BIT        # width in units


def paper_square(canvas, sheet, x, y, turn, rng, lift=1.2, loose=False):
    """One paper pixel at (x, y) units, turned `turn` degrees, cut from the wasabi sheet."""
    side = CELL * S * rng.uniform(0.935, 0.975)
    turn += rng.uniform(-1.6, 1.6)
    cx, cy = x * S + rng.uniform(-0.8, 0.8) * S, y * S + rng.uniform(-0.8, 0.8) * S
    if loose:                                   # knocked out of line by the crash
        turn += rng.choice((-1, 1)) * rng.uniform(9, 22)
        cx += rng.uniform(-7, 7) * S
        cy += rng.uniform(-7, 7) * S
        lift += 2.8
    a, (px, py) = quad(cx, cy, side, turn, 1.05 * S, rng)
    n = a.shape[0]
    sy, sx = rng.randrange(sheet.shape[0] - n), rng.randrange(sheet.shape[1] - n)
    tone = np.rot90(sheet[sy:sy + n, sx:sx + n], rng.randrange(4)) * rng.uniform(0.965, 1.02)
    # paper has thickness: the edge facing the light is a touch brighter, the far edge darker
    hi = np.clip(a - np.roll(a, (2, 2), (0, 1)), 0, 1)
    lo = np.clip(a - np.roll(a, (-2, -2), (0, 1)), 0, 1)
    tone = np.clip(tone * (1 + 0.05 * hi - 0.13 * lo)[..., None], 0, 1)
    cast(canvas, a, px, py, lift * 0.75 * S, lift * S, max(0.9, lift * 0.5) * S, 0.52)
    paste(canvas, np.dstack([tone, a]), px, py)


def flying_square(canvas, piece, x, y, turn, lift):
    """A real cut-out square off the paper: its shadow lands further away and softer."""
    p = transform(piece, turn=turn)
    cast(canvas, p[..., 3], x * S, y * S, lift * 0.8 * S, lift * S, lift * 0.42 * S, 0.42)
    paste(canvas, p, x * S, y * S)


def pile(canvas, pieces, rng, cx, base, width, height, count):
    """Exactly `count` cut-out squares dropped into a mound on the bottom edge."""
    drops = []
    for _ in range(count):
        t = max(-2.3, min(2.3, rng.gauss(0, 1)))             # position across the mound, in sigmas
        top = height * math.exp(-t * t / 1.7)                # mound profile
        y = base - 21 - (rng.random() ** 1.35) * top
        drops.append((cx + t * width / 4.6, y, rng.uniform(0, 360), rng.choice(pieces)))
    drops.sort(key=lambda d: -d[1])                          # lowest first, later ones land on top
    for x, y, turn, piece in drops:
        p = transform(piece, turn=turn)
        cast(canvas, p[..., 3], x * S, y * S, 2.7 * S, 3.6 * S, 2.1 * S, 0.55)
        paste(canvas, p, x * S, y * S)


def thread(canvas, pts, width=3.0, lift=2.4, colour=None, twist=0.08):
    """A line through `pts` (units): cotton string by default (cloud, lightly twisted), with a soft shadow."""
    colour = CLOUDf if colour is None else colour
    px = [(x * S, y * S) for x, y in pts]
    pad = int((width + lift * 4) * S) + 6
    x0, y0 = int(min(p[0] for p in px)) - pad, int(min(p[1] for p in px)) - pad
    w, h = int(max(p[0] for p in px)) + pad - x0, int(max(p[1] for p in px)) + pad - y0
    ss = 4
    im = Image.new("L", (w * ss, h * ss), 0)
    ImageDraw.Draw(im).line([((x - x0) * ss, (y - y0) * ss) for x, y in px], fill=255,
                            width=max(1, round(width * S * ss)), joint="curve")
    a = np.asarray(im.resize((w, h), Image.BOX), np.float32) / 255
    sh = blur8(a, lift * 0.6 * S) * 0.6
    win = clip(x0 + int(lift * 0.8 * S), y0 + int(lift * S), w, h)
    if win:
        c, p = win
        canvas[c] *= 1 - 0.8 * sh[p][..., None]
    win = clip(x0, y0, w, h)
    if win:
        c, p = win
        Y, X = np.mgrid[c[0], c[1]]
        ply = 1 - twist + twist * np.sin((X + Y) * (2 * math.pi / (2.3 * S)))   # diagonal ply across the string
        al = a[p][..., None]
        canvas[c] = canvas[c] * (1 - al) + colour * ply[..., None] * al


def bezier(p0, c1, c2, p3, n=140):
    t = np.linspace(0, 1, n)[:, None]
    p0, c1, c2, p3 = (np.array(v, float) for v in (p0, c1, c2, p3))
    return [tuple(v) for v in (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * c1 + 3 * (1 - t) * t ** 2 * c2 + t ** 3 * p3]


def pose(origin, angle):
    """Kite-to-slide transform: (u cells across, v cells along the spine from `origin`) -> units.
    At angle 0 the spine points straight up the slide; positive angles lean it to the right."""
    a = math.radians(angle)
    return lambda u, v: (origin[0] + CELL * (u * math.cos(a) + v * math.sin(a)),
                         origin[1] + CELL * (u * math.sin(a) - v * math.cos(a)))


def rod(canvas, pts, lift=1.8):
    """A thin jade stick through pts (units), with its lit edge."""
    thread(canvas, pts, STICK, lift, STICKf, 0.0)
    thread(canvas, [(x - 0.9, y - 0.9) for x, y in pts], 1.5, 0.1, np.clip(STICKf * 1.2, 0, 1), 0.0)


def wreck(canvas, sheet, rng):
    """The crashed kite: nose half stuck in the ground, tail half snapped over at the broken spine."""
    front = pose(NOSE, LEAN)
    hinge = front(0, BREAK_ROW)
    back = pose(hinge, LEAN + FOLD)
    cells = [(c, r, ch) for r, line in enumerate(KITE) for c, ch in enumerate(line) if ch != "."]
    mid = (KITE_W - 1) / 2
    half = KITE_W / 2 + 0.15

    def bow(sign):                                   # half of the bowed spar, in kite cells, peak first
        return [(sign * half * t, SPAR_ROW - 0.6 * SPAR_ROW * (1 - t * t)) for t in np.linspace(0, 1, 60)]

    # nose half, flat on the ground
    for c, r, ch in cells:
        if r < BREAK_ROW and ch != "o":
            x, y = front(c - mid, r + 0.5)
            paper_square(canvas, sheet, x, y, LEAN, rng, 1.4, ch == "x")
    rod(canvas, [front(0, 1.2), front(0, BREAK_ROW + 0.3)])                     # spine, up to the break
    rod(canvas, [front(u, v) for u, v in bow(-1)])                              # the half of the bow that held
    for du, dv in ((0.26, 0.42), (-0.22, 0.62)):                                # splinters at the break
        rod(canvas, [front(du * 0.3, BREAK_ROW + 0.1), front(du, BREAK_ROW + 0.3 + dv)], 1.2)
    # the kite line: cut, still trailing down from where the kite was flying
    p0 = front(0, SPAR_ROW)
    thread(canvas, bezier(p0, (p0[0] + 210, p0[1] - 130), (880.0, 470.0), (930.0, -30.0)))
    for dx, dy in ((6, 4), (6, -4)):                                            # its knot on the spine
        thread(canvas, [(p0[0] - dx, p0[1] - dy), (p0[0] + dx, p0[1] + dy)], 2.6, 1.0)
    # tail half, snapped back at the break and lifted a little off the ground
    for c, r, ch in cells:
        if r >= BREAK_ROW and ch != "o":
            x, y = back(c - mid, r - BREAK_ROW + 0.5)
            paper_square(canvas, sheet, x, y, LEAN + FOLD, rng, 2.8, ch == "x")
    tip = back(0, KITE_H - BREAK_ROW)
    rod(canvas, [back(0, 0.2), back(0, KITE_H - BREAK_ROW + 0.12)], 3.0)        # spine, past the break
    # the other half of the bow snapped off and landed on the left
    loose = pose(BOW_DEBRIS[:2], BOW_DEBRIS[2])
    rod(canvas, [loose(u, v - 3.2) for u, v in bow(1)], 2.4)
    # the tail has flopped over to the left of the tip and lies limp, clear of the kite
    def tail(t):
        return (tip[0] - 158 * t + 7 * math.sin(3 * math.pi * t), tip[1] + 34 * t + 66 * t * t)

    thread(canvas, [tail(t) for t in np.linspace(0, 1, 60)], 2.8, 1.8)
    for i, ch in enumerate(TAIL):
        if ch != "o":
            x, y = tail((i + 0.9) / (len(TAIL) + 0.3))
            paper_square(canvas, sheet, x, y, (-24, 31, -12)[i % 3], rng, 2.2, ch == "x")
    return cells


def guides(im):
    """The same slide with its construction lines, to check the golden layout by eye."""
    g = im.convert("RGBA")
    ov = Image.new("RGBA", g.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    blue, red = (215, 239, 255, 215), (255, 92, 52, 235)
    font = ImageFont.truetype(os.path.join(ROOT, "assets", "fonts", "FunnelSans.ttf"), 21)
    for x, lab in ((V1, "0.382"), (V2, "0.618")):
        d.line([(x, 0), (x, H)], fill=blue, width=2)
        d.text((x + 8, H - 34), lab, font=font, fill=blue)
    for y, lab in ((H1, "0.382"), (H2, "0.618")):
        d.line([(0, y), (W, y)], fill=blue, width=2)
        d.text((W - 66, y + 6), lab, font=font, fill=blue)
    for x in (V1, V2):
        for y in (H1, H2):
            d.ellipse([x - 7, y - 7, x + 7, y + 7], outline=blue, width=2)
    d.text((V2 + 12, H - 66), "nose on 0.618", font=font, fill=red)
    d.text((V2 + 12, H1 - 62), "type ends on 0.382", font=font, fill=red)
    d.text((V2 + 12, H1 - 36), "column = margin to 0.618", font=font, fill=red)
    d.line([(MARGIN, H1 + 20), (V2, H1 + 20)], fill=red, width=2)
    return Image.alpha_composite(g, ov).convert("RGB")


# ---------------------------------------------------------------- tunables
GROUND_CONTRAST = 1.25     # >1 deepens the paper's creases and fibre
GRID_DOT = 2.0             # radius of the faint dot in every empty cell (units)
GRID_DOT_ALPHA = 0.34
GHOST_DOT = 4.1            # radius of the glue dot where a square used to be
STICK = 5.4                # stick thickness (units)
BOW_DEBRIS = (486.0, 1124.0, 230.0)   # where the snapped-off half of the bow lies: x, y, angle


def main():
    rng = random.Random(9)
    canvas, tex = ground()
    sheet = wasabi_sheet()
    pieces = loose_pieces()

    dots(canvas, tex, set(), rng)
    type_layer(canvas, tex, os.path.join(ROOT, "build", "type_s01.png"))
    b = S01["bits"]
    bits(canvas, sheet, b["text"], b["x"], b["baseline"], rng)

    cells = wreck(canvas, sheet, rng)
    marks = "".join(ch for _, _, ch in cells) + TAIL
    in_pile = marks.count("o") - len(FLUNG)
    print(f"squares: {marks.count('#')} on, {marks.count('x')} loose, "
          f"{len(FLUNG)} flung, {in_pile} in the pile = {len(marks)}")
    pile(canvas, pieces, rng, NOSE[0] + 20, H, 300, 120, in_pile)          # the pile hides the crushed nose
    curled = pieces[len(pieces) // 3:] or pieces
    for i, (x, y, turn, lift) in enumerate(FLUNG):
        flying_square(canvas, curled[(i * 5) % len(curled)], x, y, turn, lift)

    os.makedirs(OUT, exist_ok=True)
    im = Image.fromarray(np.clip(canvas * 255 + 0.5, 0, 255).astype(np.uint8), "RGB")
    im.save(os.path.join(OUT, NAME + "@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(OUT, NAME + ".png"))
    guides(small).save(os.path.join(OUT, NAME + "-guides.png"))
    print("wrote", os.path.join(OUT, NAME + ".png"))


if __name__ == "__main__":
    main()

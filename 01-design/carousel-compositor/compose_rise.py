"""Slide 05, "An hour later still up": one kite, high, on one taut line.

After eight kites drifting on loose strings (02) and a slack string on the ground (04), this slide
has a single straight line from the bottom-left corner to the kite, and the sentence stands on it.
Two steps, as on slide 04:

  1. mock:   sky sheet torn over a strip of ground, the wasabi kite cut-out, the line and its shadow,
             all drawn here. It is the reference handed to Nano Banana (build/gemini_gen.py rise_*).
             python build/compose_rise.py mock             ->  assets/refs/s05_mock.png
  2. slide:  the photograph fills the slide; dots, type, the paper-pixel word and the swipe mark go on it.
             python build/layout.py; render build/type_s05.html to .png at 2x; then
             python build/compose_rise.py slide <photo>    ->  out/slide-05.png
"""
import json, math, os, random, sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C
import compose_photo as P
import compose_sky as K

HORIZON = H - GROUND5      # the sky sheet is torn off here; below it, a strip of ground (slide 03's strip, mirrored)
# the kite: cut-out design, how wide its diamond is (units), its turn (deg, anticlockwise), how high
# it flies above the paper (units: sets how far its shadow falls), and where the line meets it in
# the cut-out's own pixels
KITE = {"design": "wasabi", "size": 236.0, "turn": -34.0, "lift": 64.0, "bridle": (100, 112)}
REFS = os.path.join(ROOT, "assets", "refs")


def along(t):
    """A point on the line: 0 at the holder, 1 at the kite (units)."""
    (x0, y0), (x1, y1) = LINE5
    return x0 + (x1 - x0) * t, y0 + (y1 - y0) * t


def line_shadow(canvas, blue):
    """The line touches the ground at the holder and is as high as the kite at the other end, so its
    shadow starts under it and drifts away from it: that gap is what says the line is in the air."""
    ss = 2
    im = Image.new("L", (C.CW * ss, C.CH * ss), 0)
    pts = []
    for i in range(41):
        t = i / 40
        x, y = along(t)
        lift = KITE["lift"] * t
        pts.append(((x + lift * 0.62) * S * ss, (y + lift * 0.95) * S * ss))
    ImageDraw.Draw(im).line(pts, fill=255, width=round(4.4 * S * ss), joint="curve")
    a = C.blur8(np.asarray(im.resize((C.CW, C.CH), Image.BOX), np.float32) / 255, 1.6 * S)[..., None]
    shade = K.SHADE * blue[..., None] + 0.35 * (1 - blue[..., None])
    canvas *= 1 - 0.85 * a * (1 - shade)


def kite(canvas, blue):
    im = np.asarray(Image.open(os.path.join(ROOT, "build", "kites", "k_" + KITE["design"] + ".png")), np.float32) / 255
    body = max(im.shape[0], im.shape[1]) / 1.55
    k = KITE["size"] * S / body
    out = C.transform(im, scale=k, turn=KITE["turn"])
    t = math.radians(KITE["turn"])                               # where the bridle lands, from the patch centre
    dx, dy = (KITE["bridle"][0] - im.shape[1] / 2) * k, (KITE["bridle"][1] - im.shape[0] / 2) * k
    bx, by = math.cos(t) * dx + math.sin(t) * dy, -math.sin(t) * dx + math.cos(t) * dy
    x, y = along(1.0)
    cx, cy = x * S - bx, y * S - by
    lift = KITE["lift"]
    pad = int(lift * 0.5 * S) + 4
    sh = C.blur8(np.pad(out[..., 3], pad), (1.2 + lift * 0.11) * S) * 0.92
    win = C.window(cx + lift * 0.62 * S, cy + lift * 0.95 * S, sh.shape[1], sh.shape[0])
    if win:
        c, p = win
        canvas[c] *= 1 - (sh[p] * blue[c])[..., None] * (1 - K.SHADE)
    C.paste(canvas, out, cx, cy)


def mock():
    rng = random.Random(5)
    canvas, tex = C.ground()
    blue, white = K.sky_sheet(canvas, tex, rng, HORIZON)
    line_shadow(canvas, blue)
    C.thread(canvas, [along(i / 40) for i in range(41)], 4.2, 1.0)
    kite(canvas, blue)
    yy, xx = np.mgrid[:C.CH, :C.CW]                              # a gentle fall-off from the upper left
    canvas *= (0.86 + 0.18 * np.exp(-((xx / S - 400) ** 2 + (yy / S - 300) ** 2) / (2 * 760.0 ** 2)))[..., None]
    im = Image.fromarray(np.clip(canvas * 255 + 0.5, 0, 255).astype(np.uint8), "RGB").resize((W, H), Image.LANCZOS)
    im.save(os.path.join(REFS, "s05_mock.png"))
    print("wrote", os.path.join(REFS, "s05_mock.png"))


# ---------------------------------------------------------------- step 2: the slide, on the photograph
import compose_pinch as N          # noqa: E402  (slide 04's photo tools: fit, field, dot_field)
import compose_collage as G        # noqa: E402  (slide 03's turned paper-pixel letters)

# patches of sky (units: x0, y0, x1, y1) where the photo has a blemish: rise_a has a grey bell-shaped stain above the tear
BLEMISH = [(625.0, 1085.0, 770.0, 1178.0)]
UP_INK = (255, 92, 52)             # the paper-pixel word on the sky: Persimmon (wasabi does not show on pale blue)


def rebrand(a):
    """Both sheets to their exact brand colour, evenly lit; the kite's tissue to Wasabi. Returns the
    sky mask, the torn white edge, and everything that is not plain paper."""
    soft = np.dstack([C.blur8(a[..., i], 1.5 * S) for i in range(3)])
    lum, slum = a @ C.LUMA, soft @ C.LUMA
    yy = np.arange(C.CH)[:, None] / S
    ground = ((slum < 0.30) & (yy > HORIZON - 70)).astype(np.float32)          # the dark strip at the bottom
    blue = 1 - C.blur8(ground, 0.5 * S)
    mx = np.maximum(soft.max(2), 1e-3)
    m = np.median(soft[int(200 * S):int(520 * S), int(60 * S):int(520 * S)].reshape(-1, 3), axis=0)   # empty sky
    ml = float(m @ C.LUMA)
    tissue = C.smooth((np.minimum(soft[..., 0], soft[..., 1]) - soft[..., 2]) / mx, 0.14, 0.28)       # yellow-green
    whiter = C.smooth(soft[..., 0] / m[0], 1.05, 1.11) * (1 - tissue)                                  # string, torn core
    dev = np.abs(soft - m).max(2) / ml
    plain = ((blue > 0.99) & (dev < 0.10) & (tissue < 0.05)).astype(np.float32)
    den = C.lowpass(plain, 110)
    even = np.where(den > 0.08, C.lowpass(lum * plain, 110) / np.maximum(den, 1e-3), ml)              # light only: creases stay
    w = (blue * (1 - np.maximum(tissue, whiter)))[..., None]
    gain = np.clip((K.COOLf / m)[None, None, :] * (ml / np.maximum(even, 1e-3))[..., None], 0.75, 1.30)
    a[:] = a * (1 - w) + a * gain * w
    for x0, y0, x1, y1 in BLEMISH:                       # dodge a patch of sky up to the paper around it
        sl = (slice(int(y0 * S), int(y1 * S)), slice(int(x0 * S), int(x1 * S)))
        L = C.blur8(a[sl] @ C.LUMA, 3.0)
        sky = (blue[sl] > 0.99) & (whiter[sl] < 0.05) & (tissue[sl] < 0.05)
        level = float(np.percentile(L[sky], 75))
        edge = np.zeros(L.shape, np.float32)
        f = int(10 * S)
        edge[f:-f, f:-f] = 1
        k = (np.clip(level / np.maximum(L, 1e-3), 1.0, 1.15) - 1) * sky * C.blur8(edge, f / 2.5)
        a[sl] *= 1 + k[..., None]
    is_ground = ground > 0.5
    if is_ground.any():
        g = np.median(a[is_ground][::7], axis=0)
        a[:] = np.where(is_ground[..., None], a * np.clip(C.PLUMf / np.maximum(g, 1e-3), 0.5, 1.6), a)
    lit = (tissue > 0.6) & (slum > 0.55)
    if lit.any():                                                                                      # tissue toward brand Wasabi
        k = np.clip(C.WASABIf / np.percentile(a[lit][::7], 80, axis=0), 0.90, 1.12)
        a[:] = a * (1 - tissue[..., None]) + np.clip(a * k, 0, 1) * tissue[..., None]
    busy = np.maximum(blue * (1 - plain), 0) * (blue > 0.5)
    return blue, whiter * (yy > HORIZON - 40), busy


def up_word(a, info, rng):
    """ "up" in paper pixels, each letter turned to stand on the line like the type beside it."""
    s, (ox, oy), t = S05["slot"], ORIGIN5, math.radians(TURN5)
    ws = C.wasabi_sheet()
    sheet = np.clip(ws / C.WASABIf * (np.array(UP_INK, np.float32) / 255), 0, 1)
    if not S05["headline"].get("turn"):              # flat type (27 Nov): the word sits on its line like slide 04's
        x, b = info["slots"][0]
        P.word(a, sheet, s["text"], x, b + s["rows"] * s["pitch"], s["pitch"], rng)
        return
    col = 0
    for ch in s["text"]:
        wide = len(C.GLYPHS[ch][0]) * s["pitch"]
        dx, dy = info["slots"][0][0] + col * s["pitch"] + wide / 2 - ox, -2.5 * s["pitch"]
        X, Y = ox + dx * math.cos(t) + dy * math.sin(t), oy - dx * math.sin(t) + dy * math.cos(t)
        G.tumble(a, sheet, ch, X - wide / 2, Y + 2.5 * s["pitch"], s["pitch"], -TURN5, rng)
        col += len(C.GLYPHS[ch][0]) + 1


def gust(a, mask):
    """The waving caption: plain plum ink at the strength the mask gives it (paler where it is far).
    No shadow under it, by the user's note."""
    al = mask[..., None]
    a[:] = a * (1 - al) + C.PLUMf * al


# ---------------------------------------------------------------- the hero kite (27 Nov)
# "make the kite dominant and premium kite". The photograph's small kite goes, with its line and both their
# shadows; a new kite made in Gemini (build/cut_kite_premium.py; the user did not want slide 06's kite again)
# flies here instead, large, at S05["hero"]. Its line is laid by build/thread_through.py from the spool's
# drum, in the same photographed twine as every string.
OLD_LINE = (-0.9517, 1203.4)                   # the photographed line on the rebranded photo: y = a x + b (measured)
OLD_SHADOW = (-0.8587, 1206.4)                 # its shadow, drifting off it as the line climbs (measured)
OLD_KITE_BOX = (735.0, 175.0, 1080.0, 690.0)   # the old kite and its shadow lie inside this
SUN5 = np.array((0.22, 0.975))                 # where shadows fall: as thread_through.py's SHADOW_WAY
KITE_MASK = os.path.join(ROOT, "build", "kites", "s05_kite_mask.png")      # for thread_through.py: the line's shadow is hidden under it


def seg(p0, p1, half):
    """Soft mask of the canvas pixels within `half` units of the segment p0-p1."""
    yy, xx = np.mgrid[:C.CH, :C.CW].astype(np.float32) / S
    (x0, y0), (x1, y1) = p0, p1
    dx, dy = x1 - x0, y1 - y0
    t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / (dx * dx + dy * dy), 0, 1)
    return np.clip(half - np.hypot(xx - (x0 + t * dx), yy - (y0 + t * dy)) + 0.5, 0, 1)


def trace(a, k, x0, x1, dark, reach=14.0, step=3.0):
    """The photographed line's middle, found column by column within `reach` of y = k0 x + k1 (units): the
    brightest ridge (or the darkest, for a shadow) against the paper either side. The photo's line is not
    quite straight: near the ground it is 6 off any straight fit."""
    lum = a @ C.LUMA
    pts = []
    for x in np.arange(x0, x1, step):
        yl = k[0] * x + k[1]
        ya, yb, ix = int((yl - reach) * S), int((yl + reach) * S), int(x * S)
        if ix < 1 or ya < 0 or yb >= C.CH or ix >= C.CW - 1:
            continue
        col = lum[ya:yb, ix - 1:ix + 2].mean(1)
        dev = (col - np.convolve(col, np.ones(15) / 15, "same"))[7:-7] * (-1 if dark else 1)
        pts.append((x, (ya + 7 + int(np.argmax(dev))) / S))
    pts = np.array(pts)
    pts[:, 1] = np.convolve(np.pad(pts[:, 1], 3, mode="edge"), np.ones(7) / 7, "valid")   # a line has no kinks
    return pts


def poly(pts, half):
    """Soft mask of the canvas within `half` units of a polyline (units)."""
    im = Image.new("L", (C.CW, C.CH), 0)
    ImageDraw.Draw(im).line([(x * S, y * S) for x, y in pts], fill=255, width=round(2 * half * S), joint="curve")
    return C.blur8(np.asarray(im, np.float32) / 255, 0.6 * S)


def shifted(v, dx, dy):
    """A full-canvas map moved by (dx, dy) px, empty where it moved away from (no wrap round the edges)."""
    out = np.zeros_like(v)
    h, w = v.shape[:2]
    out[max(dy, 0):h + min(dy, 0), max(dx, 0):w + min(dx, 0)] = v[max(-dy, 0):h - max(dy, 0), max(-dx, 0):w - max(dx, 0)]
    return out


def clone(a, m, shift):
    """Clone-stamp: where m is, the paper from `shift` units away."""
    src = np.roll(a, (-round(shift[1] * S), -round(shift[0] * S)), (0, 1))
    a[:] = a * (1 - m[..., None]) + src * m[..., None]


def boxblur(v, r):
    """Float blur, three box passes each way (about a Gaussian of sigma r px), edges held. No 8-bit steps:
    it carries the paper's light, where blur8's 1/255 steps would band."""
    for ax in (0, 1):
        for _ in range(3):
            p = np.moveaxis(v, ax, 0)
            p = np.concatenate([np.repeat(p[:1], r + 1, 0), p, np.repeat(p[-1:], r, 0)])
            c = np.cumsum(p, 0, dtype=np.float64)
            v = np.moveaxis(((c[2 * r + 1:] - c[:-2 * r - 1]) / (2 * r + 1)).astype(np.float32), 0, ax)
    return v


def clear_old_kite(a, busy, blue):
    """Take the photograph's kite, its line and the shadows of both off the paper. Returns the mask of
    everything taken.
    The paper between the line and its shadow is lit up to 9 brighter than the paper either side of them
    (measured at x 680), so clone-stamping the two lines from beside themselves left the lane between them as
    a pale band with steps at its edges: the old line's ghost. Instead the whole lane, from 10 above the line
    to 12 below the shadow, takes its light from the open paper outside it (a soft fill, sigma 24), and keeps
    its own fine grain; the line and the shadow themselves take grain from 30 beyond them. On the torn edge
    both are still cloned from 60 along the tear. The kite's patch takes its colour from the sky round it and
    its grain from paper 470 lower."""
    yy, xx = (v.astype(np.float32) / S for v in np.mgrid[:C.CH, :C.CW])
    up = np.array((-0.6893, -0.7245))          # square to the line, away from its shadow
    tear = C.smooth(yy, 1146.0, 1152.0)         # near the torn edge the clone runs along it instead
    end = lambda k, x: (x, k[0] * x + k[1])
    # traced where the paper is open; on the torn edge and the ground the straight fit is used
    s_pts = np.vstack([[end(OLD_SHADOW, -12.0)], trace(a, OLD_SHADOW, 60.0, 890.0, dark=True)])
    l_pts = np.vstack([[end(OLD_LINE, -12.0)], trace(a, OLD_LINE, 40.0, 830.0, dark=False)])
    shadow = np.maximum(poly(s_pts, 10.0), seg(end(OLD_SHADOW, -12.0), end(OLD_SHADOW, 140.0), 12.0))
    line = np.maximum(poly(l_pts, 9.0), seg(end(OLD_LINE, -12.0), end(OLD_LINE, 60.0), 9.0))
    for m, shift in ((shadow * tear, (60.0, 0.0)), (line * tear, (60.0, 0.0))):
        clone(a, m, shift)

    # the lane: below the line by more than -10, above the shadow by more than -12 (signed distances, units)
    below = lambda k: (yy - (k[0] * xx + k[1])) / math.hypot(1.0, k[0])
    lane = C.smooth(below(OLD_LINE), -14.0, -8.0) * (1 - C.smooth(below(OLD_SHADOW), 10.0, 16.0))
    lane = np.maximum(lane * (1 - C.smooth(xx, 880.0, 900.0)), np.maximum(line, shadow))
    open_ = lane * (1 - tear)
    keep = ((C.blur8(lane, 3 * S) < 0.01) & (blue > 0.5) & (C.blur8((busy > 0.3).astype(np.float32), 6 * S) < 0.01)).astype(np.float32)
    r = 24 * S
    light = boxblur(a * keep[..., None], r) / np.maximum(boxblur(keep, r), 1e-4)[..., None]
    fine = lambda v: v - boxblur(v, 4 * S)
    own = fine(a)
    far_l = fine(np.roll(a, (-round(30 * up[1] * S), -round(30 * up[0] * S)), (0, 1)))      # 30 beyond the line
    far_s = fine(np.roll(a, (round(30 * up[1] * S), round(30 * up[0] * S)), (0, 1)))        # 30 beyond the shadow
    lm, sm = line[..., None], (shadow * (1 - line))[..., None]
    grain = own * (1 - lm - sm) + far_l * lm + far_s * sm
    a[:] = a * (1 - open_[..., None]) + (light + grain) * open_[..., None]

    x0, y0, x1, y1 = (int(v * S) for v in OLD_KITE_BOX)
    box = np.zeros(busy.shape, np.float32)
    box[y0:y1, x0:x1] = busy[y0:y1, x0:x1] > 0.3
    hole = C.blur8((C.blur8(box, 9 * S) > 0.02).astype(np.float32), 3 * S)  # 18 out for the soft edge of its shadow
    keep = (hole < 0.01).astype(np.float32)
    fill = np.dstack([C.lowpass(a[..., i] * keep, 120) for i in range(3)]) / np.maximum(C.lowpass(keep, 120), 1e-4)[..., None]
    src = np.roll(a, -470 * S, 0)
    grain = src - np.dstack([C.blur8(src[..., i], 3 * S) for i in range(3)])
    a[:] = a * (1 - hole[..., None]) + (fill + grain) * hole[..., None]
    return np.maximum(lane, hole)


def hero_layer():
    """The kite cut-out named in S05["hero"], its lit tissue on brand Wasabi (as compose_end.py does it),
    scaled, turned and placed so the crossing of its sticks lands on the joint: a full-canvas RGBA layer."""
    k5 = S05["hero"]
    path = os.path.join(ROOT, "build", "kites", k5.get("cut", "hero_kite") + ".png")
    im = np.asarray(Image.open(path), np.float32) / 255
    info = json.load(open(path.replace(".png", ".json")))
    rgb, al = im[..., :3].copy(), im[..., 3]
    yg = (np.minimum(rgb[..., 0], rgb[..., 1]) - rgb[..., 2]) / np.maximum(rgb.max(2), 1e-3)
    tissue = (al > 0.9) & (yg > 0.35) & (rgb @ C.LUMA > 0.45)
    rgb = np.clip(rgb * np.clip(0.97 * C.WASABIf / np.percentile(rgb[tissue][::7], 80, axis=0), 0.9, 1.35), 0, 1)
    rgb[..., 2] -= 0.7 * np.maximum(rgb[..., 2] - 0.6 * rgb[..., 1], 0)
    k = k5["scale"] * S
    cut = C.transform(np.dstack([rgb, al]), scale=k, turn=k5["turn"])
    w0, h0 = round(im.shape[1] * k), round(im.shape[0] * k)
    t = math.radians(k5["turn"])
    dx, dy = info["joint"][0] * k - w0 / 2, info["joint"][1] * k - h0 / 2
    jx = cut.shape[1] / 2 + dx * math.cos(t) + dy * math.sin(t)
    jy = cut.shape[0] / 2 - dx * math.sin(t) + dy * math.cos(t)
    layer = np.zeros((C.CH, C.CW, 4), np.float32)
    win = C.clip(round(k5["joint"][0] * S - jx), round(k5["joint"][1] * S - jy), cut.shape[1], cut.shape[0])
    if win:
        c, p = win
        layer[c] = cut[p]
    return layer


def hero(a, blue, layer):
    """The kite on the sky: its shadow first, `drop` away along the sun, then the kite."""
    alpha = layer[..., 3]
    off = S05["hero"]["drop"] * SUN5 * S
    sh = C.blur8(shifted(alpha, round(off[0]), round(off[1])), 6.0 * S) * 0.88
    a *= 1 - (sh * blue)[..., None] * (1 - K.SHADE)
    a[:] = a * (1 - alpha[..., None]) + layer[..., :3] * alpha[..., None]
    Image.fromarray((alpha * 255 + 0.5).astype(np.uint8), "L").save(KITE_MASK)
    return alpha


BARE = {None: "slide-05", "notext": "slide-05-notext", "clean": "slide-05-clean"}


def slide(path, bare=None):
    """bare: None, the slide. "notext" (27 Nov, the user: "give me a version with out text on this slide"):
    no words, but the logo and the swipe mark stay. "clean": the logo and the swipe mark go too.
    The bare ones are written next to the slide, never over it; their dots run on where the type was."""
    rng = random.Random(9)
    a = N.fit(path)
    blue, torn, busy = rebrand(a)
    ground = blue < 0.5
    m = C.f32(Image.open(os.path.join(ROOT, "build", "type_s05.png")))
    info = json.loads((lambda t: t[t.index("{"):t.rindex("}") + 1])(
        open(os.path.join(ROOT, "build", "type_s05.txt"), encoding="utf-8").read()))
    layer = None
    if S05.get("hero"):
        taken = clear_old_kite(a, busy, blue)
        busy = busy * (C.blur8(taken, 12 * S) < 0.01)                       # dots run on where the old kite and line were
        layer = hero_layer()
        line = seg(FOOT5, S05["hero"]["joint"], 2.0)                         # the new line (laid by thread_through.py)
        busy = np.maximum(busy, np.maximum(layer[..., 3], line))
    near = C.blur8(torn, 6 * S) > 0.02
    # Flat type (27 Nov): no dots in a block of type or round it, where they read as punctuation. The line
    # boxes come in page order: the headline's lines, then the notes.
    notes, lines = S05.get("notes", []), S05["headline"]["lines"]
    blocks = [] if bare else ([info["boxes"][-len(notes):]] if notes else [])
    if not bare and not S05["headline"].get("turn"):
        blocks.append(info["boxes"][:len(lines)])
    for bx in blocks:
        bx = np.array(bx, np.float32)
        pad = 16.0
        x0, y0 = int((bx[:, 0].min() - pad) * S), int((bx[:, 1].min() - pad) * S)
        x1, y1 = int((bx[:, 2].max() + pad) * S), int((bx[:, 3].max() + pad) * S)
        near[y0:y1, x0:x1] = True
    N.dot_field(a, busy, near, ground)
    if layer is not None:
        hero(a, blue, layer)
    K.light(a, blue)
    ink = C.PLUMf * blue[..., None] + C.CLOUDf * (1 - blue[..., None])       # plum ink on the sky, cloud on the ground
    chans = {None: (0, 1), "notext": (1,), "clean": ()}[bare]
    for ch in chans:                                                         # sentence and caption, then the logo
        al = m[..., ch:ch + 1]
        a[:] = a * (1 - al) + ink * al
    if not bare:
        gust(a, m[..., 2])
    # "up" is set on a throwaway copy when bare: it still draws from rng, so the swipe mark after it
    # tumbles exactly as on the slide
    up_word(a if not bare else a.copy(), info, rng)
    if bare != "clean":
        ic = S05["icon"]
        P.word(a, C.wasabi_sheet(), P.SWIPE, ic["right"] - len(C.GLYPHS[P.SWIPE][0]) * ic["pitch"], ic["baseline"], ic["pitch"], rng)

    name = BARE[bare]
    im = Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8), "RGB")
    im.save(os.path.join(C.OUT, name + "@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(C.OUT, name + ".png"))
    if not bare:
        P.guides(small).save(os.path.join(C.OUT, "slide-05-guides.png"))
    print("wrote", os.path.join(C.OUT, name + ".png"))


if __name__ == "__main__":
    args = sys.argv[1:] or ["mock"]
    if args[0] == "mock":
        mock()
    else:
        name = args[1] if len(args) > 1 else "rise_a"
        slide(os.path.join(REFS, "s05_mock.png") if name == "mock" else C.raw(name), args[2] if len(args) > 2 else None)

"""Slide 07, the reveal, FIFTH version, from scratch (27 Nov 2026).

"Look at the string. Your kite is fine. We build the system behind your content. We hold the string."
Slide 06's kite, in 06's posture (it did not change), is the biggest thing on the slide: its right corner
runs off the edge. Its line, tied where its sticks cross, runs straight down across the torn horizon into
the K of the name: one long line the eye slides down, from the kite to who holds it.

    sky      Cool Blue sheet torn over the plum ground on the golden line (build/compose_sky.py's sheet):
             the headline and its line, in plum ink, and the kite with its shadow
    ground   plum, lit by a pool round the name: the explanation and the last lines in cloud ink, and the
             name, a card of wasabi paper, on the bottom baseline at the right margin

Geometry and type: build/layout.py, slide 07, FIFTH version.
Run:  bash build/render_type.sh type_s07_v5b     (the type mask, at 2x)
      python build/compose_close.py               ->  out/slide-07.png
The fourth version (sheets of colour, the kite beside the name) is kept in build/_s07_v4.
"""
import json, math, os, random, sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C
import compose_photo as P
import compose_end as E          # line, along, shade, moved, paper, word, dot_field: the fourth version's tools
import compose_sky as SKY        # the torn sky sheet
from compose_rise import boxblur # float blur (PIL's blur needs 8-bit)

GLOW = {"at": (700.0, 1180.0), "reach": 520.0, "lit": 1.30, "dark": 0.55}   # the pool of light on the ground, round the name
PIXELS = "persimmon"             # the paper "string" is cut from: the slide's one accent
PAD = 600                        # px at 2x round the slide, for the kite's off-slide part and its shadow


def defringe(rgb, al):
    """The cut-out was made on slide 06's plum: a pixel or two of dark ground and shadow still rims it,
    invisible there, a brown line on this pale sky. Within RIM px of the outline, a dark pixel takes the
    colour of the lit kite beside it, and the outline comes in by half a pixel."""
    RIM = 4
    lum = rgb @ C.LUMA
    m = Image.fromarray((al > 0.5).astype(np.uint8) * 255, "L")
    deep = np.asarray(m.filter(ImageFilter.MinFilter(2 * RIM + 1)), np.float32) / 255
    yg = (np.minimum(rgb[..., 0], rgb[..., 1]) - rgb[..., 2]) / np.maximum(rgb.max(2), 1e-3)
    rim = (al > 0.02) & (deep < 0.5)
    good = ((deep > 0.5) & (lum > 0.42)).astype(np.float32)          # lit kite, away from the outline
    g = lambda v: boxblur(v.astype(np.float32), 3)
    den = g(good)
    near = np.dstack([g(rgb[..., i] * good) for i in range(3)]) / np.maximum(den, 1e-4)[..., None]
    fix = (rim & ((lum < 0.5) | (yg < 0.3)) & (den > 0.02))[..., None]   # dark, or not the tissue's yellow
    rgb = np.where(fix, near, rgb)
    # and the clear pixels round it, still holding the photo's plum, take the kite's colour too:
    # scaling and turning mix them into the outline (that was the dotted brown rim)
    clear = (al <= 0.02)[..., None]
    rgb = np.where(clear, np.where((den > 0.02)[..., None], near, rgb[good > 0].mean(0)), rgb)
    return rgb, np.clip((al - 0.35) / 0.65, 0, 1)


def kite():
    """Slide 06's kite, cut out, its lit tissue on brand Wasabi, scaled and turned so the crossing of its
    sticks lands on JOINT7. Returns RGBA on the slide padded by PAD all round."""
    path = os.path.join(ROOT, "build", "kites", "hero_kite.png")
    a = np.asarray(Image.open(path), np.float32) / 255
    info = json.load(open(path.replace(".png", ".json")))
    rgb, al = defringe(a[..., :3].copy(), a[..., 3])
    yg = (np.minimum(rgb[..., 0], rgb[..., 1]) - rgb[..., 2]) / np.maximum(rgb.max(2), 1e-3)
    tissue = (al > 0.9) & (yg > 0.35) & (rgb @ C.LUMA > 0.45)
    rgb = np.clip(rgb * np.clip(0.97 * C.WASABIf / np.percentile(rgb[tissue][::7], 80, axis=0), 0.9, 1.35), 0, 1)
    rgb[..., 2] -= 0.7 * np.maximum(rgb[..., 2] - 0.6 * rgb[..., 1], 0)
    k = KITE7["scale"] * S
    cut = C.transform(np.dstack([rgb, al]), scale=k, turn=KITE7["turn"])
    w0, h0 = round(a.shape[1] * k), round(a.shape[0] * k)
    t = math.radians(KITE7["turn"])
    dx, dy = info["joint"][0] * k - w0 / 2, info["joint"][1] * k - h0 / 2
    jx = cut.shape[1] / 2 + dx * math.cos(t) + dy * math.sin(t)
    jy = cut.shape[0] / 2 - dx * math.sin(t) + dy * math.cos(t)
    # on a canvas wider than the slide by PAD all round: the part of the kite past the edge still casts
    big = np.zeros((C.CH + 2 * PAD, C.CW + 2 * PAD, 4), np.float32)
    x0, y0 = round(JOINT7[0] * S - jx) + PAD, round(JOINT7[1] * S - jy) + PAD
    xa, ya = max(x0, 0), max(y0, 0)
    xb, yb = min(x0 + cut.shape[1], big.shape[1]), min(y0 + cut.shape[0], big.shape[0])
    big[ya:yb, xa:xb] = cut[ya - y0:yb - y0, xa - x0:xb - x0]
    big[..., 3] = np.clip(big[..., 3], 0, 1)
    return big


def kite_shadow(big):
    """Where the kite's shadow lands, HEIGHT along the sun, soft: worked out on the padded canvas, so
    nothing wraps round from the far edge, then cut to the slide."""
    al = big[..., 3]
    off = KITE7["height"]
    al = np.roll(al, (round(off * E.SUN[1] * S), round(off * E.SUN[0] * S)), (0, 1))
    return C.blur8(al, KITE7["soft"] * S)[PAD:-PAD, PAD:-PAD]


def slide():
    rng = random.Random(9)
    canvas, tex = C.ground()
    sky, white = SKY.sky_sheet(canvas, tex, rng, HORIZON7)
    ground = 1 - white

    # light: the sky even and bright from above; the ground sinks toward Ink away from the name
    yy, xx = np.mgrid[:C.CH, :C.CW]
    pool = np.exp(-((xx / S - GLOW["at"][0]) ** 2 + (yy / S - GLOW["at"][1]) ** 2) / (2 * GLOW["reach"] ** 2)).astype(np.float32)
    top = 1.04 - 0.10 * (yy / C.CH)
    canvas *= (sky * top + (1 - sky) * (GLOW["dark"] + (GLOW["lit"] - GLOW["dark"]) * pool))[..., None]
    np.maximum(canvas, P.INKf * 0.9, out=canvas)

    mask = C.f32(Image.open(os.path.join(ROOT, "build", "type_s07_v5b.png")))
    if mask.shape[:2] != (C.CH, C.CW):
        raise ValueError(f"type mask is {mask.shape[1]}x{mask.shape[0]}, expected {C.CW}x{C.CH}")
    name = mask[..., 1]
    line = E.line(NOTCH7, JOINT7, *STRING7) * (1 - name)         # it goes into the crotch, under the card's edge
    big = kite()
    kite_rgb, kite_al = big[PAD:-PAD, PAD:-PAD, :3], big[PAD:-PAD, PAD:-PAD, 3]

    # dots: quiet plum ink on the sky, wasabi on the ground; none under the type, the name, the line or the kite
    busy = np.maximum(np.maximum(name, mask[..., 0]), np.maximum(np.maximum(line, kite_al), white - sky))
    E.dot_field(canvas, tex, pool * (1 - sky) + sky, sky, np.zeros_like(sky), busy)

    # the name: a card of wasabi paper on the ground (as in the fourth version)
    E.shade(canvas, name, 8.0, 7.0, 0.34)
    E.shade(canvas, name, 3.0, 1.5, 0.64)
    sheet = C.wasabi_sheet()
    ys, xs = np.nonzero(name > 0.02)
    t0, l0 = ys.min(), xs.min()
    h, w = ys.max() + 1 - t0, xs.max() + 1 - l0
    sy, sx = (sheet.shape[0] - h) // 2, (sheet.shape[1] - w) // 2
    tone = E.on_canvas(sheet[sy:sy + h, sx:sx + w], l0, t0)
    b = 2
    hi = np.clip(name - np.roll(name, (b, b), (0, 1)), 0, 1)
    lo = np.clip(name - np.roll(name, (-b, -b), (0, 1)), 0, 1)
    tone = np.clip(tone * (0.96 + 0.05 * pool + 0.05 * hi - 0.17 * lo)[..., None], 0, 1)
    canvas[:] = canvas * (1 - name[..., None]) + tone * name[..., None]

    # the words: plum ink on the sky, cloud ink on the ground, with a little of the paper's grain
    ink = mask[..., 0:1]
    colour = (C.PLUMf * sky[..., None] + C.CLOUDf * (1 - sky[..., None])) * (0.94 + 0.06 * np.clip(tex, 0.6, 1.4))[..., None]
    canvas[:] = canvas * (1 - ink) + colour * ink
    title = open(os.path.join(ROOT, "build", "type_s07_v5b.txt"), encoding="utf-8").read()
    info = json.loads(title[title.index("{"):title.rindex("}") + 1])
    s = S07_V5B["slot"]
    left, base = info["slots"][0]
    E.word(canvas, E.paper(E.PAPER[PIXELS]["rgb"]), s["text"], left, base + s["rows"] * s["pitch"], s["pitch"], rng)

    # shadows on the paper (and on what is printed on it), far ones first. The kite flies HEIGHT over the
    # page: its shadow lands that far along the sun, soft, in the colour of the paper it falls on.
    sh = (kite_shadow(big) * KITE7["dark"])[..., None]
    tint = np.where(sky[..., None] > 0.5, SKY.SHADE, 0.2)
    canvas *= 1 - sh * (1 - tint)
    # the line's shadow starts under the line at the K and leaves it as the line climbs
    landing = (JOINT7[0] + KITE7["height"] * E.SUN[0], JOINT7[1] + KITE7["height"] * E.SUN[1])
    t = E.along(NOTCH7, landing)
    cast = E.line(NOTCH7, landing, STRING7[0], STRING7[0])
    u = np.clip(t / 0.12, 0, 1)
    cast = ((1 - u) * C.blur8(cast, 0.9 * S) + u * C.blur8(cast, 3.0 * S)) * np.clip(1 - t / 0.16, 0, 1)
    canvas *= 1 - 0.8 * (0.6 * cast * (1 - name))[..., None]

    # the kite, lit from above like the sky; then the line over its tissue, with a thin shadow on it
    canvas[:] = canvas * (1 - kite_al[..., None]) + np.clip(kite_rgb * 1.02, 0, 1) * kite_al[..., None]
    on_kite = np.roll(line, (round(2.2 * E.SUN[1] * S), round(2.2 * E.SUN[0] * S)), (0, 1)) * kite_al
    canvas *= 1 - 0.30 * C.blur8(on_kite, 0.7 * S)[..., None]
    ply = 0.92 + 0.08 * np.sin((xx + yy) * (2 * math.pi / (2.3 * S)))          # cotton, lightly twisted
    lit = (sky * 1.0 + (1 - sky) * (0.80 + 0.22 * pool))[..., None]
    canvas[:] = canvas * (1 - line[..., None]) + np.clip(C.CLOUDf * ply[..., None] * lit, 0, 1) * line[..., None]

    np.clip(canvas, 0, 1, out=canvas)
    im = Image.fromarray((canvas * 255 + 0.5).astype(np.uint8), "RGB")
    im.save(os.path.join(C.OUT, "slide-07@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(C.OUT, "slide-07.png"))
    P.guides(small).save(os.path.join(C.OUT, "slide-07-guides.png"))
    print("wrote", os.path.join(C.OUT, "slide-07.png"), "joint", JOINT7, "notch", tuple(round(v, 1) for v in NOTCH7),
          "lean", round(LEAN7, 3))


if __name__ == "__main__":
    slide()

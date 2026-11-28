"""One string through slides 01 to 06, so the carousel pulls the eye on from slide to slide.

The user drew it on a sheet of the six slides (25 Nov): "add a string. Like the way I have drawn to
connect the previous slides to make the people engaging." Then: it must match each slide's own string, go
round all the kites on slide 03, and have "the thing that usually has all of the ropes tied onto them".

Fourth build (25 Nov), after: "Lay it out here like this and don't use the bitmap use the real image with
the realistic version. And for the ropes that ... run almost all of the carousels, make it look like an
actual rope. It looks like just you drew it it doesn't have any rope textures."
  - The reel is the user's own realistic spool (assets/raw/spool_real.jpg, cut out by cut_spool.py), laid on
    slide 05 where their screenshot has it: the picture's frame from x 268 to 950.
  - The string is no longer drawn: a PHOTOGRAPH of a straight piece of cotton twine (rope_strip.py) is
    wrapped along the path, so its twist, its uneven edge and its loose fibres are real. Only what depends
    on the slide is added here: the sun (a lit side, a far side), the shadow on the paper, the colour of
    that slide's own string.

Route: off the wreck on 01, over "Eight" on 02, round the whole heap on 03 and up to where slide 04's own
cord comes in; down from the hand on 04, into 05 at the foot of the kite's line, along the ground and
under the spool; from the end of the spool's own loose twine over the swipe arrows, into 06 and up into
the fist.

It is one curve per piece in PANORAMA coordinates (X = 1080 x (slide - 1) + x), so it leaves each slide's
right edge exactly where it enters the next. It is laid over the finished 2x slides; nothing is recomposed.

Run:  python build/cut_spool.py ; python build/rope_strip.py        (once each)
      python build/thread_through.py [slides]      ->  out/thread/slide-0N.png (+ @2x), out/sheet-thread-01-06.png
The approved slides in out/ are not touched. The third build (drawn string, bitmap reel) is in build/_thread_v3/.
"""
import json, math, os, sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403

OUT = os.path.join(ROOT, "out")
DEST = os.path.join(OUT, "thread")
KITES = os.path.join(ROOT, "build", "kites")
LUMA = np.array([0.299, 0.587, 0.114], np.float32)
# the strings in the photographs, at their brightest (measured across each one)
STRAND = np.array((0.935, 0.850, 0.860), np.float32)     # slide 01, the wreck's loose line
CORD = np.array((0.990, 0.950, 0.930), np.float32)       # slide 04, the cord
TWINE = np.array(json.load(open(os.path.join(KITES, "rope_strip.json")))["colour"], np.float32)   # slide 05, the spool's own twine
THIN6 = np.array((0.970, 0.920, 0.950), np.float32)      # slide 06, the kite's line
# The light: up and a little left on every slide, about 50 degrees high (the hand's shadows on 04 and 06).
SHADOW_WAY = np.array((0.22, 0.975))                     # where a shadow falls on the paper
ELEV = math.radians(50.0)
AMBIENT, WRAP = 0.78, 0.35                               # white cotton: its far side is lit by the paper and by itself

# The spool on slide 05, where the user's screenshot has it: the picture's own frame (1377 x 768) runs from
# x 268 to 950; its top is 10 higher than in the screenshot, so the loop of twine ends 10 above the slide's
# lower edge instead of touching it.
SPOOL = {"at": (268.0, 1022.0), "width": 682.0}
_K = SPOOL["width"] / 1377.0


def on_spool(px, py):
    """A point of the spool's picture, in slide-05 units."""
    return (SPOOL["at"][0] + px * _K, SPOOL["at"][1] + py * _K)


def at(slide, x, y, w=None):
    """A point of the string on a slide; w: how thick the string is there (units), if it is fixed there."""
    return ((slide - 1) * W + x, y, w)


# Every piece: the points it passes through (some fix its thickness; in between it changes evenly); its
# colour and how opaque it is, each as (fraction of its length, value) stops; how high it hangs above the
# paper at either end and over what distance it comes down (units); what it goes under at either end
# ("skin": a hand, "reel": the spool, None: nothing); "fade": over what distance it appears at an end;
# "pin": panorama x where it must pass exactly where it is drawn (it meets a photographed string there).
PIECES = [
    {   # From the frayed end of the wreck's own loose line: one more slack loop over it, down the cover.
        # Over "Eight" on 02 (the gap between "Eight" and "of" is free from x 530 to 575). On 03 along
        # the ground, up the left of the heap, over its top, down between it and the "n" of "down" (a
        # corridor 50 to 70 wide), round its right side, then up to slide 04's line. (On 02 it must not run
        # round "Eight" like a drawn box: it leans in from the edge and its run over the word rises and
        # falls by 8 or so, always 45 clear of the letters.) On slide 04's white
        # sheet only the cord's shadow shows at the left edge, a grey band centred on y 952.5 and climbing
        # 0.7 per unit: this piece meets that band, lifting off the paper as it gets there.
        "pts": [at(1, 643, 624, 1.7), at(1, 631, 614), at(1, 619, 598), at(1, 622, 579), at(1, 645, 573), at(1, 667, 597),
                at(1, 688, 652, 2.2), at(1, 706, 722), at(1, 734, 792), at(1, 796, 856, 3.4), at(1, 882, 938), at(1, 976, 1070),
                at(1, 1040, 1066, 4.0), at(2, 0, 1030), at(2, 22, 962), at(2, 36, 890), at(2, 48, 836), at(2, 84, 800), at(2, 150, 786),
                at(2, 248, 801), at(2, 352, 784), at(2, 452, 790), at(2, 524, 812), at(2, 550, 862, 4.4), at(2, 553, 944), at(2, 572, 994),
                at(2, 640, 1010), at(2, 730, 1012), at(2, 815, 1032), at(2, 900, 1092), at(2, 1000, 1162), at(3, 0, 1205, 4.6),
                at(3, 120, 1238), at(3, 290, 1258), at(3, 384, 1260), at(3, 432, 1246), at(3, 451, 1204), at(3, 446, 1130),
                at(3, 458, 1030, 4.8), at(3, 500, 950), at(3, 580, 905), at(3, 680, 889), at(3, 764, 895), at(3, 808, 914),
                at(3, 836, 948), at(3, 855, 996), at(3, 868, 1052), at(3, 886, 1126, 5.4), at(3, 916, 1190), at(3, 968, 1168),
                at(3, 1032, 1052), at(4, 0, 953, 6.2), at(4, 60, 906)],
        "colour": [(0.0, STRAND), (0.10, STRAND), (0.30, CORD), (1.0, CORD)],
        "alpha": [(0.0, 0.88), (0.08, 0.94), (0.16, 1.0), (1.0, 1.0)],
        "lift": ((0.0, 1.0), (15.0, 240.0)), "under": (None, None), "stop": 3 * W, "pin": [3 * W],
    },
    {   # The cord again: out from under the ring finger on 04, hanging in the hand's shadow to the ground,
        # down the channel between the words and the swipe arrows (56 wide), under the arrows and up their
        # right side; into slide 05 at the foot of the kite's line (y 1196), then along the ground strip
        # and under the lower rim of the spool's far end plate.
        "pts": [at(4, 743, 886, 6.2), at(4, 740, 904), at(4, 737, 950), at(4, 757, 1004), at(4, 820, 1040), at(4, 900, 1064),
                at(4, 931, 1130, 5.8), at(4, 932, 1228), at(4, 958, 1298), at(4, 1010, 1322), at(4, 1050, 1296),
                at(4, 1070, 1244), at(5, 0, 1196, 5.0), at(5, 44, 1224), at(5, 112, 1246), at(5, 200, 1251),
                at(5, 286, 1241), at(5, 352, 1227), at(5, 398, 1212, 4.5), at(5, 424, 1198)],
        "colour": [(0.0, CORD), (0.55, CORD), (0.80, TWINE), (1.0, TWINE)], "alpha": [(0.0, 1.0), (1.0, 1.0)],
        "lift": ((24.0, 190.0), (0.0, 1.0)), "under": ("skin", "reel"), "fade": ((2.0, 10.0), None), "pin": [4 * W],
    },
    {   # On from the spool's own loose twine: it starts ON the photographed twine 40 before the picture's
        # right edge (and appears over 20, so there is no join), rises over the swipe arrows, comes down
        # their right side into slide 06, and climbs along the arm's shadow into the hollow of the fist.
        # (the first four points are the twine's own middle in the spool's picture, traced by cut_spool.py)
        "pts": [(4 * W + on_spool(1307.5, 406.6)[0], on_spool(1307.5, 406.6)[1], 4.4),
                (4 * W + on_spool(1337.5, 397.4)[0], on_spool(1337.5, 397.4)[1], None),
                (4 * W + on_spool(1357.5, 394.5)[0], on_spool(1357.5, 394.5)[1], None),
                (4 * W + on_spool(1376.5, 391.5)[0], on_spool(1376.5, 391.5)[1], 4.4),
                at(5, 978, 1211), at(5, 1010, 1210), at(5, 1040, 1226), at(5, 1060, 1262), at(5, 1070, 1296),
                at(6, 0, 1318, 4.0), at(6, 62, 1300), at(6, 140, 1262), at(6, 204, 1206), at(6, 228, 1162, 2.8), at(6, 236, 1130)],
        "colour": [(0.0, TWINE), (0.45, TWINE), (0.80, THIN6), (1.0, THIN6)], "alpha": [(0.0, 1.0), (1.0, 1.0)],
        "lift": ((0.0, 1.0), (16.0, 170.0)), "under": (None, "skin"), "fade": ((3.0, 22.0), (12.0, 22.0)),
    },
]
KITE_MASK = os.path.join(KITES, "s05_kite_mask.png")    # written by compose_rise.py: where the hero kite covers the paper
if S05.get("hero"):
    PIECES.append({
        # The kite's line (27 Nov): off the top of the spool's drum, straight up to where the hero kite's sticks
        # cross (layout.py KITE5). Taut: no unevenness, and it climbs evenly, so its shadow is a straight line
        # that lands in the kite's own shadow (a shadow falls height / tan(50 deg) along the sun).
        "pts": [at(5, *FOOT5, 2.6), at(5, (FOOT5[0] + KITE5["joint"][0]) / 2, (FOOT5[1] + KITE5["joint"][1]) / 2),
                at(5, *KITE5["joint"], 2.2)],
        "colour": [(0.0, TWINE), (0.5, TWINE), (1.0, THIN6)], "alpha": [(0.0, 1.0), (1.0, 1.0)],
        # It leaves the drum about as high as the spool's axle (88), so its shadow starts under the spool, not
        # beside the line (at height 0 the sharp pen drew a dark notch there)
        "lift": ((88.0, 1.0), (KITE5["drop"] * math.tan(ELEV), None)), "taut": True, "slack": 0.0,
        "under": ("reel", None), "kite": True,      # out from under the drum's top edge (a fade-in drew a needle tip)
    })


def spline(pts, step=0.5):
    """A smooth curve through the points (Catmull-Rom), sampled about every `step` units. Returns the
    points, the distance along the curve at each, and which sample each given point is."""
    xy = [p[:2] for p in pts]
    p = [xy[0]] + list(xy) + [xy[-1]]
    out, knots = [], []
    for i in range(1, len(p) - 2):
        a, b, c, d = (np.array(v, float) for v in p[i - 1:i + 3])
        c1, c2 = b + (c - a) / 6, c - (d - b) / 6
        n = max(2, int(np.hypot(*(c - b)) / step))
        knots.append(len(out))
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append((1 - t) ** 3 * b + 3 * (1 - t) ** 2 * t * c1 + 3 * (1 - t) * t ** 2 * c2 + t ** 3 * c)
    knots.append(len(out))
    out.append(np.array(xy[-1], float))
    out = np.array(out)
    dist = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(out, axis=0).T))])
    return out, dist, knots


def stops(table, frac):
    """A value (number or colour) read off (fraction, value) stops."""
    xs = [t[0] for t in table]
    vals = np.array([np.atleast_1d(np.asarray(t[1], np.float32)) for t in table])
    res = np.stack([np.interp(frac, xs, vals[:, c]) for c in range(vals.shape[1])], -1)
    return res[..., 0] if vals.shape[1] == 1 else res


def frames(pts):
    tang = np.gradient(pts, axis=0)
    tang /= np.maximum(np.hypot(tang[:, 0], tang[:, 1]), 1e-9)[:, None]
    return tang, np.stack([-tang[:, 1], tang[:, 0]], 1)


_PATHS = {}


def path(n):
    """Piece n as it lies: the curve through its points, with the small unevenness of a real cord put down
    by hand (it never lies in clean arcs), its thickness, its height above the paper, and how far along it
    each bit is in ROPE DIAMETERS (that is what the twist of the texture keeps step with)."""
    if n in _PATHS:
        return _PATHS[n]
    piece = PIECES[n]
    pts, dist, knots = spline(piece["pts"])
    fixed = [(dist[k], p[2]) for k, p in zip(knots, piece["pts"]) if p[2] is not None]
    width = np.interp(dist, [f[0] for f in fixed], [f[1] for f in fixed])
    total = dist[-1]
    rng = np.random.default_rng(100 + n)
    # no unevenness within 25 of either end, nor where it meets a photographed string
    calm = np.clip((np.minimum(dist, total - dist) - 25.0) / 70.0, 0, 1)
    for X in piece.get("pin", []):
        j = int(np.argmin(np.abs(pts[:, 0] - X)))
        calm *= np.clip((np.abs(dist - dist[j]) - 25.0) / 70.0, 0, 1)
    calm = calm * calm * (3 - 2 * calm)
    step = np.gradient(dist)
    sway = np.zeros(len(pts))
    for per_width, base, reach in ((9.0, 22.0, 0.45), (21.0, 45.0, 0.9), (45.0, 90.0, 1.5)):       # short kinks, long waves
        sway += reach * np.sin(np.cumsum(2 * math.pi * step / (per_width * width + base)) + rng.uniform(0, 2 * math.pi))
    pts = pts + frames(pts)[1] * (sway * calm * piece.get("slack", 1.0))[:, None]
    dist = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(pts, axis=0).T))])
    total = dist[-1]
    (h0, d0), (h1, d1) = piece["lift"]
    d1 = total if d1 is None else d1                     # None: over the whole piece
    pw = piece.get("lift_power", 1.6)                    # 1.6: a hanging cord comes down in a curve; 1: a taut line
    lift = np.maximum(h0 * np.clip(1 - dist / max(d0, 1e-6), 0, 1) ** pw, h1 * np.clip(1 - (total - dist) / max(d1, 1e-6), 0, 1) ** pw)
    if piece.get("taut"):                                # a taut line: straight from one height to the other
        lift = h0 + (h1 - h0) * dist / total
    tang, norm = frames(pts)
    along = np.concatenate([[0], np.cumsum(np.diff(dist) / ((width[:-1] + width[1:]) / 2))]) + rng.uniform(0, 40)
    _PATHS[n] = {"pts": pts, "dist": dist, "width": width, "lift": lift, "tang": tang, "norm": norm, "along": along}
    return _PATHS[n]


_TEX = None


def rope_tex():
    """The photographed twine (rope_strip.py), at several sizes: for each, the diameter of the twine in its
    pixels, its brightness (times its coverage) and its coverage. A strip is 1.5 diameters high, the twine
    in the middle, and repeats along its length."""
    global _TEX
    if _TEX is None:
        strip = Image.open(os.path.join(KITES, "rope_strip.png"))
        im = np.asarray(strip, np.float32) / 255
        info = json.load(open(os.path.join(KITES, "rope_strip.json")))
        # Where the string is thicker than the spool's twine was in its picture (8.4 px), the strip is enlarged
        # and goes soft. For those sizes its grain is crisped a little (an unsharp mask on the brightness),
        # so the lumps and the twist of the twine still show.
        crisp = np.asarray(strip.getchannel("R").filter(ImageFilter.UnsharpMask(radius=2.4, percent=110, threshold=0)), np.float32) / 255
        al = im[..., 3]
        _TEX = []
        for d in (2.6, 3.9, 5.8, 8.7, 13.0, 19.5):
            k = d / info["diameter"]
            size = (max(8, round(im.shape[1] * k)), max(3, round(im.shape[0] * k)))
            la = (crisp if d > 8.0 else im[..., 0]) * al
            pair = [np.asarray(Image.fromarray(v, "F").resize(size, Image.LANCZOS), np.float32) for v in (la, al)]
            _TEX.append((size[1] / 1.5, pair[0], np.clip(pair[1], 0, 1)))
    return _TEX


def texture(u, v, diameter):
    """The twine's brightness and coverage at `u` diameters along and `v` diameters off its middle, for a
    twine `diameter` pixels thick on the canvas (read from the two nearest sizes of the strip)."""
    tex = rope_tex()
    sizes = np.array([t[0] for t in tex])
    pos = np.clip(np.interp(np.log(np.clip(diameter, sizes[0], sizes[-1])), np.log(sizes), np.arange(len(sizes))), 0, len(sizes) - 1)
    lo = np.clip(np.floor(pos).astype(int), 0, len(sizes) - 2)
    mix = (pos - lo).astype(np.float32)
    light, cover = np.zeros(len(u), np.float32), np.zeros(len(u), np.float32)
    for level in range(len(tex)):
        for part, weight in ((lo == level, 1 - mix), (lo + 1 == level, mix)):
            if not part.any():
                continue
            d, la, al = tex[level]
            h, w = al.shape
            x = (u[part] * d) % w
            y = np.clip((v[part] + 0.75) * d - 0.5, 0, h - 1.001)
            x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
            fx, fy = (x - x0).astype(np.float32), (y - y0).astype(np.float32)
            x1 = (x0 + 1) % w
            for src, dst in ((la, light), (al, cover)):
                top = src[y0, x0] * (1 - fx) + src[y0, x1] * fx
                bot = src[y0 + 1, x0] * (1 - fx) + src[y0 + 1, x1] * fx
                dst[part] += weight[part] * (top * (1 - fy) + bot * fy)
    return light / np.maximum(cover, 1e-3), np.clip(cover, 0, 1)


def layers(n, slide):
    """Everything about piece n on one slide, as full-canvas maps at 2x: its coverage, how bright each bit
    of it is (the photographed twine, lit by this slide's sun), how far along the piece each bit is, and its
    shadow on the paper. None if it is not on this slide."""
    piece, P = PIECES[n], path(n)
    pts, dist, width = P["pts"], P["dist"], P["width"]
    x0 = (slide - 1) * W
    keep = (pts[:, 0] > x0 - 40) & (pts[:, 0] < x0 + W + 40)
    if piece.get("stop") is not None:                    # a piece that hands over to a photographed string at a seam:
        if x0 >= piece["stop"]:                          # it is not laid on the slide beyond, and on its own slide it
            return None                                  # runs off the edge rather than ending on it
        keep &= pts[:, 0] <= piece["stop"] + 40
    idx = np.nonzero(keep)[0]
    if len(idx) < 4:
        return None
    hc, wc = H * S, W * S
    # every pixel near the piece: which sample of the curve is nearest, and where the pixel lies along and
    # across the curve there
    best = np.full((hc, wc), 1e9, np.float32)
    own = np.zeros((hc, wc), np.int32)
    al, ac = np.zeros((hc, wc), np.float32), np.zeros((hc, wc), np.float32)
    rad = int(math.ceil((width[idx].max() * 0.80 + 1.0) * S))
    oy, ox = np.mgrid[-rad:rad + 1, -rad:rad + 1].astype(np.float32)
    for i in idx:
        cx, cy = (pts[i, 0] - x0) * S - 0.5, pts[i, 1] * S - 0.5
        ix, iy = int(round(cx)), int(round(cy))
        xa, ya = ix - rad, iy - rad
        if xa + 2 * rad < 0 or ya + 2 * rad < 0 or xa >= wc or ya >= hc:
            continue
        sx, sy = slice(max(0, -xa), 2 * rad + 1 - max(0, xa + 2 * rad + 1 - wc)), slice(max(0, -ya), 2 * rad + 1 - max(0, ya + 2 * rad + 1 - hc))
        view = (slice(max(ya, 0), min(ya + 2 * rad + 1, hc)), slice(max(xa, 0), min(xa + 2 * rad + 1, wc)))
        dx, dy = ox[sy, sx] + (ix - cx), oy[sy, sx] + (iy - cy)
        d2 = dx * dx + dy * dy
        m = d2 < best[view]
        if not m.any():
            continue
        best[view][m] = d2[m]
        own[view][m] = i
        al[view][m] = (dx * P["tang"][i, 0] + dy * P["tang"][i, 1])[m]
        ac[view][m] = (dx * P["norm"][i, 0] + dy * P["norm"][i, 1])[m]
    sel = best < rad * rad
    i = own[sel]
    thick = width[i] * S                                  # the twine's diameter on the canvas, pixels
    v = ac[sel] / thick
    inside = np.abs(v) < 0.74
    light, cov = texture(P["along"][i] + al[sel] / thick, np.clip(v, -0.74, 0.74), thick)
    cov = cov * inside
    cov = np.where(i == 0, cov * np.clip(al[sel] + 0.5, 0, 1), cov)                      # a cut end at either end of the piece
    cov = np.where(i == len(pts) - 1, cov * np.clip(0.5 - al[sel], 0, 1), cov)
    # the sun on a round cord: the photograph is evenly lit, so this is all the modelling there is
    across = np.clip(v * 2, -1, 1)
    facing = -(P["norm"][i] @ SHADOW_WAY)                                                 # +1: this side of the cord faces the light
    lit = across * facing * math.cos(ELEV) + np.sqrt(1 - across * across) * math.sin(ELEV)
    form = lambda q: AMBIENT + (1 - AMBIENT) * np.clip((q + WRAP) / (1 + WRAP), 0, 1)
    light = light * form(lit) / form(math.sin(ELEV))
    cover, shade, far = (np.zeros((hc, wc), np.float32) for _ in range(3))
    cover[sel], shade[sel], far[sel] = cov, light, dist[i] / dist[-1]

    # its shadow on the paper: the cord's own width, pushed away from the sun by its height (its radius, and
    # however far it hangs above the paper), sharp where it lies, softer the higher it hangs
    shadows = [Image.new("L", (wc, hc), 0) for _ in range(3)]
    pens = [ImageDraw.Draw(im) for im in shadows]
    reach = 1 / math.tan(ELEV)
    for a, b in zip(idx[:-2:2], idx[2::2]):
        if b - a != 2:
            continue
        h = P["lift"][a]
        ends = [tuple((pts[q] - (x0, 0) + SHADOW_WAY * reach * (width[q] / 2 + P["lift"][q])) * S) for q in (a, b)]
        pens[0 if h < 3.5 else (1 if h < 10 else 2)].line(ends, fill=255, width=max(1, round(width[a] * 1.05 * S)))
    soft = lambda im, r: np.asarray(im.filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
    sh = 0.64 * soft(shadows[0], 0.45 * S) + 0.46 * soft(shadows[1], 2.4 * S) + 0.34 * soft(shadows[2], 5.5 * S)
    return {"cover": cover, "light": shade, "far": far, "shadow": np.clip(sh, 0, 1), "ends": (pts[0], pts[-1])}


def hides(a, centre, reach=45.0):
    """Where the picture has a hand near `centre` (units on this slide): the string is cut there, so it
    goes under it."""
    lum = a @ LUMA
    mx = np.maximum(a.max(2), 1e-3)
    m = ((a[..., 0] - a[..., 2]) / mx > 0.38) & (lum > 0.17)       # lit skin; a warm shadow on the paper is not a hand
    m = Image.fromarray((m * 255).astype(np.uint8), "L")
    m = m.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.MinFilter(9))       # nails and highlights are paler: close over them
    m = np.asarray(m.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8)), np.float32) / 255
    yy, xx = np.mgrid[:a.shape[0], :a.shape[1]]
    near = np.clip(1.5 - np.hypot(xx / S - centre[0], yy / S - centre[1]) / reach, 0, 1)
    return np.clip(m * 1.4, 0, 1) * np.clip(near * 2, 0, 1)


def daylight(a, cover):
    """How much light reaches the ground under the string, 0.4 to 1, read from the plum sheet itself:
    where the sheet is darker than it is in the open (a cast shadow, the dark outside the cover's
    spotlight), the string is that much darker too. On anything that is not the plum sheet: 1."""
    lum = a @ LUMA
    plum = (a[..., 0] > a[..., 1] + 0.012) & (a[..., 2] > a[..., 1] - 0.004) & (lum < 0.34)
    soft = lambda v, s: np.asarray(Image.fromarray(np.clip(v * 255, 0, 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(s)), np.float32) / 255
    den = soft(plum.astype(np.float32), 5 * S)
    ground = soft(lum * plum, 5 * S) / np.maximum(den, 1e-3)
    on = (cover > 0.5) & (den > 0.6)
    if on.sum() < 50:
        return np.ones_like(lum)
    open_air = float(np.percentile(ground[on], 80))
    f = np.clip(ground / max(open_air, 1e-3), 0.40, 1.0)
    return np.where(den > 0.35, f, 1.0) ** 0.85


def spool_on(a):
    """Lay the user's spool on slide 05: its shadow on the papers, then the cut-out. Returns the picture
    and the spool's outline (for the string that ends under it)."""
    cut = np.asarray(Image.open(os.path.join(KITES, "spool.png")), np.float32) / 255
    size = (round(SPOOL["width"] * S), round(SPOOL["width"] * S * cut.shape[0] / cut.shape[1]))
    pm = np.dstack([cut[..., :3] * cut[..., 3:4], cut[..., 3:4]])
    pm = np.asarray(Image.fromarray((pm * 255 + 0.5).astype(np.uint8), "RGBa").resize(size, Image.LANCZOS), np.float32) / 255
    hc, wc = a.shape[:2]
    x, y = round(SPOOL["at"][0] * S), round(SPOOL["at"][1] * S)
    rgb, alpha = np.zeros((hc, wc, 3), np.float32), np.zeros((hc, wc), np.float32)
    hh, ww = min(size[1], hc - y), min(size[0], wc - x)
    rgb[y:y + hh, x:x + ww], alpha[y:y + hh, x:x + ww] = pm[:hh, :ww, :3], pm[:hh, :ww, 3]

    def moved(v, dx, dy, blur):
        im = Image.fromarray((np.clip(v, 0, 1) * 255).astype(np.uint8), "L")
        im = im.transform(im.size, Image.AFFINE, (1, 0, -dx * S, 0, 1, -dy * S), Image.BILINEAR)
        return np.asarray(im.filter(ImageFilter.GaussianBlur(blur * S)), np.float32) / 255

    # the reel itself (the picture without its thin twine) throws the longer, softer shadow; everything,
    # the twine too, has a tight one where it touches the paper
    body = Image.fromarray((alpha * 255).astype(np.uint8), "L").filter(ImageFilter.MinFilter(6 * S + 1)).filter(ImageFilter.MaxFilter(6 * S + 1))
    body = np.asarray(body, np.float32) / 255
    long_shadow = moved(body, *(SHADOW_WAY * 11.0), 4.5) * 0.46
    twine = np.clip(alpha - body, 0, 1)
    tight = np.maximum(moved(twine, *(SHADOW_WAY * 2.1), 0.45) * 0.62, moved(body, *(SHADOW_WAY * 3.0), 1.2) * 0.50)
    dark = 1 - (1 - long_shadow) * (1 - tight)
    out = a * (1 - dark * (1 - alpha))[..., None]
    out = out * (1 - alpha[..., None]) + rgb
    return out, alpha


def thread(slide, name=None):
    """name: another base of the same slide in out/ (e.g. slide-05-notext); written under the same name."""
    name = name or "slide-%02d" % slide
    src = os.path.join(OUT, name + "@2x.png")
    a = np.asarray(Image.open(src).convert("RGB"), np.float32) / 255
    spool = None
    if slide == 5:
        a, spool = spool_on(a)
    out = a.copy()
    x0 = (slide - 1) * W
    drawn = slide == 5
    for n, piece in enumerate(PIECES):
        ly = layers(n, slide)
        if ly is None or ly["cover"].max() < 0.01:
            continue
        cover, shadow = ly["cover"], ly["shadow"]
        for end, kind, fade in zip(ly["ends"], piece["under"], piece.get("fade", (None, None))):
            if kind == "reel" and spool is None:         # the spool is on slide 05 only
                continue
            if (kind or fade) and x0 - 80 < end[0] < x0 + W + 80:
                if kind:
                    hid = spool if kind == "reel" else hides(a, (end[0] - x0, end[1]))
                    cover = cover * (1 - hid)
                    shadow = shadow * (1 - hid)
                if fade:
                    yy, xx = np.mgrid[:a.shape[0], :a.shape[1]]
                    near = np.clip((np.hypot(xx / S - (end[0] - x0), yy / S - end[1]) - fade[0]) / (fade[1] - fade[0]), 0, 1)
                    cover = cover * near ** 0.8
                    shadow = shadow * near
        if piece.get("kite") and os.path.exists(KITE_MASK):
            # under the kite the paper is hidden: where the line crosses the tissue its shadow falls on the
            # tissue, right beside it (it is tied to it), not on the paper below
            km = np.asarray(Image.open(KITE_MASK), np.float32) / 255
            touch = np.roll(cover, (round(2.2 * SHADOW_WAY[1] * S), round(2.2 * SHADOW_WAY[0] * S)), (0, 1))
            touch = np.asarray(Image.fromarray((np.clip(touch, 0, 1) * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(0.7 * S)), np.float32) / 255
            shadow = shadow * (1 - km) + 0.55 * touch * km
        light = daylight(a, cover)
        out *= 1 - (shadow * (1 - cover) * (0.45 + 0.55 * light))[..., None]      # a shadow inside a shadow adds little
        far = ly["far"]
        colour = stops(piece["colour"], far) * (ly["light"] * light)[..., None]
        cover = cover * stops(piece["alpha"], far)
        out = out * (1 - cover[..., None]) + np.clip(colour, 0, 1) * cover[..., None]
        drawn = True
    im = Image.fromarray(np.clip(out * 255 + 0.5, 0, 255).astype(np.uint8), "RGB")
    os.makedirs(DEST, exist_ok=True)
    im.save(os.path.join(DEST, name + "@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(DEST, name + ".png"))
    return small, drawn


def seams():
    """Where every piece crosses a slide boundary: the heights agree on both sides by construction."""
    for n in range(len(PIECES)):
        pts = path(n)["pts"]
        for k in range(1, 6):
            for q in np.nonzero((pts[:-1, 0] < k * W) & (pts[1:, 0] >= k * W))[0]:
                print("piece %d crosses %02d|%02d at y %.1f" % (n, k, k + 1, pts[q, 1]))


if __name__ == "__main__":
    # arguments: slide numbers, or names of other bases such as slide-05-notext (the number is read from the name)
    which = [(int(v), None) if v.isdigit() else (int(v[6:8]), v) for v in sys.argv[1:]] or [(n, None) for n in range(1, 7)]
    seams()
    for n, name in which:
        _, drawn = thread(n, name)
        print(name or "slide %02d" % n, "threaded" if drawn else "unchanged")
    w, h = 360, 450
    row = Image.new("RGB", (6 * w, h), (20, 12, 16))                             # no gaps: the string must run on
    for i in range(6):
        row.paste(Image.open(os.path.join(DEST, "slide-%02d.png" % (i + 1))).resize((w, h), Image.LANCZOS), (i * w, 0))
    row.save(os.path.join(OUT, "sheet-thread-01-06.png"))
    print("wrote", os.path.join(OUT, "sheet-thread-01-06.png"))

# Median leather colour of a frame's bag area vs the bag's true colour, as CIE76 dE (L*a*b*, D65).
#   python -I bagcolour.py <frame.jpg> <CODE> x0,y0,x1,y1 [x0,y0,x1,y1 ...]
# Boxes are in the frame's own pixels, drawn on plain leather (no hardware, logo or highlight). Inside each box only
# pixels within dE 30 of the real colour count, so a strap edge or the background does not drag the median.
# Target (26 Nov): the real shoot in true colour (refs\true_colour.json), no longer the studio packshot, which was
# matched to the BT.2020-read-as-sRGB misread (and, for the cream 90's, retouched lighter and duller on top).
import json, os, statistics as st, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(HERE)


def lab(c):
    def lin(u):
        u /= 255
        return u / 12.92 if u <= 0.04045 else ((u + 0.055) / 1.055) ** 2.4
    r, g, b = map(lin, c)
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    f = lambda t: t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
    return (116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z)))


def de(a, b):
    return sum((p - q) ** 2 for p, q in zip(a, b)) ** 0.5


def srgb(lab_):
    """L*a*b* (D65) -> sRGB 0-255 floats, the inverse of lab()."""
    fy = (lab_[0] + 16) / 116; fx, fz = fy + lab_[1] / 500, fy - lab_[2] / 200
    inv = lambda t: t ** 3 if t ** 3 > 0.008856 else (t - 16 / 116) / 7.787
    x, y, z = inv(fx) * 0.95047, inv(fy), inv(fz) * 1.08883
    rgb = (3.2406 * x - 1.5372 * y - 0.4986 * z, -0.9689 * x + 1.8758 * y + 0.0415 * z, 0.0557 * x - 0.2040 * y + 1.0570 * z)
    enc = lambda u: 12.92 * u if u <= 0.0031308 else 1.055 * max(u, 0) ** (1 / 2.4) - 0.055
    return tuple(min(max(enc(u), 0), 1) * 255 for u in rgb)


def real_colour(code):
    """The bag's true colour: median of the real shoot read BT.2020 -> sRGB (refs\\true_colour.json, from build_refs.py).
    Falls back to the studio packshot in refs\\<CODE>\\bag-1-front.jpg if the file is missing."""
    tc = os.path.join(BASE, "refs", "true_colour.json")
    if os.path.exists(tc):
        return srgb(json.load(open(tc))[code])
    return packshot_colour(code)


def packshot_colour(code):
    r = Image.open(os.path.join(BASE, "refs", code, "bag-1-front.jpg")).convert("RGB")
    r.thumbnail((600, 600))
    px = [p for p in r.getdata() if 25 < max(p) < 215 and (max(p) - min(p)) / max(p) > 0.12] if code not in ("90K", "MB", "CB") \
        else [p for p in r.getdata() if max(p) < 70]   # black leather: the dark pixels
    return tuple(st.median(ch) for ch in zip(*px))


if __name__ == "__main__":
    f, code, boxes = sys.argv[1], sys.argv[2], [tuple(map(int, b.split(","))) for b in sys.argv[3:]]
    im = Image.open(f).convert("RGB")
    ref = real_colour(code); rl = lab(ref)
    px = []
    for b in boxes:
        px += [p for p in im.crop(b).getdata() if de(lab(p), rl) < 30]
    if len(px) < 50:
        sys.exit("too few leather pixels in the boxes (%d)" % len(px))
    m = tuple(st.median(ch) for ch in zip(*px))
    ml = lab(m)
    print("%s  real #%02X%02X%02X  frame #%02X%02X%02X  dE %.1f  (dL %+.1f da %+.1f db %+.1f)  n=%d" % (
        os.path.basename(f), *map(int, ref), *map(int, m), de(ml, rl), ml[0] - rl[0], ml[1] - rl[1], ml[2] - rl[2], len(px)))

# Moves a frame's bag leather toward the real packshot colour, only on the bag.
#   python -I fixcolour.py <frame.jpg> <CODE> --bag x0,y0,x1,y1 --sample x0,y0,x1,y1 [--sample ...] [--k 0.6] [--l 0.35]
#          [--poly x,y,... ] [--line w:x,y,...] [--out f.jpg]
# The a*/b* (hue and chroma) drift is removed in full; only --l of the lightness gap is closed, because a lit scene
# is meant to be lighter or darker than a white-background packshot. The mask is the pixels inside --bag within a
# soft dE of the frame's own leather colour, feathered 2 px, so hardware, logo, skin and set stay as they are.
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bagcolour as bc

M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
WP = np.array([0.95047, 1.0, 1.08883])


def to_lab(rgb):
    c = rgb / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    xyz = c @ M.T / WP
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def to_rgb(lab):
    fy = (lab[..., 0] + 16) / 116
    fx, fz = fy + lab[..., 1] / 500, fy - lab[..., 2] / 200
    f = np.stack([fx, fy, fz], -1)
    xyz = np.where(f ** 3 > 0.008856, f ** 3, (f - 16 / 116) / 7.787) * WP
    c = xyz @ np.linalg.inv(M).T
    c = np.where(c <= 0.0031308, 12.92 * c, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - 0.055)
    return np.clip(c * 255 + 0.5, 0, 255).astype(np.uint8)


def box(s):
    return tuple(int(v) for v in s.split(","))


if __name__ == "__main__":
    a = sys.argv
    f, code = a[1], a[2]
    bag = box(a[a.index("--bag") + 1])
    samples = [box(a[i + 1]) for i, v in enumerate(a) if v == "--sample"]
    kl = float(a[a.index("--l") + 1]) if "--l" in a else 0.35
    out = a[a.index("--out") + 1] if "--out" in a else os.path.splitext(f)[0] + "-cc.jpg"
    rgb = np.asarray(Image.open(f).convert("RGB")).astype(np.float64)
    lab = to_lab(rgb)
    ref = np.array(bc.lab(bc.real_colour(code)))
    pick = np.concatenate([lab[y0:y1, x0:x1].reshape(-1, 3) for x0, y0, x1, y1 in samples])
    pick = pick[np.linalg.norm(pick - ref, axis=1) < 30]
    if len(pick) < 50:
        sys.exit("too few leather pixels in the samples")
    m = np.median(pick, axis=0)
    kab = float(a[a.index("--k") + 1]) if "--k" in a else 0.6   # a full shift reads grey against a warm set
    shift = np.array([kl * (ref[0] - m[0]), kab * (ref[1] - m[1]), kab * (ref[2] - m[2])])
    # Candidates: near the leather in hue (a*, b*) and not far in lightness, inside the bag box. Then keep only the
    # candidates connected to the sample boxes, so a backdrop of a similar colour is never touched.
    dab_ = np.hypot(lab[..., 1] - m[1], lab[..., 2] - m[2])
    dl_ = np.abs(lab[..., 0] - m[0])
    cand = (dab_ < 7) & (dl_ < 28)
    inside = np.zeros(cand.shape, bool); x0, y0, x1, y1 = bag; inside[y0:y1, x0:x1] = True
    cand &= inside
    seed = np.zeros(cand.shape, bool)
    for sx0, sy0, sx1, sy1 in samples:
        seed[sy0:sy1, sx0:sx1] = True
    grow = seed & cand
    # Outlines, for beige or black leather beside a wall, knit or coat of the same colour, where growing by colour leaks:
    #   --poly x,y,x,y,...      a filled polygon (bag body), any number
    #   --line w:x,y,x,y,...    a polyline w px wide (a handle or strap), any number
    # With outlines the mask is the colour candidates inside them; no growing, so handles past metal clips are included.
    polys = [[float(v) for v in a[i + 1].split(",")] for i, v in enumerate(a) if v == "--poly"]
    lines = [(float(a[i + 1].split(":")[0]), [float(v) for v in a[i + 1].split(":")[1].split(",")]) for i, v in enumerate(a) if v == "--line"]
    if polys or lines:
        o = Image.new("L", (cand.shape[1], cand.shape[0]), 0); dr = ImageDraw.Draw(o)
        for p in polys:
            dr.polygon(list(zip(p[0::2], p[1::2])), fill=255)
        for wd, p in lines:
            dr.line(list(zip(p[0::2], p[1::2])), fill=255, width=int(wd), joint="curve")
        grow = cand & (np.asarray(o) > 0)
    for _ in range(0 if (polys or lines) else 400):
        g = np.asarray(Image.fromarray((grow * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
        g &= cand
        if g.sum() == grow.sum():
            break
        grow = g
    w = np.clip(1 - (dab_ - 4) / 3, 0, 1) * grow    # soft edge in hue, so seams and shadows blend
    w = np.asarray(Image.fromarray((w * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(np.float64) / 255
    new = to_rgb(lab + w[..., None] * shift)
    Image.fromarray(new).save(out, quality=95, subsampling=0)
    after = np.median(np.concatenate([to_lab(new.astype(np.float64))[y0:y1, x0:x1].reshape(-1, 3) for x0, y0, x1, y1 in samples]), axis=0)
    dab = lambda v: float(np.hypot(v[1] - ref[1], v[2] - ref[2]))
    print("%s  shift dL %+.1f da %+.1f db %+.1f | chroma drift %.1f -> %.1f | mask %.0f%% of bag box -> %s" % (
        os.path.basename(f), *shift, dab(m), dab(after), 100 * w[y0:y1, x0:x1].mean(), out))
    # a mask preview next to the result, for the eye check
    pv = Image.fromarray(np.concatenate([new, (np.repeat(w[..., None], 3, -1) * 255).astype(np.uint8)], 1))
    pv.thumbnail((1400, 1000)); pv.save(os.path.splitext(out)[0] + "-mask.jpg", quality=80)

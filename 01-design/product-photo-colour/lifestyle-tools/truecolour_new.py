# True colour for frames made after finals-v4 (no earlier correction to recover a mask from). Same colour move as
# truecolour_v2.py (hue turned and chroma scaled in LCh so the leather lands K_AB of the way to the true a*b*, plus K_L
# of the L* gap), with the bag mask built here: soft colour key around the frame's own leather, kept only where it
# connects to the sample boxes, minus --not polygons (hands, look-alike props), plus traced straps keyed to their own
# colour. numpy + pillow only. Writes new files only.
#   python -I truecolour_new.py <frame.jpg> <CODE> --sample x0,y0,x1,y1 [--sample ...] --out qc\v2\<id>-cc.jpg
#          [--within x,y,...]   the bag's outline: nothing outside it moves (sets of the same colour as the leather)
#          [--not x,y,...]      polygons that never move (a hand on the bag)
#          [--line w:x,y,...] [--poly x,y,...]   straps and shaded panels the key misses, keyed to their own colour
#          [--dl 28] [--hue 0]  L* range of the key; hue limit in degrees (0 = off), drops skin on red leather
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fixcolour import to_lab, to_rgb

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TRUE = json.load(open(os.path.join(BASE, "refs", "true_colour.json")))
K_AB, K_L = 0.85, 0.35


def gblur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float64) / 255


def key(O, ref, dab_full, dl_full):
    """1 near ref, fading to 0 over 4 a*b* units and 8 L* units past the full-strength range (as truecolour_v2)."""
    return np.clip((dab_full + 4 - np.hypot(O[..., 1] - ref[1], O[..., 2] - ref[2])) / 4, 0, 1) * \
        np.clip((dl_full + 8 - np.abs(O[..., 0] - ref[0])) / 8, 0, 1)


def connected(cand, seed):
    g = seed & cand
    for _ in range(600):
        n = (np.asarray(Image.fromarray((g * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0) & cand
        if n.sum() == g.sum():
            break
        g = n
    return g


def recolour(lab, w, m, t):
    goal = m[1:] + K_AB * (np.array(t[1:]) - m[1:])
    cs = np.hypot(*goal) / np.hypot(m[1], m[2]); dh = np.arctan2(goal[1], goal[0]) - np.arctan2(m[2], m[1])
    L, C, h = lab[..., 0], np.hypot(lab[..., 1], lab[..., 2]), np.arctan2(lab[..., 2], lab[..., 1])
    out = np.stack([L + K_L * (t[0] - m[0]), C * cs * np.cos(h + dh), C * cs * np.sin(h + dh)], -1)
    return lab * (1 - w[..., None]) + out * w[..., None], float(cs), float(np.degrees(dh))


def boxes(flag):
    return [tuple(int(v) for v in a[i + 1].split(",")) for i, v in enumerate(a) if v == flag]


if __name__ == "__main__":
    a = sys.argv
    f, code = a[1], a[2]
    out = a[a.index("--out") + 1] if "--out" in a else None
    if not out:
        sys.exit("--out is required (new files only)")
    if os.path.exists(out):
        sys.exit("%s exists: pick a new name" % out)
    rgb = np.asarray(Image.open(f).convert("RGB")).astype(np.float64)
    O = to_lab(rgb); H, W = O.shape[:2]
    t = np.array(TRUE[code])
    samples = boxes("--sample")
    px = np.concatenate([O[y0:y1, x0:x1].reshape(-1, 3) for x0, y0, x1, y1 in samples])
    m = np.median(px, 0)
    m = np.median(px[np.linalg.norm(px - m, axis=1) < 15], 0)      # drop stitch, logo and highlight pixels
    dl = float(a[a.index("--dl") + 1]) if "--dl" in a else 28.0
    hue_tol = float(a[a.index("--hue") + 1]) if "--hue" in a else 0.0

    def poly(flag_index):
        p = [float(u) for u in a[flag_index + 1].split(",")]
        o = Image.new("L", (W, H), 0); ImageDraw.Draw(o).polygon(list(zip(p[0::2], p[1::2])), fill=255)
        return np.asarray(o) > 0

    def huekey(ref):
        if hue_tol <= 0:
            return 1.0
        d = np.degrees(np.abs(np.angle(np.exp(1j * (np.arctan2(O[..., 2], O[..., 1]) - np.arctan2(ref[2], ref[1]))))))
        return np.clip((hue_tol + 6 - d) / 6, 0, 1)

    outlines = [poly(i) for i, v in enumerate(a) if v == "--within"]
    within = np.logical_or.reduce(outlines) if outlines else np.ones((H, W), bool)
    w = key(O, m, 6, dl) * huekey(m) * within
    seed = np.zeros((H, W), bool)
    for x0, y0, x1, y1 in samples:
        seed[y0:y1, x0:x1] = True
    body = connected(w > 0.3, seed)
    body = np.asarray(Image.fromarray((body * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    w = w * body
    C = np.hypot(O[..., 1], O[..., 2])
    for i, v in enumerate(a):
        if v in ("--line", "--poly"):
            if v == "--line":
                wd, pts = a[i + 1].split(":"); p = [float(u) for u in pts.split(",")]
                o = Image.new("L", (W, H), 0); ImageDraw.Draw(o).line(list(zip(p[0::2], p[1::2])), fill=255, width=int(wd), joint="curve")
                r = np.asarray(o) > 0
            else:
                r = poly(i)
            ref = np.median(O[r & (C > 4)], 0)       # leaves metal rings and clips out of the reference
            w = np.maximum(w, key(O, ref, 8, dl) * huekey(ref) * r)
    for i, v in enumerate(a):
        if v == "--not":
            w = w * ~poly(i)
    w = gblur(w, 0.8)
    new_lab, cs, dh = recolour(O, w, m, t)
    new = to_rgb(new_lab)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    Image.fromarray(new).save(out, quality=95, subsampling=0)
    after = to_lab(new.astype(np.float64))
    pa = np.concatenate([after[y0:y1, x0:x1].reshape(-1, 3) for x0, y0, x1, y1 in samples])
    ma = np.median(pa[np.linalg.norm(pa - np.median(pa, 0), axis=1) < 15], 0)
    dab = lambda v: float(np.hypot(v[1] - t[1], v[2] - t[2]))
    print("%s  a*b* off true %.1f -> %.1f | L* %.1f -> %.1f (true %.1f) | chroma x%.2f, hue %+.1f deg | mask %.1f%% of frame -> %s" % (
        os.path.basename(f), dab(m), dab(ma), m[0], ma[0], t[0], cs, dh, 100 * w.mean(), out))
    pv = Image.fromarray(np.concatenate([rgb.astype(np.uint8), new, (np.repeat(w[..., None], 3, -1) * 255).astype(np.uint8)], 1))
    pv.thumbnail((1500, 700)); pv.save(os.path.splitext(out)[0] + "-mask.jpg", quality=80)

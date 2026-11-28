# Replaces the misspelled logo text Gemini draws on a bag with the bag's real BAG BRAND stamp, lifted off the
# product photo of the same colourway (refs\stamps\, made by make_stamps.py). No font: the letters are the photo's.
#   python -I logofix.py <in.jpg> <out.jpg> <spec> --code MB [--ink light|dark] [--scale 2]
# spec, in <in> pixels, either a tight box "x0,y0,x1,y1" around the drawn text, or a line "xL,yL,xR,yR,h": the centre
# of the first and last letter and a band height (about 1.5x the caps), for tilted text near stitching.
# Steps:
#  1 find the drawn letters (pixels well off the band's median), measure their extent and angle;
#  2 erase the text strip: fill it from the surrounding leather, add grain matched to that leather;
#  3 transplant the real stamp's letter cells at the drawn width (uniform scale: no distortion) and angle. Colour:
#    leather in the cells is matched to the frame's leather (mean, and grain no stronger than the frame's);
#    metal keeps its own hue, its brightness is set between the frame's leather and the drawn letters (the scene's
#    light on the metal); blended per pixel by how much it is letter (refs\stamps\<code>-core.png);
#  4 soften to the frame's sharpness and composite.
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter

STAMPS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "refs", "stamps")
META = json.load(open(os.path.join(STAMPS, "stamps.json")))
LUMA = np.array([0.299, 0.587, 0.114], np.float32)
M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
WP = np.array([0.95047, 1.0, 1.08883])


def to_lab(rgb255):
    c = np.asarray(rgb255, np.float64) / 255.0
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    xyz = c @ M.T / WP
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def to_rgb(lab):
    fy = (lab[..., 0] + 16) / 116
    f = np.stack([fy + lab[..., 1] / 500, fy, fy - lab[..., 2] / 200], -1)
    xyz = np.where(f ** 3 > 0.008856, f ** 3, (f - 16 / 116) / 7.787) * WP
    c = xyz @ np.linalg.inv(M).T
    c = np.where(c <= 0.0031308, 12.92 * c, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - 0.055)
    return np.clip(c * 255, 0, 255)


def gblur(a, sigma):
    """Separable Gaussian on a float array (2-D, or 3-D with channels last), edges reflected."""
    r = max(1, int(3 * sigma))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2); k /= k.sum()
    out = np.asarray(a, np.float64)
    for ax in (0, 1):
        pad = [(0, 0)] * out.ndim; pad[ax] = (r, r)
        p = np.pad(out, pad, mode="reflect")
        out = sum(k[i] * np.take(p, range(i, i + out.shape[ax]), axis=ax) for i in range(2 * r + 1))
    return out


def fix_logo(im, spec, code, ink="light", soft=1.0, log=print):
    st = META[code]
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    H, W = a.shape[:2]
    if len(spec) == 5:
        xl, yl, xr, yr, h = spec
        u = np.array([xr - xl, yr - yl], np.float32); L = float(np.hypot(*u)); u /= L
        p0 = np.array([xl, yl], np.float32); half = h / 2
    else:   # box: the line runs through its middle, the band is the box
        x0, y0, x1, y1 = spec
        u = np.array([1, 0], np.float32); L = x1 - x0; p0 = np.array([x0, (y0 + y1) / 2], np.float32); half = (y1 - y0) / 2
    n = np.array([-u[1], u[0]], np.float32)
    m = int(half + 8)
    corners = [p0 + u * t + n * d for t in (-m, L + m) for d in (-m, m)]
    rx0, ry0 = [max(0, int(np.floor(min(c[i] for c in corners)))) for i in (0, 1)]
    rx1, ry1 = min(W, int(np.ceil(max(c[0] for c in corners)))), min(H, int(np.ceil(max(c[1] for c in corners))))
    reg = a[ry0:ry1, rx0:rx1]
    yy, xx = np.mgrid[ry0:ry1, rx0:rx1].astype(np.float32)
    t = (xx - p0[0]) * u[0] + (yy - p0[1]) * u[1]
    d = (xx - p0[0]) * n[0] + (yy - p0[1]) * n[1]
    band = (np.abs(d) <= half) & (t >= -3) & (t <= L + 3)
    lum = reg @ LUMA
    med = np.median(lum[band]); mad = np.median(np.abs(lum[band] - med)) * 1.4826 + 2.0
    letters = band & ((lum > med + 3 * mad) if ink == "light" else (lum < med - 3 * mad))
    if letters.sum() < 15:
        log("  logo: no letters found at %s" % (spec,)); return im
    tl, dl = t[letters], d[letters]
    t0, t1 = np.percentile(tl, 0.5), np.percentile(tl, 99.5)
    d0, d1 = np.percentile(dl, 3), np.percentile(dl, 97)
    width = t1 - t0
    s = width / st["letters_w"]                   # one scale for both axes
    cap = st["cap"] * s
    centre = p0 + u * (t0 + t1) / 2 + n * (d0 + d1) / 2
    angle = np.degrees(np.arctan2(u[1], u[0]))
    Ll = lum[letters]; pick = Ll >= np.percentile(Ll, 60) if ink == "light" else Ll <= np.percentile(Ll, 40)
    drawn = np.median(reg[letters][pick], axis=0)
    # 2 erase
    pad, run = max(2.0, cap * 0.35), max(3.0, cap * 0.8)
    rect = (np.abs(d - (d0 + d1) / 2) <= max(cap, d1 - d0) / 2 + pad) & (t >= t0 - run) & (t <= t1 + run)
    grown = np.asarray(Image.fromarray((letters * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    mask = rect | (grown & (np.abs(d) <= half + 2))
    bg = ~mask
    leather_px = reg[band & bg] if (band & bg).sum() > 30 else reg[bg]
    fill = reg.copy(); fill[mask] = np.median(leather_px, axis=0)
    for _ in range(500):
        p = np.pad(fill, ((1, 1), (1, 1), (0, 0)), mode="edge")
        fill[mask] = ((p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4)[mask]
    # texture: the leather's own (pebble, saffiano crosshatch), copied from just beyond the strip's ends along the same
    # rows (same distance from the tab's edge and stitching), mirrored in. Only its detail (above ~3 px) is taken, so the
    # fill's smooth light stays. Each half of the strip mirrors the leather beyond its own end, up to 3 caps of it
    # (tabs can end soon after the text).
    ta, tb = t0 - run, t1 + run
    P = max(4.0, min((tb - ta) / 2, 3 * cap))
    tm = t[mask]; dm = d[mask]
    left = tm < (ta + tb) / 2
    o = np.where(left, tm - ta, tb - tm)
    q = np.mod(o, 2 * P); q = np.where(q < P, q, 2 * P - q)
    ts = np.where(left, ta - 1 - q, tb + 1 + q)
    sx = p0[0] + u[0] * ts + n[0] * dm; sy = p0[1] + u[1] * ts + n[1] * dm
    gx0, gy0 = max(0, int(sx.min()) - 8), max(0, int(sy.min()) - 8)
    gx1, gy1 = min(W, int(np.ceil(sx.max())) + 9), min(H, int(np.ceil(sy.max())) + 9)
    src_reg = a[gy0:gy1, gx0:gx1]
    detail = src_reg - gblur(src_reg, 3.0)
    ix = np.clip(np.round(sx).astype(int) - gx0, 0, detail.shape[1] - 1)
    iy = np.clip(np.round(sy).astype(int) - gy0, 0, detail.shape[0] - 1)
    fill[mask] += detail[iy, ix].astype(np.float32)
    out = a.copy(); out[ry0:ry1, rx0:rx1] = fill
    # 3 colour the real stamp for this frame
    rgba = Image.open(os.path.join(STAMPS, st["file"])).convert("RGBA")
    core = np.asarray(Image.open(os.path.join(STAMPS, st["file"].replace(".png", "-core.png")))).astype(np.float64) / 255
    src = to_lab(np.asarray(rgba)[..., :3])
    mus, sds, lets = np.array(st["leather_lab"]), np.array(st["leather_std"]), np.array(st["letter_lab"])
    tl_lab = to_lab(leather_px); mut, sdt = tl_lab.mean(0), tl_lab.std(0)
    dr_lab = to_lab(drawn)
    leather_map = src.copy()
    leather_map[..., 0] = mut[0] + (src[..., 0] - mus[0]) * min(sdt[0] / max(sds[0], 1e-3), 1.0)
    leather_map[..., 1:] = src[..., 1:] - mus[1:] + mut[1:]
    k = (dr_lab[0] - mut[0]) / (lets[0] - mus[0]) if abs(lets[0] - mus[0]) > 1 else 1.0
    # never more contrast than the photo (the photo is the reference); dimmer scenes may soften it to half
    k = float(np.clip(k, 0.5, 1.0)) if k > 0 else 0.8      # drawn letters on the wrong side of the leather: keep most contrast
    metal_map = src.copy()
    metal_map[..., 0] = mut[0] + (src[..., 0] - mus[0]) * k
    metal_map[..., 1:] = src[..., 1:] + 0.3 * (mut[1:] - mus[1:])
    lab = core[..., None] * metal_map + (1 - core[..., None]) * leather_map
    lab[..., 0] = np.clip(lab[..., 0], 0, 100)
    rgb = Image.fromarray(to_rgb(lab).astype(np.uint8))
    A = rgba.split()[3]
    # letter centre in the stamp: middle of the letter columns, weighted middle of the letter rows
    cx = (st["letters_x"][0] + st["letters_x"][1]) / 2
    rowsw = core.sum(1); cy = float((np.arange(len(rowsw)) * rowsw).sum() / max(rowsw.sum(), 1e-6))
    # pad so the letter centre is the image centre, then scale (x4 for a clean turn), turn, come back down
    wS, hS = rgba.size
    px_, py_ = int(round(max(cx, wS - cx))), int(round(max(cy, hS - cy)))
    canvas = (2 * px_ + 2, 2 * py_ + 2); off = (int(round(px_ + 1 - cx)), int(round(py_ + 1 - cy)))
    pr = Image.new("RGB", canvas, tuple(int(v) for v in to_rgb(mut[None, None])[0, 0])); pr.paste(rgb, off)
    pa = Image.new("L", canvas, 0); pa.paste(A, off)
    big = (max(4, round(canvas[0] * s * 4)), max(4, round(canvas[1] * s * 4)))
    pr = pr.resize(big, Image.LANCZOS).rotate(-angle, Image.BICUBIC, expand=True)
    pa = pa.resize(big, Image.LANCZOS).rotate(-angle, Image.BICUBIC, expand=True)
    fin = (max(1, pr.width // 4), max(1, pr.height // 4))
    sig = max(0.0, soft * 0.5)
    pr = pr.resize(fin, Image.LANCZOS).filter(ImageFilter.GaussianBlur(sig))
    pa = pa.resize(fin, Image.LANCZOS).filter(ImageFilter.GaussianBlur(sig))
    S = np.asarray(pr).astype(np.float32); Aa = np.asarray(pa).astype(np.float32) / 255
    ox, oy = int(round(centre[0] - S.shape[1] / 2)), int(round(centre[1] - S.shape[0] / 2))
    x0_, y0_ = max(0, ox), max(0, oy)
    x1_, y1_ = min(W, ox + S.shape[1]), min(H, oy + S.shape[0])
    S, Aa = S[y0_ - oy:y1_ - oy, x0_ - ox:x1_ - ox], Aa[y0_ - oy:y1_ - oy, x0_ - ox:x1_ - ox, None]
    out[y0_:y1_, x0_:x1_] = out[y0_:y1_, x0_:x1_] * (1 - Aa) + S * Aa
    log("  logo: %s stamp (%s), %d px wide (x%.2f), caps %.1f px, %.1f deg, metal brightness x%.2f" % (
        code, st["photo"], round(width), s, cap, angle, k))
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def zoom_sheet(rows, spec, path, labels):
    """rows: images in the same pixel frame; stacked 3x zooms of the logo area, one per row, labelled."""
    from PIL import ImageDraw
    xs, ys = (spec[0], spec[2]), (spec[1], spec[3])
    pad = abs(xs[1] - xs[0]) * 0.6 + 10
    c = (int(min(xs) - pad), int(min(ys) - pad / 2), int(max(xs) + pad), int(max(ys) + pad / 2))
    z = [i.crop(c) for i in rows]
    z = [i.resize((i.width * 3, i.height * 3), Image.LANCZOS) for i in z]
    hh = z[0].height + 22
    s = Image.new("RGB", (z[0].width, hh * len(z)), (255, 255, 255)); dr = ImageDraw.Draw(s)
    for i, (zi, lab) in enumerate(zip(z, labels)):
        dr.text((6, i * hh + 4), lab, fill=(20, 20, 20)); s.paste(zi, (0, i * hh + 20))
    s.save(path, quality=92)


def zoom_pair(before, after, spec, path):
    zoom_sheet([before, after], spec, path, ["as drawn", "real stamp"])


if __name__ == "__main__":
    src, dst, spec = sys.argv[1], sys.argv[2], [float(v) for v in sys.argv[3].split(",")]
    opt = lambda k, dft: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else dft
    k = float(opt("--scale", 2))
    im = Image.open(src).convert("RGB")
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    sp = [v * k for v in spec]
    fixed = fix_logo(im, sp, opt("--code", "MB"), opt("--ink", "light"), soft=k / 2)
    fixed.save(dst, quality=95)
    zoom_pair(im, fixed, sp, os.path.splitext(dst)[0] + "-zoom.jpg")

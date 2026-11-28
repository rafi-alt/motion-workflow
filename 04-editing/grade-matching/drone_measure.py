"""Readings for the six drone shots, three frames each (resolve/frames/<sub>/D_<shot>_1, D_<shot>, D_<shot>_3).

    python -I -X utf8 drone_measure.py <sub> [--film <ver>]

whites  - the white and grey buildings: bright (luma 0.62-0.95), nearly colourless (chroma under 0.035) pixels below
          the hazy top band (haze over the far city is really blue-grey, so it is not a white). The cast is read
          at the densest point of that cluster, not its mean, so cream paint at its edge does not pull it warm.
          r_g / b_g are log2(R/G) and log2(B/G) of the cluster, the numbers a white balance has to zero.
blacks  - dark (luma 0.03-0.16), nearly colourless pixels.
sat     - median and 90th-percentile chroma of the mid-tones (luma 0.15-0.85), whole frame.
luma    - p1 / p50 / p99, and the share of clipped white.
Writes measure_<sub>.json: per frame (D_A_1 ...) and per shot (droneA ...), the shot reading being the median of
its three frames. --film <ver> also prints the same saturation readings over every frame of grade <ver>, so the
drone can be matched to the rest of the film.

For a graded <sub>, also reads the SAME pixels as the ungraded frames (the frames line up exactly), because a
fresh white cluster picked after grading can land on other surfaces:
  same    - cast left on the white core found in drone_before (r_g, b_g)
  cscale  - how much chroma the coloured pixels (ungraded chroma over 0.08) kept: median after/before
  facade  - the blue Hospital facade (strong blue in the ungraded frame): luma and chroma before -> after
"""
import glob
import json
import os
import sys

import numpy as np
from PIL import Image

G = os.path.dirname(os.path.abspath(__file__))
FR = os.path.join(G, "resolve", "frames")
KR, KB = 0.2126, 0.0722
TOP = {"A": 0.25, "B": 0.0, "C": 0.0, "D": 0.25, "E": 0.0, "F": 0.25}   # hazy band left out of the whites
SHOTS = "ABCDEF"


def ycc(a):
    y = KR * a[..., 0] + (1 - KR - KB) * a[..., 1] + KB * a[..., 2]
    return y, (a[..., 2] - y) / (2 * (1 - KB)), (a[..., 0] - y) / (2 * (1 - KR))


def sat_stats(a):
    y, cb, cr = ycc(a)
    ch = np.hypot(cb, cr)
    m = (y > 0.15) & (y < 0.85)
    return float(np.median(ch[m])), float(np.percentile(ch[m], 90))


def frame_stats(a, top):
    h = a.shape[0]
    y, cb, cr = ycc(a)
    ch = np.hypot(cb, cr)
    below = np.zeros(y.shape, bool)
    below[int(top * h):] = True
    s = {"p1": float(np.percentile(y, 1)), "p50": float(np.median(y)), "p99": float(np.percentile(y, 99)),
         "clip": float(((a.max(-1) >= 0.99) & (y > 0.85)).mean())}
    s["sat"], s["sat90"] = sat_stats(a)
    m = below & (y > 0.62) & (y < 0.95) & (ch < 0.035)
    if m.sum() > 300:
        # densest point of the near-neutral cluster (2D histogram, 0.002 bins, 3x3 smoothing)
        e = np.arange(-0.036, 0.0361, 0.002)
        hst, _, _ = np.histogram2d(cb[m], cr[m], bins=[e, e])
        k = np.ones((3, 3))
        sm = sum(np.roll(np.roll(hst, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1)) * k[0, 0]
        i, j = np.unravel_index(np.argmax(sm), sm.shape)
        mcb, mcr = (e[i] + e[i + 1]) / 2, (e[j] + e[j + 1]) / 2
        near = m & (np.hypot(cb - mcb, cr - mcr) < 0.006)
        rgb = a[near].mean(0)
        s["whites"] = {"n": int(m.sum()), "n_core": int(near.sum()), "y": float(np.median(y[m])),
                       "cb": float(mcb), "cr": float(mcr), "cb_med": float(np.median(cb[m])), "cr_med": float(np.median(cr[m])),
                       "r_g": float(np.log2(rgb[0] / rgb[1])), "b_g": float(np.log2(rgb[2] / rgb[1]))}
    m = (y > 0.03) & (y < 0.16) & (ch < 0.035)
    if m.sum() > 300:
        rgb = a[m].mean(0)
        s["blacks"] = {"n": int(m.sum()), "y": float(np.median(y[m])), "cb": float(np.median(cb[m])), "cr": float(np.median(cr[m])),
                       "r_g": float(np.log2(rgb[0] / rgb[1])), "b_g": float(np.log2(rgb[2] / rgb[1]))}
    return s


def white_core(a, top):
    h = a.shape[0]
    y, cb, cr = ycc(a)
    ch = np.hypot(cb, cr)
    below = np.zeros(y.shape, bool)
    below[int(top * h):] = True
    m = below & (y > 0.62) & (y < 0.95) & (ch < 0.035)
    e = np.arange(-0.036, 0.0361, 0.002)
    hst, _, _ = np.histogram2d(cb[m], cr[m], bins=[e, e])
    sm = sum(np.roll(np.roll(hst, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1))
    i, j = np.unravel_index(np.argmax(sm), sm.shape)
    return m & (np.hypot(cb - (e[i] + e[i + 1]) / 2, cr - (e[j] + e[j + 1]) / 2) < 0.006)


def same_pixels(b, a, top):
    """Graded frame a against ungraded frame b, pixel for pixel."""
    core = white_core(b, top)
    c = a[core].mean(0)
    yb, cbb, crb = ycc(b)
    ya, cba, cra = ycc(a)
    chb, cha = np.hypot(cbb, crb), np.hypot(cba, cra)
    col = (chb > 0.08) & (b.max(-1) < 0.99)     # clipped source pixels (B's blown cyan sky) say nothing about saturation
    out = {"same": {"r_g": float(np.log2(c[0] / c[1])), "b_g": float(np.log2(c[2] / c[1]))},
           "cscale": float(np.median(cha[col] / chb[col])) if col.sum() > 500 else None}
    fac = (cbb > 0.10) & (crb < -0.02) & (chb > 0.12)
    if fac.sum() > 500:
        out["facade"] = {"y0": float(np.median(yb[fac])), "y": float(np.median(ya[fac])),
                         "c0": float(np.median(chb[fac])), "c": float(np.median(cha[fac]))}
    return out


def med(vals):
    return float(np.median(vals))


def main():
    sub = sys.argv[1]
    film = sys.argv[sys.argv.index("--film") + 1] if "--film" in sys.argv else None
    res = {}
    print(f"{'frame':7s} {'p1':>5} {'p50':>5} {'p99':>5} {'clip%':>5} | {'sat':>5} {'sat90':>5} | {'white r/g':>9} {'b/g':>6} {'core':>6} | {'black r/g':>9} {'b/g':>6}")
    for L in SHOTS:
        rows = []
        for suf in ("_1", "", "_3"):
            fid = f"D_{L}{suf}"
            p = os.path.join(FR, sub, fid + ".png")
            if not os.path.exists(p):
                continue
            a = np.asarray(Image.open(p).convert("RGB")).astype(float) / 255
            s = frame_stats(a, TOP[L])
            if sub != "drone_before":
                b0 = np.asarray(Image.open(os.path.join(FR, "drone_before", fid + ".png")).convert("RGB")).astype(float) / 255
                s.update(same_pixels(b0, a, TOP[L]))
            res[fid] = s
            rows.append(s)
            w, b = s.get("whites"), s.get("blacks")
            print(f"{fid:7s} {s['p1']:.3f} {s['p50']:.3f} {s['p99']:.3f} {s['clip'] * 100:5.2f} | {s['sat']:.3f} {s['sat90']:.3f} | "
                  + (f"{w['r_g']:+9.3f} {w['b_g']:+6.3f} {w['n_core']:6d}" if w else f"{'':9s} {'':6s} {'':6s}") + " | "
                  + (f"{b['r_g']:+9.3f} {b['b_g']:+6.3f}" if b else ""))
        if not rows:
            continue
        shot = {k: med([r[k] for r in rows]) for k in ("p1", "p50", "p99", "clip", "sat", "sat90")}
        for grp in ("whites", "blacks", "same"):
            have = [r[grp] for r in rows if grp in r]
            if have:
                shot[grp] = {k: med([h[k] for h in have]) for k in have[0]}
        cs = [r["cscale"] for r in rows if r.get("cscale") is not None]
        if cs:
            shot["cscale"] = med(cs)
        fac = [r["facade"] for r in rows if "facade" in r]
        if fac:
            shot["facade"] = {k: med([f[k] for f in fac]) for k in ("y0", "y", "c0", "c")}
        res["drone" + L] = shot
        w = shot.get("whites", {})
        line = (f"{'shot ' + L:7s} {shot['p1']:.3f} {shot['p50']:.3f} {shot['p99']:.3f} {shot['clip'] * 100:5.2f} | {shot['sat']:.3f} {shot['sat90']:.3f} | "
                + (f"{w['r_g']:+9.3f} {w['b_g']:+6.3f}" if w else ""))
        if "same" in shot:
            sm, f = shot["same"], shot.get("facade")
            line += (f"\n        same-pixel white r/g {sm['r_g']:+.3f} b/g {sm['b_g']:+.3f} | colour kept x{shot.get('cscale', float('nan')):.2f}"
                     + (f" | facade Y {f['y0']:.3f}->{f['y']:.3f} chroma x{f['c'] / f['c0']:.2f}" if f else ""))
        print(line + "\n")
    json.dump(res, open(os.path.join(G, f"measure_{sub}.json"), "w", encoding="utf-8"), indent=1)
    if film:
        sats = []
        for p in sorted(glob.glob(os.path.join(FR, film, "*.png"))):
            a = np.asarray(Image.open(p).convert("RGB")).astype(float) / 255
            sats.append(sat_stats(a))
        sats = np.array(sats)
        print(f"film {film}: {len(sats)} frames | sat median {np.median(sats[:, 0]):.3f} (p10 {np.percentile(sats[:, 0], 10):.3f}, p90 {np.percentile(sats[:, 0], 90):.3f})"
              f" | sat90 median {np.median(sats[:, 1]):.3f} (p90 {np.percentile(sats[:, 1], 90):.3f})")


if __name__ == "__main__":
    main()

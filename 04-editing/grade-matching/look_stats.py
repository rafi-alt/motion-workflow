"""Compare the look of exported stills: tone and colour, per set and the change between two sets.

    python -I -X utf8 look_stats.py <sub> [<sub_b>] [--json out.json]

Reads resolve/frames/<sub>/*.png (display values, 0-1). Per still: luma p1 / p50 / p99, median chroma of the
coloured pixels (|CbCr| over 0.03), skin luma and hue (same mask as check_graded.py), the tint of the shadows
(luma 0.03-0.18) and of near-whites (luma over 0.75, chroma under 0.06) as mean Cb / Cr (Cb + is blue,
Cr + is red). Prints the medians across stills; with a second set, only stills in both, and the change.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

G = os.path.dirname(os.path.abspath(__file__))
FR = os.path.join(G, "resolve", "frames")
LUMA = np.array([0.2126, 0.7152, 0.0722])


def stats(path):
    a = np.asarray(Image.open(path).convert("RGB")).astype(float) / 255
    h, w, _ = a.shape
    y = a @ LUMA
    cb = (a[..., 2] - y) / 1.8556
    cr = (a[..., 0] - y) / 1.5748
    ch = np.hypot(cb, cr)
    mx, mn = a.max(axis=2), a.min(axis=2)
    s = (mx - mn) / (mx + 1e-6)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    d = mx - mn + 1e-6
    hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    yy, xx = np.mgrid[0:h, 0:w]
    centre = (xx > w * 0.2) & (xx < w * 0.8) & (yy > h * 0.08) & (yy < h * 0.75)
    skin = centre & (hue > 4) & (hue < 38) & (s > 0.2) & (s < 0.65) & (mx > 0.25) & (mx < 0.97)
    col = ch > 0.03
    sh = (y > 0.03) & (y < 0.18)
    wh = (y > 0.75) & (ch < 0.06)
    out = {"p1": np.percentile(y, 1), "p50": np.median(y), "p99": np.percentile(y, 99),
           "clip": float((mx > 0.985).mean()), "chroma": np.median(ch[col]) if col.sum() > 500 else np.nan}
    out["skin_y"] = np.median(y[skin]) if skin.sum() > 150 else np.nan
    out["skin_hue"] = np.median(hue[skin]) if skin.sum() > 150 else np.nan
    out["sh_cb"], out["sh_cr"] = (cb[sh].mean(), cr[sh].mean()) if sh.sum() > 500 else (np.nan, np.nan)
    out["wh_cb"], out["wh_cr"] = (cb[wh].mean(), cr[wh].mean()) if wh.sum() > 500 else (np.nan, np.nan)
    return {k: float(v) for k, v in out.items()}


def load(sub, names=None):
    d = os.path.join(FR, sub)
    names = names or sorted(n for n in os.listdir(d) if n.endswith(".png"))
    return {n: stats(os.path.join(d, n)) for n in names}


KEYS = ["p1", "p50", "p99", "clip", "chroma", "skin_y", "skin_hue", "sh_cb", "sh_cr", "wh_cb", "wh_cr"]


def med(rows, k):
    v = np.array([r[k] for r in rows.values()], float)
    v = v[~np.isnan(v)]
    return float(np.median(v)) if len(v) else float("nan")


def pair(sub_a, sub_b):
    """Same pixels, before and after (the stills are the same frames): the tone curve from a to b (median b luma
    per band of a luma, pooled over all stills), the chroma kept on clearly coloured pixels, and how much colour
    the near-neutral pixels picked up (walls, coats)."""
    da, db = os.path.join(FR, sub_a), os.path.join(FR, sub_b)
    common = sorted(set(n for n in os.listdir(da) if n.endswith(".png")) & set(os.listdir(db)))
    edges = [0.0, 0.03, 0.06, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.01]
    ya_all, yb_all, ratios, neu_a, neu_b = [], [], [], [], []
    for n in common:
        a = np.asarray(Image.open(os.path.join(da, n)).convert("RGB")).astype(float) / 255
        b = np.asarray(Image.open(os.path.join(db, n)).convert("RGB")).astype(float) / 255
        ya, yb = a @ LUMA, b @ LUMA
        ca = np.hypot((a[..., 2] - ya) / 1.8556, (a[..., 0] - ya) / 1.5748)
        cb = np.hypot((b[..., 2] - yb) / 1.8556, (b[..., 0] - yb) / 1.5748)
        ya_all.append(ya.ravel()[::7]); yb_all.append(yb.ravel()[::7])
        col = (ca > 0.06) & (a.max(axis=2) < 0.98) & (a.min(axis=2) > 0.02)
        if col.sum() > 300:
            ratios.append(float(np.median(cb[col] / ca[col])))
        neu = (ca < 0.015) & (ya > 0.3) & (ya < 0.92)
        if neu.sum() > 300:
            neu_a.append(float(ca[neu].mean())); neu_b.append(float(cb[neu].mean()))
    ya, yb = np.concatenate(ya_all), np.concatenate(yb_all)
    print(f"tone curve {sub_a} -> {sub_b} (median, pooled over {len(common)} stills):")
    print("  " + "  ".join(f"{np.median(ya[(ya >= lo) & (ya < hi)]):.3f}->{np.median(yb[(ya >= lo) & (ya < hi)]):.3f}"
                          for lo, hi in zip(edges[:-1], edges[1:]) if ((ya >= lo) & (ya < hi)).sum() > 100))
    print(f"chroma kept on coloured pixels: x{np.median(ratios):.3f} (stills {np.min(ratios):.3f}-{np.max(ratios):.3f}) | "
          f"near-neutral pixels' colour {np.median(neu_a):.4f} -> {np.median(neu_b):.4f}")


def main():
    if "--pair" in sys.argv:
        args = [a for a in sys.argv[1:] if not a.startswith("--")]
        pair(args[0], args[1])
        return
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    a = load(args[0])
    b = None
    if len(args) > 1:
        common = sorted(set(a) & set(os.listdir(os.path.join(FR, args[1]))))
        a = {n: a[n] for n in common}
        b = load(args[1], common)
    print(f"{len(a)} stills")
    print(f"{'':10s} " + " ".join(f"{k:>8s}" for k in KEYS))
    for name, rows in [(args[0], a)] + ([(args[1], b)] if b else []):
        print(f"{name[:10]:10s} " + " ".join(f"{med(rows, k):8.4f}" for k in KEYS))
    if b:
        ch = [b[n]["chroma"] / a[n]["chroma"] for n in a if a[n]["chroma"] == a[n]["chroma"] and b[n]["chroma"] == b[n]["chroma"]]
        sk = [b[n]["skin_y"] - a[n]["skin_y"] for n in a if a[n]["skin_y"] == a[n]["skin_y"] and b[n]["skin_y"] == b[n]["skin_y"]]
        print(f"chroma x{np.median(ch):.3f} (range {np.min(ch):.3f}-{np.max(ch):.3f}) | "
              f"skin luma {np.median(sk):+.4f} (range {np.min(sk):+.4f} to {np.max(sk):+.4f}) | "
              f"p1 {med(b, 'p1') - med(a, 'p1'):+.4f} | p50 {med(b, 'p50') - med(a, 'p50'):+.4f} | p99 {med(b, 'p99') - med(a, 'p99'):+.4f}")
    if "--json" in sys.argv:
        json.dump({"a": a, "b": b}, open(os.path.join(G, sys.argv[sys.argv.index("--json") + 1]), "w"), indent=1)


if __name__ == "__main__":
    main()

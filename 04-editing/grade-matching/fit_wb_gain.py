"""How strongly a white-balance change really moves the colour of whites and skin in the exported frames.

    python -I -X utf8 fit_wb_gain.py <measure_a> <plan_a> <measure_b> <plan_b>

Between two grade versions only node 1 (exposure) and node 2 (per-channel offsets) changed, so the change in
measured Cb/Cr of whites and skin is the response to known per-channel stops. Fits log2(code) per stop for
chroma, k, two ways: (1) one constant for all levels, (2) the brightness model k(V) times a factor.
"""
import json
import os
import sys

import numpy as np

G = os.path.dirname(os.path.abspath(__file__))
KR, KB = 0.2126, 0.0722


def k_of(v):
    return np.interp(v, [0.0, 0.08, 0.48, 0.88, 1.0], [1.0, 0.94, 0.44, 0.15, 0.08])


def rgb_from(y, cb, cr):
    r = y + 2 * (1 - KR) * cr
    b = y + 2 * (1 - KB) * cb
    g = (y - KR * r - KB * b) / (1 - KR - KB)
    return np.array([r, g, b])


def cbcr(v):
    y = KR * v[0] + (1 - KR - KB) * v[1] + KB * v[2]
    return np.array([(v[2] - y) / (2 * (1 - KB)), (v[0] - y) / (2 * (1 - KR))])


def main():
    ma, pa, mb, pb = (json.load(open(os.path.join(G, a), encoding="utf-8")) for a in sys.argv[1:5])
    rows = {"whites": [], "skin": []}
    for fid, a in ma.items():
        b = mb.get(fid)
        key = a["name"].split(" ")[0]
        if not b or key not in pa["clips"] or key not in pb["clips"]:
            continue
        ca, cb_ = pa["clips"][key], pb["clips"][key]
        de = np.array(cb_["wb_stops"]) - np.array(ca["wb_stops"])
        de_chroma = de - (KR * de[0] + (1 - KR - KB) * de[1] + KB * de[2])     # luma-neutral part only
        for g in rows:
            if g in a and g in b:
                v = rgb_from(a[g]["y"], a[g]["cb"], a[g]["cr"])
                meas = np.array([b[g]["cb"] - a[g]["cb"], b[g]["cr"] - a[g]["cr"]])
                rows[g].append((v, de_chroma, meas, fid))
    for g, rs in rows.items():
        if not rs:
            continue
        # unit response: chroma change per unit of k (small-change derivative), then least squares for k
        X1, X2, Y = [], [], []
        for v, de, meas, _ in rs:
            d1 = cbcr(v * (1 + np.log(2) * de)) - cbcr(v)                      # k = 1 everywhere
            d2 = cbcr(v * (1 + np.log(2) * k_of(v) * de)) - cbcr(v)             # brightness model
            X1 += list(d1); X2 += list(d2); Y += list(meas)
        X1, X2, Y = map(np.array, (X1, X2, Y))
        k1 = float(X1 @ Y / (X1 @ X1))
        f2 = float(X2 @ Y / (X2 @ X2))
        r1 = np.sqrt(np.mean((Y - k1 * X1) ** 2))
        r2 = np.sqrt(np.mean((Y - f2 * X2) ** 2))
        print(f"{g:6s} n {len(rs):2d} | constant k {k1:.3f} (rms {r1:.4f}) | k(V) x {f2:.2f} (rms {r2:.4f}) | spread of measured change {np.sqrt(np.mean(Y ** 2)):.4f}")
        ys = np.array([v @ np.array([KR, 1 - KR - KB, KB]) for v, *_ in rs])
        for lo, hi in ((0.0, 0.45), (0.45, 0.6), (0.6, 0.75), (0.75, 1.0)):
            m = np.repeat((ys >= lo) & (ys < hi), 2)
            if m.sum() >= 6:
                print(f"        Y {lo:.2f}-{hi:.2f}: constant k {float(X1[m] @ Y[m] / (X1[m] @ X1[m])):.3f} (n {m.sum() // 2})")


if __name__ == "__main__":
    main()

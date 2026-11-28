"""Paint-out for the concentric-ring wall: fit the ring centre, then fill masked pixels along their own
circle (same radius, nearest clean angles on both sides), so band edges continue cleanly.

ring_centre(img)            -> (cx, cy) in source pixels, from circle fits to long arc edges
ring_fill(img, mask, centre) -> filled copy
"""
import math
import cv2, numpy as np


def _fit_circle(pts):
    x, y = pts[:, 0].astype(np.float64), pts[:, 1].astype(np.float64)
    A = np.c_[2 * x, 2 * y, np.ones_like(x)]
    b = x * x + y * y
    (cx, cy, k), *_ = np.linalg.lstsq(A, b, rcond=None)
    r = math.sqrt(max(k + cx * cx + cy * cy, 0))
    res = np.abs(np.hypot(x - cx, y - cy) - r)
    return cx, cy, r, float(np.median(res))


def ring_centre(img, exclude=None):
    """exclude: list of (x0,y0,x1,y1) boxes (people, fixtures) to ignore. Returns centre in full-res px."""
    s = 0.5
    small = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    edges = cv2.Canny(cv2.GaussianBlur(cv2.cvtColor(small, cv2.COLOR_BGR2GRAY), (5, 5), 0), 40, 120)
    for (a, b, c, d) in exclude or []:
        edges[int(b * s):int(d * s), int(a * s):int(c * s)] = 0
    cnts, _ = cv2.findContours(edges, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    fits = []
    for cnt in cnts:
        p = cnt.reshape(-1, 2)
        if len(p) < 250:
            continue
        cx, cy, r, res = _fit_circle(p)
        span = np.ptp(p, axis=0).max()
        if res < 1.5 and 150 < r < 3000 and span > 120:
            fits.append((cx / s, cy / s, r / s, res, len(p)))
    if not fits:
        raise RuntimeError("no ring arcs found")
    fits = np.array(fits)
    # concentric rings: take the weighted median centre, drop outliers
    med = np.median(fits[:, :2], axis=0)
    keep = np.hypot(fits[:, 0] - med[0], fits[:, 1] - med[1]) < 40
    w = fits[keep, 4]
    cx = float(np.average(fits[keep, 0], weights=w)); cy = float(np.average(fits[keep, 1], weights=w))
    return (cx, cy), int(keep.sum()), fits[keep]


def ring_fill(img, mask, centre, feather=3, debug=None):
    """Fill mask>0 pixels by sampling the same radius at the nearest clean angles either side."""
    cx, cy = centre
    out = img.astype(np.float32).copy()
    ys, xs = np.nonzero(mask)
    if len(xs) == 0:
        return img
    rr = np.hypot(xs - cx, ys - cy)
    th = np.arctan2(ys - cy, xs - cx)
    H, W = mask.shape
    step = 1.0 / np.maximum(rr, 1.0)  # one pixel of arc length, in radians

    def walk(sign):
        t = th.copy()
        done = np.zeros(len(xs), bool)
        val = np.zeros((len(xs), 3), np.float32)
        dist = np.zeros(len(xs), np.float32)
        for i in range(1, 2000):
            t2 = th + sign * i * step
            px = np.clip(np.rint(cx + rr * np.cos(t2)).astype(int), 0, W - 1)
            py = np.clip(np.rint(cy + rr * np.sin(t2)).astype(int), 0, H - 1)
            ok = (~done) & (mask[py, px] == 0)
            if ok.any():
                # average a few pixels further out to dodge the mask edge
                t3 = th[ok] + sign * (i + 2) * step[ok]
                qx = np.clip(np.rint(cx + rr[ok] * np.cos(t3)).astype(int), 0, W - 1)
                qy = np.clip(np.rint(cy + rr[ok] * np.sin(t3)).astype(int), 0, H - 1)
                val[ok] = img[qy, qx].astype(np.float32)
                dist[ok] = i
                done |= ok
            if done.all():
                break
        return val, dist, done

    v1, d1, ok1 = walk(+1)  # colour found at larger angle
    v2, d2, ok2 = walk(-1)  # colour found at smaller angle
    w1 = np.where(ok1, 1.0 / np.maximum(d1, 1), 0)[:, None]
    w2 = np.where(ok2, 1.0 / np.maximum(d2, 1), 0)[:, None]
    fill = (v1 * w1 + v2 * w2) / np.maximum(w1 + w2, 1e-6)

    # Segment ends on the wall are radial lines. Where the two sides disagree, a segment end runs under
    # the mask: find its angle just outside the mask (radially) and split there instead of blending.
    n_lab, lab = cv2.connectedComponents((mask > 0).astype(np.uint8))
    lab_px = lab[ys, xs]
    differ = np.abs(v1 - v2).sum(axis=1) > 30
    # The wall is a few flat paints. Label clean pixels around the mask by paint (k-means), then handle each
    # pair of paints that disagree across the mask on its own. A segment end is a straight radial line: it
    # shows as the same paint change at one angle on every arc of its band, so look for that change on arcs
    # at these pixels' radii (outside the mask) and split there. A change whose angle wanders with radius is
    # a band edge the circles cross at a shallow angle (perspective); those take the nearer side.
    my, mx = np.nonzero(mask)
    rx0, ry0 = max(mx.min() - 90, 0), max(my.min() - 90, 0)
    rx1, ry1 = min(mx.max() + 90, W), min(my.max() + 90, H)
    roi = cv2.GaussianBlur(img[ry0:ry1, rx0:rx1].astype(np.float32), (0, 0), 1.5)
    clean_px = roi[mask[ry0:ry1, rx0:rx1] == 0]
    sub = clean_px[np.random.default_rng(3).choice(len(clean_px), min(len(clean_px), 20000), replace=False)]
    _, _, pal = cv2.kmeans(sub, 6, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 50, 0.5), 4,
                           cv2.KMEANS_PP_CENTERS)
    # merge near-identical paints (k-means splits one flat paint by shading)
    root = list(range(len(pal)))
    find = lambda i: i if root[i] == i else find(root[i])
    for i in range(len(pal)):
        for j in range(i + 1, len(pal)):
            if np.abs(pal[i] - pal[j]).sum() < 30:
                root[find(j)] = find(i)
    merge = np.array([find(i) for i in range(len(pal))])
    lab_of = lambda c: merge[np.argmin(((c[:, None, :] - pal[None]) ** 2).sum(-1), axis=1)]
    la, lb = lab_of(v2), lab_of(v1)
    blur_img = cv2.GaussianBlur(img.astype(np.float32), (0, 0), 1.5)
    for k in range(1, n_lab):
        sel = lab_px == k
        t_lo, t_hi = th[sel].min() - 0.06, th[sel].max() + 0.06
        ts = np.linspace(t_lo, t_hi, 1500)
        pairs = {}
        for A, B in {(int(p), int(q)) for p, q in zip(la[sel & differ], lb[sel & differ]) if p != q}:
            idx = np.nonzero(sel & differ & (la == A) & (lb == B))[0]
            rd_lo, rd_hi = rr[idx].min(), rr[idx].max()
            found = []
            for rp in np.arange(rd_lo - 60, rd_hi + 61, 2):
                px = np.clip(np.rint(cx + rp * np.cos(ts)).astype(int), 0, W - 1)
                py = np.clip(np.rint(cy + rp * np.sin(ts)).astype(int), 0, H - 1)
                okp = mask[py, px] == 0
                labs = lab_of(blur_img[py, px])
                labs[~okp] = -1
                # A then B, allowing up to 8 samples of anti-aliased edge colour in between
                isA, isB = labs == A, labs == B
                other = (labs >= 0) & ~isA & ~isB
                for g in range(1, 10):
                    ok = isA[:-g] & isB[g:]
                    for h in range(1, g):
                        ok &= other[h:len(labs) - g + h]
                    for i in np.nonzero(ok)[0]:
                        found.append(0.5 * (ts[i] + ts[i + g]))
            med = mad_px = None
            if len(found) >= 3:
                f = np.array(found)
                med = float(np.median(f))
                mad_px = float(np.median(np.abs(f - med))) * rd_hi
            pairs[(A, B)] = dict(idx=idx, r=(rd_lo, rd_hi), n=len(found), angle=med,
                                 radial=med is not None and mad_px < 3.0)
            if debug is not None:
                debug.append(("pair", A, B, len(idx), len(found), med, mad_px, pal[A].tolist(), pal[B].tolist()))
        radial = [(q["angle"], q["r"]) for q in pairs.values() if q["radial"]]
        for (A, B), q in pairs.items():
            idx = q["idx"]
            ang = q["angle"] if q["radial"] else None
            if ang is None and radial:
                # a straight segment end found through the anti-aliased colour serves its neighbours too
                near = [a for a, (lo, hi) in radial if lo - 80 <= q["r"][1] and q["r"][0] <= hi + 80]
                ang = float(np.median(near)) if near else None
            if ang is not None:
                fill[idx] = np.where((th[idx] > ang)[:, None], v1[idx], v2[idx])
            else:
                fill[idx] = np.where((d1[idx] <= d2[idx])[:, None], v1[idx], v2[idx])
    same = differ & (la == lb)  # disagreement within one paint is shading: keep the weighted blend
    out[ys, xs] = fill
    # blur inside the mask to remove sampling stair-steps, then add grain matched to the clean surround
    inner = (mask > 0)
    out = np.where(inner[..., None], cv2.GaussianBlur(out, (0, 0), 1.2), out)
    around = cv2.dilate(mask, np.ones((41, 41), np.uint8)) > 0
    around &= ~inner
    src = img.astype(np.float32)
    hp = src - cv2.GaussianBlur(src, (0, 0), 1.5)
    sd = hp[around].std(axis=0) if around.any() else np.zeros(3, np.float32)
    rng = np.random.default_rng(7)
    grain = cv2.GaussianBlur(rng.normal(0, 1, out.shape).astype(np.float32), (0, 0), 0.6)
    grain /= max(float(grain.std()), 1e-6)
    out = np.where(inner[..., None], out + grain * sd, out)
    return np.clip(out + 0.5, 0, 255).astype(np.uint8)


def local_centre(img, mask, centre, exclude=None, reach=260, max_dev=20.0):
    """Ring centre as seen near the mask. Perspective bends the painted circles slightly, so a centre fitted
    across the whole wall can be off locally. Uses edge pixels within `reach` px of the mask whose normals
    point (within max_dev degrees) at the global centre, i.e. arc edges, and finds the point their normal
    lines meet (least squares). Returns (cx, cy), number of edge pixels used."""
    H, W = mask.shape
    ys, xs = np.nonzero(mask)
    x0, y0 = max(xs.min() - reach, 0), max(ys.min() - reach, 0)
    x1, y1 = min(xs.max() + reach, W), min(ys.max() + reach, H)
    roi = cv2.GaussianBlur(img[y0:y1, x0:x1].astype(np.float32), (0, 0), 1.5)
    gray = roi @ np.float32([0.114, 0.587, 0.299]) if roi.ndim == 3 else roi
    # colour edges (blue/green bands differ more in chroma than in luma): sum gradients over channels
    gx = sum(cv2.Sobel(roi[..., c], cv2.CV_32F, 1, 0, ksize=3) for c in range(3))
    gy = sum(cv2.Sobel(roi[..., c], cv2.CV_32F, 0, 1, ksize=3) for c in range(3))
    mag = np.hypot(gx, gy)
    keep = mag > max(60.0, np.percentile(mag, 97))
    keep &= cv2.dilate(mask[y0:y1, x0:x1], np.ones((9, 9), np.uint8)) == 0
    for (a, b, c, d) in exclude or []:
        keep[max(b - y0, 0):max(d - y0, 0), max(a - x0, 0):max(c - x0, 0)] = False
    py, px = np.nonzero(keep)
    nx, ny = gx[py, px] / mag[py, px], gy[py, px] / mag[py, px]
    px = px + x0; py = py + y0
    tx, ty = centre[0] - px, centre[1] - py
    tn = np.hypot(tx, ty)
    cosang = np.abs(nx * tx + ny * ty) / np.maximum(tn, 1e-6)
    sel = cosang > np.cos(np.radians(max_dev))
    if sel.sum() < 50:
        return tuple(centre), int(sel.sum())
    px, py, nx, ny = px[sel], py[sel], nx[sel], ny[sel]
    # distance from c to the line through p along n: |(c - p) x n|; minimise sum of squares
    # (c - p) x n = (cx - px) * ny - (cy - py) * nx
    A = np.c_[ny, -nx]
    b = px * ny - py * nx
    for _ in range(3):  # trim the worst 20% (stray radial-ish edges) and refit
        c, *_ = np.linalg.lstsq(A, b, rcond=None)
        res = np.abs(A @ c - b)
        k = res < np.percentile(res, 80)
        A, b = A[k], b[k]
    return (float(c[0]), float(c[1])), int(len(b))

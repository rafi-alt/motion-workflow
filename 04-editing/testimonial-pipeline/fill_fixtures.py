"""Fill each wall fixture along the rings, using the ring centre fitted locally around that fixture."""
import os, sys
import cv2
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ring_fill import local_centre, ring_fill


def _seam(img, filled, box, k=4):
    """Mean colour jump across the box border: filled pixels k px inside vs original pixels k px outside."""
    a, b, c, d = box
    H, W = img.shape[:2]
    f, o = filled.astype(np.float32), img.astype(np.float32)
    jumps = []
    if b - k >= 0:
        jumps.append(np.abs(f[b + k, a:c] - o[b - k, a:c]))
    if d + k < H:
        jumps.append(np.abs(f[d - 1 - k, a:c] - o[d + k, a:c]))
    if a - k >= 0:
        jumps.append(np.abs(f[b:d, a + k] - o[b:d, a - k]))
    if c + k < W:
        jumps.append(np.abs(f[b:d, c - 1 - k] - o[b:d, c + k]))
    return float(np.mean(np.concatenate(jumps)))


def _side_disagreement(blur, mask, centre, box, sub=3):
    """Mean colour difference between the clean wall found walking each way along the circle through each
    masked pixel of the box (every sub-th pixel)."""
    cx, cy = centre
    a, b, c, d = box
    H, W = mask.shape
    ys, xs = np.mgrid[max(b, 0):min(d, H):sub, max(a, 0):min(c, W):sub]
    ys, xs = ys.ravel(), xs.ravel()
    keep = mask[ys, xs] > 0
    ys, xs = ys[keep], xs[keep]
    rr = np.hypot(xs - cx, ys - cy)
    th = np.arctan2(ys - cy, xs - cx)
    step = 1.0 / np.maximum(rr, 1.0)
    vals = []
    for sign in (1, -1):
        val = np.zeros((len(xs), 3), np.float32)
        done = np.zeros(len(xs), bool)
        for i in range(1, 800):
            t2 = th + sign * i * step
            px = np.clip(np.rint(cx + rr * np.cos(t2)).astype(int), 0, W - 1)
            py = np.clip(np.rint(cy + rr * np.sin(t2)).astype(int), 0, H - 1)
            ok = (~done) & (mask[py, px] == 0)
            if ok.any():
                t3 = th[ok] + sign * (i + 3) * step[ok]
                qx = np.clip(np.rint(cx + rr[ok] * np.cos(t3)).astype(int), 0, W - 1)
                qy = np.clip(np.rint(cy + rr[ok] * np.sin(t3)).astype(int), 0, H - 1)
                val[ok] = blur[qy, qx]
                done |= ok
            if done.all():
                break
        vals.append(val)
    return float(np.mean(np.abs(vals[0] - vals[1]).sum(axis=1)))


def _inner_tv(filled, box, m=6):
    """Mean gradient magnitude inside the patch (m px in from its border)."""
    a, b, c, d = box
    g = cv2.cvtColor(filled[b + m:d - m, a + m:c - m], cv2.COLOR_BGR2GRAY).astype(np.float32)
    return float(np.mean(np.abs(np.diff(g, axis=0))) + np.mean(np.abs(np.diff(g, axis=1))))


def fill_fixtures(img, boxes, global_centre, pads_ltrb=None):
    """pads_ltrb: per box (left, top, right, bottom) margin; default 14 px all round."""
    H, W = img.shape[:2]
    pads_ltrb = pads_ltrb or [(14, 14, 14, 14)] * len(boxes)
    pads = [(a - l, b - t, c + r, d + bt) for (a, b, c, d), (l, t, r, bt) in zip(boxes, pads_ltrb)]
    mask_all = np.zeros((H, W), np.uint8)
    for a, b, c, d in pads:
        mask_all[b:d, a:c] = 255
    out = img.copy()
    centres = []
    for i, (a, b, c, d) in enumerate(pads):
        mi = np.zeros((H, W), np.uint8); mi[b:d, a:c] = 255
        lc, n = local_centre(img, mi, global_centre, exclude=[(x0 - 20, y0 - 20, x1 + 20, y1 + 20) for x0, y0, x1, y1 in boxes])
        rest = mask_all.copy()
        for j, (a2, b2, c2, d2) in enumerate(pads[:i]):
            rest[b2:d2, a2:c2] = 0  # boxes already filled count as clean wall
        # the local fit can land far from the true centre (0653: 420 px off), which bends band edges inside the
        # patch; fill with both centres and keep the one whose border matches the real wall best
        # The local arc fit can land far from the true centre (0653: 420 px off) and the band edge then steps
        # inside the patch. Pick the centre where both sides of each circle agree (with the right centre a band
        # edge sits at the same radius on both sides of the fixture): coarse grid +-240 px around the wall's
        # centre, then +-40 px around the best.
        g = tuple(global_centre)
        blur = cv2.GaussianBlur(out.astype(np.float32), (0, 0), 1.5)
        score = lambda cc: _side_disagreement(blur, rest, cc, (a, b, c, d))
        grid = [(g[0] + dx, g[1] + dy) for dx in range(-240, 241, 40) for dy in range(-240, 241, 40)]
        bc = min(grid, key=score)
        bc = min([(bc[0] + dx, bc[1] + dy) for dx in range(-40, 41, 10) for dy in range(-40, 41, 10)], key=score)
        if score(bc) < 20:
            best = (score(bc), ring_fill(out, rest, bc), (bc, -1))
        else:  # a segment end runs under this fixture, so the sides differ anyway: keep the local arc fit
            best = (score(lc), ring_fill(out, rest, lc), (lc, n))
        print(f"    disagreement: local {score(lc):.1f}, global {score(g):.1f}, chosen {best[0]:.1f}", flush=True)
        out[b:d, a:c] = best[1][b:d, a:c]
        centres.append(best[2])
        print(f"  fixture {i}: local centre ({lc[0]:.0f}, {lc[1]:.0f}) vs global ({global_centre[0]:.0f}, {global_centre[1]:.0f}) -> "
              f"({best[2][0][0]:.0f}, {best[2][0][1]:.0f}) score {best[0]:.2f}", flush=True)
    return out, mask_all, centres

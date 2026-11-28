"""Re-match v27/v28 bags to the TRUE shoot colour.
Step 1 (material-agnostic): the bag pixels were matched to BT.2020 values read as sRGB, so convert them the way the
shoot should have been read (BT.2020 -> sRGB primaries). Keeps neutrals neutral, works on leather + snakeskin + stitching.
Step 2: small bounded LCh nudge so the bag's median lands on the true-colour median of the real shoot.
Mask: hue/chroma key for the bag, joined into the bag object, skin/clothes excluded by hue, feathered."""
import sys, json, os; sys.path.insert(0, r'<scratch>')
import numpy as np, cv2
from bb_color import *
from PIL import Image
V27 = r'<project>'
V28 = r'<project>'
O = r'<scratch>'
REAL = json.load(open(O + 'real_stats.json'))
# v27-space keys: hue window (deg), min chroma, L range
KEYS = {
 'nineties-taupe': dict(h=(62, 100), C=8, L=(24, 92)),   # low L: back strap in the arm's shadow
 'line-a-taupe':    dict(h=(62, 100), C=5, L=(20, 90), solid=45,   # snakeskin: solid silhouette
                       smooth_target=(56.64, 10.75, 23.14)),        # real smooth leather only (DSC02281/91/309, 03057/62, true colour)
 'line-a-olive':    dict(h=(90, 135), C=4, L=(15, 80)),
}
def ramp(x, a, b): return np.clip((x - a) / (b - a), 0, 1)

def bag_weight(Lab, key):
    L, A, B = Lab[..., 0], Lab[..., 1], Lab[..., 2]; C = np.hypot(A, B); h = np.degrees(np.arctan2(B, A)) % 360
    h0, h1 = key['h']
    w = ramp(h, h0 - 5, h0 + 3) * ramp(-h, -h1 - 5, -h1 + 3) * ramp(C, key['C'] - 2, key['C'] + 3) \
        * ramp(L, key['L'][0] - 6, key['L'][0]) * ramp(-L, -key['L'][1] - 4, -key['L'][1])
    core = (w > 0.5).astype(np.uint8)
    core = cv2.morphologyEx(core, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lb, st, cen = cv2.connectedComponentsWithStats(core, 8)
    main = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); big = st[main, cv2.CC_STAT_AREA]
    x, y, bw, bh = st[main, :4]; ex, ey = 0.35 * bw, 0.6 * bh          # handles/straps rise above the body
    keep = np.zeros_like(core)
    for k in range(1, n):
        cx, cy = cen[k]
        near = (x - ex <= cx <= x + bw + ex) and (y - ey * 2.5 <= cy <= y + bh + ey * 0.3)
        if k == main or (st[k, cv2.CC_STAT_AREA] >= max(300, 0.002 * big) and near): keep[lb == k] = 1
    ks = key.get('solid', 9)
    obj = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (ks, ks)))
    # fill holes fully enclosed by the bag (label, dark snake scales, hardware inside the body)
    inv = (1 - obj).astype(np.uint8); ff = inv.copy(); mask = np.zeros((inv.shape[0] + 2, inv.shape[1] + 2), np.uint8)
    cv2.floodFill(ff, mask, (0, 0), 2)
    obj = np.maximum(obj, (ff == 1).astype(np.uint8))
    inside = obj.astype(np.float32)
    if 'solid' in key:   # the closing may reach saree/skin/border between parts: keep those out by hue
        def large(m, min_area):   # big areas reaching in from above the bag body (hand, saree, border), not shadowed leather
            m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
            n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8); out = np.zeros_like(m)
            for k in range(1, n):
                if st[k, cv2.CC_STAT_AREA] >= min_area and st[k, cv2.CC_STAT_TOP] < y - 20: out[lb == k] = 1
            return cv2.dilate(out, np.ones((5, 5), np.uint8))
        # textured snakeskin (e.g. the gathered pouch) within the bag's box: busy texture, warm/neutral hue
        mu = cv2.blur(L, (9, 9)); sd = np.sqrt(np.maximum(cv2.blur(L * L, (9, 9)) - mu * mu, 0))
        box = np.zeros_like(obj); box[int(max(y - ey, 0)):y + bh, int(max(x - ex, 0)):int(x + bw + ex)] = 1
        snake = (sd > 5) & (h > 30) & (h < 100) & (L > 15) & box.astype(bool)
        snake = (snake & ~cv2.dilate(skinlike_line(h, C, L), np.ones((9, 9), np.uint8)).astype(bool)).astype(np.uint8)
        snake = cv2.morphologyEx(snake, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
        n2, lb2, st2, _ = cv2.connectedComponentsWithStats(snake, 8)
        touch = cv2.dilate(obj, np.ones((7, 7), np.uint8)).astype(bool); keep2 = np.zeros_like(snake)
        for k in range(1, n2):   # only textured pieces that touch the bag and are not long thin strokes (saree border)
            x2, y2, w2, h2, a2 = st2[k]
            if (touch & (lb2 == k)).any() and a2 > 0.15 * w2 * h2: keep2[lb2 == k] = 1
        inside = np.maximum(inside, keep2.astype(np.float32))
        purple = large(((h > 280) | (h < 15)) & (C > 6), 4000)
        skin = large((h > 25) & (h < 58) & (C > 14) & (L > 12), 15000)
        inside *= 1 - np.clip(purple + skin, 0, 1).astype(np.float32)
    return cv2.GaussianBlur(np.clip(inside, 0, 1), (0, 0), 1.5), keep.astype(bool)

def skinlike_line(h, C, L):
    """The saree's thin pink-gold border: long straight thin strokes. Found with a probabilistic Hough on its colour."""
    cand = (((h > 20) & (h < 75) & (C > 10) & (L > 35)).astype(np.uint8)) * 255
    edges = cv2.Canny(cand, 50, 150)
    lines = cv2.HoughLinesP(edges, 1, np.pi / 360, 120, minLineLength=400, maxLineGap=25)
    out = np.zeros(h.shape, np.uint8)
    if lines is not None:
        for x1, y1, x2, y2 in lines.reshape(-1, 4): cv2.line(out, (int(x1), int(y1)), (int(x2), int(y2)), 1, 9)
    return out

def lch_med(Lab, m):
    L, A, B = Lab[..., 0][m], Lab[..., 1][m], Lab[..., 2][m]
    lo, hi = np.percentile(L, [10, 85]); c = (L > lo) & (L < hi)
    med = np.array([np.median(L[c]), np.median(A[c]), np.median(B[c])])
    return med, np.hypot(med[1], med[2]), np.degrees(np.arctan2(med[2], med[1]))

def process(code, n, src, dst, report):
    rgb = load_srgb(src); Lab = to_lab(rgb)
    w, core = bag_weight(Lab, KEYS[code])
    # step 1: BT.2020 -> sRGB on the bag
    conv = lin_to_srgb(srgb_to_lin(rgb) @ M2020_TO_709.T).astype(np.float32)
    Lab1 = to_lab(conv)
    # step 2: bounded nudge to the true median
    t = np.array(REAL[code]['true'])
    if 'smooth_target' in KEYS[code]:
        t = np.array(KEYS[code]['smooth_target'])
        Lc = Lab[..., 0]; mu = cv2.blur(Lc, (9, 9)); sd = np.sqrt(np.maximum(cv2.blur(Lc * Lc, (9, 9)) - mu * mu, 0))
        core = core & (sd < 2.0) & (Lc > 25) & (Lc < 80)
    tC, th = np.hypot(t[1], t[2]), np.degrees(np.arctan2(t[2], t[1]))
    m0, C0, h0 = lch_med(Lab, core); m1, C1, h1 = lch_med(Lab1, core)
    dh = float(np.clip(th - h1, -8, 8)); cs = float(np.clip(tC / C1, 0.85, 1.25))
    dL = t[0] - m1[0]; g = 1.0
    if abs(dL) > 2:
        tgt = m1[0] + np.clip(dL, -5, 5); g = np.log(tgt / 100) / np.log(m1[0] / 100)
    L1, A1, B1 = Lab1[..., 0], Lab1[..., 1], Lab1[..., 2]
    C = np.hypot(A1, B1) * cs; hh = np.radians(np.degrees(np.arctan2(B1, A1)) + dh)
    Lab2 = np.stack([100 * (np.clip(L1, 0, 100) / 100) ** g, C * np.cos(hh), C * np.sin(hh)], -1)
    out = Lab * (1 - w[..., None]) + Lab2 * w[..., None]
    res = to_rgb(out); save_jpg(res, dst)
    m2, C2, h2 = lch_med(to_lab(res), core)
    de0 = np.linalg.norm(m0 - t); de2 = np.linalg.norm(m2 - t)
    report.append(f'{code}-{n}: v27 L{m0[0]:.1f} C{C0:.1f} h{h0:.0f}  ->  L{m2[0]:.1f} C{C2:.1f} h{h2:.0f}   true L{t[0]:.1f} C{tC:.1f} h{th:.0f}   '
                  f'dE {de0:.1f} -> {de2:.1f}   (nudge dh {dh:+.1f} C x{cs:.2f} gamma {g:.3f})')
    Image.fromarray((w * 255).astype(np.uint8)).resize((480, 600)).save(O + f'w_{code}-{n}.png')

if __name__ == '__main__':
    os.makedirs(O, exist_ok=True); report = []
    for code in KEYS:
        for n in ['1', '2']:
            src = V28 + f'bag-brand-pdp-{code}-{n}.jpg'
            if not os.path.exists(src): src = V27 + f'bag-brand-pdp-{code}-{n}.jpg'
            process(code, n, src, O + f'bag-brand-pdp-{code}-{n}.jpg', report)
    print('\n'.join(report))

"""Shift the v27 burgundy leather to the real oxblood (measured in true sRGB from DSC02109-02172).
Leather-only soft mask; hue -5 deg, chroma x1.38 in mids tapering in highlights, L gamma to median target."""
import sys; sys.path.insert(0, r'<scratch>')
import numpy as np, cv2
from bb_color import *
V = r'<project>'
O = r'<scratch>'
TARGET_H, TARGET_MED_L = 27.0, 23.5

def ramp(x, a, b):  # 1 below a, 0 above b
    return np.clip((b - x) / (b - a), 0, 1)

def leather_weight(Lab):
    L, A, B = Lab[..., 0], Lab[..., 1], Lab[..., 2]
    C = np.hypot(A, B); h = np.degrees(np.arctan2(B, A))
    w = ramp(h, 38, 46) * (h > 5) * ramp(L, 50, 62) * np.clip((C - 6) / 6, 0, 1) * (L > 3)
    core = (w > 0.5).astype(np.uint8)
    core = cv2.morphologyEx(core, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(core, 8)
    keep = np.zeros_like(core)
    big = st[1:, cv2.CC_STAT_AREA].max()
    for k in range(1, n):  # bag body + straps; drop small blobs such as lips
        if st[k, cv2.CC_STAT_AREA] > 0.02 * big: keep[lb == k] = 1
    region = cv2.dilate(keep, np.ones((9, 9), np.uint8))
    w = w * region
    return cv2.GaussianBlur(w.astype(np.float32), (0, 0), 1.5), keep.astype(bool)

for n in ['1', '2']:
    rgb = load_srgb(V + f'bag-brand-pdp-line-b-burgundy-{n}.jpg')
    Lab = to_lab(rgb); w, core = leather_weight(Lab)
    L, A, B = Lab[..., 0], Lab[..., 1], Lab[..., 2]
    C = np.hypot(A, B); h = np.degrees(np.arctan2(B, A))
    medL = np.median(L[core]); medh = np.median(h[core])
    g = np.log(TARGET_MED_L / 100) / np.log(medL / 100)
    L2 = 100 * (np.clip(L, 0, 100) / 100) ** g
    cscale = 1.0 + 0.38 * ramp(L2, 32, 52)          # full boost in mids, ~1.0 by L52
    C2 = C * cscale
    h2 = np.radians(h + (TARGET_H - medh))
    new = np.stack([L2, C2 * np.cos(h2), C2 * np.sin(h2)], -1)
    out = Lab * (1 - w[..., None]) + new * w[..., None]
    res = to_rgb(out)
    save_jpg(res, O + f'burgundy-{n}_fixed_full.jpg')
    Image.fromarray((w * 255).astype(np.uint8)).resize((600, 750)).save(O + f'weight_{n}.png')
    chk = to_lab(res)
    print(f'gen-{n}: medL {medL:.1f}->{np.median(chk[...,0][core]):.1f}  gamma {g:.3f}  hue {medh:.1f}->{np.median(np.degrees(np.arctan2(chk[...,2][core], chk[...,1][core]))):.1f}  '
          f'C {np.median(C[core]):.1f}->{np.median(np.hypot(chk[...,1][core], chk[...,2][core])):.1f}')

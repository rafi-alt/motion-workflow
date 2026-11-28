"""taupe-2 skin -> taupe-1 skin (same model, same studio, user-approved tone).
Skin mask = warm, mid/light pixels outside the dress region (dress = big dark closed region) and outside the bag.
Correction = per-L-band a*/b* shift measured skin-to-skin, smoothed, applied with a soft mask."""
import sys; sys.path.insert(0, r'<scratch>')
import numpy as np, cv2
from bb_color import *
from PIL import Image
V = r'<project>'
O = r'<scratch>'
import os; os.makedirs(O, exist_ok=True)

def ramp_up(x, a, b): return np.clip((x - a) / (b - a), 0, 1)
def ramp_dn(x, a, b): return np.clip((b - x) / (b - a), 0, 1)

def skin_weight(Lab):
    L, A, B = Lab[..., 0], Lab[..., 1], Lab[..., 2]
    C = np.hypot(A, B); h = np.degrees(np.arctan2(B, A))
    dark = ((L < 28) & (C > 4)).astype(np.uint8)
    dress = cv2.morphologyEx(dark, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
    dress = cv2.morphologyEx(dress, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
    n, lb, st, _ = cv2.connectedComponentsWithStats(dress, 8)
    keep = np.zeros_like(dress)
    for k in range(1, n):
        if st[k, cv2.CC_STAT_AREA] > 0.01 * dress.size: keep[lb == k] = 1
    dress_soft = cv2.GaussianBlur(keep.astype(np.float32), (0, 0), 4)
    w = ramp_up(L, 24, 34) * ramp_up(C, 10, 16) * ramp_dn(h, 52, 60) * ramp_up(h, 0, 6) * (1 - dress_soft)
    return np.clip(w, 0, 1), keep

bands = np.arange(30, 92, 4.0)
def band_stats(Lab, w):
    L, A, B = Lab[..., 0], Lab[..., 1], Lab[..., 2]
    m = w > 0.8; out = []
    for c in bands:
        s = m & (np.abs(L - c) < 4)
        out.append((np.median(A[s]), np.median(B[s]), s.sum()) if s.sum() > 2000 else (np.nan, np.nan, s.sum()))
    return np.array(out)

lab1 = to_lab(load_srgb(V + 'bag-brand-pdp-nineties-taupe-1.jpg')); w1, _ = skin_weight(lab1)
SRC = sys.argv[1] if len(sys.argv) > 1 else V + 'bag-brand-pdp-nineties-taupe-2.jpg'   # e.g. the label-fixed file
rgb2 = load_srgb(SRC); lab2 = to_lab(rgb2); w2, dress2 = skin_weight(lab2)
_lab2o = to_lab(load_srgb(V + 'bag-brand-pdp-nineties-taupe-2.jpg')); _w2o, _ = skin_weight(_lab2o)  # shift measured on the original
s1, s2 = band_stats(lab1, w1), band_stats(_lab2o, _w2o)
da, db = s1[:, 0] - s2[:, 0], s1[:, 1] - s2[:, 1]
ok = ~np.isnan(da) & ~np.isnan(db)
print(' L   t1 a/b      t2 a/b     shift a/b   (px t1, t2)')
for i, c in enumerate(bands):
    print(f'{c:3.0f}  {s1[i,0]:5.1f}/{s1[i,1]:5.1f}  {s2[i,0]:5.1f}/{s2[i,1]:5.1f}  {da[i]:5.1f}/{db[i]:5.1f}   ({int(s1[i,2])}, {int(s2[i,2])})')
# smooth + extend shift curve, interpolate per pixel
fa = np.interp(lab2[..., 0], bands[ok], np.convolve(np.pad(da[ok], 1, 'edge'), [1/3]*3, 'valid'))
fb = np.interp(lab2[..., 0], bands[ok], np.convolve(np.pad(db[ok], 1, 'edge'), [1/3]*3, 'valid'))
STRENGTH = 1.0
out = lab2.copy()
out[..., 1] += fa * w2 * STRENGTH; out[..., 2] += fb * w2 * STRENGTH
res = to_rgb(out)
save_jpg(res, sys.argv[2] if len(sys.argv) > 2 else O + 'taupe-2_skin.jpg')
Image.fromarray((w2 * 255).astype(np.uint8)).resize((600, 750)).save(O + 'skin_weight_t2.png')
Image.fromarray((w1 * 255).astype(np.uint8)).resize((600, 750)).save(O + 'skin_weight_t1.png')
chk = band_stats(to_lab(res), w2)
print('after: mean |a diff| %.2f  |b diff| %.2f' % (np.nanmean(np.abs(s1[:, 0] - chk[:, 0])), np.nanmean(np.abs(s1[:, 1] - chk[:, 1]))))

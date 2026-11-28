import sys; sys.path.insert(0, r'<scratch>')
import numpy as np, cv2
from bb_color import *
P = r'<project>'
V = r'<project>'
def mask(Lab, box=None):
    L, A, B = Lab[..., 0], Lab[..., 1], Lab[..., 2]
    h = np.degrees(np.arctan2(B, A)); C = np.hypot(A, B)
    m = (L > 5) & (L < 60) & (C > 8) & (A > 4) & (h < 50) & (h > 0)
    if box:
        bm = np.zeros_like(m); x0,y0,x1,y1 = box; bm[y0:y1, x0:x1] = True; m &= bm
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5,5),np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8)
    return lb == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
bins = [(5,14),(14,20),(20,26),(26,32),(32,40),(40,60)]
def report(name, Lab, m):
    L, A, B = [Lab[..., i][m] for i in range(3)]
    row = []
    for lo, hi in bins:
        s = (L >= lo) & (L < hi)
        if s.sum() < 200: row.append(' ' * 24); continue
        a, b = np.median(A[s]), np.median(B[s])
        row.append(f'{s.mean()*100:3.0f}% a{a:5.1f} b{b:5.1f} h{np.degrees(np.arctan2(b,a)):3.0f}')
    print(f'{name:10s} L{np.median(L):5.1f} C{np.median(np.hypot(A,B)):5.1f} h{np.median(np.degrees(np.arctan2(B,A))):4.0f} ::', ' | '.join(row))
print('bins', bins)
for r in ['DSC02109', 'DSC02124', 'DSC02132', 'DSC02166', 'DSC02172']:
    Lab = to_lab(load_real_srgb(P + r + '.avif')); report(r, Lab, mask(Lab))
for n, box in [('1', None), ('2', (500, 2050, 2500, 2900))]:
    Lab = to_lab(load_srgb(V + f'bag-brand-pdp-line-b-burgundy-{n}.jpg')); report('gen-' + n, Lab, mask(Lab, box))

"""True-colour vs misread stats of the real shoot, per colourway (white-background shots only)."""
import sys; sys.path.insert(0, r'<scratch>')
import numpy as np, cv2, json
from bb_color import *
P = r'<project>'
SETS = {
 'central-black':  ['02790', '02791', '02795', '02804', '02849', '02854'],
 'line-b-black': ['02241', '02248', '02258', '02262', '02271'],
 'line-a-olive':    ['02708', '02719', '02732', '02736', '02740', '02744', '02766'],
 'line-a-taupe':    ['02281', '02291', '02309', '03057', '03062'],
 'nineties-black': ['02470', '02488', '02497', '02504', '02522'],
 'nineties-taupe': ['02528', '02535', '02541', '02545', '02551', '02552', '02566', '02575'],
}
def obj_mask(Lab):
    L, A, B = Lab[..., 0], Lab[..., 1], Lab[..., 2]; C = np.hypot(A, B)
    m = ((L < 88) | (C > 10)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8)
    return lb == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
out = {}
for name, ids in SETS.items():
    for mode, loader in [('misread', load_srgb), ('true', load_real_srgb)]:
        Ls, As, Bs = [], [], []
        for i in ids:
            Lab = to_lab(loader(P + f'DSC{i}.avif')); m = obj_mask(Lab)
            Ls.append(Lab[..., 0][m]); As.append(Lab[..., 1][m]); Bs.append(Lab[..., 2][m])
        L, A, B = map(np.concatenate, (Ls, As, Bs)); C = np.hypot(A, B); h = np.degrees(np.arctan2(B, A))
        # leather core: drop hardware/highlights and deep shadow
        lo, hi = np.percentile(L, [10, 85]); core = (L > lo) & (L < hi)
        med = [float(np.median(L[core])), float(np.median(A[core])), float(np.median(B[core]))]
        hh = np.degrees(np.arctan2(med[2], med[1])); cc = np.hypot(med[1], med[2])
        print(f'{name:15s} {mode:8s} L{med[0]:5.1f} a{med[1]:6.1f} b{med[2]:6.1f}  C{cc:5.1f} h{hh:6.1f}   (L p10/p85 {lo:.0f}/{hi:.0f})')
        out.setdefault(name, {})[mode] = med
    t, r = np.array(out[name]['true']), np.array(out[name]['misread'])
    print(f'{"":15s} misread->true dE76 = {np.linalg.norm(t - r):.1f}')
json.dump(out, open(r'<scratch>', 'w'), indent=1)

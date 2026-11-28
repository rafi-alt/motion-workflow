import sys; sys.path.insert(0, r'<scratch>')
from bb_color import *
V = r'<project>'
pts = {
 '1': {'shoulderL': (960, 560), 'shoulderR': (2080, 540), 'upperarmR': (2240, 1320), 'forearmL': (780, 2400), 'neck': (1500, 380), 'dress': (1520, 1700), 'dress2': (1300, 2600)},
 '2': {'shoulder': (860, 680), 'upperarm': (600, 1680), 'forearm': (1320, 2400), 'hand': (1880, 2800), 'neck': (1640, 380), 'dress': (1720, 1600), 'dress2': (1900, 3300)},
}
for n, d in pts.items():
    Lab = to_lab(load_srgb(V + f'bag-brand-pdp-nineties-taupe-{n}.jpg'))
    for k, (x, y) in d.items():
        p = Lab[y - 20:y + 20, x - 20:x + 20].reshape(-1, 3); m = np.median(p, 0)
        C = np.hypot(m[1], m[2]); h = np.degrees(np.arctan2(m[2], m[1]))
        print(f'taupe-{n} {k:10s} L{m[0]:5.1f} a{m[1]:5.1f} b{m[2]:5.1f} C{C:5.1f} h{h:5.1f} texture(stdL){p[:,0].std():4.1f}')

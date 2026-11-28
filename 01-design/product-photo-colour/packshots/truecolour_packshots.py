"""Studio packshots v2: bag colours re-matched to the TRUE shoot colour.
The shoot AVIFs are BT.2020 primaries (nclx 9/1/9) with no ICC; read as plain sRGB they look duller and more
yellow/orange. The retouched studio set, and so these packshots (2 studio photographs + 3 AI views per bag, matched
to them), carry that misread. Fix, per colourway, one transform for all five views so they stay matched:
  1. BT.2020 -> sRGB primaries over the whole frame (bb_color.load_real_srgb's matrix). Neutrals are unchanged:
     white stays RGB 254, the grey ground shadow moves < 0.4 dE. Only coloured pixels move.
  2. Where the retouch itself drifted from the raw shoot (measured pixel for pixel, retouched JPEG vs raw AVIF, same
     misread space), undo that drift on the bag: LCh nudge (L gamma, chroma scale, hue turn), hue/chroma-keyed mask.
     Only the cream 90's drifts (the retouch made it lighter and duller); the others are under 2 dE.
  3. A single view still more than 4 a*b* off the true median (an AI view that drifted on its own) gets a bounded
     hue/chroma nudge on the bag (hue +-6 deg, chroma x0.85-1.2, lightness untouched).
Black colourways read neutral both ways (dE 0.0): copied byte for byte.
  python -I truecolour_packshots.py      (needs numpy, opencv-python-headless, pillow>=11.3 for AVIF)
"""
import os, sys, shutil, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
from bb_color import *

ROOT = r'<project>'
SRC = ROOT + 'bag-brand-studio-angles-shadows-v1-misread/'   # the misread set (was the main folder until 26 Nov)
DST = ROOT + 'bag-brand-studio-angles-shadows-v2/'
SHOOT = ROOT + 'M & S/product photo/'
RET = ROOT + 'bag-brand-studio-retouched/retouched-studio/'
VIEWS = ['1-front-0', '2-turned-45', '3-side-90', '4-rear-135', '5-back-180']
ORDER = ['central-black', 'line-b-black', 'line-b-burgundy', 'line-a-olive', 'line-a-taupe', 'nineties-black',
         'nineties-cream', 'halfmoon-mustard', 'halfmoon-oxblood']
BLACK = {'central-black', 'line-b-black', 'nineties-black'}
# white-background shots per colourway (no hands, grey backdrops, close-ups or altered files)
SHOTS = {
    'halfmoon-mustard':  ['01947', '01950', '01955', '01958', '01969', '01976', '01978', '02909', '02934'],
    'halfmoon-oxblood':  ['02015', '02031', '02033', '02036', '02040', '02046', '02049', '02061', '02940'],
    'line-b-burgundy': ['02109', '02124', '02132', '02166'],
    'line-a-olive':       ['02708', '02719', '02732', '02736', '02740', '02744', '02766'],
    'line-a-taupe':       ['02281', '02291', '02309', '03057', '03062'],
    'nineties-cream':    ['02528', '02535', '02541', '02545', '02551', '02552', '02566', '02575'],
}
# bag key for the step-2 mask (hue window in degrees, min chroma), in the packshot's own (misread) space
KEY = {'nineties-cream': (50, 100, 5), 'halfmoon-mustard': (55, 95, 8), 'halfmoon-oxblood': (15, 55, 6),
       'line-b-burgundy': (15, 50, 6), 'line-a-olive': (90, 125, 4), 'line-a-taupe': (55, 95, 5)}
DRIFT_LIMIT = 2.0   # undo the retouch drift only when its systematic part (median dL, dC, dh as one dE) is above this
VIEW_LIMIT = 4.0    # a single view whose a*b* drift from true is still above this gets its own bounded nudge (step 3)
# multi-material bags: measure the leather only (the raffia panel's share changes with the view). Measurement only.
LEATHER_CMIN = {'halfmoon-mustard': 30, 'halfmoon-oxblood': 20}


def conv(rgb): return lin_to_srgb(srgb_to_lin(rgb) @ M2020_TO_709.T).astype(np.float32)
def lch(v): return np.hypot(v[1], v[2]), np.degrees(np.arctan2(v[2], v[1]))
def fmt(v): c, h = lch(v); return f'L{v[0]:5.1f} C{c:5.1f} h{h:5.1f}'
def ramp(x, a, b): return np.clip((x - a) / (b - a), 0, 1)


def obj_mask(Lab):
    L, A, B = Lab[..., 0], Lab[..., 1], Lab[..., 2]; C = np.hypot(A, B)
    m = ((L < 88) | (C > 10)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8)
    return lb == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])


def core_med(Lab, m, cmin=0):
    X = Lab[m]
    if cmin: X = X[np.hypot(X[:, 1], X[:, 2]) >= cmin]
    lo, hi = np.percentile(X[:, 0], [10, 85]); c = (X[:, 0] > lo) & (X[:, 0] < hi)
    return np.median(X[c], 0)


def shoot_true(name):
    X = []
    for i in SHOTS[name]:
        Lab = to_lab(load_real_srgb(SHOOT + f'DSC{i}.avif')); X.append(Lab[obj_mask(Lab)])
    X = np.concatenate(X)
    if LEATHER_CMIN.get(name): X = X[np.hypot(X[:, 1], X[:, 2]) >= LEATHER_CMIN[name]]
    lo, hi = np.percentile(X[:, 0], [10, 85]); c = (X[:, 0] > lo) & (X[:, 0] < hi)
    return np.median(X[c], 0)


def dab(a, b): return float(np.hypot(a[1] - b[1], a[2] - b[2]))   # colour drift without lightness (views differ in light)


def retouch_drift(name):
    """Per shot: retouched JPEG vs raw AVIF (both read the same, misread way), on the raw AVIF's bag mask."""
    dL, cr, dh, cs = [], [], [], []
    for i in SHOTS[name]:
        f = RET + f'{name}/DSC{i}.jpg'
        if not os.path.exists(f): continue
        a = to_lab(load_srgb(SHOOT + f'DSC{i}.avif')); r = to_lab(load_srgb(f))
        if a.shape != r.shape: continue   # retouch added a margin (DSC02124, 02909): not pixel-aligned
        m = obj_mask(a); va, vr = core_med(a, m), core_med(r, m)
        (ca, ha), (cb, hb) = lch(va), lch(vr)
        dL.append(vr[0] - va[0]); cr.append(cb / ca); dh.append(hb - ha); cs.append(ca)
    dL, cr, dh, C = (float(np.median(x)) for x in (dL, cr, dh, cs))
    systematic = float(np.sqrt(dL ** 2 + (C * (cr - 1)) ** 2 + (C * np.radians(dh)) ** 2))
    return dL, cr, dh, systematic


def bag_weight(Lab, key):
    h0, h1, cmin = key
    L, A, B = Lab[..., 0], Lab[..., 1], Lab[..., 2]; C = np.hypot(A, B); h = np.degrees(np.arctan2(B, A)) % 360
    w = ramp(h, h0 - 6, h0) * ramp(-h, -h1 - 6, -h1) * ramp(C, cmin - 2, cmin + 2) * ramp(-L, -97, -93)
    return cv2.GaussianBlur(w.astype(np.float32), (0, 0), 1.2)


def undo_drift(Lab, w, dL, cr, dh, Lmed):
    """Inverse of the retouch drift: L gamma that moves the bag median by -dL, chroma / cr, hue - dh."""
    g = np.log((Lmed - dL) / 100) / np.log(Lmed / 100)
    L, A, B = Lab[..., 0], Lab[..., 1], Lab[..., 2]
    C = np.hypot(A, B) / cr; h = np.radians(np.degrees(np.arctan2(B, A)) - dh)
    new = np.stack([100 * (np.clip(L, 0, 100) / 100) ** g, C * np.cos(h), C * np.sin(h)], -1)
    return Lab * (1 - w[..., None]) + new * w[..., None], float(g)


def save(rgb01, path, exif, size=None, q=95):
    im = Image.fromarray((np.clip(rgb01, 0, 1) * 255 + 0.5).astype(np.uint8))
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(path, quality=q, subsampling=0, exif=exif, dpi=(72, 72))


def overview(path):
    TW, TH, LAB = 250, 444, 22
    font = ImageFont.truetype('arial.ttf', 11)
    sheet = Image.new('RGB', (TW * 5, (TH + LAB) * len(ORDER)), 'white'); d = ImageDraw.Draw(sheet)
    for r, name in enumerate(ORDER):
        for c, v in enumerate(VIEWS):
            im = Image.open(DST + f'{name}/web/bag-brand-{name}-{v}.jpg').convert('RGB').resize((TW, TH), Image.LANCZOS)
            sheet.paste(im, (c * TW, r * (TH + LAB) + LAB))
            label = f'{name} {v}' + ('  (AI)' if c in (1, 2, 3) else '')
            d.text((c * TW + 6, r * (TH + LAB) + 5), label, fill=(60, 60, 60), font=font)
    sheet.save(path, quality=88)


if __name__ == '__main__':
    report = {}
    for name in ORDER:
        if name in BLACK:
            if os.path.exists(DST + name): shutil.rmtree(DST + name)
            shutil.copytree(SRC + name, DST + name); print(f'{name:18s} black: copied unchanged'); continue
        os.makedirs(DST + f'{name}/web', exist_ok=True)
        t = shoot_true(name); dL, cr, dh, dde = retouch_drift(name)
        fix = dde > DRIFT_LIMIT
        print(f'{name:18s} true shoot {fmt(t)} | retouch drift dL {dL:+.1f} C x{cr:.2f} dh {dh:+.1f} (systematic dE {dde:.1f})'
              + ('  -> undo' if fix else ''))
        rows = []
        for v in VIEWS:
            f = SRC + f'{name}/bag-brand-{name}-{v}.jpg'; exif = Image.open(f).info.get('exif', b'')
            rgb = load_srgb(f); Lab0 = to_lab(rgb); m = obj_mask(Lab0)
            Lab1 = to_lab(conv(rgb)); g = 1.0
            if fix:
                w = bag_weight(Lab0, KEY[name])
                Lab1, g = undo_drift(Lab1, w, dL, cr, dh, core_med(Lab1, m)[0])
            # 3. a view that strays from the set (AI views drift on their own) gets a bounded hue/chroma nudge, no L change
            cm = LEATHER_CMIN.get(name, 0); nudge = None
            a1 = core_med(Lab1, m, cm)
            if dab(a1, t) > VIEW_LIMIT:
                (c1, h1), (tc, th) = lch(a1), lch(t)
                dh1 = float(np.clip(th - h1, -6, 6)); cs1 = float(np.clip(tc / c1, 0.85, 1.2))
                Lab1, _ = undo_drift(Lab1, bag_weight(Lab0, KEY[name]), 0.0, 1 / cs1, -dh1, 50.0)
                nudge = (dh1, cs1)
            out = to_rgb(Lab1)
            save(out, DST + f'{name}/bag-brand-{name}-{v}.jpg', exif)
            save(out, DST + f'{name}/web/bag-brand-{name}-{v}.jpg', exif, size=(900, 1600), q=90)
            b, a = core_med(Lab0, m, cm), core_med(to_lab(out), m, cm)
            white = (np.round(rgb * 255) == 254).all(-1)
            q = (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)
            kept = float((q[white] == 254).all(-1).mean())
            row = dict(view=v, before=b.tolist(), after=a.tolist(), dab_before=dab(b, t), dab_after=dab(a, t),
                       dE_after=float(np.linalg.norm(a - t)), gamma=g, view_nudge=nudge, white_254_kept=kept)
            rows.append(row)
            print(f'   {v:12s} {fmt(b)} -> {fmt(a)}   a*b* drift from true {row["dab_before"]:4.1f} -> {row["dab_after"]:4.1f}'
                  f'  (dE76 {row["dE_after"]:4.1f})   white 254 kept {kept * 100:.2f}%'
                  + (f'   view nudge dh {nudge[0]:+.1f} C x{nudge[1]:.2f}' if nudge else ''))
        report[name] = dict(true=t.tolist(), drift=[dL, cr, dh, dde], undo_drift=bool(fix), views=rows)
    json.dump(report, open(DST + 'scripts/report.json', 'w'), indent=1)
    overview(DST + 'overview.jpg'); print('overview', DST + 'overview.jpg')

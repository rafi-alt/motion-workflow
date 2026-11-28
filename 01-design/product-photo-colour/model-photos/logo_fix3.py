"""Label v3 for the 90's taupe photos: the real BAG BRAND letters from the close-up shoot photo DSC02627
(cap 18 px there, 1.2x the DSC02552 copy that v28 used, and cleaner: thin silver strokes, readable &).
No font, no redraw: the pixels are the bag's own.

Placement follows the real bag: letters centred between the tab's two stitch lines, cap = 0.42 x stitch gap
(v28 had 0.50 and sat ~6 px low). Scale = target stitch gap / source stitch gap, angle = stitch-line angle.

The whole letter band between the stitches is replaced (real letters + the real leather grain round them), then relit
to the target tab: per-channel ratio, in linear light, of smooth letter-free leather (target with its old letters
inpainted / source with its letters inpainted). One gain per pixel moves the source leather onto the target leather
exactly, and the letters get the same light.
  python logo_fix3.py <in.jpg> <out.jpg> <taupe-1|taupe-2> [check.png]"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from PIL import Image
from bb_color import load_real_srgb, load_srgb, to_lab, to_rgb, srgb_to_lin, lin_to_srgb

SRC = r'<project>'
# stitch lines: guess rows at two x positions, columns to sample (away from the letters' shadows)
S_GEO = dict(top=((940, 532), (1200, 530)), bot=((940, 575), (1200, 573)), cols=list(range(930, 1215, 6)),
             cx=1067, letters=(952, 1182), rows=(541, 566))   # letter box incl. cast shadows
T_GEO = {
    'taupe-1': dict(top=((1400, 2471), (1780, 2467.5)), bot=((1400, 2518.7), (1760, 2513.7)), cx=1594,
                    cols_top=list(range(1390, 1800, 6)), cols_bot=list(range(1385, 1452, 4)) + list(range(1736, 1806, 4)),
                    old=(1452, 1734), borrow=65),
    # taupe-2: tab x 1184-1748 (centre 1466; v28's letters sat 9 px left of it), stitches ~59 px apart, level
    'taupe-2': dict(top=((1200, 2861), (1730, 2861)), bot=((1200, 2920), (1730, 2919)), cx=1466,
                    cols_top=list(range(1200, 1735, 6)), cols_bot=list(range(1200, 1735, 6)),
                    old=(1278, 1636), borrow=95),
    # taupe-1 new pose (29 Nov, Gemini-drawn bag, blank tab x 1113-1447): stitches ~40 px apart, tilted ~3.7 deg down
    # to the right. No old letters; 'old' only lets Gemini's doubled stitch dots inside the band take clean grain
    # from the body leather below the tab (borrow 105 clears the tab's bottom edge and its shadow).
    'taupe-1-pose': dict(top=((1130, 2988.8), (1430, 3009.2)), bot=((1130, 3029.9), (1430, 3048.2)), cx=1280,
                         cols_top=list(range(1130, 1435, 6)), cols_bot=list(range(1130, 1435, 6)),
                         old=(1135, 1425), borrow=105,
                         # user, 29 Nov: 'a little bit cleaner' -> band grain all borrowed and at 0.8, letter cast
                         # shadows at 0.55 (softened they smudged into halos), faces lifted 18 (not 14)
                         grain_all=True, grain_amp=0.8, shadow=0.55, lift=18.0),
}


def refine(L, pts, cols, r=4):
    """sub-pixel row of a stitch line at each column window (peak of |high-pass| across rows), line fit y = a x + b"""
    (x0, y0), (x1, y1) = pts
    hp = np.abs(L - cv2.GaussianBlur(L, (0, 0), 3))
    xs, ys = [], []
    for x in cols:
        yg = int(round(y0 + (y1 - y0) * (x - x0) / (x1 - x0)))
        prof = hp[yg - r:yg + r + 1, x - 6:x + 7].mean(1)
        i = int(np.argmax(prof))
        if 0 < i < len(prof) - 1:
            d = prof[i - 1] - 2 * prof[i] + prof[i + 1]
            i = i + (0.5 * (prof[i - 1] - prof[i + 1]) / d if d < 0 else 0)
        xs.append(x); ys.append(yg - r + i)
    a, b = np.polyfit(xs, ys, 1)
    res = np.array(ys) - (a * np.array(xs) + b)
    keep = np.abs(res) < 2.5 * (np.median(np.abs(res)) + 0.3)
    a, b = np.polyfit(np.array(xs)[keep], np.array(ys)[keep], 1)
    return a, b


def geometry(L, g, cols_top, cols_bot):
    at, bt = refine(L, g['top'], cols_top)
    ab, bb = refine(L, g['bot'], cols_bot)
    a = (at + ab) / 2
    cx = g['cx']; cy = ((at * cx + bt) + (ab * cx + bb)) / 2
    gap = ((ab * cx + bb) - (at * cx + bt)) * np.cos(np.arctan(a))
    return dict(a=a, ang=np.degrees(np.arctan(a)), cx=cx, cy=cy, gap=gap, top=(at, bt), bot=(ab, bb))


def letter_mask(rgb, rows_ok, thr=7.0, k=21):
    """letters and their shadows: colour distance from a median-filtered leather (k px; wider than the strokes are
    dense), blobs >= 3 px, grown 2 px"""
    lab = to_lab(rgb)
    u8 = lambda c, o: np.clip(c + o, 0, 255).astype(np.uint8)
    bg = np.dstack([cv2.medianBlur(u8(lab[..., 0] * 2.55, 0), k) / 2.55] +
                   [cv2.medianBlur(u8(lab[..., i], 128), k).astype(np.float32) - 128 for i in (1, 2)])
    dE = np.linalg.norm(lab - bg, axis=-1)
    m = ((dE > thr) & rows_ok).astype(np.uint8)
    n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8)
    m = np.isin(lb, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] >= 3]).astype(np.uint8)
    return cv2.dilate(m, np.ones((5, 5), np.uint8))


def masked_blur(lin, w, s):
    """smooth light from the w pixels only (normalised convolution). Where the s-px window holds too little leather
    (under bold letters, next to a stitch) the estimate falls back to 2s, then 4s, instead of collapsing to black."""
    w = w.astype(np.float32)
    out, have = None, None
    for sc in (s, 2 * s, 4 * s):
        num = cv2.GaussianBlur(lin * w[..., None], (0, 0), sc)
        den = cv2.GaussianBlur(w, (0, 0), sc)[..., None]
        est = num / np.maximum(den, 1e-6)
        ok = np.clip((den - 0.03) / 0.07, 0, 1)        # trust the estimate once >= 10% of the window is leather
        if out is None: out, have = est * ok, ok
        else: out, have = out + est * ok * (1 - have), have + ok * (1 - have)
    mean = (lin * w[..., None]).sum((0, 1)) / max(w.sum(), 1)
    return out + mean * (1 - have)


def old_letter_mask(rgb, inside, ytop, cols, thr=9.0):
    """the old (bold) letters: colour distance from the clean leather rows just under the top stitch, per column
    (smoothed sideways), so dense strokes can't pull the reference toward metal"""
    lab = to_lab(rgb); H, W = inside.shape
    ref = np.zeros((1, W, 3), np.float32)
    for x in range(W):
        y0 = int(np.ceil(ytop[0, x])) + 3
        ref[0, x] = np.median(lab[y0:y0 + 9, x], 0)
    ref = cv2.GaussianBlur(ref, (0, 0), sigmaX=15, sigmaY=0.1)
    dE = np.linalg.norm(lab - ref, axis=-1)
    m = ((dE > thr) & inside & cols).astype(np.uint8)
    n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8)
    m = np.isin(lb, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] >= 4]).astype(np.uint8)
    return cv2.dilate(m, np.ones((5, 5), np.uint8))


def inpaint(rgb, m):
    u = (np.clip(rgb, 0, 1) * 255 + .5).astype(np.uint8)
    return cv2.inpaint(u, m, 5, cv2.INPAINT_TELEA).astype(np.float32) / 255


def clean_metal(rgb, leather_rgb, wl, warm=0.2, tint=0.85, smooth=0.7, sharp=0.9, sc=18, iters=1, lift=14.0):
    """Tidy the letters only (user, 26 Nov: 'a little bit cleaner'). Shapes stay the photo's.
    metal = letter pixels whose colour has left the leather's direction in a*b* (silver, or the photo's green cast);
    the letters' cast shadows keep the leather hue, so they are left alone.
    - colour: a*b* pulled to a faint warm silver (warm x the leather's a*b*), which also removes the green cast
    - faces: edge-keeping smoothing of L* (bilateral) takes out reflection/compression speckle
    - edges: light unsharp mask on L* across the whole letter weight"""
    lab, ll = to_lab(rgb), to_lab(leather_rgb)
    lab_ab, l_ab = lab[..., 1:], ll[..., 1:]
    Cl = np.maximum(np.linalg.norm(l_ab, axis=-1), 1e-3)
    p = (lab_ab * l_ab).sum(-1) / Cl                                   # chroma along the leather's hue
    mw = wl * np.clip((0.7 * Cl - p) / (0.4 * Cl), 0, 1)
    lab[..., 1:] = lab_ab + (mw * tint)[..., None] * (warm * l_ab - lab_ab)
    L = lab[..., 0]
    Lb = L.astype(np.float32)
    for _ in range(iters):                                             # sc: L* steps under ~sc are speckle, over it shape
        Lb = cv2.bilateralFilter(Lb, 5, sc, 1.5)
    L = L + mw * smooth * (Lb - L)
    # lift: real bag, metal mid-tone sits ~6 L* under the leather; relit here it sat ~14 under. Raise the faces
    # (L* over 30, full by 70) by up to `lift`; the dark outlines that make the letters read raised stay put.
    L = L + mw * lift * np.clip((L - 30) / 40, 0, 1)
    L = L + wl * sharp * (L - cv2.GaussianBlur(L, (0, 0), 0.8))
    lab[..., 0] = np.clip(L, 0, 100)
    return to_rgb(lab)


def run(inp, outp, name, check=None):
    T = load_srgb(inp); g = T_GEO[name]
    S = load_real_srgb(SRC)
    sg = geometry(to_lab(S)[..., 0], S_GEO, S_GEO['cols'], S_GEO['cols'])
    tg = geometry(to_lab(T)[..., 0], g, g['cols_top'], g['cols_bot'])
    s = tg['gap'] / sg['gap']
    print('source: gap %.2f angle %.2f centre (%.1f, %.1f)' % (sg['gap'], sg['ang'], sg['cx'], sg['cy']))
    print('target: gap %.2f angle %.2f centre (%.1f, %.1f) -> scale %.3f, letters %.0f px wide, cap %.1f'
          % (tg['gap'], tg['ang'], tg['cx'], tg['cy'], s, (S_GEO['letters'][1] - S_GEO['letters'][0] + 1) * s, 18 * s))

    # work crop round the band
    X0, X1 = g['old'][0] - 40, g['old'][1] + 40
    Y0, Y1 = int(tg['cy'] - tg['gap']) - 10, int(tg['cy'] + tg['gap']) + 10
    Tc = T[Y0:Y1, X0:X1]
    # target -> source map (rotation about the centres, scale 1/s), sampled into the crop frame
    th = np.radians(sg['ang'] - tg['ang'])
    c, si = np.cos(th) / s, np.sin(th) / s
    tx, ty = tg['cx'] - X0, tg['cy'] - Y0
    M = np.array([[c, -si, sg['cx'] - (c * tx - si * ty)], [si, c, sg['cy'] - (si * tx + c * ty)]], np.float32)
    Sw = cv2.warpAffine(S, M, (Tc.shape[1], Tc.shape[0]), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP,
                        borderMode=cv2.BORDER_REFLECT)
    Sw = np.clip(Sw, 0, 1)

    # leather between the stitch lines (3 px clear of the top one, 2 px of the bottom one)
    yy, xx = np.mgrid[0:Tc.shape[0], 0:Tc.shape[1]].astype(np.float32)
    fx = xx + X0
    ytop = tg['top'][0] * fx + tg['top'][1] - Y0
    ybot = tg['bot'][0] * fx + tg['bot'][1] - Y0
    inside = ((yy > ytop + 3) & (yy < ybot - 2))

    # Layers, linear light. Target leather = smooth light x (1 + grain). The tab keeps its own grain everywhere
    # except where the old letters were: there the grain comes from clean leather BORROW px lower on the bag.
    # New letters = the real letters' difference from the real leather behind them, scaled by the light ratio.
    mT = old_letter_mask(Tc, inside, ytop, (fx >= g['old'][0]) & (fx <= g['old'][1]))
    # only the source's letter box (+3 px): the real leather's pale pebble highlights stay behind
    bx = np.zeros(S.shape[:2], np.float32)
    bx[S_GEO['rows'][0] - 3:S_GEO['rows'][1] + 4, S_GEO['letters'][0] - 3:S_GEO['letters'][1] + 4] = 1
    boxT = cv2.warpAffine(bx, M, (Tc.shape[1], Tc.shape[0]), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP) > 0.5
    mS = letter_mask(Sw, inside & boxT)
    tl, sl = srgb_to_lin(Tc), srgb_to_lin(Sw)
    LPt = masked_blur(tl, inside & (mT == 0), 6)
    LPs = masked_blur(sl, inside & (mS == 0), 6)
    gt = tl / np.maximum(LPt, 1e-4) - 1
    B = g['borrow']
    bl = srgb_to_lin(T[Y0 + B:Y1 + B, X0:X1])
    gb = bl / np.maximum(cv2.GaussianBlur(bl, (0, 0), 6), 1e-4) - 1
    h = cv2.GaussianBlur(mT.astype(np.float32), (0, 0), 1.0)[..., None]
    if g.get('grain_all'):                                               # the band takes the clean borrowed grain,
        cm = ((fx >= g['old'][0]) & (fx <= g['old'][1])).astype(np.float32)   # inside the tab only (its end edges stay)
        h = np.maximum(h, cv2.GaussianBlur(cm, (0, 0), 2.0)[..., None])
    grain = (gt * (1 - h) + gb * h) * g.get('grain_amp', 1.0)
    Ls = np.where(mS[..., None] > 0, sl - LPs, 0)                       # real letters + their shadows, vs leather
    if g.get('shadow', 1.0) != 1.0:
        # cast shadows keep the leather's hue (metal leaves it): scale only the darker-than-leather, leather-hued part
        la, ll = to_lab(Sw), to_lab(lin_to_srgb(LPs))
        Cl = np.maximum(np.linalg.norm(ll[..., 1:], axis=-1), 1e-3)
        p = (la[..., 1:] * ll[..., 1:]).sum(-1) / Cl
        sh = ((Ls.mean(-1) < 0) & (p > 0.7 * Cl)).astype(np.float32)
        sh = cv2.GaussianBlur(sh, (0, 0), 0.6)[..., None]
        Ls = Ls * (1 - sh * (1 - g['shadow']))
    rel = np.abs(Ls).max(-1) / np.maximum(LPs.mean(-1), 1e-4)
    wl = np.clip((rel - 0.08) / 0.08, 0, 1)                              # letter, not leather grain
    n, lb, st, _ = cv2.connectedComponentsWithStats((wl > 0.3).astype(np.uint8), 8)   # letters are big blobs;
    keep = np.isin(lb, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] >= 40 * s * s])  # loose specks are not
    wl = wl * (cv2.dilate(keep.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0)
    wl = cv2.GaussianBlur(wl, (0, 0), 0.5)[..., None]
    gain = np.clip(LPt / np.maximum(LPs, 1e-4), 0.5, 2.0)
    new = lin_to_srgb(np.clip(LPt * (1 + grain * (1 - wl)) + gain * Ls * wl, 0, 1))
    new = clean_metal(new, lin_to_srgb(LPt), wl[..., 0], lift=g.get('lift', 14.0))
    a = cv2.GaussianBlur(inside.astype(np.float32), (0, 0), 0.7)[..., None]
    out = Tc * (1 - a) + new * a
    print('old-letter px %d, new-letter px %d, max change outside both %.4f'
          % (mT.sum(), (wl[..., 0] > 0.5).sum(), np.abs(out - Tc)[(mT == 0) & (mS == 0)].max()))
    full = T.copy(); full[Y0:Y1, X0:X1] = out
    icc = Image.open(inp).info.get('icc_profile')
    Image.fromarray((np.clip(full, 0, 1) * 255 + .5).astype(np.uint8)).save(outp, quality=95, subsampling=0, icc_profile=icc)
    print('wrote', outp, 'band', X0, Y0, X1, Y1)
    if check:   # before | after | real, 4x nearest
        k = 4
        real = np.clip(cv2.resize(S[int(sg['cy'] - 60):int(sg['cy'] + 60), int(sg['cx'] - 170):int(sg['cx'] + 170)], None, fx=s, fy=s,
                                  interpolation=cv2.INTER_CUBIC), 0, 1)
        tiles = [Tc, out, real]
        Wd = max(t.shape[1] for t in tiles) * k
        rows = []
        for t in tiles:
            b = cv2.resize(t, (t.shape[1] * k, t.shape[0] * k), interpolation=cv2.INTER_NEAREST)
            r = np.ones((b.shape[0] + 12, Wd, 3), np.float32); r[:b.shape[0], :b.shape[1]] = b; rows.append(r)
        Image.fromarray((np.concatenate(rows, 0) * 255 + .5).astype(np.uint8)).save(check)
    return full


if __name__ == '__main__':
    run(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else None)

"""v2: transplant the real DSC02552 letter band (letters + own shadows) with a generous soft matte.
Shapes come from the photo pixels, not from a key. Leather colour matched by Lab mean/std; letters
neutralised toward silver; L-only sharpening (no colour specks)."""
import sys, os; sys.path.insert(0, r'<scratch>')
import numpy as np, cv2
from bb_color import *
from PIL import Image
P = r'<project>'
V = r'<project>'
O = r'<scratch>'

real = load_real_srgb(P + 'DSC02552.avif')
RX0, RY0, RX1, RY1 = 486, 1284, 674, 1313
rc = real[RY0:RY1, RX0:RX1]; rlab = to_lab(rc)
rbg = to_lab(cv2.medianBlur((real[RY0-20:RY1+20, RX0-20:RX1+20] * 255).astype(np.uint8), 15).astype(np.float32) / 255)[20:-20, 20:-20]
dE = np.linalg.norm(rlab - rbg, axis=-1)
core = (dE > 9).astype(np.uint8)
n, lb, st, _ = cv2.connectedComponentsWithStats(core, 8)
k = np.zeros_like(core)
for i in range(1, n):
    x, y, w, h, a = st[i]
    if a >= 4 and 1290 - RY0 <= y + h / 2 <= 1307 - RY0: k[lb == i] = 1
k = cv2.morphologyEx(k, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
soft = cv2.GaussianBlur(cv2.dilate(k, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.0)
metal = cv2.GaussianBlur(((dE > 13) & (k > 0)).astype(np.float32), (0, 0), 0.5)  # strict metal only, gaps stay leather
leather = soft < 0.05
RL_mean, RL_std = rlab[leather].mean(0), rlab[leather].std(0)
ys, xs = np.where(k > 0); REAL_CAP = 15  # tight cap height of the metal letters (shadows excluded), measured on the 1st matte
print('real cap', REAL_CAP, 'letters w', xs.max() - xs.min() + 1)

def erase_ai_text(c):
    lab = to_lab(c)
    cbg = to_lab(cv2.medianBlur((c * 255).astype(np.uint8), 31).astype(np.float32) / 255)
    tm = (((cbg[..., 2] - lab[..., 2]) > 7) & ((cbg[..., 0] - lab[..., 0]) > 4)).astype(np.uint8)
    tm = cv2.morphologyEx(tm, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(tm, 8)
    t = np.zeros_like(tm)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] >= 12: t[lb == i] = 1
    pts = np.column_stack(np.where(t > 0))[:, ::-1].astype(np.float32)
    (cx, cy), _, _ = cv2.minAreaRect(pts)
    vx, vy, _, _ = cv2.fitLine(pts, cv2.DIST_HUBER, 0, 0.01, 0.01).ravel()
    ang = float(np.degrees(np.arctan2(vy, vx)))
    ang = (ang + 90) % 180 - 90
    if abs(ang) > 45: ang = 0.0
    erase = cv2.dilate(t, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    inp = cv2.inpaint((c * 255 + .5).astype(np.uint8), erase, 6, cv2.INPAINT_TELEA).astype(np.float32) / 255
    hp = c - cv2.GaussianBlur(c, (0, 0), 2.5)
    ex = np.where(erase.any(0))[0]; w_ = ex.max() - ex.min() + 1
    sx = ex.min() - w_ - 10
    src = hp[:, sx:sx + w_] if sx > 0 else hp[:, ex.max() + 10:ex.max() + 10 + w_]
    if src.shape[1] < w_: src = np.concatenate([src, src[:, ::-1]], 1)[:, :w_]
    grain = np.zeros_like(c); grain[:, ex.min():ex.min() + w_] = src[:, :w_]
    sm = cv2.GaussianBlur(erase.astype(np.float32), (0, 0), 1.2)[..., None]
    clean = c * (1 - sm) + (inp + grain * 0.9) * sm
    gl = to_lab(c)[erase == 0]
    return clean, (cx, cy, ang), gl.mean(0), gl.std(0)

def run(name, path, box, stitch_gap, out_path):
    img = load_srgb(path); X0, Y0, X1, Y1 = box
    c = img[Y0:Y1, X0:X1].copy()
    clean, (cx, cy, ang), GL_mean, GL_std = erase_ai_text(c)
    # recolour the real band: leather stats -> target leather stats
    lab = rlab.copy()
    lab = (lab - RL_mean) / RL_std * (GL_std * np.array([1, .8, .8])) + GL_mean
    # metal: keep real L shading (scaled to the target light), pull a/b toward a faint leather reflection
    mL = rlab[..., 0] * (GL_mean[0] / RL_mean[0])
    mab = rlab[..., 1:] * 0.25 + GL_mean[1:] * 0.18
    lab[..., 0] = lab[..., 0] * (1 - metal) + mL * metal
    lab[..., 1:] = lab[..., 1:] * (1 - metal[..., None]) + mab * metal[..., None]
    lab[..., 1] = np.clip(lab[..., 1], -0.5, GL_mean[1] + 2 * GL_std[1])   # no green/magenta specks
    lab[..., 2] = np.clip(lab[..., 2], 0.5, GL_mean[2] + 2 * GL_std[2])    # no blue/purple specks
    lab[..., 1] = np.minimum(lab[..., 1], np.maximum(lab[..., 2], 0) / 0.8 + 0.5)  # leather/silver are never magenta (b* >= 0.8 a*)
    s = 0.51 * stitch_gap / REAL_CAP
    size = (round(lab.shape[1] * s), round(lab.shape[0] * s))
    big = np.dstack([cv2.resize(lab[..., i], size, interpolation=cv2.INTER_CUBIC) for i in range(3)])
    bL = big[..., 0]; big[..., 0] = bL + 0.45 * (bL - cv2.GaussianBlur(bL, (0, 0), 1.2))   # L-only sharpen
    big_rgb = to_rgb(big)
    a = np.clip(cv2.resize(soft, size, interpolation=cv2.INTER_CUBIC), 0, 1)
    M = cv2.getRotationMatrix2D((size[0] / 2, size[1] / 2), -ang, 1.0)
    big_rgb = cv2.warpAffine(big_rgb, M, size, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    a = np.clip(cv2.warpAffine(a, M, size, flags=cv2.INTER_LINEAR), 0, 1)
    yy, xx = np.where(a > 0.5)
    ox = int(round(cx - (xx.min() + xx.max()) / 2)); oy = int(round(cy - (yy.min() + yy.max()) / 2))
    out = clean.copy(); reg = out[oy:oy + size[1], ox:ox + size[0]]
    reg[:] = reg * (1 - a[..., None]) + big_rgb * a[..., None]
    print(f'{name}: centre ({cx + X0:.0f},{cy + Y0:.0f}) angle {ang:.2f} scale {s:.2f} letters {xx.max()-xx.min()+1}x{yy.max()-yy.min()+1}')
    full = img.copy(); full[Y0:Y1, X0:X1] = out; save_jpg(full, out_path)
    # check strip: AI before | after | real (same cap height)
    rr = cv2.resize(real[RY0 - 40:RY1 + 40, RX0 - 60:RX1 + 60], None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC)
    hh = max(c.shape[0], rr.shape[0])
    pad = lambda im: np.concatenate([im, np.ones((hh - im.shape[0], im.shape[1], 3))], 0)
    z = np.concatenate([pad(c), np.ones((hh, 14, 3)), pad(out), np.ones((hh, 14, 3)), pad(np.clip(rr, 0, 1))], 1)
    Image.fromarray((z * 255 + .5).astype(np.uint8)).save(O + f'{name}_v2_check.png')

run('taupe-1', V + 'bag-brand-pdp-nineties-taupe-1.jpg', (1340, 2420, 1860, 2560), 47, O + 'taupe-1_logo_v2.jpg')
run('taupe-2', V + 'bag-brand-pdp-nineties-taupe-2.jpg', (1150, 2810, 1780, 2970), 61, O + 'taupe-2_logo_v2.jpg')

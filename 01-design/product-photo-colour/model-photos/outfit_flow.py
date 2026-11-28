"""Optional step 1b of the outfit composite: a smooth per-pixel warp of Gemini's frame onto v28, for when one homography
(fitted on the bag) is not enough. taupe-2: the bag fit stretched the frame 2.6% vertically, so the face came out 43 px low
and the top 48 rows were off the frame.
DIS optical flow v28 -> Gemini (half size), kept only where it is trustworthy: forward-backward consistent, textured
(skin, hair, edges, bag), and not on either dress (the knit and the satin differ, so flow there means nothing). It is
filled in and smoothed from those points with a coarse-to-fine masked blur, so the dress follows the arms, neck and bag.
outfit_composite.py uses <workdir>/flow.npz instead of the homography when it exists.
  python outfit_flow.py <gemini.jpg> <v28 full.jpg> <workdir>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from PIL import Image
from bb_color import load_srgb, to_lab

gpath, vpath, W = sys.argv[1:4]
V = load_srgb(vpath); H0, W0 = V.shape[:2]
G = np.asarray(Image.open(gpath).convert('RGB').resize((W0, H0), Image.LANCZOS)).astype(np.float32) / 255
s = 0.5; ws, hs = int(W0 * s), int(H0 * s)
dn = lambda a: cv2.resize(a, (ws, hs), interpolation=cv2.INTER_AREA)
v, g = dn(V), dn(G)
gray = lambda a: cv2.cvtColor((a * 255 + .5).astype(np.uint8), cv2.COLOR_RGB2GRAY)
gv, gg = gray(v), gray(g)

dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
fwd = dis.calc(gv, gg, None)        # v28 pixel p matches Gemini at p + fwd(p)
bwd = dis.calc(gg, gv, None)
yy, xx = np.mgrid[0:hs, 0:ws].astype(np.float32)
bw = cv2.remap(bwd, xx + fwd[..., 0], yy + fwd[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
fb = np.linalg.norm(fwd + bw, axis=2)

# where flow can't be trusted: either dress, and a margin round them
lv, lg = to_lab(v), to_lab(g)
cv_, hv_ = np.hypot(lv[..., 1], lv[..., 2]), np.degrees(np.arctan2(lv[..., 2], lv[..., 1])) % 360
cg_ = np.hypot(lg[..., 1], lg[..., 2])
knit = (lv[..., 0] < 58) & (cv_ > 8) & (cv_ < 30) & (hv_ > 10) & (hv_ < 36)    # shaded skin (armpit) is C 31-36
satin = (lg[..., 0] < 42) & (cg_ > 6)                                         # hair is darker still and neutral
ell = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
bad = cv2.dilate((knit | satin).astype(np.uint8), ell(15)) > 0
gm = cv2.GaussianBlur(gv.astype(np.float32), (0, 0), 1.0)
grad = np.hypot(cv2.Sobel(gm, cv2.CV_32F, 1, 0), cv2.Sobel(gm, cv2.CV_32F, 0, 1)) / 8
conf = ((fb < 1.0) & ~bad & (grad > 1.5)).astype(np.float32)
print('trusted flow points: %.1f%% of the frame' % (100 * conf.mean()))

# coarse-to-fine masked blur: the coarsest level is a weighted mean, finer levels take over where they have support
den0 = conf.sum(); f = np.zeros_like(fwd); f[...] = (fwd * conf[..., None]).reshape(-1, 2).sum(0) / max(den0, 1)
for sig in (96, 48, 24, 12, 6):
    den = cv2.GaussianBlur(conf, (0, 0), sig)
    num = np.dstack([cv2.GaussianBlur(fwd[..., c] * conf, (0, 0), sig) for c in range(2)])
    w = np.clip(den / 0.15, 0, 1)[..., None]
    f = w * num / np.maximum(den, 1e-6)[..., None] + (1 - w) * f
np.savez_compressed(os.path.join(W, 'flow.npz'), flow=f.astype(np.float32), scale=s)

# report and a check: residual after the smooth warp, per area (full-size px)
gw = cv2.remap(gg, xx + f[..., 0], yy + f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
res = dis.calc(gv, gw, None)
boxes = {'lips': (1350, 0, 1700, 150), 'chin': (1350, 250, 1750, 450), 'shoulder L': (650, 450, 950, 800),
         'shoulder R': (2150, 450, 2450, 800), 'arm R edge': (2300, 800, 2600, 1800), 'upper arm L': (300, 900, 700, 1700),
         'forearm L': (500, 1800, 1300, 2300), 'hand': (1500, 2400, 2150, 2950), 'bag': (900, 2800, 2100, 3300)}
for k, (x0, y0, x1, y1) in boxes.items():
    sl = (slice(int(y0 * s), int(y1 * s)), slice(int(x0 * s), int(x1 * s)))
    print('%-12s warp dx %+6.1f dy %+6.1f | left after %+5.1f %+5.1f (full px, median)' % (
        k, *(np.median(f[sl].reshape(-1, 2), 0) / s), *(np.median(res[sl].reshape(-1, 2), 0) / s)))
Image.fromarray(np.dstack([gv, gw, gv])).resize((ws // 2, hs // 2)).save(os.path.join(W, '_flow-check.jpg'), quality=85)
print('wrote', os.path.join(W, 'flow.npz'), '(magenta/green fringes in _flow-check.jpg = still off)')

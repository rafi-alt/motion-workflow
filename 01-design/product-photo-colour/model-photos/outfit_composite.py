"""Outfit change, step 2: keep the approved v28 photo and take ONLY the changed dress area from Gemini.
  python outfit_composite.py <gemini.jpg> <v28 full.jpg> <workdir> <out full.jpg> [T]
1. Gemini's frame, upscaled to v28 size, aligned with the homography from outfit_align.py (it kept the geometry).
2. Tone: Gemini -> v28 per lightness band on shared skin, then a seam field so new skin meets v28 skin exactly.
3. Changed area = big blobs where they differ (dE > T) + thin dark parts attached (straps, hem), grown a few px where
   lightness differs. v28 stays where both frames show skin, background or hair.
4. The old knit always goes: textured (or ribbed), reddish, C 8-30, part of a large piece. Shaded skin is smooth
   (legs) or more saturated (armpit C 31-36), so it is not knit. The old braid's lit edge is forced out too.
5. Per photo (HANDS): the hand and wrist resting on the dress stay v28 whole, grown to the white gap at the fingertips.
6. The bag is always v28: key + side panel, piping strap, welt, and the metal clips (neutral, joined to the bag).
   Gemini's own bag edge (tan, welt, pale rim, ghost clips) is replaced by the nearest satin before compositing.
7. v28's fine grain is added inside the Gemini area so the upscaled part doesn't read smoother than the rest.
Checks: outfit_zooms.py, and the _masks.npz dump (half size) for probing."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from PIL import Image
from bb_color import load_srgb, to_lab, to_rgb
from rematch import bag_weight, KEYS

gpath, vpath, W, out = sys.argv[1:5]
T = float(sys.argv[5]) if len(sys.argv) > 5 else 14
V = load_srgb(vpath); H0, W0 = V.shape[:2]
G = np.asarray(Image.open(gpath).convert('RGB').resize((W0, H0), Image.LANCZOS)).astype(np.float32) / 255
if os.path.exists(os.path.join(W, 'flow.npz')):     # smooth body-wide warp from outfit_flow.py (taupe-2)
    z = np.load(os.path.join(W, 'flow.npz')); fl, fs = z['flow'], float(z['scale'])
    fl = cv2.resize(fl, (W0, H0), interpolation=cv2.INTER_CUBIC) / fs
    yy, xx = np.mgrid[0:H0, 0:W0].astype(np.float32)
    G = cv2.remap(G, xx + fl[..., 0], yy + fl[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    print('aligned with flow.npz (median shift %.1f px)' % np.median(np.linalg.norm(fl, axis=2)))
else:                                              # one homography fitted on the bag (outfit_align.py)
    Hm = np.array(json.load(open(os.path.join(W, 'align.json')))['H'])
    G = cv2.warpPerspective(G, np.linalg.inv(Hm), (W0, H0), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
LV, LG = to_lab(V), to_lab(G)
lch = lambda L: (np.hypot(L[..., 1], L[..., 2]), np.degrees(np.arctan2(L[..., 2], L[..., 1])) % 360)
CV, hV = lch(LV); CG, hG = lch(LG)
ell = lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))

def fill_holes(m):   # only gaps that don't reach the frame edge
    n, lb, st, _ = cv2.connectedComponentsWithStats((1 - m).astype(np.uint8), 4); m = m.copy()
    for k in range(1, n):
        x, y, w_, h_, a = st[k]
        if x > 0 and y > 0 and x + w_ < m.shape[1] and y + h_ < m.shape[0] and a < 0.02 * m.size: m[lb == k] = 1
    return m

# --- 1. v28 bag silhouette (full size): key + shadowed gusset (hue 45-110 near the body) + hardware, solid
wb, _ = bag_weight(LV, KEYS['nineties-taupe'])
bag = (wb > 0.5).astype(np.uint8)
key_s = None   # set below, half size: the bag key alone (the wider silhouette also reaches the wrist)
near = cv2.dilate(bag, ell(61)) > 0     # the side piping strap sits up to 26 px from the key
# side panel, piping strap (h 52-68) and bottom welt (h ~41, C ~11); the knit is h 22-31, so it never joins
gusset = near & (((hV > 45) & (CV >= 5)) | ((hV > 35) & (CV >= 8))) & (hV < 110) & (LV[..., 0] >= 15) & ~((LV[..., 0] > 94) & (CV < 3))
hw = near & (CV < 7) & (LV[..., 0] < 93)                                   # clips, rings
# per photo (taupe-2): just above the bag's top rim the knit is lit warmer (h 35-49, C 17-23) and passes the gusset test.
# It is textured, and Gemini has dark satin there, which no part of the bag has.
knit_top = np.zeros_like(gusset)
if 'nineties-taupe-2' in os.path.basename(vpath):
    mu0 = cv2.GaussianBlur(LV[..., 0], (0, 0), 1.5)
    sd0 = np.sqrt(np.maximum(cv2.GaussianBlur(LV[..., 0] ** 2, (0, 0), 1.5) - mu0 ** 2, 0))
    # judged over a few px (sigma 3), not per pixel: per pixel it left the knit in specks
    kt = ((hV < 50) & (CV < 25) & (LV[..., 0] - LG[..., 0] > 8)).astype(np.float32)
    tex0 = cv2.GaussianBlur(sd0, (0, 0), 3)
    # ...and by hue alone (h < 45, C 14-26, L < 52): the darkest leather on the rim is h 49+, the welt C ~11. Needed by
    # the left clip, where Gemini draws its own rim and ring ~15 px higher, so 'darker in Gemini' fails; the lit knit
    # there is flatter (spread 3.1-4.5), hence the lower texture floor.
    kh = ((hV < 45) & (CV > 14) & (CV < 26) & (LV[..., 0] < 52)).astype(np.float32)
    knit_top = (((cv2.GaussianBlur(kt, (0, 0), 3) > 0.5) & (tex0 > 4)) | ((cv2.GaussianBlur(kh, (0, 0), 3) > 0.5) & (tex0 > 3))) & ~(wb > 0.5)
    gusset &= ~knit_top
bag = np.maximum(bag, cv2.morphologyEx((gusset | hw).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)))
bag = fill_holes(cv2.morphologyEx(bag, cv2.MORPH_CLOSE, ell(21)))
bag[knit_top] = 0
# per photo: the bottom welt can sit more than 30 px below the key (taupe-2, bottom left): leather in shade, h 45-75,
# C > 18, L 22-52 (skin is lighter or redder, the knit redder). Grown from the bag through such pixels, up to 40 px.
# (Not taupe-1: there it grows round the strap loop at the left clip.)
if 'nineties-taupe-2' in os.path.basename(vpath):
    welt = ((hV > 45) & (hV < 75) & (CV > 18) & (LV[..., 0] > 22) & (LV[..., 0] < 52) & ~knit_top).astype(np.uint8)
    for _ in range(40):
        bag = np.maximum(bag, cv2.dilate(bag, np.ones((3, 3), np.uint8)) & welt)
# metal swivel clips and rings (silver = neutral, up to ~120 px from the leather): any neutral pixel joined to the bag
# that isn't the white background. Added after the hole fill, so the dress seen through a ring is still replaced.
white = ((LV[..., 0] > 90) & (CV < 5)).astype(np.uint8)
n, lb, st, _ = cv2.connectedComponentsWithStats(white, 8)
bgw = np.isin(lb, [k for k in range(1, n) if st[k, cv2.CC_STAT_AREA] > 20000])
metal = ((cv2.dilate(bag, ell(241)) > 0) & (CV < 9) & (LV[..., 0] > 22) & ~bgw).astype(np.uint8)
metal = cv2.morphologyEx(metal, cv2.MORPH_CLOSE, ell(5))
n, lb, st, _ = cv2.connectedComponentsWithStats(np.maximum(metal, bag), 8)
metal = np.isin(lb, np.unique(lb[bag > 0])) & (metal > 0)
print('metal hardware added to the bag: %d px' % (metal & (bag == 0)).sum())
bag = np.maximum(bag, metal.astype(np.uint8))
# the closing above also seals gaps between tabs, clips and rings; knit seen through them (h 8-35) is not bag
bag = (bag.astype(bool) & ~(~(wb > 0.5) & (hV > 8) & (hV < 35) & (CV > 10) & (LV[..., 0] < 60))).astype(np.uint8)

# --- 2. tone, global: Gemini -> v28 per lightness band, on skin both frames share
def shared_skin(LA, LB, CA, hA):
    return (hA > 12) & (hA < 62) & (CA > 10) & (LA[..., 0] > 36) & (LA[..., 0] < 90) & (bag == 0) & (np.linalg.norm(LA - LB, axis=2) < 8)
sk = shared_skin(LV, LG, CV, hV)
edges = np.arange(36, 93, 8); cen, sh = [], []
for lo, hi in zip(edges[:-1], edges[1:]):
    k = sk & (LG[..., 0] >= lo) & (LG[..., 0] < hi)
    if k.sum() > 2000:
        cen.append((lo + hi) / 2); sh.append([np.median(LV[..., c][k] - LG[..., c][k]) for c in range(3)])
        print('L %2d-%2d  dL %+.1f da %+.1f db %+.1f  (%d px)' % (lo, hi, *sh[-1], k.sum()))
cen, sh = np.array(cen), np.array(sh)
LGc = LG.copy()
for c in range(3): LGc[..., c] += np.interp(LG[..., 0], cen, sh[:, c])

# --- 3. changed area (half size)
s = 0.5; hs, ws = int(H0 * s), int(W0 * s)
dn = lambda a: cv2.resize(a, (ws, hs), interpolation=cv2.INTER_AREA)
lv, lg = dn(LV), dn(LGc)
d = cv2.GaussianBlur(np.linalg.norm(lv - lg, axis=2), (0, 0), 1.0)
bag_s = dn(bag.astype(np.float32)) > 0.3
key_s = dn((wb > 0.5).astype(np.float32)) > 0.3
chg = ((d > T) & ~bag_s).astype(np.uint8)
seed = cv2.morphologyEx(cv2.morphologyEx(chg, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)), cv2.MORPH_OPEN, ell(15))
n, lb, st, _ = cv2.connectedComponentsWithStats(seed, 8)
seed = np.isin(lb, [k for k in range(1, n) if st[k, cv2.CC_STAT_AREA] > 4000]).astype(np.uint8)
dark = (lg[..., 0] < 42) | (lv[..., 0] < 42)        # satin straps/hem in Gemini, knit braid in v28; not light outline slivers
grow = cv2.dilate(((d > T * 0.6) & dark & ~bag_s).astype(np.uint8), np.ones((3, 3), np.uint8))
n, lb, st, _ = cv2.connectedComponentsWithStats(np.maximum(grow, seed), 8)
keep = np.unique(lb[seed > 0]); keep = keep[keep > 0]
reg = fill_holes(cv2.morphologyEx(np.isin(lb, keep).astype(np.uint8), cv2.MORPH_CLOSE, ell(11)))
# a few px more, only where LIGHTNESS differs (old braid edges, new strap edges); never into hair (dark + neutral
# in both) or the bag. Plain skin-tone noise between the frames is not a reason to take Gemini's pixels.
cv_, cg_ = np.hypot(lv[..., 1], lv[..., 2]), np.hypot(lg[..., 1], lg[..., 2])
hair = (lv[..., 0] < 28) & (cv_ < 9) & (lg[..., 0] < 28) & (cg_ < 9) & (d < 8)   # same hair in both
fringe = (np.abs(lv[..., 0] - lg[..., 0]) > 4) & (d > 6) & ~hair & ~bag_s
for _ in range(6):
    reg = np.maximum(reg, (cv2.dilate(reg, np.ones((3, 3), np.uint8)) & fringe).astype(np.uint8))
# Gemini's pixels only where a dress is or was: where BOTH frames show plain skin, background or hair, v28 stays
# (sharper, approved tone). Gemini kept the pose, so the hand, arms and hair line up; only their detail differs.
hv_ = np.degrees(np.arctan2(lv[..., 2], lv[..., 1])) % 360; hg_ = np.degrees(np.arctan2(lg[..., 2], lg[..., 1])) % 360
lvb, lgb = cv2.GaussianBlur(lv[..., 0], (0, 0), 3), cv2.GaussianBlur(lg[..., 0], (0, 0), 3)   # knit ribs average dark
def lstd(L_, s_=2.0):   # local texture: knit and braid are busy, skin is smooth
    mu = cv2.GaussianBlur(L_, (0, 0), s_); return np.sqrt(np.maximum(cv2.GaussianBlur(L_ * L_, (0, 0), s_) - mu * mu, 0))
tv, tg = lstd(lv[..., 0]), lstd(lg[..., 0])
# skin: hue ~29 in shade (legs) to ~48 in light (chest); smooth. Texture, not hue, is what tells it from the knit (~24).
strict = lambda L_, Lb, C_, h_, t_: (h_ > 10) & (h_ < 65) & (C_ > 10) & (Lb > 34) & (L_[..., 0] > 28) & (t_ < 4.5)
# the new dress's outline, solid: dark satin's big component, closed and filled, so its glossy highlights count as dress
gd = ((lg[..., 0] < 40) & ~bag_s).astype(np.uint8)
n, lb, st, _ = cv2.connectedComponentsWithStats(gd, 8)
gd = (lb == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
g_dress = cv2.dilate(fill_holes(cv2.morphologyEx(gd, cv2.MORPH_CLOSE, ell(25))), ell(7)) > 0
# the old knit (hue ~24, dark) and a few px around it: its edges are what must go, so they are never kept
# knit = ribbed/plaited texture, reddish, darkish, and part of a LARGE connected piece (dress, braid). Shadowed fingers
# and finger creases are dark and reddish too, but small and separate.
tvb = cv2.GaussianBlur(tv, (0, 0), 2)    # shaded legs are as dark and red as the knit, but smooth
kc0 = (((lvb < 38) & (tvb > 2.5)) | (tv > 4.5)) & (lvb < 46) & (hv_ > 12) & (hv_ < 34) & (cv_ > 8) & (cv_ < 30) & (lv[..., 0] < 62)   # skin in shade (armpit) is C 31-36
# ribbed knit: vertical ribs give a strong left-right gradient and a weak up-down one (ratio ~13 on the dress, ~1.5 on
# finger creases, ~2 on the plaited braid)
gx_, gy_ = cv2.Sobel(lv[..., 0], cv2.CV_32F, 1, 0), cv2.Sobel(lv[..., 0], cv2.CV_32F, 0, 1)
aniso = cv2.GaussianBlur(gx_ * gx_, (0, 0), 3) / (cv2.GaussianBlur(gy_ * gy_, (0, 0), 3) + 1)
ribbed = cv2.GaussianBlur((kc0 & (aniso > 4)).astype(np.float32), (0, 0), 2) > 0.3
# the hand resting on the old dress: v28's whole hand stays, gaps between the fingers included (Gemini redrew the
# fingers soft and blobby). Its dark creases look like knit to the test above, so the hand is taken out of the knit
# first. Per photo: a seed on the back of the hand and a box around the hand (full-size px).
HANDS = {'nineties-taupe-1': [((720, 2800), (600, 2450, 1000, 3160))],   # hand + wrist with the bracelet
         # taupe-2: the hand rests on the bag (skin piece 1474,2398-2162,2982); the forearm left of the bracelet
         'nineties-taupe-2': [((1800, 2560), (1380, 2360, 2200, 3010)), ((1400, 2500), (1300, 2330, 1620, 2720))]}
hand = np.zeros((hs, ws), bool)
for key, items in HANDS.items():
    if key not in os.path.basename(vpath): continue
    sm = ((hv_ > 10) & (hv_ < 65) & (cv_ > 22) & (lv[..., 0] > 30) & (tv < 5)).astype(np.uint8)   # knit: C 14-22
    n, lb, st, _ = cv2.connectedComponentsWithStats(sm, 8)
    for (x, y), (bx0, by0, bx1, by1) in items:
        k = lb[int(y * s), int(x * s)]
        if k == 0: print('hand seed %d,%d is not on smooth skin' % (x, y)); continue
        bx = np.zeros_like(sm); bx[int(by0 * s):int(by1 * s), int(bx0 * s):int(bx1 * s)] = 1
        comp = fill_holes(cv2.morphologyEx(((lb == k) & (bx > 0)).astype(np.uint8), cv2.MORPH_CLOSE, ell(7))) > 0
        hull = np.zeros_like(sm); cv2.fillPoly(hull, [cv2.convexHull(cv2.findNonZero(comp.astype(np.uint8)))], 1)
        hand |= comp | ((hull > 0) & ~ribbed)     # the hull covers the gaps; ribbed knit inside it still goes
if hand.any():   # fingertip edges past the hull: v28 skin (C > 22, the knit is below) and v28 white where Gemini isn't satin
    near_hand = cv2.dilate(hand.astype(np.uint8), ell(15)) > 0
    rib_core = cv2.dilate((kc0 & (aniso > 4)).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0   # unblurred: tips sit 3 px from the knit
    hand |= near_hand & (((hv_ > 10) & (hv_ < 65) & (cv_ > 22) & (lv[..., 0] > 30) & ~rib_core) |
                         ((lv[..., 0] > 88) & (cv_ < 6) & (lg[..., 0] > 45)))
kc =cv2.morphologyEx((kc0 & ~hand).astype(np.uint8), cv2.MORPH_CLOSE, ell(5))
n, lb, st, _ = cv2.connectedComponentsWithStats(kc, 8)
kc = np.isin(lb, [k for k in range(1, n) if st[k, cv2.CC_STAT_AREA] > 20000]).astype(np.uint8)
v_knit = (cv2.dilate(kc, ell(11)) > 0) & ~hand
print('knit pieces kept: %s px; hand kept from v28: %d px (half size)' % (sorted([int(st[k, cv2.CC_STAT_AREA]) for k in range(1, n) if st[k, cv2.CC_STAT_AREA] > 20000]), hand.sum()))
both_skin = strict(lv, lvb, cv_, hv_, tv) & strict(lg, lgb, cg_, hg_, tg) & (np.abs(lv[..., 0] - lg[..., 0]) < 12) & ~g_dress & ~v_knit
both_bg = (lv[..., 0] > 93) & (cv_ < 4) & (lg[..., 0] > 93) & (cg_ < 4)
g_bg_on_skin = (((lg[..., 0] > 90) & (cg_ < 5)) | ((lg[..., 0] - lv[..., 0] > 12) & (cg_ < 9))) & (hv_ > 12) & (hv_ < 62) & (cv_ > 10) & (lv[..., 0] > 30) & ~v_knit   # Gemini's lower shoulder line
bracelet = (hv_ > 30) & (hv_ < 100) & (cv_ > 12) & (lv[..., 0] > 30) & (cv2.dilate(both_skin.astype(np.uint8), ell(21)) > 0) \
           & ~g_dress & ~v_knit & (cv2.dilate(key_s.astype(np.uint8), ell(121)) == 0)
keepv = (cv2.morphologyEx((both_skin | bracelet).astype(np.uint8), cv2.MORPH_CLOSE, ell(25)) > 0) & ~g_dress & ~v_knit
# Gemini is only needed where it shows satin or v28 showed knit. Where v28 has smooth skin and Gemini has anything
# light (its own redrawn fingers, a limb drawn a bit wider, background), v28 stays; likewise v28's background where
# Gemini drew a limb (not satin) over it.
v_skin = (hv_ > 10) & (hv_ < 65) & (cv_ > 10) & (lv[..., 0] > 28) & (tv < 5) & ~v_knit
keep_skin = v_skin & (((lgb > 45) & (np.abs(lv[..., 0] - lg[..., 0]) < 15)) | ((lg[..., 0] > 90) & (cg_ < 5)))
keep_bg = (lv[..., 0] > 93) & (cv_ < 4) & (hg_ > 10) & (hg_ < 65) & (cg_ > 10) & (lg[..., 0] > 40) & ~v_knit \
          & (cv2.dilate(bag_s.astype(np.uint8), ell(31)) == 0)   # by the bag that 'limb' is Gemini's gusset: its satin comes up to the strap
protect = cv2.morphologyEx((keepv | both_bg | hair | g_bg_on_skin | keep_skin | keep_bg).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
# the old braid's lit edge (v28 busy and darker, Gemini smooth lighter skin) passes the skin tests; it is never kept
old = (tv > 4.5) & (tg < 3) & (lg[..., 0] - lv[..., 0] > 10) & (hg_ > 10) & (hg_ < 65) & (cg_ > 10) & (cv_ > 12) & (cv_ < 30.5) & ~bracelet & ~hand   # braid C 18-29; skin in shade (armpit) C 31-36
n, lb, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(old.astype(np.uint8), np.ones((3, 3), np.uint8)), 8)
touch = np.unique(lb[(cv2.dilate(v_knit.astype(np.uint8), ell(5)) > 0) & (lb > 0)])
old &= np.isin(lb, touch)       # only marks joined to the old knit: a real skin crease (armpit) is not the braid
protect = ((protect > 0) & ~(cv2.dilate(old.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) | hand).astype(np.uint8)
print('old braid edge un-kept: %d px, hand %d px (half size)' % (old.sum(), hand.sum()))
Image.fromarray(np.dstack([reg * 255, protect * 255, g_dress.astype(np.uint8) * 120]).astype(np.uint8)).resize((ws // 2, hs // 2)).save(os.path.join(W, '_debug-masks.png'))
reg0 = reg.copy()
reg = (reg * (protect == 0) * (~bag_s)).astype(np.uint8)
print('protected inside the old area: %d px (half size)' % (protect & (cv2.dilate(reg, ell(5)) > 0)).sum())
# per photo: v28 skin right beside the old halter carries its cast shadow and lit edge (taupe-2: the braid round the
# neck), which read as lines once the braid is gone. In this box (full-size px) Gemini's skin is taken up to ~40 px past
# the old knit, so the join falls on plain skin and gets the skin-to-skin blend.
BAND = {'nineties-taupe-2': (1100, 200, 2300, 1000)}
for key, (bx0, by0, bx1, by1) in BAND.items():
    if key not in os.path.basename(vpath): continue
    zb = np.zeros((hs, ws), bool); zb[int(by0 * s):int(by1 * s), int(bx0 * s):int(bx1 * s)] = True
    sk2 = (hv_ > 10) & (hv_ < 65) & (cv_ > 10) & (lv[..., 0] > 28) & (hg_ > 10) & (hg_ < 65) & (cg_ > 10) & (lg[..., 0] > 28)
    band = zb & (cv2.dilate(v_knit.astype(np.uint8), ell(41)) > 0) & sk2 & ~hand & ~bag_s & ~hair
    reg = np.maximum(reg, band.astype(np.uint8))
    print('halter band on skin: %d px (half size)' % band.sum())

# --- 4. tone at the seam: where the new area meets skin outside it, make Gemini's skin meet v28's exactly, fading inward
ring = (cv2.dilate(reg, ell(15)) > 0) & (reg == 0)
skin2 = lambda L_, C_, h_: (h_ > 12) & (h_ < 62) & (C_ > 10) & (L_[..., 0] > 36)
ring &= skin2(lv, cv_, hv_) & skin2(lg, cg_, hg_) & (d < 15) & ~bag_s
wr = ring.astype(np.float32); sig = 40                       # half-size px (80 px full)
den = cv2.GaussianBlur(wr, (0, 0), sig)
skin_g = np.clip((LGc[..., 0] - 34) / 10, 0, 1) * ((hG > 8) & (hG < 66) & (CG > 8))   # skin in Gemini, not dark satin
for c in range(3):
    num = cv2.GaussianBlur(((lv[..., c] - lg[..., c]) * wr).astype(np.float32), (0, 0), sig)
    f = np.where(den > 1e-4, num / np.maximum(den, 1e-4), 0) * np.clip(den / 0.05, 0, 1)   # fades where no seam is near
    f = np.clip(cv2.resize(f, (W0, H0), interpolation=cv2.INTER_CUBIC), -10, 10)
    LGc[..., c] += f * skin_g
print('seam ring: %d px (half size)' % ring.sum())
Gc = to_rgb(LGc)
m = cv2.GaussianBlur(cv2.resize(reg.astype(np.float32), (W0, H0), interpolation=cv2.INTER_LINEAR), (0, 0), 2.5)
# skin-to-skin joins get a ~40 px blend (both sides are skin, aligned), so a small tone or crease difference fades out
# instead of ending on a line; joins against the garments keep the narrow edge
bs = (strict(lv, lvb, cv_, hv_, tv) & strict(lg, lgb, cg_, hg_, tg) & ~v_knit & ~g_dress).astype(np.float32)
bs = cv2.GaussianBlur(cv2.resize(cv2.erode(bs, np.ones((3, 3), np.uint8)), (W0, H0), interpolation=cv2.INTER_LINEAR), (0, 0), 4)
m = m * (1 - bs) + cv2.GaussianBlur(m, (0, 0), 20) * bs
# wherever the old knit or braid was (plus ~10 px), Gemini always wins: no half-hidden edge of the old garment
knit_chg = v_knit & ~bag_s   # all of it, even where dark knit and dark satin are close in colour (ribs would show); shaded legs are kept out of v_knit by its texture test
knit_full = cv2.GaussianBlur(cv2.resize(knit_chg.astype(np.float32), (W0, H0), interpolation=cv2.INTER_LINEAR), (0, 0), 2.0)
m = np.maximum(m, knit_full)
# same for the old braid's lit edge: the feather must fall on the skin beside it, not on the edge itself
old_chg = (cv2.dilate(old.astype(np.uint8), ell(5)) > 0) & (cv2.dilate(reg0, ell(5)) > 0) & ~bag_s & ~hand
# and v28 skin right beside it that is a bit darker than Gemini's (a crease tip that would be left on its own)
old_chg |= (cv2.dilate(old_chg.astype(np.uint8), ell(13)) > 0) & (lg[..., 0] - lv[..., 0] > 6) & (tg < 3) & (hg_ > 10) & (hg_ < 65)            & (cg_ > 10) & (cv_ > 12) & ~bracelet & ~hand & ~bag_s
m = np.maximum(m, cv2.GaussianBlur(cv2.resize(old_chg.astype(np.float32), (W0, H0), interpolation=cv2.INTER_LINEAR), (0, 0), 2.0))

# per photo (taupe-2): the knit just taken off the bag's top rim always goes. The half-size tests can't see it (lit knit,
# h 34-42, reads as smooth skin there, and Gemini has its ring on it), so it would fall back to v28. Only by the bag
# body (y >= 2500), not along the shoulder strap; Gemini's ring there is refilled with satin in section 5.
if knit_top.any():
    kt_free = knit_top & (bag == 0) & (cv2.dilate(bag, ell(61)) > 0)
    kt_free[:2500] = False
    m = np.maximum(m, cv2.GaussianBlur(kt_free.astype(np.float32), (0, 0), 0.8))
    print('knit by the bag rim forced to Gemini: %d px (full size)' % kt_free.sum())

# the hand's rim at full size: v28 skin (C > 23; the knit is below) right up to the fingertip edge, with a tight edge
if hand.any():
    hf = cv2.resize(hand.astype(np.uint8), (W0, H0), interpolation=cv2.INTER_NEAREST) > 0
    rc = cv2.resize(rib_core.astype(np.uint8), (W0, H0), interpolation=cv2.INTER_NEAREST) > 0
    # the shaded fingertip ends are as dark and red as the knit (L 18-22, h 15-20), so colour can't split them; the
    # white gap between them and the knit can. Grow the hand through anything not white and not ribbed, up to 12 px.
    ok = (LV[..., 0] < 85) & (CV > 12) & ~rc & ((hV < 70) | (hV > 340))
    for _ in range(12):
        hf |= (cv2.dilate(hf.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) & ok
    # the hand's outer 16 px must not keep the old knit (taupe-2: a 6-10 px serrated strip of ribs along the wrist):
    # knit in v28 by hue and texture (taupe-2 wrist: knit h 15-30, local spread median 6; skin h 37-65, spread 1.2;
    # shaded fingertips are as red as the knit but smooth), L < 62 so the pale stitch tops go too, where Gemini is much
    # darker (satin); then specks under 5 px left on the rim are dropped
    hf_grown = hf.copy()
    rim = hf & ~(cv2.erode(hf.astype(np.uint8), ell(33)) > 0)
    mu_ =cv2.GaussianBlur(LV[..., 0], (0, 0), 1.5)
    sd_ = np.sqrt(np.maximum(cv2.GaussianBlur(LV[..., 0] ** 2, (0, 0), 1.5) - mu_ ** 2, 0))
    knit_px = (LV[..., 0] < 62) & (hV > 8) & (hV < 34) & (sd_ > 2.5) & (LV[..., 0] - LGc[..., 0] > 10)
    print('knit taken off the hand rim: %d px (full size)' % (rim & knit_px).sum())
    hf &= ~(rim & knit_px)
    hf = (hf & ~rim) | (rim & (cv2.morphologyEx(hf.astype(np.uint8), cv2.MORPH_OPEN, ell(5)) > 0))
    # where knit lies just outside the hand and Gemini is satin, the hand edge moves in ~2 px, so the edge feather
    # blends skin into satin, not stitches into satin
    edge = rim & (cv2.dilate((knit_px & ~hf).astype(np.uint8), ell(5)) > 0) & (LV[..., 0] - LGc[..., 0] > 10)
    hf &= ~edge
    hf = (hf & ~rim) | (rim & (cv2.GaussianBlur(hf.astype(np.float32), (0, 0), 1.5) > 0.5))   # round off the 1-2 px jags
    # all of the above only next to knit: elsewhere (fingertips against white, taupe-1) the grown hand stays as it was
    near_knit = cv2.dilate((rim & knit_px).astype(np.uint8), ell(11)) > 0
    hf = np.where(near_knit, hf, hf_grown)
    # the half-size hand and the half-size skin tests also feed 'protect', so what the rim lost, and knit up to 12 px
    # outside the hand, would fall back to v28: it goes to Gemini's satin (small holes closed)
    hand_up = cv2.resize(hand.astype(np.uint8), (W0, H0), interpolation=cv2.INTER_NEAREST) > 0
    gone = (hand_up & ~hf & (LV[..., 0] - LGc[..., 0] > 10)) | ((cv2.dilate((hand_up | hf).astype(np.uint8), ell(25)) > 0) & ~hf & knit_px)
    gone = (cv2.morphologyEx(gone.astype(np.uint8), cv2.MORPH_CLOSE, ell(5)) > 0) & ~hf
    m = np.maximum(m, cv2.GaussianBlur(gone.astype(np.float32), (0, 0), 0.8))
    m = m * (1 - cv2.GaussianBlur(hf.astype(np.float32), (0, 0), 0.8))

# Gemini's thin satin straps, found at full size: dark lines joined to the new dress. At half size a 6-8 px strap averages
# out with the skin beside it and loses touch with the dress (taupe-2: the right strap runs along the bag strap), so the
# changed area missed it. Not where v28 shows hair, not the bag, not the kept hand.
hand_f = cv2.resize(hand.astype(np.uint8), (W0, H0), interpolation=cv2.INTER_NEAREST) > 0
# joined to the dress through Gemini's dark pixels (where a strap meets the cup, v28 has dark knit, so 'darker than v28'
# can't be part of the join); then kept only where much darker than v28 (satin over skin; Gemini's own shaded skin
# matches v28's), and thin: what an opening with a 35 px disc removes (straps are up to ~22 px wide; big pieces survive it)
gdk = ((LGc[..., 0] < 45) & (CG > 5) & ~((LV[..., 0] < 30) & (CV < 12)) & (bag == 0) & ~hand_f).astype(np.uint8)
gdf = cv2.resize(g_dress.astype(np.uint8), (W0, H0), interpolation=cv2.INTER_NEAREST) > 0
n, lb, st, _ = cv2.connectedComponentsWithStats(gdk, 8)
on = np.unique(lb[gdf & (gdk > 0)]); on = on[on > 0]
strap = (np.isin(lb, on) & ~gdf & (LV[..., 0] - LGc[..., 0] > 10)).astype(np.uint8)
if 'nineties-taupe-2' in os.path.basename(vpath):
    # per photo: beside the right strap Gemini's skin lies in the bag strap's shadow (L 42-45, ~10 under v28's), which
    # passed as strap in blotches with a serrated edge. The strap itself is satin-dark (core L 15-32, edge ramp < 38).
    strap &= (LGc[..., 0] < 38).astype(np.uint8)
strap = ((strap > 0) & ~(cv2.morphologyEx(strap, cv2.MORPH_OPEN, ell(35)) > 0)).astype(np.uint8)
n, lb, st, _ = cv2.connectedComponentsWithStats(strap, 8)   # a strap is long: >= 2000 px (taupe-2's ~5000); a short
strap = np.isin(lb, [k for k in range(1, n) if st[k, cv2.CC_STAT_AREA] >= 2000])   # dark mark (taupe-1 shoulder) is not
strap |=(cv2.dilate(strap.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0) & (LGc[..., 0] < LV[..., 0] - 4) & (bag == 0) & ~hand_f
m = np.maximum(m, cv2.GaussianBlur(strap.astype(np.float32), (0, 0), 0.8))
print('satin straps outside the dress outline: %d px (full size)' % strap.sum())

# --- 5. bag: v28 on top; Gemini's tan fringe just outside it replaced by the satin/background next to it
band = (cv2.dilate(bag, ell(31)) > 0) & (bag == 0)
# Gemini's own bag edge, drawn a few px off v28's: tan, its welt (h 40-65, lighter than the satin) or a pale grey rim
t_tan = (((hG > 50) & (hG < 110) & (CG > 9)) | ((hG > 40) & (hG < 110) & (CG > 9) & (LGc[..., 0] > 25)))
t_rim = (LGc[..., 0] > 50) & (CG < 16) & ~((LV[..., 0] > 93) & (CV < 4))     # its near-white gusset highlight, not v28's own background
t_clip = (LGc[..., 0] > 30) & (CG < 10) & ~((LV[..., 0] > 93) & (CV < 4))    # its blurry copy of the metal clips
if 'nineties-taupe-2' in os.path.basename(vpath):
    # per photo: taupe-2's lit satin (L 25-42, h 40-60) passes the tan tests, and refilling it from the nearest dark
    # satin draws streaks. Gemini's own bag edge is well lighter than the satin beside it: >= 10 L over the local satin.
    src = ((bag == 0) & ~band & (LGc[..., 0] < 45) & (CG > 5)).astype(np.float32)
    den = cv2.GaussianBlur(src, (0, 0), 20)
    satL = np.where(den > 1e-3, cv2.GaussianBlur(LGc[..., 0] * src, (0, 0), 20) / np.maximum(den, 1e-3), 30)
    lighter = LGc[..., 0] > satL + 10
    t_tan &= lighter; t_clip &= lighter
tan = band & (t_tan | t_rim | t_clip)
ys, xs = np.nonzero(bag); y0, y1, x0, x1 = max(ys.min() - 60, 0), min(ys.max() + 60, H0), max(xs.min() - 60, 0), min(xs.max() + 60, W0)
need = ((bag > 0) | tan)[y0:y1, x0:x1]          # not a source: the bag itself and the fringe
def nearest(bad):    # colour of the nearest allowed pixel, and how far it is
    dist, lab = cv2.distanceTransformWithLabels(bad.astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    zy, zx = np.nonzero(~bad); lut = np.zeros(lab.max() + 1, np.int64); lut[lab[zy, zx]] = zy * (x1 - x0) + zx
    return dist, Gc[y0:y1, x0:x1].reshape(-1, 3)[lut[lab].ravel()].reshape(y1 - y0, x1 - x0, 3)
d_all, f_all = nearest(need)
d_sat, f_sat = nearest(need | (LGc[y0:y1, x0:x1, 0] >= 40))   # satin only
# prefer the satin unless it is much farther: where Gemini's satin strip is thin, the white beyond must not leak in
fill = np.where((d_sat <= d_all + 8)[..., None], f_sat, f_all)
fill = cv2.GaussianBlur(fill, (0, 0), 1.5)
t = cv2.GaussianBlur(tan[y0:y1, x0:x1].astype(np.float32), (0, 0), 1.5)[..., None]
Gc[y0:y1, x0:x1] = Gc[y0:y1, x0:x1] * (1 - t) + fill * t
# per photo (taupe-2): Gemini's ghost of the left clip's D-ring (neutral grey, C < 10.5; its satin there is C 11-19) lies
# on the knit just freed from the rim, 15-30 px above it: outside the band, and partly no lighter than the satin. It is
# filled from the satin round it with a masked blur (smooth; a nearest-pixel fill streaks over a hole this size).
if knit_top.any() and kt_free.any():
    zone = (cv2.dilate(kt_free.astype(np.uint8), ell(15)) > 0) & (bag == 0)
    ghost = (zone & (CG < 10.5) & (LGc[..., 0] > 24)).astype(np.uint8)
    ghost = (cv2.dilate(cv2.morphologyEx(ghost, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), ell(7)) > 0) & (bag == 0)
    if ghost.any():
        ys, xs = np.nonzero(ghost)
        b0, b1, a0, a1 = max(ys.min() - 60, 0), min(ys.max() + 60, H0), max(xs.min() - 60, 0), min(xs.max() + 60, W0)
        Gb, Lb_, Cb = Gc[b0:b1, a0:a1], LGc[b0:b1, a0:a1], CG[b0:b1, a0:a1]
        gb = ghost[b0:b1, a0:a1]
        src = ((Lb_[..., 0] < 34) & (Cb >= 10.5) & ~gb & (bag[b0:b1, a0:a1] == 0)).astype(np.float32)
        fg = Gb.copy()
        for sig in (16, 8, 4):
            den = cv2.GaussianBlur(src, (0, 0), sig)
            num = np.dstack([cv2.GaussianBlur(Gb[..., c] * src, (0, 0), sig) for c in range(3)])
            w = np.clip(den / 0.2, 0, 1)[..., None]
            fg = w * num / np.maximum(den, 1e-6)[..., None] + (1 - w) * fg
        tg_ = cv2.GaussianBlur(gb.astype(np.float32), (0, 0), 1.5)[..., None]
        Gc[b0:b1, a0:a1] = Gb * (1 - tg_) + fg * tg_
    print('Gemini ghost metal by the rim filled with satin: %d px' % ghost.sum())
bag_a = cv2.GaussianBlur(cv2.erode(bag, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.0)
m = m * (1 - bag_a)
# per photo (taupe-2): Gemini drew the bracelet hanging ~30 px lower, so a soft copy of its last links (L 31-54 on satin
# L 12-24) shows under v28's chain, and the mask clipped v28's lowest link, which hangs over the old knit. v28's links
# stay whole: gold brighter than the skin (L > 78) or more saturated (C > 32); Gemini's copy is filled from the satin.
CHAIN_END = {'nineties-taupe-2': (1380, 2620, 1520, 2760)}   # full-size px
for key, (bx0, by0, bx1, by1) in CHAIN_END.items():
    if key not in os.path.basename(vpath): continue
    sl = (slice(by0, by1), slice(bx0, bx1))
    gold = (((LV[sl][..., 0] > 78) & (CV[sl] > 12) & (hV[sl] > 45) & (hV[sl] < 85)) |
            ((CV[sl] > 32) & (hV[sl] > 40) & (hV[sl] < 70) & (LV[sl][..., 0] > 40))).astype(np.uint8)
    link = cv2.dilate(cv2.morphologyEx(gold, cv2.MORPH_CLOSE, ell(5)), np.ones((3, 3), np.uint8)) > 0
    near_chain = cv2.dilate(link.astype(np.uint8), ell(61)) > 0   # Gemini's copy lies within ~30 px; a lit satin fold
    link &= m[sl] > 0.05          # only what the mask was about to give to Gemini          # further off is not it
    m[sl] = m[sl] * (1 - cv2.GaussianBlur(link.astype(np.float32), (0, 0), 0.8))
    loc = satL[sl] if 'satL' in dir() else np.full(link.shape, 30, np.float32)
    gh = (LGc[sl][..., 0] > loc + 10) & ~(cv2.dilate(link.astype(np.uint8), ell(5)) > 0) & (bag[sl] == 0) & (m[sl] > 0.3) & near_chain
    gh = cv2.dilate(cv2.morphologyEx(gh.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), ell(5)) > 0
    src = ((LGc[sl][..., 0] < loc + 5) & ~gh & (bag[sl] == 0) & (m[sl] > 0.5)).astype(np.float32)
    Gb = Gc[sl]; fg = Gb.copy()
    for sig in (12, 6, 3):
        den = cv2.GaussianBlur(src, (0, 0), sig)
        num = np.dstack([cv2.GaussianBlur(Gb[..., c] * src, (0, 0), sig) for c in range(3)])
        w = np.clip(den / 0.2, 0, 1)[..., None]
        fg = w * num / np.maximum(den, 1e-6)[..., None] + (1 - w) * fg
    tg_ = cv2.GaussianBlur(gh.astype(np.float32), (0, 0), 1.2)[..., None]
    Gc[sl] = Gb * (1 - tg_) + fg * tg_
    print('bracelet end: v28 links kept %d px, Gemini copy filled %d px' % (link.sum(), gh.sum()))
print('changed area: %.1f%% of the frame, tan fringe %d px' % (100 * (m > 0.5).mean(), tan.sum()))

# --- 6. grain
y8 = cv2.cvtColor((V * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
gy = cv2.cvtColor((Gc * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
sk = shared_skin(LV, LGc, CV, hV)
sv = np.std((y8 - cv2.GaussianBlur(y8, (0, 0), 2.0))[sk]); sg = np.std((gy - cv2.GaussianBlur(gy, (0, 0), 2.0))[sk])
add = max(sv ** 2 - sg ** 2, 0) ** 0.5
print('grain: v28 %.2f, gemini upscaled %.2f, adding %.2f (8-bit levels)' % (sv, sg, add))
nz = cv2.GaussianBlur(np.random.default_rng(7).standard_normal((H0, W0)).astype(np.float32), (0, 0), 0.7)
Gc = np.clip(Gc + (nz * add / max(nz.std(), 1e-6) / 255)[..., None], 0, 1)

res = V * (1 - m[..., None]) + Gc * m[..., None]
Image.fromarray((np.clip(res, 0, 1) * 255 + 0.5).astype(np.uint8)).save(out, quality=95, icc_profile=Image.open(vpath).info.get('icc_profile'))
Image.fromarray((m * 255).astype(np.uint8)).resize((W0 // 4, H0 // 4)).save(os.path.join(W, '_mask.png'))
np.savez_compressed(os.path.join(W, '_masks.npz'), reg0=reg0, reg=reg, protect=protect, v_knit=v_knit, knit_chg=knit_chg, g_dress=g_dress,
                    keep_skin=keep_skin, v_skin=v_skin, hand=hand, old=old, old_chg=old_chg, keepv=keepv, d=d, lv=lv, lg=lg, tv=tv, m=cv2.resize(m, (ws, hs), interpolation=cv2.INTER_AREA), bag_h=dn(bag.astype(np.float32)), tan_h=dn(tan.astype(np.float32)))
print('wrote', out)

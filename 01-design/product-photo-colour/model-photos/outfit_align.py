"""Step 1 of the outfit composite: where does the approved v28 bag sit in Gemini's new frame?
Gemini (896-ish px wide) is upscaled to the v28 size, SIFT features on the v28 bag are matched into it, and a RANSAC
homography maps v28 -> new frame. Writes an overlay check (v28 bag edges in green over the new frame).
  python outfit_align.py <gemini.jpg> <v28 full.jpg> <workdir>"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from PIL import Image
from bb_color import load_srgb, to_lab
from rematch import bag_weight, KEYS

gpath, vpath, W = sys.argv[1:4]
os.makedirs(W, exist_ok=True)
V = load_srgb(vpath)                                   # float 0-1 RGB, 3000 x 3750
H0, W0 = V.shape[:2]
G = np.asarray(Image.open(gpath).convert('RGB').resize((W0, H0), Image.LANCZOS)).astype(np.float32) / 255
print('gemini', Image.open(gpath).size, '-> upscaled', G.shape[1], G.shape[0])

# v28 bag mask (true-colour tan); key works in either colour reading (h 62-100)
wV, _ = bag_weight(to_lab(V), KEYS['nineties-taupe'])
m = (wV > 0.5).astype(np.uint8)
ys, xs = np.nonzero(m); bx0, bx1, by0, by1 = xs.min(), xs.max(), ys.min(), ys.max()
print('v28 bag box', bx0, by0, bx1, by1)

g8 = lambda a: cv2.cvtColor((a * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
sift = cv2.SIFT_create(nfeatures=6000)
mV = cv2.dilate(m, np.ones((15, 15), np.uint8))
kV, dV = sift.detectAndCompute(g8(V), mV)
pad = 500   # search the new frame around the same area, generously
mG = np.zeros_like(m); mG[max(by0 - pad, 0):by1 + pad, max(bx0 - pad, 0):bx1 + pad] = 1
kG, dG = sift.detectAndCompute(g8(G), mG)
mt = cv2.BFMatcher(cv2.NORM_L2).knnMatch(dV, dG, k=2)
good = [a for a, b in mt if a.distance < 0.75 * b.distance]
src = np.float32([kV[a.queryIdx].pt for a in good]); dst = np.float32([kG[a.trainIdx].pt for a in good])
Hm, inl = cv2.findHomography(src, dst, cv2.RANSAC, 12.0)
inl = inl.ravel().astype(bool)
err = np.linalg.norm(cv2.perspectiveTransform(src[inl][None], Hm)[0] - dst[inl], axis=1)
print('features v28 %d, new %d, matches %d, inliers %d, median err %.1f px' % (len(kV), len(kG), len(good), inl.sum(), np.median(err)))
A, inlA = cv2.estimateAffinePartial2D(src, dst, method=cv2.RANSAC, ransacReprojThreshold=12.0)
s = np.hypot(A[0, 0], A[1, 0]); ang = np.degrees(np.arctan2(A[1, 0], A[0, 0]))
print('similarity: scale %.3f, angle %.2f deg, shift %.0f, %.0f' % (s, ang, A[0, 2], A[1, 2]))
json.dump({'H': Hm.tolist(), 'A': A.tolist(), 'box': [int(bx0), int(by0), int(bx1), int(by1)]}, open(os.path.join(W, 'align.json'), 'w'))

# overlay check: warped v28 bag edges on the new frame
wm = cv2.warpPerspective(m * 255, Hm, (W0, H0))
edges = cv2.Canny(wm, 50, 150)
chk = (G * 255).astype(np.uint8).copy(); chk[cv2.dilate(edges, np.ones((5, 5), np.uint8)) > 0] = (0, 255, 0)
x0, y0 = max(bx0 - 400, 0), max(by0 - 1200, 0)
Image.fromarray(chk[y0:by1 + 400, x0:bx1 + 400]).resize(((bx1 + 400 - x0) // 3, (by1 + 400 - y0) // 3)).save(os.path.join(W, '_align-check.jpg'), quality=88)
print('wrote', os.path.join(W, '_align-check.jpg'))

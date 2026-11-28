"""Refine a zoom track with ECC (dense alignment on the wall, person masked), frame by frame through the
zoom, starting from the ORB estimate. Writes 'refined' rows into review/pilot/setup/track_<clip>.json.
Usage: python -I zoom_refine.py <clip_id>
"""
import json, os, sys
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilot_lib import PILOT, read_frames

cid = sys.argv[1]
path = os.path.join(PILOT, "setup", f"track_{cid}.json")
d = json.load(open(path))
rows = d["rows"]
s = np.array([r["s"] for r in rows])
s_pre, s_post = np.median(s[:60]), np.median(s[-60:])
moving = np.nonzero((np.abs(s - s_pre) > 0.002) & (np.abs(s - s_post) > 0.002))[0]
i0, i1 = max(moving[0] - 12, 0), min(moving[-1] + 12, len(rows) - 1)
f_ref = d["ref_frame"]
S = 0.5
ref = cv2.cvtColor(next(read_frames(cid, f_ref, 1, scale=(1344, 756))), cv2.COLOR_BGR2GRAY).astype(np.float32)
ref = cv2.GaussianBlur(ref, (0, 0), 1.0)
mask = np.full(ref.shape, 255, np.uint8)
mask[int(250 * S):int(760 * S), int(1250 * S):int(1650 * S)] = 0     # head
mask[int(700 * S):, int(700 * S):int(2200 * S)] = 0                  # body, hands, table in front of him
crit = (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6)
f0 = rows[0]["frame"]
out = []
for k, fr in enumerate(read_frames(cid, f0 + i0, i1 - i0 + 1, scale=(1344, 756))):
    r = rows[i0 + k]
    g = cv2.GaussianBlur(cv2.cvtColor(fr, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.0)
    # ECC warp maps template (ref) coords -> input (frame) coords: x_frame = W x_ref
    sc = r["s"]
    Wm = np.float32([[1 / sc, 0, -r["tx"] * S / sc], [0, 1 / sc, -r["ty"] * S / sc]])
    try:
        _, Wm = cv2.findTransformECC(ref, g, Wm, cv2.MOTION_AFFINE, crit, mask, 5)
    except cv2.error:
        out.append(None); continue
    A = cv2.invertAffineTransform(Wm)  # frame -> ref, half-res
    out.append(dict(frame=r["frame"], s=float((A[0, 0] + A[1, 1]) / 2), skew=float(A[0, 1] - A[1, 0]),
                    tx=float(A[0, 2] / S), ty=float(A[1, 2] / S)))
d["refined"] = [o for o in out if o]
json.dump(d, open(path, "w"), indent=0)
for o in d["refined"][::6]:
    print(f"t {o['frame'] * 1001 / 60000:6.2f} s {o['s']:.4f} tx {o['tx']:7.1f} ty {o['ty']:7.1f} skew {o['skew']:+.4f}")
print(len(d["refined"]), "frames refined of", i1 - i0 + 1)

"""Measure camera zoom/shift in a clip against a reference frame: similarity transform per frame
(frame px -> reference px) from ORB matches on the wall (person and table masked). No playback.
Usage: python -I zoom_track.py <clip_id> <src_in_s> <src_out_s> <ref_s>  -> review/pilot/setup/track_<clip>.json
"""
import json, math, os, sys
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilot_lib import FPS, PILOT, YUNET, read_frames

cid, t0, t1, tref = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4])
S = 0.5  # analyse at half size
det = cv2.FaceDetectorYN.create(YUNET, "", (1344, 756), 0.7, 0.3, 5000)
orb = cv2.ORB_create(4000, fastThreshold=7)

def wall_mask(img):
    m = np.full(img.shape[:2], 255, np.uint8)
    _, f = det.detect(img)
    if f is not None and len(f):
        x, y, w, h = max(f, key=lambda r: r[2] * r[3])[:4]
        cx = x + w / 2
        m[max(int(y - 0.5 * h), 0):, max(int(cx - 2.0 * h), 0):int(cx + 2.0 * h)] = 0
    m[int(0.80 * img.shape[0]):] = 0
    return m

ref = next(read_frames(cid, round(tref * FPS), 1, scale=(1344, 756))).copy()
kr, dr = orb.detectAndCompute(cv2.cvtColor(ref, cv2.COLOR_BGR2GRAY), wall_mask(ref))
bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
f0, f1 = round(t0 * FPS), round(t1 * FPS)
rows = []
for i, fr in enumerate(read_frames(cid, f0, f1 - f0, scale=(1344, 756))):
    k, d = orb.detectAndCompute(cv2.cvtColor(fr, cv2.COLOR_BGR2GRAY), wall_mask(fr))
    m = bf.match(d, dr)
    p = np.float32([k[x.queryIdx].pt for x in m]); q = np.float32([kr[x.trainIdx].pt for x in m])
    A, inl = cv2.estimateAffinePartial2D(p, q, method=cv2.RANSAC, ransacReprojThreshold=1.5, maxIters=5000, confidence=0.999)
    s = math.hypot(A[0, 0], A[1, 0]); th = math.degrees(math.atan2(A[1, 0], A[0, 0]))
    # full-res: x_ref = s R x + t/S
    rows.append(dict(frame=f0 + i, s=s, th=th, tx=float(A[0, 2] / S), ty=float(A[1, 2] / S), inl=int(inl.sum())))
out = os.path.join(PILOT, "setup", f"track_{cid}.json")
json.dump(dict(clip=cid, ref_frame=round(tref * FPS), rows=rows), open(out, "w"), indent=0)
for r in rows[::15]:
    print(f"t {r['frame'] / FPS:6.2f} s {r['s']:.4f} rot {r['th']:+.3f} tx {r['tx']:8.1f} ty {r['ty']:8.1f} inliers {r['inl']}")

"""Style-frame base plates for the pilot (Saizuddin, clip 0645): locked reframe + still paint-out
of the switch plate and AC controller + a first-pass grade. Stills only; the video pipeline comes later.
Writes review/style/base_<t>.png (1920x1080) and before_<t>.png (straight crop, no clean-up/grade).
Usage: python -I style_base.py 30 53
"""
import json, os, sys
import cv2, numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ring_fill import ring_centre, ring_fill

PROJ = r"<project>"
REV = os.path.join(PROJ, "review")
OUT = os.path.join(REV, "style")
os.makedirs(OUT, exist_ok=True)
CID = "Nov02_0645_1425"
clip = {c["id"]: c for c in json.load(open(os.path.join(REV, "clips.json"), encoding="utf-8"))}[CID]
r = {x["id"]: x for x in json.load(open(os.path.join(REV, "framing.json")))}[CID]

# locked framing (same rule as reframe_preview.plan)
FACE_T, EYE_E, C_MIN = 0.26, 0.33, 0.60
c = max(C_MIN, min(1.0, r["face_h"] / FACE_T, 2 * min(r["face_cx"], 1 - r["face_cx"]),
                   min(r["eye_y"] / EYE_E, (1 - r["eye_y"]) / (1 - EYE_E))))
x0 = min(max(r["face_cx"] - 0.5 * c, 0.0), 1.0 - c)
y0 = min(max(r["eye_y"] - EYE_E * c, 0.0), 1.0 - c)

# paint-out boxes in source pixels (switch plate, AC controller), padded
BOXES = [(780, 486, 956, 580), (1030, 400, 1096, 572)]
PAD = 14


def grade(img):
    f = img.astype(np.float32) / 255.0
    b, g, rr = f[..., 0], f[..., 1], f[..., 2]
    y = 0.2126 * rr + 0.7152 * g + 0.0722 * b
    mx, mn = f.max(axis=2), f.min(axis=2)
    sat = (mx - mn) / np.maximum(mx, 1e-3)
    wall = (y > np.percentile(y, 80)) & (sat < 0.12)
    wb = np.array([g[wall].mean() / b[wall].mean(), 1.0, g[wall].mean() / rr[wall].mean()], np.float32)
    f = f * wb  # neutralise the wall
    level = 0.90 / float((0.2126 * f[..., 2] + 0.7152 * f[..., 1] + 0.0722 * f[..., 0])[wall].mean())
    f = np.clip(f * min(level, 1.04), 0, 1)
    # soft mid lift with highlight shoulder: skin up ~ +10%, wall stays <= 0.92
    xs = np.array([0.0, 0.03, 0.25, 0.50, 0.75, 0.90, 1.0], np.float32)
    ys = np.array([0.02, 0.035, 0.27, 0.545, 0.785, 0.905, 0.95], np.float32)
    f = np.interp(f, xs, ys)
    return (np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8)


for t in [float(a) for a in sys.argv[1:]]:
    cap = cv2.VideoCapture(os.path.join(PROJ, "footage", clip["day"], clip["file"]))
    cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
    ok, img = cap.read(); cap.release()
    H, W = img.shape[:2]
    X0, Y0, CW, CH = int(x0 * W), int(y0 * H), int(c * W), int(c * H)
    before = cv2.resize(img[Y0:Y0 + CH, X0:X0 + CW], (1920, 1080), interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(OUT, f"before_{int(t)}.png"), before)
    mask = np.zeros((H, W), np.uint8)
    for a, b_, c2, d in BOXES:
        mask[b_ - PAD:d + PAD, a - PAD:c2 + PAD] = 255
    centre, n, _ = ring_centre(img, exclude=[(850, 300, 2250, H), (0, 1300, W, H)] +
                               [(a - 40, b_ - 40, c2 + 40, d + 40) for a, b_, c2, d in BOXES])
    print("ring centre", [round(v) for v in centre], "from", n, "arcs")
    clean = ring_fill(img, mask, centre)
    out = cv2.resize(clean[Y0:Y0 + CH, X0:X0 + CW], (1920, 1080), interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(OUT, f"base_{int(t)}.png"), grade(out))
    print("wrote", t, "crop", round(c, 3), X0, Y0, CW, CH)

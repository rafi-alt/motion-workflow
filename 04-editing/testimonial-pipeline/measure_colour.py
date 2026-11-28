"""Measure colour per clip: exposure, white-wall cast and skin tone. No playback.

For 5 frames per clip (20%..80%):
  luma p1 / p50 / p99 (Rec.709, 0-255 full-range of the decoded 8-bit values)
  wall  = mean RGB of bright, low-saturation pixels outside the face box -> cast in R-G and B-G
  skin  = mean RGB inside the central 40% of the face box -> hue angle in Cb/Cr (skin line ~ 123 deg)
Writes review/colour.json. Usage: python -I measure_colour.py
"""
import json, math, os, statistics as st
import cv2, numpy as np

PROJ = r"<project>"
REV = os.path.join(PROJ, "review")
clips = json.load(open(os.path.join(REV, "clips.json"), encoding="utf-8"))
fr = {r["id"]: r for r in json.load(open(os.path.join(REV, "framing.json")))}

out = []
for c in clips:
    r = fr.get(c["id"], {})
    cap = cv2.VideoCapture(os.path.join(PROJ, "footage", c["day"], c["file"]))
    rows = []
    for i in range(5):
        cap.set(cv2.CAP_PROP_POS_MSEC, 1000 * c["dur_s"] * (0.2 + 0.15 * i))
        ok, img = cap.read()
        if not ok:
            continue
        img = cv2.resize(img, (672, 378), interpolation=cv2.INTER_AREA).astype(np.float32)
        H, W = img.shape[:2]
        b, g, rr = img[..., 0], img[..., 1], img[..., 2]
        y = 0.2126 * rr + 0.7152 * g + 0.0722 * b
        mask_face = np.zeros((H, W), bool)
        if "face_cx" in r:
            fh = r["face_h"] * H
            fw = fh * 0.8
            cx, cy = r["face_cx"] * W, r["face_cy"] * H
            x0, x1 = int(cx - fw), int(cx + fw)
            y0, y1 = int(cy - fh), int(H)  # face and body below it
            mask_face[max(y0, 0):y1, max(x0, 0):min(x1, W)] = True
        mx = img.max(axis=2); mn = img.min(axis=2)
        sat = (mx - mn) / np.maximum(mx, 1)
        wall = (~mask_face) & (y > np.percentile(y, 80)) & (sat < 0.12)
        row = {"p1": np.percentile(y, 1), "p50": np.percentile(y, 50), "p99": np.percentile(y, 99)}
        if wall.sum() > 200:
            wr, wg, wb = rr[wall].mean(), g[wall].mean(), b[wall].mean()
            row.update(wall_y=float(y[wall].mean()), cast_rg=float(wr - wg), cast_bg=float(wb - wg))
        if "face_cx" in r:
            sh, sw = r["face_h"] * H * 0.2, r["face_h"] * H * 0.16
            sk = img[int(cy - sh):int(cy + sh), int(cx - sw):int(cx + sw)].reshape(-1, 3)
            if len(sk):
                sb, sg, sr = sk.mean(axis=0)
                yy = 0.2126 * sr + 0.7152 * sg + 0.0722 * sb
                cb, cr = (sb - yy) / 1.8556, (sr - yy) / 1.5748
                row.update(skin_y=float(yy), skin_hue=math.degrees(math.atan2(cr, cb)) % 360,
                           skin_sat=float(math.hypot(cb, cr)))
        rows.append(row)
    cap.release()
    res = {"id": c["id"]}
    for k in ("p1", "p50", "p99", "wall_y", "cast_rg", "cast_bg", "skin_y", "skin_hue", "skin_sat"):
        v = [x[k] for x in rows if k in x]
        if v:
            res[k] = round(float(st.median(v)), 1)
    out.append(res)
    print(json.dumps(res), flush=True)

json.dump(out, open(os.path.join(REV, "colour.json"), "w"), indent=1)

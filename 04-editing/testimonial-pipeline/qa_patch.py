"""QA: look for a visible paint-out box in a delivered master.
For every shot whose framing includes the paint-out patch, take three frames (25/50/75% through the shot) from the
master in <project>
the median so a brightness step at the patch edge shows. Red corner ticks mark the patch box. Writes
<video folder>/qa_patch.jpg and prints, per frame, the mean step across the patch edge (inside minus outside, in
8-bit levels; under ~1.5 is invisible on the wall).
Usage: MHSP_VIDEO=NN python qa_patch.py
"""
import json, os, subprocess, sys
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilot_lib import EDL_PATH, PILOT, PROJ, FFMPEG, FPS, OW, OH, master_path

sys.stdout.reconfigure(encoding="utf-8")
edl = json.load(open(EDL_PATH, encoding="utf-8"))
setup = json.load(open(os.path.join(PILOT, "setup", "setup.json"), encoding="utf-8"))
master = master_path(edl["video"])
M = 70  # margin around the box, output px


def grab(t):
    r = subprocess.run([FFMPEG, "-v", "error", "-ss", f"{t:.4f}", "-i", master, "-frames:v", "1",
                        "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.uint8).reshape(OH, OW, 3)


rows, worst = [], 0.0
for s in setup["shots"]:
    box = setup["setups"].get(s["clip"], {}).get("patch_box")
    if not box:
        continue
    cx, cy, cw, ch = s["crop"]
    k = OW / cw
    x0, y0, x1, y1 = [int(round(v)) for v in ((box[0] - cx) * k, (box[1] - cy) * k, (box[2] - cx) * k, (box[3] - cy) * k)]
    if x1 <= 0 or y1 <= 0 or x0 >= OW or y0 >= OH:
        continue
    X0, Y0, X1, Y1 = max(0, x0 - M), max(0, y0 - M), min(OW, x1 + M), min(OH, y1 + M)
    tiles = []
    for f in (0.25, 0.5, 0.75):
        t = (s["tl_in"] + f * (s["tl_out"] - s["tl_in"]) + 0.5) / FPS
        img = grab(t).astype(np.float32)
        reg = img[Y0:Y1, X0:X1]
        # edge step: a 10 px band just inside vs just outside each side of the box, compared as a mean
        g = cv2.GaussianBlur(img.mean(axis=2), (0, 0), 3)
        steps = []
        for side in ("l", "r", "t", "b"):
            if side == "l" and x0 - 14 > 0: a, b = g[max(y0, 0):min(y1, OH), x0 + 4:x0 + 14], g[max(y0, 0):min(y1, OH), x0 - 14:x0 - 4]
            elif side == "r" and x1 + 14 < OW: a, b = g[max(y0, 0):min(y1, OH), x1 - 14:x1 - 4], g[max(y0, 0):min(y1, OH), x1 + 4:x1 + 14]
            elif side == "t" and y0 - 14 > 0: a, b = g[y0 + 4:y0 + 14, max(x0, 0):min(x1, OW)], g[y0 - 14:y0 - 4, max(x0, 0):min(x1, OW)]
            elif side == "b" and y1 + 14 < OH: a, b = g[y1 - 14:y1 - 4, max(x0, 0):min(x1, OW)], g[y1 + 4:y1 + 14, max(x0, 0):min(x1, OW)]
            else:
                continue
            # median of the per-row/column difference, so a band, figure or hand crossing the edge doesn't dominate
            d = (a.mean(axis=1) - b.mean(axis=1)) if side in "lr" else (a.mean(axis=0) - b.mean(axis=0))
            steps.append(f"{side}{np.median(d):+.1f}")
            worst = max(worst, abs(float(np.median(d))))
        print(f'{s["id"]:>6} {t:6.2f}s  edge step {" ".join(steps)}')
        med = np.median(reg.reshape(-1, 3), axis=0)
        boost = np.clip(med + (reg - med) * 4, 0, 255).astype(np.uint8)
        for (px, py), (dx, dy) in (((x0, y0), (1, 1)), ((x1, y0), (-1, 1)), ((x0, y1), (1, -1)), ((x1, y1), (-1, -1))):
            px, py = px - X0, py - Y0
            cv2.line(boost, (px, py), (px + 24 * dx, py), (40, 40, 230), 2)
            cv2.line(boost, (px, py), (px, py + 24 * dy), (40, 40, 230), 2)
        cv2.putText(boost, f'{s["id"]} {t:.2f}s', (8, 26), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)
        tiles.append(boost)
    h = max(t.shape[0] for t in tiles)
    rows.append(np.hstack([cv2.copyMakeBorder(t, 0, h - t.shape[0], 0, 8, cv2.BORDER_CONSTANT, value=(255, 255, 255))
                           for t in tiles]))
if not rows:
    print("no shot frames the paint-out patch")
    sys.exit()
w = max(r.shape[1] for r in rows)
sheet = np.vstack([cv2.copyMakeBorder(r, 0, 8, 0, w - r.shape[1], cv2.BORDER_CONSTANT, value=(255, 255, 255)) for r in rows])
if sheet.shape[1] > 2400:
    sheet = cv2.resize(sheet, None, fx=2400 / sheet.shape[1], fy=2400 / sheet.shape[1], interpolation=cv2.INTER_AREA)
out = os.path.join(PILOT, "qa_patch.jpg")
cv2.imwrite(out, sheet, [cv2.IMWRITE_JPEG_QUALITY, 90])
print(f"worst edge step {worst:.1f}  sheet -> {out}")

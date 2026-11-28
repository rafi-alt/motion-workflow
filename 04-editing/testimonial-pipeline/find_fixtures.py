"""Locate the wall switch plate and AC controller in other Room A clips by multi-scale template matching
against the pilot's hand-measured boxes in 0645 (the fixtures sit on the flat wall, so one scale + offset maps
them). Also reports how much the fixtures move inside each clip (camera drift / in-camera zoom). No playback.
Usage: python -I find_fixtures.py <clip_id> ...   -> review/fixtures.json (merged) and review/fixtures_check.jpg
"""
import json
import os
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilot_lib import REV, FPS, read_frames, _clips

REF_IMG = os.path.join(REV, "pilot", "setup", "median_Nov02_0645_1425.jpg")
REF_BOXES = [(780, 486, 956, 580), (1030, 400, 1096, 572)]  # plate, AC (pilot_setup.py)
M = 50
TX0, TY0 = min(b[0] for b in REF_BOXES) - M, min(b[1] for b in REF_BOXES) - M
TX1, TY1 = max(b[2] for b in REF_BOXES) + M, max(b[3] for b in REF_BOXES) + M
ref = cv2.cvtColor(cv2.imread(REF_IMG), cv2.COLOR_BGR2GRAY)
tpl0 = ref[TY0:TY1, TX0:TX1]
OUT = os.path.join(REV, "fixtures.json")
res = json.load(open(OUT)) if os.path.exists(OUT) else {}


def match(gray, scales):
    best = (-1, None, None)
    for s in scales:
        t = cv2.resize(tpl0, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
        r = cv2.matchTemplate(gray, t, cv2.TM_CCOEFF_NORMED)
        _, v, _, loc = cv2.minMaxLoc(r)
        if v > best[0]:
            best = (v, s, loc)
    return best


tiles = []
for cid in sys.argv[1:]:
    n = int(_clips[cid]["dur_s"] * FPS)
    frames = [next(read_frames(cid, int(n * k / 13), 1)).copy() for k in range(1, 13)]
    med = np.median(np.stack(frames), axis=0).astype(np.uint8)
    g = cv2.cvtColor(med, cv2.COLOR_BGR2GRAY)
    v, s, loc = match(g, np.arange(0.80, 1.26, 0.02))
    v, s, loc = match(g, np.arange(s - 0.02, s + 0.021, 0.004))
    boxes = [[int(round(loc[0] + (b[0] - TX0) * s)), int(round(loc[1] + (b[1] - TY0) * s)),
              int(round(loc[0] + (b[2] - TX0) * s)), int(round(loc[1] + (b[3] - TY0) * s))] for b in REF_BOXES]
    # movement inside the clip: re-match each sample at the found scale
    locs = []
    for fr in frames:
        vv, ss, ll = match(cv2.cvtColor(fr, cv2.COLOR_BGR2GRAY), [s - 0.008, s - 0.004, s, s + 0.004, s + 0.008])
        locs.append((ll[0], ll[1], ss, vv))
    L = np.array(locs)
    spread = float(max(np.ptp(L[:, 0]), np.ptp(L[:, 1])))
    res[cid] = dict(boxes=boxes, scale=round(float(s), 4), score=round(float(v), 3), spread_px=spread,
                    scale_range=[round(float(L[:, 2].min()), 3), round(float(L[:, 2].max()), 3)],
                    min_sample_score=round(float(L[:, 3].min()), 3))
    print(cid, json.dumps(res[cid]), flush=True)
    x0, y0 = max(min(b[0] for b in boxes) - 70, 0), max(min(b[1] for b in boxes) - 70, 0)
    x1, y1 = max(b[2] for b in boxes) + 70, max(b[3] for b in boxes) + 70
    vis = med.copy()
    for b in boxes:
        cv2.rectangle(vis, (b[0], b[1]), (b[2], b[3]), (0, 0, 255), 2)
    t = cv2.resize(vis[y0:y1, x0:x1], (480, 300), interpolation=cv2.INTER_AREA)
    cv2.putText(t, f"{cid[:10]} s{s:.3f} r{v:.2f} mv{spread:.0f}", (6, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 3)
    cv2.putText(t, f"{cid[:10]} s{s:.3f} r{v:.2f} mv{spread:.0f}", (6, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1)
    tiles.append(t)
json.dump(res, open(OUT, "w"), indent=1)
while len(tiles) % 4:
    tiles.append(np.zeros_like(tiles[0]))
cv2.imwrite(os.path.join(REV, "fixtures_check.jpg"),
            np.vstack([np.hstack(tiles[i:i + 4]) for i in range(0, len(tiles), 4)]), [cv2.IMWRITE_JPEG_QUALITY, 88])

"""Ink boxes of every line of a type mask, in slide units (the mask is rendered at 2x).

The layouts that fit a line to a width (slide 04's "Today", every line of slide 07) need the ink's
real width and left bearing, as Chromium sets it. Render the page, then:
    python build/measure_type.py type_s07
"""
import json, os, sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
name = sys.argv[1]
m = np.asarray(Image.open(os.path.join(HERE, name + ".png")).convert("RGB"), np.float32) / 255
t = open(os.path.join(HERE, name + ".txt"), encoding="utf-8").read()
info = json.loads(t[t.index("{"):t.rindex("}") + 1])
S = m.shape[1] / 1080
print("mask", m.shape, "scale", S, "slots", info["slots"])
for i, (l, tp, r, b) in enumerate(info["boxes"]):
    y0, y1 = int(max(tp - 30, 0) * S), int(min(b + 30, 1350) * S)
    x0, x1 = int(max(l - 30, 0) * S), int(min(r + 30, 1080) * S)
    ys, xs = np.nonzero(m[y0:y1, x0:x1, 0] > 0.5)
    if len(xs):
        print("line %d box %s  ink x %.1f..%.1f (w %.1f)  y %.1f..%.1f (a taller line 30 above or below is counted too)"
              % (i, (l, tp, r, b), (x0 + xs.min()) / S, (x0 + xs.max() + 1) / S, (xs.max() + 1 - xs.min()) / S,
                 (y0 + ys.min()) / S, (y0 + ys.max() + 1) / S))
ys, xs = np.nonzero(m[..., 1] > 0.5)
if len(xs):
    print("logo ink x %.1f..%.1f  y %.1f..%.1f" % (xs.min() / S, (xs.max() + 1) / S, ys.min() / S, (ys.max() + 1) / S))

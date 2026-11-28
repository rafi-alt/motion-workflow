"""How close is the vector verse to the plate's held frame? Reports the difference and writes plate / vector / difference strips to the scratchpad folder given."""
import sys, warnings
from pathlib import Path
import numpy as np, fitz
warnings.filterwarnings("ignore")
ROOT = Path(r"<project>")
OUT = Path(sys.argv[1])
def load(p):
    x = fitz.Pixmap(str(p))
    return np.frombuffer(x.samples, np.uint8).reshape(x.height, x.width, x.n)[:, :, :3].astype(np.float32) / 255
plate = load(ROOT / "renders/final_intro_hover/frames/Moonapp_intro_0248.png")
vec = load(ROOT / "AE/boards/_handover.png")
X0, X1, Y0, Y1 = 380, 1680, 640, 930
a, b = plate[Y0:Y1, X0:X1], vec[Y0:Y1, X0:X1]
d = np.abs(a - b).mean(2)
ink = (a.mean(2) > .25) | (b.mean(2) > .25)
print("whole frame mean diff %.4f" % float(np.abs(plate - vec).mean()))
print("verse box mean diff %.4f" % float(d.mean()))
print("ink pixels", int(ink.sum()), "mean diff on ink %.4f" % float(d[ink].mean()))
for t in (.1, .25, .5):
    print("ink pixels off by more than %.2f: %.1f%%" % (t, 100 * float((d[ink] > t).mean())))
print("plate letter median", (np.median(a[a.mean(2) > .5], 0) * 255).round(), "vector", (np.median(b[b.mean(2) > .5], 0) * 255).round())
strip = np.concatenate([a, b, np.repeat(d[:, :, None], 3, 2)], 0)
out = (np.clip(strip, 0, 1) * 255).astype(np.uint8)
fitz.Pixmap(fitz.csRGB, out.shape[1], out.shape[0], out.tobytes(), False).save(str(OUT / "handover_strip.png"))
print("strip", out.shape[1], out.shape[0])

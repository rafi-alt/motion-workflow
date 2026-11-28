# Finds the drawn logo's letters inside a rough box and prints the select's "logo" spec for finish.py.
#   python -I logospec.py <frame.jpg> x0,y0,x1,y1 [--ink dark] [--pad 4]
# Draw the box tight round the text, between the stitch lines (stitches inside it read as letters). Prints the letter
# extent and [xL, yL, xR, yR, h]: first and last letter centres (2 px in from the ends) and the band height (letter
# rows + pad). Check the extent against logogrid.py's zoom before using it.
import sys
import numpy as np
from PIL import Image

f, box = sys.argv[1], [int(v) for v in sys.argv[2].split(",")]
ink = sys.argv[sys.argv.index("--ink") + 1] if "--ink" in sys.argv else "light"
pad = int(sys.argv[sys.argv.index("--pad") + 1]) if "--pad" in sys.argv else 4
x0, y0, x1, y1 = box
a = np.asarray(Image.open(f).convert("RGB")).astype(float)[y0:y1, x0:x1]
lum = a @ [0.2126, 0.7152, 0.0722]
med = np.median(lum); mad = np.median(np.abs(lum - med)) * 1.4826 + 2
m = lum > med + 3 * mad if ink == "light" else lum < med - 3 * mad
ys, xs = np.nonzero(m)
if len(xs) < 15:
    sys.exit("no letters found in %s" % sys.argv[2])
xl, xr = xs.min(), xs.max(); w = xr - xl
yl, yr = ys[xs <= xl + 0.08 * w].mean(), ys[xs >= xr - 0.08 * w].mean()
h = ys.max() - ys.min() + 1
print("letters x %d-%d (w %d), rows %d-%d, %d px" % (x0 + xl, x0 + xr, w, y0 + ys.min(), y0 + ys.max(), m.sum()))
print("[%d, %d, %d, %d, %d]" % (x0 + xl + 2, round(y0 + yl), x0 + xr - 2, round(y0 + yr), max(8, h + pad)))

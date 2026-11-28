"""Cuts the gold chain border from the film's cover art (the approved mushaf gilding) and tiles it into a straight band for the panel seam.
Writes AE/assets/chain_band.png: white = gold in the cover mask, so the band is gold with the chain lines cut through it."""
import sys
from pathlib import Path
import numpy as np, fitz

COVER = Path(r"<scratch>")
OUT = Path(r"<project>")

pix = fitz.Pixmap(str(COVER))
a = np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width, pix.n)[:, :, 0].astype(np.float32) / 255
print("cover", a.shape, "n", pix.n)

# the top band: rows where the middle stretch of the cover is mostly white, near the top
mid = a[:, int(a.shape[1] * .3):int(a.shape[1] * .7)]
prof = mid.mean(1)
rows = np.where(prof[:600] > .45)[0]
print("bright rows", rows[:3], rows[-3:], "profile sample", np.round(prof[150:380:20], 2))
gaps = np.where(np.diff(rows) > 1)[0]
runs = np.split(rows, gaps + 1)
runs = sorted(runs, key=len, reverse=True)
top, bot = runs[0][0], runs[0][-1]
print("band rows", top, bot, "height", bot - top + 1)

band = a[top:bot + 1]
# period from the autocorrelation of the band's middle stretch
strip = band[:, int(a.shape[1] * .3):int(a.shape[1] * .7)].mean(0)
strip = strip - strip.mean()
ac = np.correlate(strip, strip, "full")[len(strip) - 1:]
lo = 120
peak = lo + int(np.argmax(ac[lo:520]))
print("period", peak)

# start the crop on a chain crossing (narrowest gold, most ink) so tiles meet cleanly
c0 = int(a.shape[1] / 2)
window = band[:, c0:c0 + peak].mean(0)
start = c0 + int(np.argmin(window))
unit = band[:, start:start + peak]
print("unit", unit.shape, "seam difference", float(np.abs(unit[:, 0] - band[:, start + peak]).mean()))

COUNT = 22                # lenses across the frame at the band height used in the comps
tiled = np.tile(unit, (1, COUNT))
TARGET_W = 4096           # twice the comp width, so it stays crisp if it is scaled up
h = int(round(tiled.shape[0] * TARGET_W / tiled.shape[1]))
xs = (np.arange(TARGET_W) + .5) * tiled.shape[1] / TARGET_W - .5
ys = (np.arange(h) + .5) * tiled.shape[0] / h - .5
# area-average downscale: box filter over the source pixels each output pixel covers
ix = np.clip(np.round(np.linspace(0, tiled.shape[1], TARGET_W + 1)).astype(int), 0, tiled.shape[1])
iy = np.clip(np.round(np.linspace(0, tiled.shape[0], h + 1)).astype(int), 0, tiled.shape[0])
sat = np.pad(tiled.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
x0, x1, y0, y1 = ix[:-1], np.maximum(ix[1:], ix[:-1] + 1), iy[:-1], np.maximum(iy[1:], iy[:-1] + 1)
res = (sat[y1][:, x1] - sat[y0][:, x1] - sat[y1][:, x0] + sat[y0][:, x0]) / ((y1 - y0)[:, None] * (x1 - x0)[None, :])
print("band out", TARGET_W, h, "at comp scale", h / 2, "px tall, lens", TARGET_W / 2 / COUNT, "px wide")

GOLD = (0xF6, 0xD4, 0x8D)      # the cover's star-and-crescent gold from the brand guide
rgba = np.zeros((h, TARGET_W, 4), np.uint8)
rgba[:, :, 0], rgba[:, :, 1], rgba[:, :, 2] = GOLD
rgba[:, :, 3] = np.clip(res * 255 + .5, 0, 255).astype(np.uint8)
out = fitz.Pixmap(fitz.csRGB, TARGET_W, h, rgba.tobytes(), True)
out.save(str(OUT / "chain_band.png"))

# preview on the cover teal
teal = np.array((0x07, 0x56, 0x5A), np.float32)
al = res[:, :, None]
prev = (al * np.array(GOLD, np.float32) + (1 - al) * teal).astype(np.uint8)[:, :1600]
fitz.Pixmap(fitz.csRGB, prev.shape[1], prev.shape[0], prev.tobytes(), False).save(r"<scratch>")

for name in ("moonapp-normal.png", "moonapp-reading.png", "text-logo.png"):
    p = fitz.Pixmap(r"<project>" + "\\" + name)
    print(name, p.width, p.height, "alpha", p.alpha)

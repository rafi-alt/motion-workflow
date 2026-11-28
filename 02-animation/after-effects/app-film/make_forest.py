"""The film's meadow, thrown out of focus through a round lens and graded to the app's navy. Gold is left out: the word is the only gold on these frames.
Takes the stretch of frame 1 beside the book (grass and flowers, no book) and writes AE/assets/bg_forest.png at 2400 x 1800, so it can drift a little."""
from pathlib import Path
import numpy as np, fitz

SRC = r"<project>"
OUT = Path(r"<project>")
OW, OH = 2400, 1800
LEFT, RIGHT, Y0 = (0, 530), (1470, 2048), 420     # the meadow either side of the book, in plate pixels
JOIN = 260                      # long crossfade where the two stretches meet; the lens hides it
RADIUS = 30                     # lens radius in output pixels
SOFT = 14                       # softening after the lens, so faint shapes have no hard edge


def to_lin(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def to_srgb(c): return np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
def hexlin(h): return to_lin(np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32))
def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


pix = fitz.Pixmap(SRC)
img = np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width, pix.n)[:, :, :3].astype(np.float32) / 255
lw, rw = LEFT[1] - LEFT[0], RIGHT[1] - RIGHT[0]
CW = lw + rw - JOIN
CH = int(CW * OH / OW)
L_, R_ = to_lin(img[Y0:Y0 + CH, LEFT[0]:LEFT[1]]), to_lin(img[Y0:Y0 + CH, RIGHT[0]:RIGHT[1]])
# the two sides of the frame are lit differently: bring them to the same level or the join shows as a vertical edge
ml, mr = float(np.median(L_)), float(np.median(R_))
L_, R_ = L_ * (ml * mr) ** .5 / ml, R_ * (ml * mr) ** .5 / mr
print("side levels", ml, mr)
fade = smooth(0, 1, np.linspace(0, 1, JOIN, dtype=np.float32))[None, :, None]
crop = np.concatenate([L_[:, :-JOIN], L_[:, -JOIN:] * (1 - fade) + R_[:, :JOIN] * fade, R_[:, JOIN:]], 1)
print("crop", crop.shape, "mean srgb", float(to_srgb(crop).mean()))

# bilinear upscale
ys = np.linspace(0, CH - 1, OH); xs = np.linspace(0, CW - 1, OW)
y0 = np.floor(ys).astype(int); y1 = np.minimum(y0 + 1, CH - 1); fy = (ys - y0)[:, None, None]
x0 = np.floor(xs).astype(int); x1 = np.minimum(x0 + 1, CW - 1); fx = (xs - x0)[None, :, None]
up = (crop[y0][:, x0] * (1 - fx) + crop[y0][:, x1] * fx) * (1 - fy) + (crop[y1][:, x0] * (1 - fx) + crop[y1][:, x1] * fx) * fy

# round lens
pad = RADIUS * 2
yy, xx = np.mgrid[-pad:pad + 1, -pad:pad + 1]
k = np.clip(RADIUS + .5 - np.hypot(xx, yy), 0, 1).astype(np.float32)
k /= k.sum()
H, W = OH + 2 * pad, OW + 2 * pad
K = np.fft.rfft2(np.fft.ifftshift(np.pad(k, ((0, H - k.shape[0]), (0, W - k.shape[1])))), s=(H, W))
blur = np.zeros_like(up)
for ch in range(3):
    e = np.pad(up[:, :, ch], pad, mode="edge")
    F = np.fft.rfft2(e) * K
    fy2 = np.fft.fftfreq(H)[:, None] ** 2
    fx2 = np.fft.rfftfreq(W)[None, :] ** 2
    F = F * np.exp(-2 * (np.pi * SOFT) ** 2 * (fx2 + fy2))
    blur[:, :, ch] = np.fft.irfft2(F, s=(H, W))[pad:-pad, pad:-pad]

lum = blur @ np.array([.2126, .7152, .0722], np.float32)
lo, hi = np.percentile(lum, 3), np.percentile(lum, 97)
n = np.clip((lum - lo) / (hi - lo), 0, 1.4)
print("lum p3 p97", float(lo), float(hi))

# the grade: the app's measured night, sky to far hill
stops = [(0, hexlin("#06122C")), (.4, hexlin("#081A3A")), (.8, hexlin("#0B2546")), (1.2, hexlin("#0F3256"))]
res = np.zeros_like(blur)
for ch in range(3):
    res[:, :, ch] = np.interp(n, [s[0] for s in stops], [s[1][ch] for s in stops])

# darker above, as a night sky would be, where the verse sits
fall = .5 + .5 * smooth(0, .62, np.linspace(0, 1, OH))
res *= fall[:, None, None]

rng = np.random.default_rng(3)
out = np.clip(to_srgb(np.clip(res, 0, 1)) * 255 + rng.uniform(-.5, .5, res.shape), 0, 255).astype(np.uint8)
fitz.Pixmap(fitz.csRGB, OW, OH, out.tobytes(), False).save(str(OUT / "bg_forest.png"))
print("written", OW, OH, "mean", float(out.mean()))

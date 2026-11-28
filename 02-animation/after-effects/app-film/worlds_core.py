"""Shared light and drawing helpers for the film's scene art. Everything is worked in linear light and only encoded on save, so a hot core rolls through its colour to white the way real light does.
Plates saved with save_add go on an Add layer over the field; plates saved with save_rgba go on a Normal layer."""
import os
import numpy as np
from PIL import Image

W, H = 2048, 1536
OUT = r"<project>"
PREVIEW = r"<scratch>"
os.makedirs(OUT, exist_ok=True)
os.makedirs(PREVIEW, exist_ok=True)
X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))


def lin(h):
    h = h.lstrip("#")
    c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)


def enc(l):
    l = np.clip(l, 0, None)
    return np.where(l <= 0.0031308, l * 12.92, 1.055 * np.power(l, 1 / 2.4) - 0.055)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def gauss(a, s):
    """Gaussian blur of a 2-D array; the sigma can be any size."""
    if s <= 0:
        return a
    pad = int(min(3 * s, 700)) + 1
    b = np.pad(a, pad, mode="edge")
    fy = np.fft.fftfreq(b.shape[0])[:, None]
    fx = np.fft.rfftfreq(b.shape[1])[None, :]
    g = np.exp(-2 * (np.pi * s) ** 2 * (fx * fx + fy * fy))
    r = np.fft.irfft2(np.fft.rfft2(b) * g, s=b.shape)
    return r[pad:-pad, pad:-pad].astype(np.float32)


def vnoise(scale, seed, w=W, h=H):
    r = np.random.default_rng(seed)
    gh, gw = int(h / scale) + 3, int(w / scale) + 3
    g = r.random((gh, gw), dtype=np.float32)
    im = Image.fromarray(g, mode="F").resize((int(gw * scale) + 1, int(gh * scale) + 1), Image.BICUBIC)
    return np.asarray(im, dtype=np.float32)[:h, :w]


def fbm(scale, seed, oct=5, w=W, h=H):
    a, tot, out = 1.0, 0.0, np.zeros((h, w), np.float32)
    for i in range(oct):
        s = max(scale / 2 ** i, 1.5)
        out += a * vnoise(s, seed + i * 17, w, h)
        tot += a
        a *= 0.5
    return out / tot


def ground(stops, pools=(), seed=1, clouds=0.22, vign=0.42):
    """Vertical ramp in linear light, soft pools of colour, slow cloud in the darks and a vignette."""
    t = Y / (H - 1)
    ys = [s[0] for s in stops]
    cols = np.array([lin(s[1]) for s in stops])
    out = np.stack([np.interp(t, ys, cols[:, c]) for c in range(3)], -1).astype(np.float32)
    for (x, y, rx, ry, col, amp) in pools:
        f = np.exp(-(((X - x) / rx) ** 2 + ((Y - y) / ry) ** 2))
        out += (f[..., None] * lin(col) * amp).astype(np.float32)
    if clouds:
        out *= (1 + clouds * (fbm(620, seed, 4) - 0.5) * 2)[..., None]
    if vign:
        d = np.hypot((X - W / 2) / (W * 0.72), (Y - H / 2) / (H * 0.72))
        out *= (1 - vign * smooth(0.55, 1.15, d))[..., None]
    return out


def box_dist(boxes):
    d = np.full((H, W), 1e9, np.float32)
    for (x0, y0, x1, y1) in boxes:
        dx = np.maximum(np.maximum(x0 - X, X - x1), 0)
        dy = np.maximum(np.maximum(y0 - Y, Y - y1), 0)
        d = np.minimum(d, np.hypot(dx, dy))
    return d


def dust(n, seed, clear=(), keep=225, peak=0.5, tint="#DCE6FF"):
    """Fine dust as an Add plate. Nothing lands within `keep` px of a box in `clear`, so no speck can read as a letter's dot."""
    r = np.random.default_rng(seed)
    px, py = r.random(n) * W, r.random(n) * H
    far = box_dist(clear) if clear else None
    a = np.zeros((H, W), np.float32)
    sharp = np.zeros((H, W), np.float32)
    for x, y in zip(px, py):
        if far is not None and far[int(y), int(x)] < keep:
            continue
        b = r.random() ** 3.2 * peak + 0.03
        ix, iy = int(x), int(y)
        fx, fy = x - ix, y - iy
        if ix + 1 < W and iy + 1 < H:
            sharp[iy, ix] += b * (1 - fx) * (1 - fy)
            sharp[iy, ix + 1] += b * fx * (1 - fy)
            sharp[iy + 1, ix] += b * (1 - fx) * fy
            sharp[iy + 1, ix + 1] += b * fx * fy
    a = gauss(sharp, 0.7) * 2.6
    return a[..., None] * lin(tint)


def rings_cov(r, spacing, width):
    d = np.abs(np.mod(r + spacing / 2, spacing) - spacing / 2)
    return np.clip(width / 2 + 0.5 - d, 0, 1)


def ellipse_cov(cx, cy, a, b, tilt, width):
    """Anti-aliased hairline ellipse; also returns the angle round it."""
    c, s = np.cos(tilt), np.sin(tilt)
    dx, dy = X - cx, Y - cy
    xr, yr = c * dx + s * dy, -s * dx + c * dy
    q = np.sqrt((xr / a) ** 2 + (yr / b) ** 2) + 1e-6
    gx, gy = xr / (a * a * q), yr / (b * b * q)
    dist = np.abs(q - 1) / (np.sqrt(gx * gx + gy * gy) + 1e-6)
    return np.clip(width / 2 + 0.5 - dist, 0, 1), np.arctan2(yr / b, xr / a)


def splat(pts, w, target=None):
    """Adds weighted points to a buffer with bilinear weights, for drawing long curves as light."""
    t = np.zeros((H, W), np.float32) if target is None else target
    x, y = pts[:, 0], pts[:, 1]
    ok = (x >= 0) & (x < W - 1) & (y >= 0) & (y < H - 1)
    x, y, w = x[ok], y[ok], w[ok]
    ix, iy = x.astype(np.int32), y.astype(np.int32)
    fx, fy = x - ix, y - iy
    np.add.at(t, (iy, ix), w * (1 - fx) * (1 - fy))
    np.add.at(t, (iy, ix + 1), w * fx * (1 - fy))
    np.add.at(t, (iy + 1, ix), w * (1 - fx) * fy)
    np.add.at(t, (iy + 1, ix + 1), w * fx * fy)
    return t


def bezier(p0, p1, p2, p3, t):
    p0, p1, p2, p3 = map(lambda v: np.array(v, np.float64), (p0, p1, p2, p3))
    t = t[:, None]
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3


def tone(x, k=1.0):
    return 1 - np.exp(-k * np.clip(x, 0, None))


def tri_noise(shape, seed):
    r = np.random.default_rng(seed)
    return (r.random(shape, dtype=np.float32) - r.random(shape, dtype=np.float32)) / 255


def save_rgb(l, name, seed=3):
    """An opaque plate, dithered so slow ramps can't band."""
    v = enc(l) + tri_noise(l.shape, seed)
    im = Image.fromarray((np.clip(v, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    im.save(os.path.join(OUT, name + ".png"))
    return np.clip(v, 0, 1)


def save_add(l, name, seed=5, k=1.0):
    """Light on black for an Add layer: tone-mapped, encoded, dithered. Returns what it adds, for the preview."""
    v = enc(tone(l, k)) + tri_noise(l.shape, seed)
    im = Image.fromarray((np.clip(v, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    im.save(os.path.join(OUT, name + ".png"))
    return np.clip(v, 0, 1)


def save_rgba(l, alpha, name, seed=7):
    v = enc(l) + tri_noise(l.shape, seed)
    rgba = np.dstack([np.clip(v, 0, 1), np.clip(alpha, 0, 1)])
    Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), "RGBA").save(os.path.join(OUT, name + ".png"))
    return np.clip(v, 0, 1), np.clip(alpha, 0, 1)


def save_light(I, cold, hot, name, seed=9, knee=(0.2, 0.95)):
    """Light as a Normal layer with alpha, not an Add layer: gold added onto navy goes grey, this stays warm. Faint light takes the deep colour, strong light runs to the hot one."""
    a = 1 - np.exp(-np.clip(I, 0, None))
    t = smooth(knee[0], knee[1], a)[..., None]
    col = np.clip(enc(lin(cold)[None, None] * (1 - t) + lin(hot)[None, None] * t), 0, 1)
    al = np.clip(a + tri_noise(a.shape, seed), 0, 1)
    al = np.where(a < 1 / 512, 0, al)
    rgba = np.dstack([col, al])
    Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), "RGBA").save(os.path.join(OUT, name + ".png"))
    return col, al.astype(np.float32)


def stack(name, base, layers):
    """How the plates stack in AE, bottom to top: each layer is a colour and an alpha."""
    out = base.copy()
    for (c, al) in layers:
        out = out * (1 - al[..., None]) + c * al[..., None]
    im = Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB").resize((1024, 768), Image.LANCZOS)
    im.save(os.path.join(PREVIEW, name + ".jpg"), quality=93)

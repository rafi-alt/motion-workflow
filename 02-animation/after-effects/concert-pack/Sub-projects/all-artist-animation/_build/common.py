"""Shared helpers: paths, colours, image utilities (premultiplied float RGBA)."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter

W, H = 1920, 1080
FPS = 30
ROOT = os.path.join(os.environ['TEMP'], 'podvid')
WORK = os.path.join(ROOT, 'work')
ASSETS = os.path.join(WORK, 'assets')
PROJ = '<project>'
PSD_PATH = PROJ + 'all artist.psd'
FONT_NAME = 'C:/Windows/Fonts/HATTEN.TTF'          # closest installed match to NBA Lakers
FONT_SMALL = 'C:/Windows/Fonts/Montserrat-ExtraBold.ttf'
FONT_TAG = 'C:/Windows/Fonts/Montserrat-Bold.ttf'

RED = np.array([218, 54, 51], np.float32) / 255       # PSD name fill
HOT = np.array([242, 1, 5], np.float32) / 255          # PSD red rim / glow
NAVY = np.array([24, 38, 107], np.float32) / 255
STROKE = np.array([22, 22, 22], np.float32) / 255
CREAM = np.array([246, 234, 216], np.float32) / 255
EMBER = np.array([255, 120, 40], np.float32) / 255


class Layer:
    """Premultiplied RGBA float32 image positioned on the canvas at (x, y)."""

    def __init__(self, rgba, x=0, y=0):
        self.a = rgba.astype(np.float32)
        self.x, self.y = int(x), int(y)

    @property
    def w(self):
        return self.a.shape[1]

    @property
    def h(self):
        return self.a.shape[0]

    def save(self, path):
        np.save(path, {'a': self.a.astype(np.float16), 'x': self.x, 'y': self.y}, allow_pickle=True)

    @staticmethod
    def load(path):
        d = np.load(path, allow_pickle=True).item()
        return Layer(d['a'].astype(np.float32), d['x'], d['y'])


def pil_to_premul(im):
    a = np.asarray(im.convert('RGBA')).astype(np.float32) / 255
    a[..., :3] *= a[..., 3:4]
    return a


def premul_to_pil(a):
    a = np.clip(a, 0, 1)
    rgb = np.where(a[..., 3:4] > 1e-6, a[..., :3] / np.maximum(a[..., 3:4], 1e-6), 0)
    out = np.concatenate([rgb, a[..., 3:4]], -1)
    return Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA')


def over(dst, src):
    """src over dst, both premultiplied RGBA (or dst RGB opaque)."""
    if dst.shape[-1] == 3:
        return src[..., :3] + dst * (1 - src[..., 3:4])
    return src + dst * (1 - src[..., 3:4])


def blur(a, sigma):
    if sigma <= 0:
        return a
    if a.ndim == 3:
        return np.stack([gaussian_filter(a[..., c], sigma) for c in range(a.shape[-1])], -1)
    return gaussian_filter(a, sigma)


def fast_blur(a, sigma, down=4):
    """Approximate large gaussian blur at reduced resolution (for glows)."""
    if sigma < 3:
        return blur(a, sigma)
    h, w = a.shape[:2]
    sh, sw = max(1, h // down), max(1, w // down)
    if a.ndim == 2:
        small = np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((sw, sh), Image.BILINEAR))
        small = gaussian_filter(small, sigma / down)
        return np.asarray(Image.fromarray(small.astype(np.float32), 'F').resize((w, h), Image.BILINEAR))
    return np.stack([fast_blur(a[..., c], sigma, down) for c in range(a.shape[-1])], -1)


def shift(a, dx, dy):
    """Integer translate with zero fill."""
    out = np.zeros_like(a)
    h, w = a.shape[:2]
    xs0, xs1 = max(0, -dx), min(w, w - dx)
    ys0, ys1 = max(0, -dy), min(h, h - dy)
    if xs1 <= xs0 or ys1 <= ys0:
        return out
    out[ys0 + dy:ys1 + dy, xs0 + dx:xs1 + dx] = a[ys0:ys1, xs0:xs1]
    return out


def pad(a, p):
    if a.ndim == 3:
        return np.pad(a, ((p, p), (p, p), (0, 0)))
    return np.pad(a, ((p, p), (p, p)))


def screen(base, top):
    return 1 - (1 - base) * (1 - top)


def overlay(base, top):
    return np.where(base < 0.5, 2 * base * top, 1 - 2 * (1 - base) * (1 - top))


def color_dodge(base, top):
    return np.clip(base / np.maximum(1 - top, 1e-3), 0, 1)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-9), 0, 1)
    return t * t * (3 - 2 * t)


def ease_out_cubic(t):
    t = np.clip(t, 0, 1)
    return 1 - (1 - t) ** 3


def ease_in_cubic(t):
    t = np.clip(t, 0, 1)
    return t ** 3


def ease_in_out(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def ease_out_back(t, s=1.70158):
    t = np.clip(t, 0, 1) - 1
    return t * t * ((s + 1) * t + s) + 1


def ease_out_expo(t):
    t = np.clip(t, 0, 1)
    return np.where(t >= 1, 1.0, 1 - 2 ** (-10 * t))


def fractal_noise(h, w, scale, octaves=5, seed=0, persistence=0.5):
    """Value noise via bicubic-upsampled random grids. Returns float32 in ~[0,1]."""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    s = scale
    for _ in range(octaves):
        gh, gw = max(2, int(h / s) + 3), max(2, int(w / s) + 3)
        g = rng.random((gh, gw)).astype(np.float32)
        im = Image.fromarray(g, 'F').resize((int(gw * s), int(gh * s)), Image.BICUBIC)
        arr = np.asarray(im)
        oy, ox = rng.integers(0, max(1, arr.shape[0] - h)), rng.integers(0, max(1, arr.shape[1] - w))
        out += arr[oy:oy + h, ox:ox + w] * amp
        tot += amp
        amp *= persistence
        s /= 2
        if s < 1.5:
            break
    out /= tot
    lo, hi = np.percentile(out, 1), np.percentile(out, 99)
    return np.clip((out - lo) / (hi - lo + 1e-9), 0, 1).astype(np.float32)


def text_mask(text, font_path, size, tracking=0, supersample=2):
    """Render text to an alpha mask (float32) with optional tracking (px at final size). Returns mask, char right-edges."""
    ss = supersample
    f = ImageFont.truetype(font_path, size * ss)
    xs, x = [], 0
    widths = []
    for ch in text:
        bb = f.getbbox(ch)
        adv = f.getlength(ch)
        widths.append((x, adv))
        x += adv + tracking * ss
    total_w = int(x - tracking * ss) + 4 * ss
    asc, desc = f.getmetrics()
    im = Image.new('L', (total_w + 8 * ss, asc + desc + 8 * ss), 0)
    d = ImageDraw.Draw(im)
    rights = []
    for ch, (cx, adv) in zip(text, widths):
        d.text((cx + 4 * ss, 4 * ss), ch, font=f, fill=255)
        rights.append((cx + adv + 4 * ss) / ss)
    bbox = im.getbbox()
    im = im.crop(bbox)
    rights = [r - bbox[0] / ss for r in rights]
    im = im.resize((max(1, im.width // ss), max(1, im.height // ss)), Image.LANCZOS)
    return np.asarray(im).astype(np.float32) / 255, rights

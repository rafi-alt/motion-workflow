"""Frame renderer for the Concert 5.0 all-artist lineup video.

  python render.py preview 10,200,400        -> PNG stills in work/preview
  python render.py chunk <start> <end> <out.mp4>
  python render.py all <final.mp4> [workers]
"""
import os, sys, json, math, time, subprocess
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
sys.path.insert(0, os.path.dirname(__file__))
from common import *

T = json.load(open(os.path.join(WORK, 'timing.json')))
DOWN, BEAT, BARL, DUR = T['down'], T['beat'], T['bar'], T['duration']
NF = int(round(DUR * FPS))
FF = os.path.join(ROOT, 'venv', 'Lib', 'site-packages', 'imageio_ffmpeg', 'binaries', 'ffmpeg-win-x86_64-v7.1.exe')

ORDER = ['akrahul', 'ark', 'warfaze', 'shunno', 'onihasan', 'aurthohin', 'james']
TRANS = ['glitch', 'brush', 'burn', 'brush', 'glitch', 'burn', 'brush']
def V(b):
    return DOWN[b]
BAND_T = [V(9 + 2 * i) for i in range(7)]
DROP, OUTRO, FINAL = V(9), V(23), V(27)
TW = 0.34            # transition window before a downbeat
HW, HH = W // 2, H // 2

# ------------------------------------------------------------------ asset cache
_c = {}
def cached(key, fn):
    if key not in _c:
        _c[key] = fn()
    return _c[key]

def rgb_png(fn):
    return cached('png:' + fn, lambda: np.asarray(Image.open(os.path.join(ASSETS, fn)).convert('RGB')).astype(np.float32) / 255)


class PL:
    """Layer with cached PIL float channels for fast affine warps."""
    def __init__(self, arr, x, y):
        self.x, self.y = float(x), float(y)
        self.h, self.w = arr.shape[:2]
        self.ch = [Image.fromarray(np.ascontiguousarray(arr[..., c].astype(np.float32)), 'F') for c in range(arr.shape[-1])]
        self.cx, self.cy = self.x + self.w / 2, self.y + self.h / 2


def pl_npy(name):
    def f():
        L = Layer.load(os.path.join(ASSETS, name + '.npy'))
        return PL(L.a, L.x, L.y)
    return cached('pl:' + name, f)


def pl_png(fn, width=None, height=None, cx=960, cy=540):
    def f():
        im = Image.open(os.path.join(ASSETS, fn)).convert('RGBA')
        if width:
            im = im.resize((int(width), int(round(im.height * width / im.width))), Image.LANCZOS)
        elif height:
            im = im.resize((int(round(im.width * height / im.height)), int(height)), Image.LANCZOS)
        a = pil_to_premul(im)
        return PL(a, cx - a.shape[1] / 2, cy - a.shape[0] / 2)
    return cached(f'png:{fn}:{width}:{height}:{cx}:{cy}', f)


def noise(i):
    return cached(f'noise{i}', lambda: np.load(os.path.join(ASSETS, f'noise{i}.npy')).astype(np.float32))


# ------------------------------------------------------------------ warping / compositing
def _affine(pl, s, ox, oy, rot, anchor):
    Cx, Cy = anchor if anchor is not None else (pl.cx, pl.cy)
    c, sn = math.cos(rot), math.sin(rot)
    return Cx, Cy, c, sn


def warp_into(frame, pl, s=1.0, ox=0.0, oy=0.0, rot=0.0, anchor=None, alpha=1.0, mode='over',
              crop_w=None, mask_fn=None, ret=False):
    """Composite a transformed layer into `frame` (H,W,3) only inside its bounding box."""
    if alpha <= 0.001 or s <= 0.01:
        return None
    Cx, Cy = anchor if anchor is not None else (pl.cx, pl.cy)
    c, sn = math.cos(rot), math.sin(rot)
    w = pl.w if crop_w is None else max(1, min(pl.w, int(crop_w)))
    corners = [(pl.x, pl.y), (pl.x + w, pl.y), (pl.x, pl.y + pl.h), (pl.x + w, pl.y + pl.h)]
    xs, ys = [], []
    for px, py in corners:
        dx, dy = px - Cx, py - Cy
        xs.append(Cx + ox + s * (c * dx - sn * dy))
        ys.append(Cy + oy + s * (sn * dx + c * dy))
    x0, x1 = max(0, int(min(xs)) - 2), min(W, int(max(xs)) + 3)
    y0, y1 = max(0, int(min(ys)) - 2), min(H, int(max(ys)) + 3)
    if x1 <= x0 or y1 <= y0:
        return None
    a, b, d, e = c / s, sn / s, -sn / s, c / s
    # inverse map evaluated in sub-rect coordinates (x' = x - x0)
    X0, Y0 = x0 - Cx - ox, y0 - Cy - oy
    cc = (c * X0 + sn * Y0) / s + Cx - pl.x
    ff = (-sn * X0 + c * Y0) / s + Cy - pl.y
    size = (x1 - x0, y1 - y0)
    chans = pl.ch if crop_w is None else [ch.crop((0, 0, w, pl.h)) for ch in pl.ch]
    sub = np.stack([np.asarray(ch.transform(size, Image.AFFINE, (a, b, cc, d, e, ff), resample=Image.BILINEAR)) for ch in chans], -1)
    if alpha != 1.0:
        sub = sub * alpha
    if mask_fn is not None:
        sub = mask_fn(sub, x0, y0)
    if ret:
        return sub, x0, y0
    dst = frame[y0:y1, x0:x1]
    if mode == 'over':
        frame[y0:y1, x0:x1] = sub[..., :3] + dst * (1 - sub[..., 3:4])
    elif mode == 'add':
        frame[y0:y1, x0:x1] = dst + sub[..., :3]
    elif mode == 'screen':
        frame[y0:y1, x0:x1] = 1 - (1 - dst) * (1 - np.clip(sub[..., :3], 0, 1))
    return (x0, y0, x1, y1)


def warp_full_rgb(img_key, arr, s, ox=0.0, oy=0.0):
    pl = cached('plf:' + img_key, lambda: PL(arr, 0, 0))
    out = np.zeros((H, W, 3), np.float32)
    Cx, Cy = W / 2, H / 2
    a, e = 1 / s, 1 / s
    cc = -(Cx + ox) / s + Cx
    ff = -(Cy + oy) / s + Cy
    for i in range(3):
        out[..., i] = np.asarray(pl.ch[i].transform((W, H), Image.AFFINE, (a, 0, cc, 0, e, ff), resample=Image.BILINEAR))
    return out


def up(a):
    """Half-res float map -> full res."""
    return np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((W, H), Image.BILINEAR))


# ------------------------------------------------------------------ timing helpers
def bar_of(t):
    for b in range(len(DOWN) - 1, -1, -1):
        if t >= DOWN[b]:
            return b
    return -1


def snare_pulse(t, decay=0.09):
    """Pulse on beats 2 and 4 of each bar."""
    b = bar_of(t)
    if b < 0:
        return 0.0
    best = 0.0
    for bb in (b - 1, b):
        if bb < 0:
            continue
        for m in (1, 3):
            tb = DOWN[bb] + m * BEAT
            if 0 <= t - tb < 0.6:
                best = max(best, math.exp(-(t - tb) / decay))
    return best


def kick_pulse(t, decay=0.1):
    b = bar_of(t)
    if b < 0:
        return 0.0
    best = 0.0
    for m in (0, 2):
        tb = DOWN[b] + m * BEAT
        if 0 <= t - tb < 0.6:
            best = max(best, math.exp(-(t - tb) / decay))
    return best


INTRO_HIT_BARS = (1, 2, 4, 5, 7, 8)


def intro_hit(t, decay=0.09):
    best = 0.0
    for b in INTRO_HIT_BARS:
        if 0 <= t - V(b) < 0.5:
            best = max(best, math.exp(-(t - V(b)) / decay))
    return best


def impacts():
    ev = []   # (time, shake_px, flash_rgb, flash_amt)
    for i in range(3):
        ev.append((V(3 * i) + BEAT, 5, (1.0, 0.45, 0.25), 0.10))
    for b in INTRO_HIT_BARS:
        ev.append((V(b), 4 if b < 7 else 6, (1.0, 0.3, 0.22), 0.05 if b < 7 else 0.08))
    ev.append((DROP, 22, (1.0, 1.0, 1.0), 0.75))
    for i in range(1, 7):
        ev.append((BAND_T[i], 13, (1.0, 0.25, 0.2), 0.20))
    ev.append((OUTRO, 20, (1.0, 0.9, 0.85), 0.65))
    ev.append((V(24), 5, (1.0, 0.3, 0.25), 0.08))
    ev.append((V(25), 5, (1.0, 0.3, 0.25), 0.08))
    ev.append((FINAL, 18, (1.0, 0.85, 0.8), 0.55))
    return ev
EVENTS = impacts()


def shake_offset(t):
    amp = 0.0
    for te, a, _, _ in EVENTS:
        if 0 <= t - te < 0.6:
            amp += a * math.exp(-(t - te) / 0.11)
    if V(7) <= t < DROP:                           # riser build-up
        amp += 4.0 * ((t - V(7)) / (DROP - V(7))) ** 2
    if amp < 0.3:
        return 0, 0
    return int(round(amp * math.sin(t * 97.0 + 1.3))), int(round(amp * 0.8 * math.cos(t * 83.0 + 0.4)))


def flash_at(t):
    col = np.zeros(3, np.float32)
    for te, _, c, a in EVENTS:
        if 0 <= t - te < 0.5:
            col += np.array(c, np.float32) * a * math.exp(-(t - te) / 0.07)
    return col


# ------------------------------------------------------------------ particles
class Embers:
    def __init__(self, n=140, seed=3):
        r = np.random.default_rng(seed)
        self.x0 = r.uniform(-100, W + 100, n)
        self.v = r.uniform(35, 150, n)
        self.life = r.uniform(4, 9, n)
        self.phase = r.uniform(0, 9, n)
        self.sway = r.uniform(10, 60, n)
        self.w = r.uniform(0.6, 2.2, n)
        self.size = r.uniform(0.7, 2.4, n)
        self.heat = r.uniform(0, 1, n)
        self.wind = r.uniform(-25, 10, n)
        self.n = n

    def render(self, t, density=1.0):
        k = int(self.n * min(1.0, density))
        if k <= 0:
            return None
        age = (t + self.phase[:k]) % self.life[:k]
        y = H + 30 - self.v[:k] * age
        x = self.x0[:k] + self.sway[:k] * np.sin(self.w[:k] * age + self.phase[:k]) + self.wind[:k] * age
        life_fade = np.sin(np.pi * age / self.life[:k]) ** 0.7
        flick = 0.65 + 0.35 * np.sin(t * 23 + self.phase[:k] * 7)
        br = life_fade * flick
        im = Image.new('L', (HW, HH), 0)
        d = ImageDraw.Draw(im)
        for xi, yi, si, bi in zip(x / 2, y / 2, self.size[:k] / 2, br):
            if -5 < xi < HW + 5 and -5 < yi < HH + 5 and bi > 0.02:
                rr = max(0.5, si)
                d.ellipse((xi - rr, yi - rr, xi + rr, yi + rr), fill=int(255 * min(1, bi)))
        core = np.asarray(im).astype(np.float32) / 255
        glow = gaussian_filter(core, 3.0) * 5.0 + core
        return up(glow)


class Burst:
    """Sparks flying out from a point, drawn as short glowing streaks."""
    def __init__(self, t0, x, y, n=70, speed=(500, 1500), seed=0, spread=(0, 2 * np.pi), gravity=1300, life=(0.35, 0.9)):
        r = np.random.default_rng(seed)
        ang = r.uniform(spread[0], spread[1], n)
        sp = r.uniform(*speed, n)
        self.vx, self.vy = np.cos(ang) * sp, np.sin(ang) * sp - r.uniform(100, 400, n)
        self.life = r.uniform(*life, n)
        self.x, self.y, self.t0, self.g = x + r.normal(0, 30, n), y + r.normal(0, 15, n), t0, gravity
        self.w = r.uniform(1, 2.6, n)

    def draw(self, d, t):
        tau = t - self.t0
        if tau < 0 or tau > self.life.max():
            return
        for i in range(len(self.vx)):
            if tau > self.life[i]:
                continue
            def pos(tt):
                drag = (1 - math.exp(-2.2 * tt)) / 2.2
                return self.x[i] + self.vx[i] * drag, self.y[i] + self.vy[i] * drag + 0.5 * self.g * tt * tt
            p1 = pos(tau)
            p0 = pos(max(0, tau - 0.035))
            b = 1 - tau / self.life[i]
            d.line((p0[0] / 2, p0[1] / 2, p1[0] / 2, p1[1] / 2), fill=int(255 * b), width=max(1, int(self.w[i] / 1.3)))


def sparks_layer(t, bursts):
    im = Image.new('L', (HW, HH), 0)
    d = ImageDraw.Draw(im)
    any_ = False
    for b in bursts:
        tau = t - b.t0
        if 0 <= tau <= b.life.max():
            b.draw(d, t)
            any_ = True
    if not any_:
        return None
    core = np.asarray(im).astype(np.float32) / 255
    return up(core + gaussian_filter(core, 2.5) * 3.0)


def lightning_layer(t, strikes):
    """strikes: list of (t0, (x0,y0), (x1,y1), seed)."""
    im = Image.new('L', (HW, HH), 0)
    d = ImageDraw.Draw(im)
    any_ = False
    for t0, p0, p1, seed in strikes:
        tau = t - t0
        if not (0 <= tau < 0.28):
            continue
        fr = int(tau * FPS)
        if fr in (2, 5):            # flicker off-frames
            continue
        r = np.random.default_rng(seed + fr // 3)
        pts = [np.array(p0, float), np.array(p1, float)]
        disp = 180.0
        for _ in range(7):
            new = [pts[0]]
            for a, b in zip(pts[:-1], pts[1:]):
                m = (a + b) / 2
                nrm = np.array([-(b - a)[1], (b - a)[0]])
                nrm /= (np.linalg.norm(nrm) + 1e-9)
                new += [m + nrm * r.normal(0, disp), b]
            pts = new
            disp *= 0.52
        bright = 1.0 if tau < 0.12 else 0.55
        pts2 = [(p[0] / 2, p[1] / 2) for p in pts]
        d.line(pts2, fill=int(255 * bright), width=2)
        # one branch
        k = len(pts2) // 3
        bx, by = pts2[k]
        br = [(bx, by)]
        for j in range(1, 30):
            bx += r.normal(8, 6); by += r.normal(7, 5)
            br.append((bx, by))
        d.line(br, fill=int(170 * bright), width=1)
        any_ = True
    if not any_:
        return None
    core = np.asarray(im).astype(np.float32) / 255
    return up(core * 1.3 + gaussian_filter(core, 4) * 4.0 + gaussian_filter(core, 14) * 6.0)


def shock_ring(t, t0, cx, cy, dur=0.5, maxr=1000):
    tau = t - t0
    if not (0 <= tau < dur):
        return None
    p = tau / dur
    r = 40 + maxr * ease_out_cubic(p)
    im = Image.new('L', (HW, HH), 0)
    d = ImageDraw.Draw(im)
    wdt = int(3 + 12 * p)
    d.ellipse(((cx - r) / 2, (cy - r) / 2, (cx + r) / 2, (cy + r) / 2), outline=int(255 * (1 - p) ** 1.5), width=wdt)
    a = np.asarray(im).astype(np.float32) / 255
    return up(gaussian_filter(a, 2 + 4 * p))


# ------------------------------------------------------------------ atmosphere
def beams_layer(t, strength=1.0, red=False):
    if strength <= 0.01:
        return None
    qh, qw = H // 4, W // 4
    def grid():
        yy, xx = np.mgrid[0:qh, 0:qw].astype(np.float32)
        return xx * 4, yy * 4
    xx, yy = cached('beamgrid', grid)
    acc = np.zeros((qh, qw), np.float32)
    beams = [(-150, -120, 0.62, 0.08, 0.45), (W / 2, -200, 0.0, 0.07, 0.9), (W + 150, -120, -0.62, 0.08, 0.6)]
    for i, (bx, by, base, width, spd) in enumerate(beams):
        ang = np.arctan2(xx - bx, yy - by)
        a0 = base + 0.32 * math.sin(t * spd + i * 1.7)
        dist = np.sqrt((xx - bx) ** 2 + (yy - by) ** 2)
        acc += np.exp(-((ang - a0) / width) ** 2) * np.clip(1 - dist / 1500, 0, 1) ** 1.6
    n = noise(0)
    ox = int(60 + 50 * math.sin(t * 0.13))
    tex = n[ox // 4: ox // 4 + qh * 4: 4, 100: 100 + qw * 4: 4][:qh, :qw]
    acc *= (0.55 + 0.45 * tex)
    full = np.asarray(Image.fromarray(acc.astype(np.float32), 'F').resize((W, H), Image.BILINEAR))
    col = np.array([0.55, 0.62, 1.0], np.float32) if not red else np.array([1.0, 0.25, 0.2], np.float32)
    return full[..., None] * col * 0.22 * strength


def smoke_layer(t, strength=1.0, tint=(0.25, 0.32, 0.6)):
    if strength <= 0.01:
        return None
    n = noise(0)
    ox = int(90 + 85 * math.sin(t * 0.05))
    oy = int(60 + 50 * math.cos(t * 0.07))
    a = n[oy // 2: oy // 2 + HH, ox // 2: ox // 2 + HW]
    n2 = noise(1)
    ox2 = int(90 - 85 * math.sin(t * 0.08 + 1))
    b = n2[60: 60 + HH, ox2 // 2: ox2 // 2 + HW]
    m = smoothstep(0.42, 0.95, a * 0.65 + b * 0.35)
    grad = np.linspace(0.35, 1.0, HH, dtype=np.float32)[:, None]
    full = up(m * grad)
    return full[..., None] * np.array(tint, np.float32) * 0.35 * strength


def halftone_mask(strength_fn_key='outro'):
    def f():
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        cell = 15.0
        ang = math.radians(22)
        u = xx * math.cos(ang) + yy * math.sin(ang)
        v = -xx * math.sin(ang) + yy * math.cos(ang)
        du = (u % cell) - cell / 2
        dv = (v % cell) - cell / 2
        dist = np.sqrt(du * du + dv * dv)
        cx, cy = W / 2, H / 2
        rad = np.sqrt(((xx - cx) / (W * 0.62)) ** 2 + ((yy - cy) / (H * 0.62)) ** 2)
        n = noise(1)[:H, :W]
        dens = np.clip(smoothstep(0.55, 1.25, rad) * 0.85 + (n - 0.5) * 0.5, 0, 1)
        r = 6.5 * np.sqrt(dens)
        return np.clip(r - dist + 0.5, 0, 1).astype(np.float32)
    return cached('halftone:' + strength_fn_key, f)


def vignette():
    def f():
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
        return (1 - 0.42 * smoothstep(0.55, 1.45, r))[..., None].astype(np.float32)
    return cached('vig', f)


def grain(f):
    g = cached('grain', lambda: np.load(os.path.join(ASSETS, 'grain.npy')))
    r = np.random.default_rng(1000 + f)
    gi = np.roll(g[f % len(g)].astype(np.float32), (int(r.integers(0, HH)), int(r.integers(0, HW))), (0, 1))
    return np.asarray(Image.fromarray(gi, 'F').resize((W, H), Image.BILINEAR))[..., None]


def top_overlays(frame, t, f, strength=1.0):
    cf7, l6c, l5 = rgb_png('ov_colorfill7.png'), rgb_png('ov_layer6copy.png'), rgb_png('ov_layer5.png')
    r = np.random.default_rng(f // 2)
    jx, jy = int(r.integers(-3, 4)), int(r.integers(-3, 4))
    if jx or jy:
        l6c = np.roll(l6c, (jy, jx), (0, 1))
        cf7 = np.roll(cf7, (jx, jy), (0, 1))
    k = strength * (0.9 + 0.2 * r.random())
    frame = 1 - (1 - frame) * (1 - cf7 * k)
    frame = frame + 0.63 * k * (np.clip(frame / np.maximum(1 - l6c, 1e-3), 0, 1) - frame)
    frame = frame + 0.18 * k * ((1 - (1 - frame) * (1 - l5)) - frame)
    return frame


# ------------------------------------------------------------------ PSD card background
def bg_plate(t, zoom, scroll, bgtext_strength=1.0, darken=1.0, drift=(0, 0)):
    plate = rgb_png('bg_plate.png')
    f = warp_full_rgb('plate', plate, zoom, drift[0], drift[1])
    if darken != 1.0:
        f *= darken
    if bgtext_strength > 0:
        pl = cached('bgtext', lambda: _bgtext_pl())
        res = warp_into(None, pl, s=zoom, ox=scroll + drift[0] * 1.3, oy=drift[1], anchor=(W / 2, H / 2), ret=True)
        if res is not None:
            sub, x0, y0 = res
            a = sub[..., 0:1] * bgtext_strength
            region = f[y0:y0 + sub.shape[0], x0:x0 + sub.shape[1]]
            v = region.copy()
            for _ in range(4):
                v = v + a * (np.where(v < 0.5, 2 * v, 1.0) - v)
            f[y0:y0 + sub.shape[0], x0:x0 + sub.shape[1]] = region + 0.48 * (v - region)
    return f


def _bgtext_pl():
    a = np.asarray(Image.open(os.path.join(ASSETS, 'bgtext_alpha.png'))).astype(np.float32) / 255
    meta = json.load(open(os.path.join(ASSETS, 'bgtext.json')))
    # extend: repeat the word block so a scroll never runs out of text
    a = np.concatenate([a, a[:, :], a], 1)
    return PL(a[..., None], meta['x'] - a.shape[1] / 3, meta['y'])


# ------------------------------------------------------------------ reveals
def burn_mask(shape_hw, origin, prog, seed=0, width=0.03):
    """Returns (reveal, edge, char) half-res maps for a burning reveal front starting at origin."""
    hh, ww = shape_hw
    def f():
        yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32)
        return xx, yy
    xx, yy = cached(f'grid{hh}x{ww}', f) if (hh, ww) == (HH, HW) else f()
    n = noise(1)
    oy, ox = (seed * 37) % 300, (seed * 53) % 400
    nn = n[oy:oy + hh, ox:ox + ww]
    nf = noise(2)[oy:oy + hh, ox:ox + ww]
    d = np.sqrt((xx - origin[0]) ** 2 + (yy - origin[1]) ** 2) / math.hypot(ww, hh)
    val = 0.62 * d / 0.75 + 0.28 * nn + 0.10 * nf
    th = float(-0.08 + 1.25 * float(prog))
    reveal = smoothstep(th + 0.01, th - 0.01, val)
    edge = np.exp(-((val - th) / width) ** 2)
    char = smoothstep(th + 0.09, th, val) * (1 - reveal)
    f32 = np.float32
    return reveal.astype(f32), edge.astype(f32), char.astype(f32)


class Stroke:
    """Procedural dry-brush stroke (half-res fields cached)."""
    def __init__(self, p0, p1, width, seed):
        self.p0, self.p1 = np.array(p0, np.float32) / 2, np.array(p1, np.float32) / 2
        self.width = width / 2
        r = np.random.default_rng(seed)
        d = self.p1 - self.p0
        self.L = float(np.linalg.norm(d))
        self.d = d / self.L
        self.nrm = np.array([-self.d[1], self.d[0]], np.float32)
        yy, xx = np.mgrid[0:HH, 0:HW].astype(np.float32)
        px, py = xx - self.p0[0], yy - self.p0[1]
        self.u = px * self.d[0] + py * self.d[1]
        self.v = px * self.nrm[0] + py * self.nrm[1]
        # 1D noises
        un = np.cumsum(r.normal(0, 1, 4096)).astype(np.float32); un = (un - un.mean()) / (un.std() + 1e-6)
        un = gaussian_filter(un, 25)
        un = un / (np.abs(un).max() + 1e-6)
        vn = gaussian_filter(r.normal(0, 1, 2048).astype(np.float32), 3)
        vn = vn / (np.abs(vn).max() + 1e-6)
        ui = np.clip((self.u + 1000).astype(np.int32), 0, 4095)
        vi = np.clip((self.v + 1000).astype(np.int32), 0, 2047)
        self.edge = self.width * (0.92 + 0.08 * un[ui]) + 3.0 * vn[np.clip(ui % 2048, 0, 2047)]
        self.headn = 18 * vn[vi]
        # bristle streaks: noise across v, stretched along u
        streak = gaussian_filter(r.random((64, 2048)).astype(np.float32), (6, 1.2))
        streak = (streak - streak.min()) / (streak.max() - streak.min() + 1e-6)
        su = np.clip(((self.u + 500) / 30).astype(np.int32), 0, 63)
        self.bristle = streak[su, vi]
        self.av = np.abs(self.v)

    def mask(self, prog, width_scale=1.0):
        if prog <= 0:
            return None
        head = prog * (self.L + 200) + self.headn
        e = self.edge * width_scale
        m = smoothstep(e + 1.5, e - 1.5, self.av) * smoothstep(head + 3, head - 3, self.u) * smoothstep(-40, 10, self.u)
        dist_head = np.clip((head - self.u) / 220, 0, 1)
        edge_dry = smoothstep(0.65, 1.0, self.av / np.maximum(e, 1))
        dry = np.clip((1 - dist_head) * 0.8 + edge_dry * 0.7, 0, 1)
        return m * np.clip((self.bristle - dry * 0.75) * 3.0 + 0.6, 0, 1)


def strokes_for(seed, n=5, angle_deg=-14, widths=(300, 390)):
    def f():
        r = np.random.default_rng(seed)
        out = []
        ang = math.radians(angle_deg)
        span = H + abs(math.tan(ang)) * W
        for i in range(n):
            yc = -abs(math.tan(ang)) * W * 0.5 + (i + 0.5) * span / n + r.normal(0, 25)
            w_ = r.uniform(*widths)
            x0, x1 = (-260, W + 260) if i % 2 == 0 else (W + 260, -260)
            y0 = yc + math.tan(ang) * (x0 - W / 2)
            y1 = yc + math.tan(ang) * (x1 - W / 2)
            out.append(Stroke((x0, y0), (x1, y1), w_, seed * 10 + i))
        return out
    return cached(f'strokes{seed}', f)


def brush_masks(t, t_end, seed, dur=0.30, stagger=0.045, lag=0.05):
    """Paint mask (leading) and reveal mask (lagging, narrower) for a stroke wipe ending at t_end."""
    st = strokes_for(seed)
    t0 = t_end - dur - stagger * (len(st) - 1)
    paint = np.zeros((HH, HW), np.float32)
    reveal = np.zeros((HH, HW), np.float32)
    for i, s in enumerate(st):
        ts = t0 + i * stagger
        p = ease_in_out((t - ts) / dur)
        m = s.mask(p)
        if m is not None:
            paint = np.maximum(paint, m)
        p2 = ease_in_out((t - ts - lag) / dur)
        m2 = s.mask(p2, 0.82)
        if m2 is not None:
            reveal = np.maximum(reveal, m2)
    fill = smoothstep(t_end - 0.07, t_end, t)
    reveal = np.maximum(reveal, fill)
    paint = np.maximum(paint, reveal)
    return up(paint), up(reveal)


def glitch(frame, amt, seed):
    if amt <= 0.02:
        return frame
    r = np.random.default_rng(seed)
    out = frame.copy()
    y = 0
    while y < H:
        hgt = int(r.integers(6, 90))
        if r.random() < 0.55 * amt:
            dx = int(r.normal(0, 90 * amt))
            out[y:y + hgt] = np.roll(out[y:y + hgt], dx, axis=1)
        y += hgt
    k = int(4 + 22 * amt)
    out[..., 0] = np.roll(out[..., 0], k, axis=1)
    out[..., 2] = np.roll(out[..., 2], -k, axis=1)
    if amt > 0.4:
        for _ in range(int(6 * amt)):
            bx, by = int(r.integers(0, W - 200)), int(r.integers(0, H - 40))
            bw, bh = int(r.integers(60, 400)), int(r.integers(8, 40))
            out[by:by + bh, bx:bx + bw] = out[by:by + bh, bx:bx + bw] * 0.3 + np.array([0.9, 0.15, 0.12]) * 0.7 * r.random()
    lines = (np.arange(H) % 3 == 0)[:, None, None]
    out = np.where(lines, out * (1 - 0.25 * amt), out)
    return out


# ------------------------------------------------------------------ intro
INTRO_META = None
def intro_meta():
    return cached('intro_meta', lambda: json.load(open(os.path.join(ASSETS, 'intro.json'))))


def intro_bg(t):
    z = 1.06 + 0.03 * (t / DROP)
    f = bg_plate(t, z, scroll=-40 * t, bgtext_strength=0.65, darken=0.42, drift=(0, -10 * t / DROP))
    rise = smoothstep(V(6), DROP, t)
    bl = beams_layer(t, 0.75 + 1.4 * rise + 1.6 * intro_hit(t, 0.12))
    if bl is not None:
        f = f + bl
    sm = smoke_layer(t, 1.0)
    if sm is not None:
        f = 1 - (1 - f) * (1 - sm)
    hm = halftone_mask()
    f = f + hm[..., None] * np.array([0.5, 0.08, 0.06], np.float32) * (0.10 + 0.08 * rise)
    return f


def intro_card(frame, t, i):
    meta = intro_meta()[i]
    t0 = V(3 * i)
    t_end = V(3 * i + 3)
    tau = t - t0
    dur = t_end - t0
    push = 1.0 + 0.05 * (tau / dur)
    anchor = (W / 2, H / 2)
    # burn-out at the end of the card (except the last one, which glitches into the drop)
    out_prog = 0.0
    if i < 2:
        out_prog = np.clip((t - (t_end - 0.42)) / 0.42, 0, 1)
    # small line: typewriter
    small = pl_npy(f'intro{i}_small')
    rights = meta['rights']
    n = int((tau - 0.04) * FPS / 1.15)
    if n > 0:
        n = min(n, len(rights))
        crop = 40 + rights[n - 1] + 3
        flick = 1.0 if n >= len(rights) else 0.82 + 0.18 * math.sin(tau * 90)
        warp_into(frame, small, s=push, anchor=anchor, crop_w=crop, alpha=flick * (1 - out_prog),
                  oy=-6 * tau / dur)
    # big line: burn-in reveal, starting one beat after the downbeat
    tb = tau - BEAT
    if tb > 0:
        big = pl_npy(f'intro{i}_big')
        cx = meta['big_x'] + meta['big_w'] / 2
        cy = meta['big_y'] + meta['big_h'] / 2
        prog_in = ease_out_cubic(tb / 0.5)
        hit = intro_hit(t)
        pulse = 0.012 * snare_pulse(t) + 0.035 * hit
        s = push * (1.0 + 0.10 * (1 - ease_out_expo(tb / 0.35))) + pulse

        def mfn(sub, x0, y0, prog_in=prog_in, out_prog=out_prog, cx=cx, cy=cy, hit=hit):
            hh, ww = sub.shape[:2]
            # half-res burn fields over the sub-rect
            hs, ws = max(2, hh // 2), max(2, ww // 2)
            rev, edge, _ = burn_mask((hs, ws), ((cx - x0) / 2, (cy - y0) / 2), prog_in, seed=7 + i)
            rev_f = np.asarray(Image.fromarray(rev, 'F').resize((ww, hh), Image.BILINEAR))
            edge_f = np.asarray(Image.fromarray(edge, 'F').resize((ww, hh), Image.BILINEAR))
            k = rev_f
            if out_prog > 0:
                rev2, edge2, _ = burn_mask((hs, ws), (ws * 0.1, hs * 0.9), out_prog, seed=19 + i)
                r2 = np.asarray(Image.fromarray(rev2, 'F').resize((ww, hh), Image.BILINEAR))
                e2 = np.asarray(Image.fromarray(edge2, 'F').resize((ww, hh), Image.BILINEAR))
                k = k * (1 - r2)
                edge_f = np.maximum(edge_f * (prog_in < 0.999), e2)
            elif prog_in >= 0.999:
                edge_f = edge_f * 0
            out = sub * k[..., None]
            glow = edge_f * sub[..., 3] * 1.0
            out[..., :3] += glow[..., None] * np.array([1.0, 0.55, 0.15], np.float32) * 1.6
            if hit > 0.08:
                k_ = int(round(12 * hit))
                out[..., 0] = np.roll(out[..., 0], k_, axis=1)
                out[..., 2] = np.roll(out[..., 2], -k_, axis=1)
            return out
        warp_into(frame, big, s=s, anchor=anchor, mask_fn=mfn, oy=-6 * tau / dur)
    return frame


def intro_bursts(i):
    meta = intro_meta()[i]
    cx = meta['big_x'] + meta['big_w'] / 2
    cy = meta['big_y'] + meta['big_h'] / 2
    t0 = V(3 * i) + BEAT
    return cached(f'ib{i}', lambda: [Burst(t0, cx, cy, n=55, speed=(400, 1300), seed=40 + i, life=(0.3, 0.8))])


def dust_burst(t, t0, cx, cy, seed):
    tau = t - t0
    if not (0 <= tau < 1.8):
        return None
    def grid():
        yy, xx = np.mgrid[0:HH, 0:HW].astype(np.float32)
        return xx, yy
    xx, yy = cached('hgrid', grid)
    dx, dy = xx - cx / 2, (yy - cy / 2) * 1.6
    r = np.sqrt(dx * dx + dy * dy)
    th = (np.arctan2(dy, dx) + np.pi) / (2 * np.pi)
    rng = np.random.default_rng(seed)
    ang_noise = cached(f'angn{seed}', lambda: gaussian_filter(rng.random(720).astype(np.float32), 2, mode='wrap'))
    an = ang_noise[(th * 719).astype(np.int32)]
    an = (an - an.min()) / (an.max() - an.min() + 1e-6)
    R = 60 + 520 * ease_out_expo(tau / 1.1)
    fb = noise(2)[50:50 + HH, 80:80 + HW]
    dens = smoothstep(R, R * 0.25, r) * (0.25 + 0.75 * an ** 1.5) * (0.4 + 0.6 * fb)
    fade = (1 - smoothstep(0.25, 1.8, tau)) * smoothstep(0.0, 0.06, tau)
    return up(dens * fade)


# ------------------------------------------------------------------ band cards
def band_card(t, i, with_name=True):
    key = ORDER[i]
    t0 = BAND_T[i]
    tau = t - t0
    dur = (BAND_T[i + 1] if i < 6 else OUTRO) - t0
    p = np.clip(tau / dur, -0.2, 1.2)
    direction = 1 if i % 2 == 0 else -1
    zoom = 1.0 + 0.035 * np.clip((tau + TW) / (dur + TW), 0, 1) + 0.006 * kick_pulse(t)
    f = bg_plate(t, zoom, scroll=direction * (60 * tau + 30), bgtext_strength=1.0, drift=(-direction * 12 * p, 0))
    # stage beams (subtle) behind the band
    bl = beams_layer(t + i * 3.1, 0.45)
    if bl is not None:
        f = f + bl * 0.8
    # band photo: settles from 1.07 with a slide, then slow push
    photo = pl_npy(f'band_{key}')
    e = ease_out_cubic((tau + TW) / 0.75)
    s = 1.07 - 0.07 * e + 0.022 * max(0.0, tau) / dur
    ox = direction * 50 * (1 - e)
    warp_into(f, photo, s=s, ox=ox, anchor=(W / 2, H * 0.62))
    # name slam on the downbeat
    if with_name and tau >= 0:
        name = pl_npy(f'name_{key}')
        meta = cached('names', lambda: json.load(open(os.path.join(ASSETS, 'names.json'))))[key]
        anchor = (meta['x'] + meta['w'] / 2, meta['y'] + meta['h'] / 2)
        def scale_at(tt):
            return 1.0 + 0.55 * (1 - ease_out_expo(tt / 0.20)) + 0.025 * max(0.0, tt) / dur + 0.012 * snare_pulse(t0 + tt)
        a = smoothstep(0, 0.04, tau)
        if tau < 0.2:
            # motion blur: average sub-frame samples of the fast scale-down
            acc = None
            samples = 5
            sub_res = []
            for k in range(samples):
                tt = max(0.0, tau - k * (1 / FPS) / samples * 1.5)
                res = warp_into(None, name, s=scale_at(tt), anchor=anchor, ret=True)
                if res is not None:
                    sub_res.append(res)
            # union rect
            x0 = min(r[1] for r in sub_res); y0 = min(r[2] for r in sub_res)
            x1 = max(r[1] + r[0].shape[1] for r in sub_res); y1 = max(r[2] + r[0].shape[0] for r in sub_res)
            accum = np.zeros((y1 - y0, x1 - x0, 4), np.float32)
            for sub, sx, sy in sub_res:
                accum[sy - y0:sy - y0 + sub.shape[0], sx - x0:sx - x0 + sub.shape[1]] += sub / samples
            accum *= a
            dst = f[y0:y1, x0:x1]
            f[y0:y1, x0:x1] = accum[..., :3] + dst * (1 - accum[..., 3:4])
        else:
            warp_into(f, name, s=scale_at(tau), anchor=anchor, alpha=a)
    return f


def band_bursts(i):
    key = ORDER[i]
    meta = cached('names', lambda: json.load(open(os.path.join(ASSETS, 'names.json'))))[key]
    cx, cy = meta['x'] + meta['w'] / 2, meta['y'] + meta['h'] * 0.8
    return cached(f'bb{i}', lambda: [Burst(BAND_T[i] + 0.02, cx, cy, n=80, speed=(500, 1700), seed=60 + i,
                                           spread=(-np.pi * 0.95, -np.pi * 0.05), life=(0.35, 1.0))])


# ------------------------------------------------------------------ outro / end card
END = {
    'taaga': ('end_taaga_man.png', dict(width=410, cx=960, cy=112)),
    'presents': ('end_presents.png', dict(width=200, cx=960, cy=180)),
    'logo': ('end_main_logo.png', dict(height=640, cx=960, cy=528)),
    'carpe': ('end_carpe_diem.png', dict(width=300, cx=500, cy=838)),
    'zone': ('end_in_the_zone.png', dict(width=212, cx=1420, cy=838)),
    'date': ('end_date_and_place.png', dict(width=880, cx=960, cy=958)),
}


def end_pl(k):
    fn, kw = END[k]
    return pl_png(fn, **kw)


def outro_bg(t):
    def base():
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.sqrt(((xx - W / 2) / (W * 0.55)) ** 2 + ((yy - H * 0.48) / (H * 0.6)) ** 2)
        inner = np.array([22, 32, 92], np.float32) / 255
        outer = np.array([2, 3, 12], np.float32) / 255
        k = smoothstep(0.0, 1.05, r)[..., None] ** 0.8
        return inner * (1 - k) + outer * k
    f = cached('outro_base', base).copy()
    tau = t - OUTRO
    f = f * (1.0 + 0.06 * kick_pulse(t))
    sm = smoke_layer(t, 0.9, tint=(0.3, 0.38, 0.75))
    if sm is not None:
        f = 1 - (1 - f) * (1 - sm)
    hm = halftone_mask()
    f = f + hm[..., None] * np.array([0.55, 0.06, 0.05], np.float32) * (0.22 + 0.1 * snare_pulse(t))
    bl = beams_layer(t, 0.7)
    if bl is not None:
        f = f + bl
    return f


def outro_card(t):
    f = outro_bg(t)
    tau = t - OUTRO
    # logo slam
    if tau >= -0.02:
        lg = end_pl('logo')
        bump = 0.035 * math.exp(-(t - FINAL) / 0.12) if t >= FINAL else 0.0
        s = 1.0 + 0.32 * (1 - ease_out_expo(tau / 0.28)) + 0.025 * min(1, tau / 6) + 0.01 * snare_pulse(t) + bump
        warp_into(f, lg, s=s, alpha=smoothstep(-0.02, 0.03, tau))
        # glow pulse + shine sweep across the logo
        glow_amt = 0.25 * snare_pulse(t) + 0.35 * math.exp(-max(0.0, tau) / 0.25)
        if glow_amt > 0.02:
            res = warp_into(None, lg, s=s, ret=True)
            if res is not None:
                sub, x0, y0 = res
                gl = fast_blur(sub[..., 3], 18) * glow_amt
                region = f[y0:y0 + sub.shape[0], x0:x0 + sub.shape[1]]
                f[y0:y0 + sub.shape[0], x0:x0 + sub.shape[1]] = region + gl[..., None] * np.array([1.0, 0.1, 0.08], np.float32)
        shine_t = t - V(25) - 2 * BEAT
        if 0 <= shine_t < 0.7:
            res = warp_into(None, lg, s=s, ret=True)
            if res is not None:
                sub, x0, y0 = res
                hh, ww = sub.shape[:2]
                yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32)
                pos = -0.3 * ww + (1.6 * ww) * (shine_t / 0.7)
                band = np.exp(-(((xx + yy * 0.5) - pos) / (ww * 0.05)) ** 2)
                region = f[y0:y0 + hh, x0:x0 + ww]
                f[y0:y0 + hh, x0:x0 + ww] = region + (band * sub[..., 3] * 0.55)[..., None]
    # TAAGA MAN PRESENTS
    tt = tau - 2 * BEAT
    if tt > 0:
        a = ease_out_cubic(tt / 0.35)
        warp_into(f, end_pl('taaga'), oy=-24 * (1 - a), alpha=a)
    tp = tau - 3 * BEAT
    if tp > 0:
        a = ease_out_cubic(tp / 0.3)
        warp_into(f, end_pl('presents'), s=1.0 + 0.15 * (1 - a), alpha=a)
    # sponsors slide in on bar 24
    ts = t - V(24)
    if ts > 0:
        a = ease_out_cubic(ts / 0.4)
        warp_into(f, end_pl('carpe'), ox=-120 * (1 - a), alpha=a)
        warp_into(f, end_pl('zone'), ox=120 * (1 - a), alpha=a)
    # date & place wipes open from the centre on bar 25
    td = t - V(25)
    if td > 0:
        dp = end_pl('date')
        a = ease_out_cubic(td / 0.45)
        half = dp.w / 2 * a
        def mfn(sub, x0, y0, half=half, dp=dp):
            xs = np.arange(sub.shape[1], dtype=np.float32) + x0
            m = smoothstep(half + 6, half - 6, np.abs(xs - (dp.cx)))
            return sub * m[None, :, None]
        warp_into(f, dp, mask_fn=mfn)
        # red underline sweep
        lw = int(dp.w * a)
        y = int(dp.cy + dp.h / 2 + 14)
        x0 = int(dp.cx - lw / 2)
        if lw > 2:
            f[y:y + 3, max(0, x0):min(W, x0 + lw)] = f[y:y + 3, max(0, x0):min(W, x0 + lw)] * 0.2 + np.array([0.9, 0.15, 0.12]) * 0.8
    return f


# ------------------------------------------------------------------ frame assembly
def scene_frame(t):
    """Return the un-post-processed frame (H,W,3) for time t, handling transitions."""
    if t < DROP:
        f = intro_bg(t)
        i = min(2, bar_of(t) // 3) if t >= V(0) else 0
        f = intro_card(f, t, i)
        if i < 2 and t > V(3 * i + 3) - 0.05:
            f = intro_card(f, t, i + 1)
        # riser into the drop: glitch build on the last few frames
        if t > DROP - 0.16:
            f = glitch(f, (t - (DROP - 0.16)) / 0.16, int(t * FPS))
        return f
    if t < OUTRO - TW:
        i = max(k for k in range(7) if BAND_T[k] <= t)
        nxt = i + 1 if i < 6 else None
        if nxt is not None and t >= BAND_T[nxt] - TW:
            return transition(t, i, nxt)
        if i == 0 and t < DROP + 0.12:
            return glitch(band_card(t, 0), 1 - (t - DROP) / 0.12, int(t * FPS) + 7)
        return band_card(t, i)
    if t < OUTRO:
        # last band -> outro: red brush slash
        old = band_card(t, 6)
        new = outro_card(t)
        paint, reveal = brush_masks(t, OUTRO, seed=91)
        pc = paint_color()
        f = old * (1 - paint[..., None]) + pc * paint[..., None]
        return f * (1 - reveal[..., None]) + new * reveal[..., None]
    return outro_card(t)


def paint_color():
    def f():
        n = noise(2)[:H, :W]
        base = np.array([0.80, 0.11, 0.09], np.float32)
        return (base[None, None, :] * (0.75 + 0.35 * n[..., None])).astype(np.float32)
    return cached('paintcol', f)


def transition(t, i, j):
    kind = TRANS[j]
    tend = BAND_T[j]
    old = band_card(t, i)
    new = band_card(t, j)
    p = np.clip((t - (tend - TW)) / TW, 0, 1)
    if kind == 'brush':
        paint, reveal = brush_masks(t, tend, seed=30 + j)
        pc = paint_color()
        f = old * (1 - paint[..., None]) + pc * paint[..., None]
        return f * (1 - reveal[..., None]) + new * reveal[..., None]
    if kind == 'burn':
        rev, edge, char = burn_mask((HH, HW), (HW * (0.15 if j % 2 else 0.85), HH * 0.5), ease_in_out(p), seed=j)
        rev, edge, char = up(rev), up(edge), up(char)
        glow = fast_blur(edge, 10) * 2.2 + edge
        f = old * (1 - 0.85 * char[..., None]) * (1 - rev[..., None]) + new * rev[..., None]
        return f + glow[..., None] * np.array([1.0, 0.42, 0.12], np.float32) * 0.9
    # glitch: old frame breaks up, hard cut on the beat
    return glitch(old, p ** 1.5, int(t * FPS))


def render_frame(fi):
    t = fi / FPS
    f = scene_frame(t)
    # particles & energy
    dens = 0.35 if t < V(6) else 0.6 if t < DROP else 0.8
    if t >= OUTRO:
        dens = 1.0
    em = cached('embers', lambda: Embers(150, 3)).render(t, dens)
    if em is not None:
        f = f + em[..., None] * np.array([1.0, 0.42, 0.12], np.float32) * 0.85
    bursts = []
    if t < DROP:
        for i in range(3):
            bursts += intro_bursts(i)
        for i in range(3):
            meta = intro_meta()[i]
            db = dust_burst(t, V(3 * i) + BEAT, meta['big_x'] + meta['big_w'] / 2, meta['big_y'] + meta['big_h'] / 2, 11 + i)
            if db is not None:
                f = 1 - (1 - f) * (1 - db[..., None] * np.array([0.55, 0.16, 0.10], np.float32) * 0.9)
    elif t < OUTRO + 0.1:
        for i in range(7):
            if -0.1 < t - BAND_T[i] < 1.2:
                bursts += band_bursts(i)
    if t >= OUTRO - 0.05:
        bursts += cached('ob', lambda: [Burst(OUTRO + 0.01, 960, 560, n=140, speed=(600, 2000), seed=91, life=(0.4, 1.2)),
                                        Burst(FINAL + 0.01, 960, 560, n=110, speed=(500, 1800), seed=92, life=(0.4, 1.1))])
    sp = sparks_layer(t, bursts)
    if sp is not None:
        f = f + sp[..., None] * np.array([1.0, 0.62, 0.3], np.float32)
    strikes = [(DROP, (300, -50), (820, 560), 5), (DROP + 0.02, (1650, -50), (1150, 600), 6),
               (OUTRO, (250, -40), (760, 470), 8), (OUTRO + 0.03, (1700, -40), (1180, 470), 9)]
    lt = lightning_layer(t, strikes)
    if lt is not None:
        f = f + lt[..., None] * np.array([0.75, 0.8, 1.0], np.float32)
    for te, cx, cy in ((DROP, 960, 540), (OUTRO, 960, 540), (FINAL, 960, 540)):
        rg = shock_ring(t, te, cx, cy)
        if rg is not None:
            f = f + rg[..., None] * np.array([1.0, 0.35, 0.3], np.float32) * 0.8
    # grunge overlays from the PSD over everything
    f = top_overlays(np.clip(f, 0, 1), t, fi, strength=1.0 if t >= DROP else 0.8)
    fl = flash_at(t)
    if fl.max() > 0.003:
        f = f + fl[None, None, :]
    f = f * vignette()
    f = f + grain(fi) * 0.030
    dx, dy = shake_offset(t)
    if dx or dy:
        p_ = 24
        fp = np.pad(f, ((p_, p_), (p_, p_), (0, 0)), mode='edge')
        f = fp[p_ + dy:p_ + dy + H, p_ + dx:p_ + dx + W]
    # fade in / out
    if t < 0.25:
        f = f * smoothstep(0, 0.25, t)
    tail = DUR - t
    if tail < 1.0:
        f = f * smoothstep(0.0, 1.0, tail)
    return np.clip(f, 0, 1)


def to_u8(f):
    return (f * 255 + 0.5).astype(np.uint8)


def main():
    mode = sys.argv[1]
    if mode == 'preview':
        os.makedirs(os.path.join(WORK, 'preview'), exist_ok=True)
        for s in sys.argv[2].split(','):
            fi = int(round(float(s[:-1]) * FPS)) if s.endswith('s') else int(s)
            t0 = time.time()
            im = Image.fromarray(to_u8(render_frame(fi)))
            im.save(os.path.join(WORK, 'preview', f'f{fi:05d}.png'))
            print('frame', fi, f't={fi / FPS:.2f}s', f'{time.time() - t0:.2f}s', flush=True)
    elif mode == 'chunk':
        a, b, out = int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
        cmd = [FF, '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS),
               '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '13', '-pix_fmt', 'yuv420p',
               '-x264-params', 'keyint=60:min-keyint=60', out]
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        t0 = time.time()
        for fi in range(a, b):
            p.stdin.write(to_u8(render_frame(fi)).tobytes())
            if (fi - a) % 30 == 0:
                print(f'[{a}-{b}] frame {fi} ({(time.time() - t0) / max(1, fi - a + 1):.2f}s/f)', flush=True)
        p.stdin.close()
        p.wait()
        print('chunk done', a, b, round(time.time() - t0, 1), 's', flush=True)
    elif mode == 'all':
        final = sys.argv[2]
        workers = int(sys.argv[3]) if len(sys.argv) > 3 else 8
        cdir = os.path.join(WORK, 'chunks')
        os.makedirs(cdir, exist_ok=True)
        bounds = np.linspace(0, NF, workers + 1).astype(int)
        procs = []
        t0 = time.time()
        for k in range(workers):
            out = os.path.join(cdir, f'c{k:02d}.mp4')
            log = open(os.path.join(cdir, f'c{k:02d}.log'), 'w')
            procs.append(subprocess.Popen([sys.executable, '-I', '-X', 'utf8', __file__, 'chunk', str(bounds[k]), str(bounds[k + 1]), out],
                                          stdout=log, stderr=subprocess.STDOUT))
        for pr in procs:
            pr.wait()
        bad = [k for k, pr in enumerate(procs) if pr.returncode != 0]
        if bad:
            print('chunks failed', bad); sys.exit(1)
        lst = os.path.join(cdir, 'list.txt')
        with open(lst, 'w') as fh:
            for k in range(workers):
                fh.write(f"file '{os.path.join(cdir, f'c{k:02d}.mp4')}'\n")
        video = os.path.join(cdir, 'video.mp4')
        subprocess.run([FF, '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', video], check=True)
        subprocess.run([FF, '-y', '-loglevel', 'error', '-i', video, '-i', os.path.join(WORK, 'soundtrack.wav'),
                        '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart',
                        '-shortest', final], check=True)
        print('done', final, round(time.time() - t0, 1), 's')


if __name__ == '__main__':
    main()

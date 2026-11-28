"""Pre-build every static asset used by the renderer (from the PSDs, logos and fonts)."""
import os, io, sys, json, warnings
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter, distance_transform_edt
warnings.filterwarnings('ignore')
from psd_tools import PSDImage
sys.path.insert(0, os.path.dirname(__file__))
from common import *

os.makedirs(ASSETS, exist_ok=True)
STEP = sys.argv[1] if len(sys.argv) > 1 else 'all'

BANDS = [
    # key, psd layer, clipped overlay layer, display name spec
    ('akrahul', 'DSC01243-Photoroom', None),
    ('ark', 'ARK', None),
    ('warfaze', 'Corrected white six-tuner guitar headstock', 'Layer 3'),
    ('shunno', 'IBRH3092-Photoroom', 'Layer 9'),
    ('onihasan', 'Guitarist with white electric guitar copy', None),
    ('aurthohin', 'WhatsApp Image 2026-10-13 at 10.57.21 AM-Photoroom', 'Layer 8'),
    ('james', 'artist-photo', None),
]

_psd = None


def psd():
    global _psd
    if _psd is None:
        _psd = PSDImage.open(PSD_PATH)
    return _psd


def find(name):
    for l in psd().descendants():
        if l.name == name:
            return l
    raise KeyError(name)


def to_canvas(img, bbox):
    """Place a layer image (PIL RGBA) on a full 1920x1080 canvas (cropping overflow)."""
    can = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    can.paste(img.convert('RGBA'), (bbox[0], bbox[1]))
    return can


# ------------------------------------------------------------------ background plate + overlays
def build_background():
    p = psd()
    hide = {'LINEUP', 'TEXT', 'BG TEXT', 'Gradient Map 1', 'Layer 7', 'Layer 6', 'Color Fill 7',
            'Layer 6 copy', 'Layer 5', 'Layer 1'}
    for l in p:
        if l.name in hide:
            l.visible = False
    plate = p.composite(force=True).convert('RGB')
    plate.save(os.path.join(ASSETS, 'bg_plate.png'))
    # BG TEXT alpha (white text, 4 stacked copies in OVERLAY mode, group opacity 48%)
    t = find('ROCKNRHYTH')
    a = np.asarray(t.topil().convert('RGBA'))[..., 3]
    Image.fromarray(a).save(os.path.join(ASSETS, 'bgtext_alpha.png'))
    json.dump({'x': t.bbox[0], 'y': t.bbox[1]}, open(os.path.join(ASSETS, 'bgtext.json'), 'w'))
    # top overlays positioned on canvas
    for name, fn in (('Color Fill 7', 'ov_colorfill7.png'), ('Layer 6 copy', 'ov_layer6copy.png'), ('Layer 5', 'ov_layer5.png')):
        l = find(name)
        can = to_canvas(l.topil(), l.bbox)
        rgb = Image.new('RGB', (W, H), (0, 0, 0))
        rgb.paste(can, (0, 0), can)
        rgb.save(os.path.join(ASSETS, fn))
    # text-clipped textures (kept at native size + bbox)
    tex = {}
    for name, fn in (('Layer 7', 'tex_layer7.png'), ('Layer 6', 'tex_layer6.png')):
        l = find(name)
        l.topil().convert('RGBA').save(os.path.join(ASSETS, fn))
        tex[fn] = list(l.bbox)
    json.dump(tex, open(os.path.join(ASSETS, 'tex.json'), 'w'))
    print('background + overlays done')


# ------------------------------------------------------------------ band photos
def grad_map(lum):
    """PSD Gradient Map 1: black -> navy(34.9%) -> red(42.8%) -> white (midpoint 91%)."""
    stops = [(0.0, np.array([0, 0, 0], np.float32)),
             (1431 / 4096, np.array([6254, 9756, 27498], np.float32) / 65535),
             (1755 / 4096, np.array([64505, 2278, 2284], np.float32) / 65535),
             (1.0, np.array([1, 1, 1], np.float32))]
    mids = [0.5, 0.5, 0.91]
    out = np.zeros(lum.shape + (3,), np.float32)
    for i in range(3):
        p0, c0 = stops[i]
        p1, c1 = stops[i + 1]
        m = (lum >= p0) & (lum <= p1)
        t = (lum[m] - p0) / (p1 - p0)
        k = np.log(0.5) / np.log(mids[i])
        t = t ** k
        out[m] = c0 * (1 - t[:, None]) + c1 * t[:, None]
    return out


def line_screen(gray, period=5.6, dark=(28, 27, 26), light=(250, 244, 233)):
    """Emulate Photoshop Halftone Pattern (Line): horizontal lines whose thickness follows darkness."""
    h, w = gray.shape
    y = np.arange(h, dtype=np.float32)[:, None]
    d = np.abs(((y / period) % 1.0) - 0.5) * 2          # 0 at line centre .. 1 between lines
    darkness = np.clip(1 - gray, 0, 1) ** 0.9
    aa = 1.6 / period
    v = smoothstep(darkness - aa, darkness + aa, np.broadcast_to(d, gray.shape))
    dark = np.array(dark, np.float32) / 255
    light = np.array(light, np.float32) / 255
    return dark * (1 - v[..., None]) + light * v[..., None]


def measure_line_style():
    # measured from the filtered PSD layers: near-black lines on warm cream, ~6-11 px pitch on canvas
    return (4, 4, 7), (252, 248, 242), 7.0


def build_band(key, layer_name, clip_name, line_style):
    l = find(layer_name)
    img = l.topil().convert('RGBA')
    bbox = l.bbox
    a = np.asarray(img).astype(np.float32) / 255
    rgb, alpha = a[..., :3].copy(), a[..., 3].copy()
    if key == 'ark':
        # the only colour photo in the PSD: give it the same line-screen treatment as the others
        lum = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
        lum = np.clip((lum - 0.02) / 0.72, 0, 1) ** 0.62
        dark, light, period = line_style
        rgb = line_screen(lum, period=6.0, dark=dark, light=light)
    if clip_name:
        c = find(clip_name)
        cimg = np.asarray(c.topil().convert('RGBA')).astype(np.float32) / 255
        top = np.zeros_like(a)
        # place clipped layer in this layer's local coords
        ox, oy = c.bbox[0] - bbox[0], c.bbox[1] - bbox[1]
        h, w = a.shape[:2]
        ys0, xs0 = max(0, oy), max(0, ox)
        ys1, xs1 = min(h, oy + cimg.shape[0]), min(w, ox + cimg.shape[1])
        top[ys0:ys1, xs0:xs1] = cimg[ys0 - oy:ys1 - oy, xs0 - ox:xs1 - ox]
        ov = overlay(rgb, top[..., :3])
        k = top[..., 3:4] * (c.opacity / 255)
        rgb = rgb * (1 - k) + ov * k
    # effects: red offset rim (drop shadow, size 0) + red outer glow, group drop shadow
    fx = {e.__class__.__name__: e for e in l.effects} if l.has_effects() else {}
    ds = fx.get('DropShadow')
    ang = np.deg2rad(float(ds.value.get(b'lagl', 0)) if ds is not None else 0)
    dist = float(ds.value.get(b'Dstn', 3)) if ds is not None else 3
    rim_dx, rim_dy = int(round(-dist * np.cos(ang))), int(round(dist * np.sin(ang)))
    og = fx.get('OuterGlow')
    g_size = float(og.value.get(b'blur', 18)) if og is not None else 18
    g_op = float(og.value.get(b'Opct', 21)) / 100 if og is not None else 0.21
    M = 140
    A = pad(alpha, M)
    RGB = pad(rgb, M)
    rim = shift(A, rim_dx, rim_dy) * 0.97
    glow = np.clip(gaussian_filter(A, g_size / 2) * 2.2, 0, 1) * g_op
    union = np.maximum(A, rim)
    sh = gaussian_filter(shift(union, -31, 27), 84 / 2.6) * 0.72
    # group content = glow + rim + photo; Gradient Map 1 @ 67% is clipped to the LINEUP group so it
    # recolours all of it (this is what tames the red rim into the navy/red duotone)
    grp = np.zeros(A.shape + (4,), np.float32)
    grp = over(grp, np.concatenate([HOT * glow[..., None], glow[..., None]], -1))
    grp = over(grp, np.concatenate([HOT * rim[..., None], rim[..., None]], -1))
    grp = over(grp, np.concatenate([RGB * A[..., None], A[..., None]], -1))
    ga = grp[..., 3:4]
    col = np.where(ga > 1e-4, grp[..., :3] / np.maximum(ga, 1e-4), 0)
    lum = col @ np.array([0.299, 0.587, 0.114], np.float32)
    col = col * (1 - 0.67) + grad_map(np.clip(lum, 0, 1)) * 0.67
    grp = np.concatenate([col * ga, ga], -1)
    out = np.zeros(A.shape + (4,), np.float32)
    out[..., 3] = sh
    out = over(out, grp)
    lay = Layer(out, bbox[0] - M, bbox[1] - M)
    lay.save(os.path.join(ASSETS, f'band_{key}.npy'))
    print('band', key, 'layer', out.shape, 'at', lay.x, lay.y, 'rim', rim_dx, rim_dy, 'glow', g_size, g_op)


def build_bands():
    style = measure_line_style()
    print('line style dark', np.round(style[0]), 'light', np.round(style[1]), 'period', style[2])
    for key, lname, clip in BANDS:
        build_band(key, lname, clip, style)


# ------------------------------------------------------------------ styled text (PSD name style)
def _tex():
    t = json.load(open(os.path.join(ASSETS, 'tex.json')))
    l7 = np.asarray(Image.open(os.path.join(ASSETS, 'tex_layer7.png'))).astype(np.float32) / 255
    l6 = np.asarray(Image.open(os.path.join(ASSETS, 'tex_layer6.png')).convert('RGB')).astype(np.float32) / 255
    return l7, t['tex_layer7.png'], l6, t['tex_layer6.png']


ONI_TEXT_BBOX = (234, 138, 1217, 998)


def map_texture(tex, tex_bbox, tw, th, seed=0):
    """Resample the region of a PSD texture that covered the original name text onto a (th, tw) box."""
    x0, y0, x1, y1 = ONI_TEXT_BBOX
    # region of texture covering the original text bbox (in texture-local coords)
    lx0, ly0 = x0 - tex_bbox[0], y0 - tex_bbox[1]
    lx1, ly1 = x1 - tex_bbox[0], y1 - tex_bbox[1]
    th_, tw_ = tex.shape[:2]
    lx0, ly0 = max(0, lx0), max(0, ly0)
    lx1, ly1 = min(tw_, lx1), min(th_, ly1)
    reg = tex[ly0:ly1, lx0:lx1]
    rng = np.random.default_rng(seed)
    if rng.random() < 0.5:
        reg = reg[:, ::-1]
    mode = 'RGBA' if reg.shape[-1] == 4 else 'RGB'
    im = Image.fromarray((np.clip(reg, 0, 1) * 255).astype(np.uint8), mode)
    # keep texture scale: tile/crop rather than stretch when the box is much wider
    scale = th / im.height
    im = im.resize((max(1, int(im.width * scale)), th), Image.BICUBIC)
    if im.width < tw:
        reps = int(np.ceil(tw / im.width))
        can = Image.new(mode, (im.width * reps, th))
        for r in range(reps):
            can.paste(im if r % 2 == 0 else im.transpose(Image.FLIP_LEFT_RIGHT), (r * im.width, 0))
        im = can
    off = int(rng.integers(0, max(1, im.width - tw)))
    im = im.crop((off, 0, off + tw, th))
    return np.asarray(im).astype(np.float32) / 255


def style_text(mask, fill=RED, stroke_px=6, shadow=(-18, -6, 11, 0.68), textured=True, seed=0, margin=70):
    """PSD name style: red fill, 6px dark outer stroke, black drop shadow, grunge textures."""
    m = pad(mask, margin)
    dist = distance_transform_edt(m < 0.5)
    stroke = np.clip(stroke_px + 0.5 - dist, 0, 1) if stroke_px > 0 else np.zeros_like(m)
    shape = np.maximum(m, stroke)
    col = STROKE[None, None, :] * (1 - m[..., None]) + np.asarray(fill, np.float32)[None, None, :] * m[..., None]
    if textured:
        l7, b7, l6, b6 = _tex()
        th, tw = m.shape
        t7 = map_texture(l7, b7, tw, th, seed)
        t6 = map_texture(l6, b6, tw, th, seed + 1)
        k7 = t7[..., 3:4] * (166 / 255)
        col = col * (1 - k7) + overlay(col, t7[..., :3]) * k7
        col = color_dodge(col, t6)
    dx, dy, sig, op = shadow
    sh = gaussian_filter(shift(shape, dx, dy), sig) * op
    out = np.zeros(m.shape + (4,), np.float32)
    out[..., 3] = sh
    out = over(out, np.concatenate([col * shape[..., None], shape[..., None]], -1))
    return out


XSCALE = 0.83   # HATTEN is ~20% wider than NBA Lakers at the same cap height


def name_layer(lines, x, y, cap, seed=0, align='left', gap=0.075, fill=RED, tracking=-2, xscale=XSCALE):
    """Render one or more lines in the PSD name style. Returns (Layer, (w, h))."""
    masks = []
    f = ImageFont.truetype(FONT_NAME, 400)
    bb = f.getbbox('H')
    size = int(400 * cap / (bb[3] - bb[1]))
    for ln in lines:
        mk, _ = text_mask(ln, FONT_NAME, size, tracking=tracking)
        if xscale != 1:
            mk = np.asarray(Image.fromarray(mk, 'F').resize((max(1, int(mk.shape[1] * xscale)), mk.shape[0]), Image.LANCZOS))
        masks.append(mk)
    width = max(mk.shape[1] for mk in masks)
    line_h = [mk.shape[0] for mk in masks]
    total_h = int(sum(line_h) + gap * cap * (len(lines) - 1))
    can = np.zeros((total_h, width), np.float32)
    yy = 0
    for mk in masks:
        xx = 0 if align == 'left' else (width - mk.shape[1]) // 2 if align == 'center' else width - mk.shape[1]
        can[yy:yy + mk.shape[0], xx:xx + mk.shape[1]] = np.maximum(can[yy:yy + mk.shape[0], xx:xx + mk.shape[1]], mk)
        yy += mk.shape[0] + int(gap * cap)
    out = style_text(can, fill=fill, seed=seed)
    margin = 70
    return Layer(out, x - margin, y - margin), (width, total_h)


# per-band name layouts (x, y = top-left of the text block, cap = cap height in px)
NAME_LAYOUTS = {
    'akrahul':   dict(lines=['A.K. RAHUL'], cap=250, anchor=('left', 70, 'bottom', 1010)),
    'ark':       dict(lines=['ARK'], cap=330, anchor=('left', 80, 'bottom', 1010)),
    'warfaze':   dict(lines=['WARFAZE'], cap=228, anchor=('center', 960, 'bottom', 1028)),
    'shunno':    dict(lines=['SHUNNO'], cap=300, anchor=('right', 1860, 'bottom', 1012)),
    'onihasan':  dict(lines=['ONI', 'HASAN'], cap=413, anchor=('left', 234, 'top', 138)),
    'aurthohin': dict(lines=['AURTHOHIN'], cap=270, anchor=('center', 960, 'bottom', 1012)),
    'james':     dict(lines=['JAMES'], cap=430, anchor=('right', 1850, 'bottom', 990)),
}


def build_names():
    meta = {}
    for i, (key, spec) in enumerate(NAME_LAYOUTS.items()):
        # measure first
        lay, (w, h) = name_layer(spec['lines'], 0, 0, spec['cap'], seed=i * 3)
        ha, hx, va, vy = spec['anchor']
        x = hx if ha == 'left' else hx - w // 2 if ha == 'center' else hx - w
        y = vy if va == 'top' else vy - h
        lay.x += x
        lay.y += y
        lay.save(os.path.join(ASSETS, f'name_{key}.npy'))
        meta[key] = {'x': x, 'y': y, 'w': w, 'h': h}
        print('name', key, (x, y, w, h))
    # ARK ft. HASAN on one baseline (as in the PSD's hidden ARK / ft. / HASAN layers)
    cap = 250
    a_l, (aw, ah) = name_layer(['ARK'], 0, 0, cap, seed=21)
    h_l, (hw, hh) = name_layer(['HASAN'], 0, 0, cap, seed=22)
    ft_mask, _ = text_mask('ft.', 'C:/Windows/Fonts/AbrilFatface-Regular.ttf', 118)
    ft = style_text(ft_mask, fill=np.array([0.97, 0.95, 0.92], np.float32), stroke_px=5, shadow=(-14, -4, 9, 0.68), textured=False)
    x0, bottom = 80, 1012
    gap = 26
    a_l.x += x0; a_l.y += bottom - ah
    ft_x = x0 + aw + gap
    ft_l = Layer(ft, ft_x - 70, bottom - ft_mask.shape[0] - 70)
    h_l.x += ft_x + ft_mask.shape[1] + gap; h_l.y += bottom - hh
    parts = (a_l, ft_l, h_l)
    X0 = min(L.x for L in parts); Y0 = min(L.y for L in parts)
    X1 = max(L.x + L.w for L in parts); Y1 = max(L.y + L.h for L in parts)
    can = np.zeros((Y1 - Y0, X1 - X0, 4), np.float32)
    for L in parts:
        sub = can[L.y - Y0:L.y - Y0 + L.h, L.x - X0:L.x - X0 + L.w]
        can[L.y - Y0:L.y - Y0 + L.h, L.x - X0:L.x - X0 + L.w] = over(sub, L.a)
    Layer(can, X0, Y0).save(os.path.join(ASSETS, 'name_ark.npy'))
    meta['ark'] = {'x': x0, 'y': bottom - ah, 'w': (h_l.x + 70 + hw) - x0, 'h': ah}
    print('name ark (one line)', meta['ark'])
    json.dump(meta, open(os.path.join(ASSETS, 'names.json'), 'w'), indent=1)


# ------------------------------------------------------------------ intro texts
INTRO = [
    ('AGENCY COMMUNICATIONS', 'BRINGS YOU', 200),
    ('BIGGEST OPEN AIR CONCERT', 'IN BANGLADESH', 200),
    ('WITNESS PERFORMANCE OF', '7 BANDS', 270),
]


def build_intro():
    meta = []
    for i, (small, big, cap) in enumerate(INTRO):
        sm, rights = text_mask(small, FONT_SMALL, 46, tracking=7)
        # white small text with soft dark shadow
        sm_l = np.zeros(pad(sm, 40).shape + (4,), np.float32)
        smp = pad(sm, 40)
        sh = gaussian_filter(shift(smp, 0, 4), 6) * 0.8
        sm_l[..., 3] = sh
        sm_l = over(sm_l, np.concatenate([np.ones(3, np.float32) * smp[..., None] * 0.97, smp[..., None]], -1))
        bl, (bw, bh) = name_layer([big], 0, 0, cap, seed=50 + i, align='center')
        total_h = sm.shape[0] + 34 + bh
        top = (H - total_h) // 2 - 10
        sx = (W - sm.shape[1]) // 2
        Layer(sm_l, sx - 40, top - 40).save(os.path.join(ASSETS, f'intro{i}_small.npy'))
        bl.x += (W - bw) // 2
        bl.y += top + sm.shape[0] + 34
        bl.save(os.path.join(ASSETS, f'intro{i}_big.npy'))
        meta.append({'small_x': sx, 'small_y': top, 'small_w': sm.shape[1], 'small_h': sm.shape[0],
                     'rights': rights, 'big_x': (W - bw) // 2, 'big_y': top + sm.shape[0] + 34, 'big_w': bw, 'big_h': bh})
        print('intro', i, meta[-1]['big_x'], meta[-1]['big_y'], bw, bh)
    json.dump(meta, open(os.path.join(ASSETS, 'intro.json'), 'w'), indent=1)


# ------------------------------------------------------------------ outro / end card
def build_outro():
    mn = PSDImage.open(PROJ + 'Final Mnemonic.psd')
    parts = {}
    for l in mn.descendants():
        if l.kind == 'smartobject' and l.name in ('main logo', 'presents', 'in the zone', 'date and place', 'carpe diem'):
            so = l.smart_object
            sub = PSDImage.open(io.BytesIO(so.data))
            parts[l.name] = sub.composite(force=True).convert('RGBA')
        if l.name == 'taaga man':
            parts['taaga man'] = l.topil().convert('RGBA')
    for k, im in parts.items():
        im = im.crop(im.getbbox())
        im.save(os.path.join(ASSETS, 'end_' + k.replace(' ', '_') + '.png'))
        print('end part', k, im.size)


def build_misc():
    # fractal noise fields for smoke / burn / dust bursts
    for i, (sc, oc) in enumerate(((420, 6), (160, 6), (60, 5))):
        n = fractal_noise(1200, 2100, sc, oc, seed=100 + i)
        np.save(os.path.join(ASSETS, f'noise{i}.npy'), n.astype(np.float16))
    # film grain bank
    rng = np.random.default_rng(5)
    g = rng.standard_normal((6, H // 2, W // 2)).astype(np.float16)
    np.save(os.path.join(ASSETS, 'grain.npy'), g)
    print('misc done')


if __name__ == '__main__':
    if STEP in ('all', 'bg'):
        build_background()
    if STEP in ('all', 'bands'):
        build_bands()
    if STEP in ('all', 'names'):
        build_names()
    if STEP in ('all', 'intro'):
        build_intro()
    if STEP in ('all', 'outro'):
        build_outro()
    if STEP in ('all', 'misc'):
        build_misc()

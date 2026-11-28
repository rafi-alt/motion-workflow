"""The spool's own loose twine, straightened out into a strip that can be wrapped along the string.

The user (25 Nov): "make it look like an actual rope. It looks like just you drew it it doesn't have any
rope textures." So the string is not drawn any more: it is THE TWINE OF THEIR OWN SPOOL PICTURE
(assets/raw/spool_real.jpg), which is a photograph, laid along the path. That also makes the string on
every slide the same rope as the one that leaves the spool on slide 05.

The loose twine runs from the loop to the picture's right edge in one S-curve. Its middle is found column
by column from the cut-out's coverage (build/kites/spool.png), smoothed, and the picture is read along and
across it: a straight strip, twice the picture's resolution, 1.5 twine diameters high with the twine in the
middle. The photograph's own light is taken out (its slow change along the twine and its lean from one side
to the other), because the string turns every way on the slides and the sun is put on per slide; what stays
is the twine itself: its twist, its uneven edge, its fibres. The ends are cross-faded so the strip repeats.

Writes build/kites/rope_strip.png (RGBA: brightness with the twine's bright level at white, and coverage)
and rope_strip.json: the twine's diameter in the strip (px) and its colour at that bright level.
Run:  python build/cut_spool.py ; python build/rope_strip.py
"""
import json, os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KITES = os.path.join(ROOT, "build", "kites")
LUMA = np.array([0.299, 0.587, 0.114], np.float32)
FROM_X, TO_X = 772, 1376                                 # the S-curve: clear of the loop on the left, to the right edge
OVER = 2                                                 # the strip is read at twice the picture's resolution


def read(img, x, y):
    """The picture at fractional places (bilinear)."""
    h, w = img.shape[:2]
    x, y = np.clip(x, 0, w - 1.001), np.clip(y, 0, h - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    if img.ndim == 3:
        fx, fy = fx[..., None], fy[..., None]
    return (img[y0, x0] * (1 - fx) + img[y0, x0 + 1] * fx) * (1 - fy) + (img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x0 + 1] * fx) * fy


def box(v, n):
    """A running mean along the strip (n samples wide, the ends held)."""
    n = max(1, int(n)) | 1
    pad = np.pad(v, n // 2, mode="edge")
    return np.convolve(pad, np.ones(n) / n, "valid")


def strip():
    cut = np.asarray(Image.open(os.path.join(KITES, "spool.png")), np.float32) / 255
    rgb, cover = cut[..., :3], cut[..., 3]
    h, w = cover.shape
    rows = np.arange(h, dtype=np.float32)
    xs = np.arange(FROM_X, TO_X + 1)
    mid = []
    for x in xs:
        col = cover[:, x].copy()
        col[:400 if x < 958 else 380] = 0                # the handle is above the twine on the left part
        mid.append(float((col * rows).sum() / max(col.sum(), 1e-3)))
    mid = box(np.array(mid), 9)
    # the same curve, walked in even steps of half a pixel
    d = np.concatenate([[0], np.cumsum(np.hypot(np.diff(xs), np.diff(mid)))])
    s = np.arange(0, d[-1], 1.0 / OVER)
    px, py = np.interp(s, d, xs + 0.5), np.interp(s, d, mid + 0.5)
    tx, ty = box(np.gradient(px), 13), box(np.gradient(py), 13)
    ln = np.hypot(tx, ty)
    nx, ny = -ty / ln, tx / ln
    # how thick the twine is, square to itself
    probe = np.arange(-14, 14.01, 0.25)
    across = read(cover, px[:, None] + nx[:, None] * probe - 0.5, py[:, None] + ny[:, None] * probe - 0.5)
    thick = float(np.median(across.sum(1) * 0.25))
    centre = (across * probe).sum(1) / np.maximum(across.sum(1), 1e-3)                  # trim the middle to where the twine really is
    centre = box(centre, 9)
    px, py = px + nx * centre, py + ny * centre
    half = 0.75 * thick
    v = np.arange(-half, half + 1e-6, 1.0 / OVER)
    gx, gy = px[None, :] + nx[None, :] * v[:, None] - 0.5, py[None, :] + ny[None, :] * v[:, None] - 0.5
    col = read(rgb, gx, gy)
    al = read(cover, gx, gy)
    lum = col @ LUMA
    core = (np.abs(v)[:, None] < 0.36 * thick) & (al > 0.9)
    # the photograph's own light out: its lean from one side of the twine to the other, and its slow drift along it
    n_long = int(6 * thick * OVER)
    lean, level = np.zeros(len(s)), np.zeros(len(s))
    for j in range(len(s)):
        m = core[:, j]
        if m.sum() > 4:
            k = np.polyfit(v[m], lum[m, j], 1)
            lean[j], level[j] = k[0], k[1]
    level = np.where(level > 0, level, np.median(level[level > 0]))
    lum = lum / (1 + box(lean / level, n_long)[None, :] * v[:, None])
    lum = lum / box(level, n_long)[None, :] * float(np.median(level))
    white = float(np.percentile(lum[core], 96))
    tone = col[core][(lum[core] > np.percentile(lum[core], 80))].mean(0)                # the twine's colour where it is brightest
    lum = np.clip(lum / white, 0, 1)
    lum = np.where(al > 0.5, lum, np.clip(lum, float(np.percentile(lum[core], 30)), 1))  # the rim keeps the twine's tone, not the old background's
    # repeatable: the first two diameters fade in from what comes after the end
    n = int(2 * thick * OVER)
    length = lum.shape[1] - n
    t = (np.arange(n) / n)[None, :]
    lum = np.concatenate([lum[:, :n] * t + lum[:, length:length + n] * (1 - t), lum[:, n:length]], 1)
    al = np.concatenate([al[:, :n] * t + al[:, length:length + n] * (1 - t), al[:, n:length]], 1)
    out = np.dstack([lum, lum, lum, al])
    Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(os.path.join(KITES, "rope_strip.png"))
    info = {"diameter": thick * OVER, "colour": [round(float(c), 4) for c in tone], "length_in_diameters": length / (thick * OVER)}
    json.dump(info, open(os.path.join(KITES, "rope_strip.json"), "w"), indent=1)
    print("rope strip %d x %d: the twine is %.1f px thick in the picture (%.1f in the strip), %.0f diameters long; colour %s"
          % (out.shape[1], out.shape[0], thick, thick * OVER, info["length_in_diameters"], info["colour"]))
    return out


if __name__ == "__main__":
    out = strip()
    # a look: the first 700 px of the strip on plum, 4x
    plum = np.array((53, 30, 40), np.float32) / 255
    part = out[:, :700]
    on = part[..., :3] * part[..., 3:4] + plum * (1 - part[..., 3:4])
    Image.fromarray((on * 255).astype(np.uint8), "RGB").resize((part.shape[1] * 3, part.shape[0] * 3), Image.LANCZOS).save("<scratch>")

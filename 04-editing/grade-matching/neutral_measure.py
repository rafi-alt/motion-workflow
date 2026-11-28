"""Vectorscope and parade readings per exported frame, the way the tutorial reads them by hand.

    python -I -X utf8 neutral_measure.py <frames_subfolder> [--sheet]

For every frame in resolve/frames/<sub>/ (one per used range):
  skin    - pixels inside the marked boxes (skin_boxes.json) that look like skin; their mean Cb/Cr gives the
            skin hue angle on the vectorscope. The skin-tone line (I-line) sits at 123 degrees.
  whites  - bright, nearly colourless pixels (luma 0.55-0.95, chroma under 0.05); their mean Cb/Cr is the
            cast a white or grey card would show on the parade.
  blacks  - dark, nearly colourless pixels (luma 0.04-0.18).
  luma    - p1 / p50 / p99 of Y on a 0-1 scale (the waveform's 0-100).
Writes measure_<sub>.json and, with --sheet, review/skin_check_<sub>.png (each skin box enlarged, with the
pixels used tinted green) so a wrong box shows up at a glance.
"""
import json
import math
import os
import re
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

G = os.path.dirname(os.path.abspath(__file__))
FR = os.path.join(G, "resolve", "frames")
SUB = sys.argv[1]
SHEET = "--sheet" in sys.argv
KR, KB = 0.2126, 0.0722
I_LINE = 123.0


def ycc(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    y = KR * r + (1 - KR - KB) * g + KB * b
    cb = (b - y) / (2 * (1 - KB))
    cr = (r - y) / (2 * (1 - KR))
    return y, cb, cr


def load_map():
    rows = []
    for line in open(os.path.join(FR, "before", "_map.txt"), encoding="utf-8"):
        if line.startswith("MAP|"):
            _, fid, name, note = line.rstrip("\n").split("|", 3)
            t = float(re.search(r"at ([\d.]+) s", note).group(1))
            rows.append((t, fid, name))
    rows.sort()
    return rows


def skin_pixels(a, boxes):
    h, w, _ = a.shape
    y, cb, cr = ycc(a)
    ang = np.degrees(np.arctan2(cr, cb)) % 360
    ch = np.hypot(cb, cr)
    sel = np.zeros((h, w), bool)
    for x0, y0, x1, y1 in boxes:
        m = np.zeros((h, w), bool)
        m[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)] = True
        sel |= m
    # skin: mid luma, some chroma, hue anywhere between magenta-red and yellow-green (casts move it a lot)
    keep = sel & (y > 0.12) & (y < 0.92) & (ch > 0.018) & (ch < 0.22) & (ang > 85) & (ang < 175)
    return keep, sel


def stats(a, boxes):
    y, cb, cr = ycc(a)
    ch = np.hypot(cb, cr)
    out = {"p1": float(np.percentile(y, 1)), "p50": float(np.median(y)), "p99": float(np.percentile(y, 99)),
           # share of the frame that is clipped white (a practical light is small; a blown wall is not)
           "clip": float(((a.max(-1) >= 0.99) & (y > 0.85)).mean())}
    if boxes:
        keep, _ = skin_pixels(a, boxes)
        n = int(keep.sum())
        if n >= 40:
            mcb, mcr = float(cb[keep].mean()), float(cr[keep].mean())
            out["skin"] = {"n": n, "y": float(np.median(y[keep])), "cb": mcb, "cr": mcr,
                           "hue": math.degrees(math.atan2(mcr, mcb)) % 360, "chroma": math.hypot(mcb, mcr)}
    # whites: bright, nearly colourless pixels (coats, ceilings, white equipment) first; painted mid-grey walls,
    # a pale shirt or a lavender uniform only leak in through the fallback. Medians, so a patch of colour that
    # slips through cannot drag the reading.
    for name, lo, hi, cmax, src in (("whites", 0.70, 0.95, 0.035, "bright"), ("whites", 0.55, 0.95, 0.05, "mid"),
                                    ("blacks", 0.04, 0.18, 0.05, "dark")):
        if name in out:
            continue
        m = (y > lo) & (y < hi) & (ch < cmax)
        if m.sum() > 300:
            out[name] = {"n": int(m.sum()), "y": float(np.median(y[m])), "cb": float(np.median(cb[m])),
                         "cr": float(np.median(cr[m])), "src": src}
    return out


def main():
    boxes = json.load(open(os.path.join(G, "skin_boxes.json"), encoding="utf-8"))
    rows = load_map()
    res = {}
    tiles = []
    print(f"{'n':>3} {'use':14s} {'p1':>5} {'p50':>5} {'p99':>5} | {'skin hue':>8} {'off':>6} {'chr':>5} {'skinY':>5} | {'white cb':>8} {'cr':>7} | {'black cb':>8} {'cr':>7}")
    for n, (t, fid, name) in enumerate(rows, 1):
        p = os.path.join(FR, SUB, fid + ".png")
        if not os.path.exists(p):
            continue
        a = np.asarray(Image.open(p).convert("RGB")).astype(float) / 255
        bx = boxes.get(fid, [])
        s = stats(a, bx)
        s["name"] = name
        s["t"] = t
        res[fid] = s
        sk = s.get("skin")
        wh = s.get("whites")
        bl = s.get("blacks")
        f = lambda v, d=3: f"{v:+.{d}f}"
        print(f"{n:3d} {name[:14]:14s} {s['p1']:.2f} {s['p50']:.2f} {s['p99']:.2f} | "
              + (f"{sk['hue']:8.1f} {sk['hue'] - I_LINE:+6.1f} {sk['chroma']:.3f} {sk['y']:.2f}" if sk else f"{'':8s} {'':6s} {'':5s} {'':5s}")
              + " | " + (f"{f(wh['cb']):>8} {f(wh['cr']):>7}" if wh else f"{'':8s} {'':7s}")
              + " | " + (f"{f(bl['cb']):>8} {f(bl['cr']):>7}" if bl else ""))
        if SHEET and bx:
            keep, _ = skin_pixels(a, bx)
            h, w, _ = a.shape
            vis = a.copy()
            vis[keep] = vis[keep] * 0.5 + np.array([0.0, 1.0, 0.0]) * 0.5
            for k, (x0, y0, x1, y1) in enumerate(bx):
                c = vis[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)]
                im = Image.fromarray((c * 255).astype(np.uint8))
                sc = 150 / max(im.height, 1)
                im = im.resize((max(1, int(im.width * sc)), 150), Image.BICUBIC)
                tiles.append((f"{n} {name.split(' ')[0]}" + (f" #{k + 1}" if len(bx) > 1 else ""), im, sk))
    json.dump(res, open(os.path.join(G, f"measure_{SUB}.json"), "w", encoding="utf-8"), indent=1)
    if SHEET and tiles:
        font = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 12)
        per_row = 10
        tw = max(im.width for _, im, _ in tiles) + 10
        board = Image.new("RGB", (per_row * tw + 10, ((len(tiles) + per_row - 1) // per_row) * 180 + 10), (16, 16, 20))
        d = ImageDraw.Draw(board)
        for i, (label, im, sk) in enumerate(tiles):
            x = 10 + (i % per_row) * tw
            y = 10 + (i // per_row) * 180
            d.text((x, y), label + (f"  {sk['hue']:.0f}°" if sk else "  -"), font=font, fill=(240, 235, 225))
            board.paste(im, (x, y + 18))
        board.save(os.path.join(G, "review", f"skin_check_{SUB}.png"))
        print("sheet: review/skin_check_" + SUB + ".png")


if __name__ == "__main__":
    main()

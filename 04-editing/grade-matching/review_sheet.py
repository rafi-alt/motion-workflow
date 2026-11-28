"""Before/after review sheets from the frames Resolve exported (one per used range, in cut order).

    python -I -X utf8 review_sheet.py <after_dir> [before_dir]

Writes review/<after>_sheet_<n>.png (pairs: ungraded colour-managed | graded) and prints per-shot display metrics:
skin luma (orange-red hues in the frame centre), white-reference tint (bright low-saturation pixels) and black level.
"""
import os
import re
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FR = os.path.join(HERE, "resolve", "frames")
LUMA = np.array([0.2126, 0.7152, 0.0722])


def load_map():
    rows = []
    for line in open(os.path.join(FR, "before", "_map.txt"), encoding="utf-8"):
        if line.startswith("MAP|"):
            _, fid, name, note = line.rstrip("\n").split("|", 3)
            t = float(re.search(r"at ([\d.]+) s", note).group(1))
            tr = re.search(r"V(\d)", note).group(1)
            rows.append((t, int(tr), fid, name))
    rows.sort()
    return rows


def metrics(a):
    h, w, _ = a.shape
    y = a @ LUMA
    mx, mn = a.max(axis=2), a.min(axis=2)
    s = (mx - mn) / (mx + 1e-6)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    d = mx - mn + 1e-6
    hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    yy, xx = np.mgrid[0:h, 0:w]
    centre = (xx > w * 0.2) & (xx < w * 0.8) & (yy > h * 0.08) & (yy < h * 0.75)
    skin = centre & (hue > 4) & (hue < 38) & (s > 0.2) & (s < 0.65) & (mx > 0.25) & (mx < 0.97)
    lo, hi = np.percentile(y, [85, 99])
    white = (y >= lo) & (y <= hi) & (s < 0.12) & (mx < 0.985)
    m = {"skin": float(np.median(y[skin])) if skin.sum() > 300 else None, "p1": float(np.percentile(y, 1)), "p50": float(np.median(y)), "p99": float(np.percentile(y, 99))}
    if white.sum() > 300:
        wm = a[white].mean(axis=0)
        m["white"] = (wm / wm[1]).round(3).tolist()
    return m


def main():
    after = sys.argv[1]
    before = sys.argv[2] if len(sys.argv) > 2 else "before"
    rows = load_map()
    font = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 15)
    bold = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 15)
    tw, th, per_row, per_sheet = 216, 384, 4, 12
    out_dir = os.path.join(HERE, "review"); os.makedirs(out_dir, exist_ok=True)
    sheets = [rows[i:i + per_sheet] for i in range(0, len(rows), per_sheet)]
    print(f"{'n':>3} {'cut':>7} {'shot':22s} {'skin b>a':>13} {'p50 b>a':>12} {'p1 a':>5} {'white tint after (R/G B/G)':>26}")
    k = 0
    for si, chunk in enumerate(sheets, 1):
        W = per_row * (tw * 2 + 20) + 20
        H = ((len(chunk) + per_row - 1) // per_row) * (th + 46) + 20
        board = Image.new("RGB", (W, H), (18, 16, 24))
        d = ImageDraw.Draw(board)
        for j, (t, tr, fid, name) in enumerate(chunk):
            k += 1
            x = 20 + (j % per_row) * (tw * 2 + 20); y0 = 20 + (j // per_row) * (th + 46)
            ims = []
            for folder in (before, after):
                p = os.path.join(FR, folder, fid + ".png")
                im = Image.open(p).convert("RGB") if os.path.exists(p) else Image.new("RGB", (tw, th), (80, 0, 0))
                ims.append(im)
            mb = metrics(np.asarray(ims[0].resize((270, 480))).astype(float) / 255)
            ma = metrics(np.asarray(ims[1].resize((270, 480))).astype(float) / 255)
            for q, im in enumerate(ims):
                board.paste(im.resize((tw, th), Image.LANCZOS), (x + q * tw, y0 + 24))
            d.text((x, y0), f"{k}  {int(t // 60)}:{t % 60:05.2f}  V{tr}  {name[:20]}", font=bold, fill=(245, 235, 215))
            sk = f"{mb['skin']:.2f}>{ma['skin']:.2f}" if mb["skin"] and ma["skin"] else "  -"
            d.text((x, y0 + 24 + th + 2), f"skin {sk}  white {ma.get('white', '-')}", font=font, fill=(190, 185, 215))
            print(f"{k:3d} {int(t // 60)}:{t % 60:05.2f} {name[:22]:22s} {sk:>13} {mb['p50']:.2f}>{ma['p50']:.2f} {ma['p1']:.3f} {str(ma.get('white', '-')):>26}")
        path = os.path.join(out_dir, f"{after}_sheet_{si}.png")
        board.save(path)
    print("sheets:", len(sheets))


if __name__ == "__main__":
    main()

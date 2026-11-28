"""Check the graded files themselves, over every range the cut uses.

    python -I -X utf8 check_graded.py [--graded graded_v3 --reviewed v3f]

For each camera clip on the saved timeline (grade/_project_items_0334.json): frames from
grade/<graded>/<name>.mov at the first, middle and last used frame. Writes review/<graded>_sheet_<n>.png
(in | mid | out per use, cut order) and prints per use: display p50 / p99 and skin at in, mid, out, and
how far the mid frame is from the frame Resolve exported for review (<reviewed>), which should be near zero.
Defaults: grade/graded against v2 (the earlier grade). Nothing is played.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

FF = r"D:/Editing/Apps/ShareX/ffmpeg.exe"
G = os.path.dirname(os.path.abspath(__file__))
FR = os.path.join(G, "resolve", "frames")
LUMA = np.array([0.2126, 0.7152, 0.0722])
W, H = 216, 384
GRADED = sys.argv[sys.argv.index("--graded") + 1] if "--graded" in sys.argv else "graded"
REVIEWED = sys.argv[sys.argv.index("--reviewed") + 1] if "--reviewed" in sys.argv else "v2"


def grab(path, t):
    cmd = [FF, "-v", "error", "-ss", f"{max(t, 0):.3f}", "-i", path, "-frames:v", "1",
           "-vf", f"scale={W}:{H}:flags=bicubic,format=rgb24", "-f", "rawvideo", "-"]
    raw = subprocess.run(cmd, capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(H, W, 3).astype(float) / 255 if len(raw) == W * H * 3 else None


def stats(a):
    y = a @ LUMA
    mx, mn = a.max(axis=2), a.min(axis=2)
    s = (mx - mn) / (mx + 1e-6)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    d = mx - mn + 1e-6
    hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    yy, xx = np.mgrid[0:H, 0:W]
    centre = (xx > W * 0.2) & (xx < W * 0.8) & (yy > H * 0.08) & (yy < H * 0.75)
    skin = centre & (hue > 4) & (hue < 38) & (s > 0.2) & (s < 0.65) & (mx > 0.25) & (mx < 0.97)
    return float(np.median(y)), float(np.percentile(y, 99)), (float(np.median(y[skin])) if skin.sum() > 150 else None)


def review_frames():
    out = {}
    for line in open(os.path.join(FR, "before", "_map.txt"), encoding="utf-8"):
        if line.startswith("MAP|"):
            _, fid, name, _ = line.rstrip("\n").split("|", 3)
            out[name] = os.path.join(FR, REVIEWED, fid + ".png")
    return out


def main():
    items = json.load(open(os.path.join(G, "_project_items_0334.json"), encoding="utf-8"))
    cams = [i for i in items if i["kind"] == "V" and (i["file"].startswith("RM2026") or i["file"].startswith("IMG_"))]
    cams.sort(key=lambda i: (i["start"], i["track"]))
    rev = review_frames()
    font = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 14)
    bold = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 14)
    per_sheet, per_row = 12, 4
    tiles, worst = [], []
    print(f"{'n':>3} {'cut':>7} {'use':16s} {'p50 in/mid/out':>18} {'p99 mid':>7} {'skin in/mid/out':>18} {'vs review':>9}")
    for n, i in enumerate(cams, 1):
        stem = os.path.splitext(i["file"])[0]
        path = os.path.join(G, GRADED, stem + ".mov")
        fps = 30000 / 1001 if stem.startswith("IMG_") else 60000 / 1001
        ts = [i["cin"] + 0.5 / fps, (i["cin"] + i["cout"]) / 2, i["cout"] - 1.5 / fps]
        fr = [grab(path, t) if os.path.exists(path) else None for t in ts]
        st = [stats(f) if f is not None else (None, None, None) for f in fr]
        diff = None
        rp = rev.get(i["name"])
        if fr[1] is not None and rp and os.path.exists(rp):
            r = np.asarray(Image.open(rp).convert("RGB").resize((W, H), Image.BICUBIC)).astype(float) / 255
            diff = float(np.abs(r - fr[1]).mean())
        f2 = lambda v: "  - " if v is None else f"{v:.2f}"
        t = i["start"]
        print(f"{n:3d} {int(t // 60)}:{t % 60:05.2f} {i['name'][:16]:16s} {f2(st[0][0])}/{f2(st[1][0])}/{f2(st[2][0])} {f2(st[1][1]):>7} "
              f"{f2(st[0][2])}/{f2(st[1][2])}/{f2(st[2][2])} {'' if diff is None else f'{diff:.3f}':>9}")
        if diff is not None:
            worst.append((diff, i["name"]))
        tiles.append((n, i, fr))
    for si in range(0, len(tiles), per_sheet):
        chunk = tiles[si:si + per_sheet]
        board = Image.new("RGB", (per_row * (3 * W + 24) + 16, ((len(chunk) + per_row - 1) // per_row) * (H + 44) + 16), (18, 16, 24))
        d = ImageDraw.Draw(board)
        for j, (n, i, fr) in enumerate(chunk):
            x = 16 + (j % per_row) * (3 * W + 24)
            y = 16 + (j // per_row) * (H + 44)
            t = i["start"]
            d.text((x, y), f"{n}  {int(t // 60)}:{t % 60:05.2f}  V{i['track'] + 1}  {i['name'][:22]}   in | mid | out", font=bold, fill=(245, 235, 215))
            for k, f in enumerate(fr):
                im = Image.fromarray((f * 255 + 0.5).astype(np.uint8)) if f is not None else Image.new("RGB", (W, H), (90, 0, 0))
                board.paste(im, (x + k * W, y + 22))
        board.save(os.path.join(G, "review", f"{GRADED}_sheet_{si // per_sheet + 1}.png"))
    worst.sort(reverse=True)
    print(f"\nlargest differences from the reviewed {REVIEWED} frames:", [(round(a, 3), b) for a, b in worst[:5]])
    print("sheets:", (len(tiles) + per_sheet - 1) // per_sheet)


if __name__ == "__main__":
    main()

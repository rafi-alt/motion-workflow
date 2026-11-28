"""Measure every used shot in scene-linear DaVinci Wide Gamut, from the camera originals.

    python -I -X utf8 analyze.py

For each use of a camera clip in the cut (3:34 am auto-save): three frames across the used range ->
S-Log3 -> linear S-Gamut3.Cine -> DaVinci Wide Gamut linear (the space Resolve grades in, before its log encoding).
Measures: white reference (bright, unclipped, near-neutral pixels), skin (orange-red hues near the frame centre,
after a provisional white balance), and scene key (median, p95). Writes analysis.json and analysis-masks.png
(the masks, so the measurements can be checked by eye). Nothing is played.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import slog3  # noqa: E402

J = os.path.dirname(HERE)
FPS = 60000 / 1001


def rgb2xyz(prims, white=(0.3127, 0.3290)):
    P = np.array([[x / y, 1.0, (1 - x - y) / y] for x, y in prims]).T
    W = np.array([white[0] / white[1], 1.0, (1 - white[0] - white[1]) / white[1]])
    S = np.linalg.solve(P, W)
    return P * S


SG3C = rgb2xyz([(0.766, 0.275), (0.225, 0.800), (0.089, -0.087)])
DWG = rgb2xyz([(0.8000, 0.3130), (0.1682, 0.9877), (0.0790, -0.1155)])
R709 = rgb2xyz([(0.64, 0.33), (0.30, 0.60), (0.15, 0.06)])
SG3C_TO_DWG = np.linalg.inv(DWG) @ SG3C
DWG_TO_709 = np.linalg.inv(R709) @ DWG
Y_DWG = DWG[1]


def to_dwg(codes):
    return slog3.slog3_to_linear(codes) @ SG3C_TO_DWG.T


def view(lin_dwg, stops=0.0):
    """Rough display version for masks and hue tests: DWG -> 709 -> filmic."""
    return slog3.tone((lin_dwg * 2 ** stops) @ DWG_TO_709.T)


def hsv(img):
    mx = img.max(axis=2); mn = img.min(axis=2); d = mx - mn + 1e-9
    r, g, b = img[..., 0], img[..., 1], img[..., 2]
    h = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    s = np.where(mx > 0, d / (mx + 1e-9), 0)
    return h, s, mx


def measure(lin, codes):
    Y = lin @ Y_DWG
    h, w = Y.shape
    unclipped = codes.max(axis=2) < 0.90
    ratio = lin.max(axis=2) / np.maximum(lin.min(axis=2), 1e-5)
    lo, hi = np.percentile(Y, [80, 99.5])
    neut = (Y >= lo) & (Y <= hi) & unclipped & (ratio < 1.6) & (lin.min(axis=2) > 0)
    out = {"median_Y": float(np.median(Y)), "p95_Y": float(np.percentile(Y, 95)), "p99_Y": float(np.percentile(Y, 99)),
           "clip_pct": float((~unclipped).mean() * 100)}
    wb = np.ones(3)
    if neut.sum() > 200:
        m = lin[neut].mean(axis=0)
        out["white_rgb"] = (m / m[1]).tolist()
        out["white_Y"] = float(m @ Y_DWG)
        wb = m[1] / m
    out["neutral_px"] = int(neut.sum())
    disp = view(lin * wb, 0.0)
    H, S, V = hsv(disp)
    yy, xx = np.mgrid[0:h, 0:w]
    centre = (xx > w * 0.2) & (xx < w * 0.8) & (yy > h * 0.08) & (yy < h * 0.75)
    skin = centre & (H > 4) & (H < 38) & (S > 0.20) & (S < 0.70) & (V > 0.18) & (V < 0.97) & unclipped
    out["skin_px"] = int(skin.sum())
    if skin.sum() > 150:
        sl = lin[skin]
        sy = sl @ Y_DWG
        keep = (sy > np.percentile(sy, 20)) & (sy < np.percentile(sy, 90))
        ms = sl[keep].mean(axis=0)
        out["skin_Y"] = float(np.median(sy[keep]))
        out["skin_rgb"] = (ms / ms[1]).tolist()
    return out, neut, skin, disp


def main():
    items = json.load(open(J + "/grade/_project_items_0334.json", encoding="utf-8"))
    items = items["items"] if isinstance(items, dict) else items
    plan = {r["file"].lower(): r for r in json.load(open(J + "/grade/_media_plan.json", encoding="utf-8"))}
    vids = sorted([i for i in items if i["kind"] == "V" and i["file"].lower() in plan], key=lambda i: (i["start"], i["track"]))
    res, tiles = [], []
    for n, i in enumerate(vids, 1):
        p = plan[i["file"].lower()]
        if i["file"].upper().startswith("IMG_"):
            continue
        rows = []
        for frac in (0.25, 0.5, 0.75):
            t = i["cin"] + (i["cout"] - i["cin"]) * frac
            codes = slog3.frame_sony(p["path"], t, 270, 480)
            if codes is None:
                continue
            lin = to_dwg(codes)
            m, neut, skin, disp = measure(lin, codes)
            rows.append(m)
            if frac == 0.5:
                tiles.append((n, i, disp, neut, skin, m))
        agg = {"n": n, "name": i["name"], "file": i["file"], "track": i["track"] + 1, "tl_start": i["start"], "cin": i["cin"], "cout": i["cout"]}
        for k in ("median_Y", "p95_Y", "p99_Y", "clip_pct", "white_Y", "skin_Y"):
            v = [r[k] for r in rows if k in r]
            if v:
                agg[k] = float(np.median(v))
        for k in ("white_rgb", "skin_rgb"):
            v = [r[k] for r in rows if k in r]
            if v:
                agg[k] = np.median(np.array(v), axis=0).round(4).tolist()
        agg["skin_px"] = int(np.median([r["skin_px"] for r in rows])) if rows else 0
        res.append(agg)
        print(f"{n:2d} {i['name'][:16]:16s} med {agg.get('median_Y', 0):.3f} skinY {agg.get('skin_Y', float('nan')):.3f} ({agg['skin_px']:5d}px) white {agg.get('white_rgb')} skin {agg.get('skin_rgb')} clip {agg.get('clip_pct', 0):.1f}%")
    json.dump(res, open(os.path.join(HERE, "analysis.json"), "w", encoding="utf-8"), indent=1)
    font = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 13)
    cols, tw, th = 12, 135, 240
    board = Image.new("RGB", (cols * (tw * 2 + 6) + 6, ((len(tiles) + cols - 1) // cols) * (th + 22) + 6), (20, 16, 30))
    d = ImageDraw.Draw(board)
    for k, (n, i, disp, neut, skin, m) in enumerate(tiles):
        x = 6 + (k % cols) * (tw * 2 + 6); y = 6 + (k // cols) * (th + 22)
        a = Image.fromarray((np.clip(disp, 0, 1) * 255).astype(np.uint8)).resize((tw, th))
        ov = disp.copy() * 0.35
        ov[neut] = [0.2, 0.6, 1.0]
        ov[skin] = [1.0, 0.45, 0.2]
        b = Image.fromarray((np.clip(ov, 0, 1) * 255).astype(np.uint8)).resize((tw, th))
        board.paste(a, (x, y + 20)); board.paste(b, (x + tw, y + 20))
        d.text((x, y + 2), f"{n} {i['name'][:18]}", font=font, fill=(240, 230, 210))
    board.save(os.path.join(HERE, "analysis-masks.png"))
    print("sheet", board.size)


if __name__ == "__main__":
    main()

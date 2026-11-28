"""Every picture clip in the saved rough cut, with one developed frame each.

    python -I -X utf8 shotlist.py ["path to .prproj"]

Reads the Premiere project as saved (not the XML), so it follows the user's own edits.
Writes shots.csv (one row per timeline clip) and contact-sheet.png (one frame per clip, in timeline order).
All Sony frames get the same fixed development, so differences between shots stay visible. Nothing is played.
"""
import csv
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
JOB = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import slog3  # noqa: E402

PROJECT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(JOB, "premiere", "Hospital rough cut v3.prproj")
FPS = 30000 / 1001
STOPS = -1.0  # the camera was exposed about a stop bright


def tc(t):
    return f"{int(t // 60)}:{t % 60:05.2f}"


def main():
    items_json = os.path.join(HERE, "_project_items.json")
    subprocess.run([sys.executable, "-I", "-X", "utf8", os.path.join(JOB, "premiere", "tools", "prproj_read.py"), PROJECT, items_json],
                   check=True, capture_output=True)
    data = json.load(open(items_json, encoding="utf-8"))
    items = data["items"] if isinstance(data, dict) and "items" in data else data
    index = {}
    for root in (os.path.join(JOB, "footage"), os.path.join(JOB, "design", "mascot", "animation"), os.path.join(JOB, "premiere", "gfx")):
        for d, _, files in os.walk(root):
            if "pass" in os.path.basename(d):
                continue
            for f in files:
                index.setdefault(f.lower(), os.path.join(d, f).replace("\\", "/"))
    vids = sorted([i for i in items if i["kind"] == "V"], key=lambda i: (i["start"], i["track"]))
    rows, tiles = [], []
    for n, i in enumerate(vids, 1):
        path = index.get(i["file"].lower())
        kind = "missing"
        if path:
            low = path.lower()
            kind = "animation" if "/mascot/animation/" in low else "sony" if "/footage/main/" in low else "still" if low.endswith((".png", ".jpg")) else "phone"
        mid = (i["cin"] + i["cout"]) / 2
        frame = dev = None
        if kind == "sony":
            frame = slog3.frame_sony(path, mid, 270, 480)
            dev = slog3.develop(frame, STOPS) if frame is not None else None
        elif kind in ("phone", "animation"):
            dev = slog3.frame_display(path, mid, 270, 480)
        elif kind == "still":
            dev = slog3.frame_display(path, 0, 270, 480)
        row = {"n": n, "track": f"V{i['track'] + 1}", "timeline_in": tc(i["start"]), "frames": round((i["end"] - i["start"]) * FPS),
               "name": i["name"], "file": i["file"], "kind": kind, "source_in_s": round(i["cin"], 3), "source_out_s": round(i["cout"], 3)}
        if dev is not None:
            y = dev @ slog3.LUMA
            row["mean_luma"] = round(float(y.mean()), 3)
            row["clipped_pct"] = round(float((dev.max(axis=2) > 0.985).mean() * 100), 2)
            # cast of the bright, nearly neutral areas (walls, coats): red and blue against green
            sel = (y > np.percentile(y, 70)) & ((dev.max(axis=2) - dev.min(axis=2)) < 0.14)
            if sel.sum() > 500:
                m = dev[sel].mean(axis=0)
                row["wall_r_over_g"] = round(float(m[0] / m[1]), 3)
                row["wall_b_over_g"] = round(float(m[2] / m[1]), 3)
            if kind == "sony" and frame is not None:
                lin = slog3.to_scene(frame) @ slog3.LUMA
                row["scene_median_stops_vs_grey"] = round(float(np.log2(max(np.median(lin), 1e-4) / 0.18)), 2)
        rows.append(row)
        tiles.append((row, dev))
    keys = ["n", "track", "timeline_in", "frames", "name", "file", "kind", "source_in_s", "source_out_s", "mean_luma", "clipped_pct",
            "wall_r_over_g", "wall_b_over_g", "scene_median_stops_vs_grey"]
    with open(os.path.join(HERE, "shots.csv"), "w", newline="", encoding="utf-8-sig") as fh:
        w = csv.DictWriter(fh, fieldnames=keys)
        w.writeheader()
        w.writerows(rows)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 15)
        bold = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 15)
    except OSError:
        font = bold = ImageFont.load_default()
    cols, tw, th, pad, lab = 11, 216, 384, 8, 40
    n_rows = (len(tiles) + cols - 1) // cols
    board = Image.new("RGB", (cols * (tw + pad) + pad, n_rows * (th + lab + pad) + pad), (20, 16, 30))
    d = ImageDraw.Draw(board)
    for k, (row, dev) in enumerate(tiles):
        x = pad + (k % cols) * (tw + pad)
        y = pad + (k // cols) * (th + lab + pad)
        if dev is not None:
            board.paste(Image.fromarray((dev * 255 + 0.5).astype(np.uint8)).resize((tw, th), Image.LANCZOS), (x, y + lab))
        else:
            d.rectangle([x, y + lab, x + tw, y + lab + th], fill=(60, 20, 40))
        d.text((x, y), f"{row['n']}  {row['timeline_in']}  {row['track']}", font=bold, fill=(250, 240, 220))
        d.text((x, y + 19), f"{row['name'][:22]}  [{row['kind']}]", font=font, fill=(190, 180, 220))
    board.save(os.path.join(HERE, "contact-sheet.png"))
    kinds = {}
    for r in rows:
        kinds[r["kind"]] = kinds.get(r["kind"], 0) + 1
    files = {r["file"] for r in rows if r["kind"] in ("sony", "phone")}
    dur = sum(r["frames"] for r in rows if r["kind"] in ("sony", "phone")) / FPS
    print(f"{len(rows)} picture clips: {kinds}; {len(files)} different camera files; {dur:.1f} s of camera footage on screen")
    print("sheet:", board.size, "->", os.path.join(HERE, "contact-sheet.png"))
    for r in rows:
        print(f"{r['n']:2d} {r['timeline_in']:>8s} {r['track']} {r['frames']:4d}f {r['name'][:20]:20s} {r['kind']:9s} luma {r.get('mean_luma', '')}  clip% {r.get('clipped_pct', '')}  R/G {r.get('wall_r_over_g', '')}  B/G {r.get('wall_b_over_g', '')}  exp {r.get('scene_median_stops_vs_grey', '')}")


if __name__ == "__main__":
    main()

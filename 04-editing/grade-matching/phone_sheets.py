"""Phone-sized sheets of graded stills, in cut order, for Telegram (it takes 5 pictures a reply).

    python -I -X utf8 phone_sheets.py                                 v3: 4 sheets of 16 + the drone
    python -I -X utf8 phone_sheets.py --sub v4b --drone drone_v4b --name "v4 cinematic" --per 21 \
        --compare v3f drone_3 --old-name "v3 neutral"                 + two before/after sheets

Camera: the stills Resolve exported (resolve/frames/<sub>), one per use in the cut, ordered by cut time from
resolve/frames/before/_map.txt. Drone: the middle frame of each of the six shots (resolve/frames/<drone>).
--compare adds a sheet of key shots old | new and a sheet of the six drone shots old | new. Writes
review/phone/*.jpg on a neutral grey ground, so the background doesn't tint how the stills read.
"""
import math
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFont

G = os.path.dirname(os.path.abspath(__file__))
FR = os.path.join(G, "resolve", "frames")
OUT = os.path.join(G, "review", "phone")
BG, INK, MUTED = (20, 20, 20), (236, 236, 236), (150, 150, 150)
PAD, LABEL, MAXH = 12, 38, 2560
BOLD = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 24)
REG = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 24)
KEY = ["6021", "5986", "6074", "5956", "5935", "6037", "5916", "5993"]  # one per scene, light to night


def arg(name, default=None):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def uses():
    rows = []
    for line in open(os.path.join(FR, "before", "_map.txt"), encoding="utf-8"):
        if line.startswith("MAP|"):
            _, fid, name, note = line.rstrip("\n").split("|", 3)
            m = re.search(r"at ([\d.]+) s, V(\d+)", note)
            rows.append((float(m.group(1)), int(m.group(2)), fid, name.split(" · ")[0]))
    return sorted(rows)


def clock(t):
    return f"{int(t // 60)}:{int(t % 60):02d}"


def sheet(tiles, cols, aspect, path, width=1380):
    """tiles: (image path, bold label, grey label). aspect = height / width of a tile."""
    rows = math.ceil(len(tiles) / cols)
    tw = (width - PAD * (cols + 1)) // cols
    th = round(tw * aspect)
    if PAD + rows * (th + LABEL + PAD) > MAXH:  # keep the long side within Telegram's 2560
        th = (MAXH - PAD) // rows - LABEL - PAD
        tw = round(th / aspect)
    W = PAD + cols * (tw + PAD)
    board = Image.new("RGB", (W, PAD + rows * (th + LABEL + PAD)), BG)
    d = ImageDraw.Draw(board)
    for k, (src, lead, rest) in enumerate(tiles):
        x = PAD + (k % cols) * (tw + PAD)
        y = PAD + (k // cols) * (th + LABEL + PAD)
        im = Image.open(src).convert("RGB")
        if abs(im.height / im.width - aspect) > 0.01:
            print("  aspect differs:", os.path.basename(src), im.size)
        board.paste(im.resize((tw, th), Image.LANCZOS), (x, y))
        d.text((x, y + th + 5), lead, font=BOLD, fill=INK)
        if rest:
            d.text((x + d.textlength(lead + "  ", font=BOLD), y + th + 5), rest, font=REG, fill=MUTED)
    board.save(path, quality=90, subsampling=0, optimize=True)
    print(f"{os.path.basename(path)}: {len(tiles)} tiles, {board.size[0]}x{board.size[1]}, "
          f"{os.path.getsize(path) / 1e6:.1f} MB")


def options(cam):
    """--versions v3f,v4b,v4c --labels "v3,A punchy,B cinematic" --drones drone_3,drone_v4b,drone_v4c:
    the key shots side by side (two sheets of four shots) and the six drone shots side by side."""
    subs, labels, drones = arg("--versions").split(","), arg("--labels").split(","), arg("--drones").split(",")
    tag = " vs ".join(labels)
    firsts = {}
    for t, _, fid, clip in cam:
        firsts.setdefault(clip, (t, fid))
    for part in range(2):
        tiles = []
        for clip in KEY[part * 4:part * 4 + 4]:
            t, fid = firsts[clip]
            tiles += [(os.path.join(FR, s, fid + ".png"), clock(t), lab) for s, lab in zip(subs, labels)]
        sheet(tiles, len(subs), 16 / 9, os.path.join(OUT, f"{tag} - key shots {part + 1} of 2.jpg"))
    tiles = []
    for c in "ABCDEF":
        tiles += [(os.path.join(FR, d, f"D_{c}.png"), f"Drone {c}", lab) for d, lab in zip(drones, labels)]
    sheet(tiles, len(drones), 9 / 16, os.path.join(OUT, f"{tag} - drone.jpg"), width=2400)


def main():
    if "--versions" in sys.argv:
        os.makedirs(OUT, exist_ok=True)
        options(uses())
        return
    sub, drone = arg("--sub", "v3f"), arg("--drone", "drone_3")
    name, per = arg("--name", "graded v3"), int(arg("--per", "16"))
    os.makedirs(OUT, exist_ok=True)
    cam = uses()
    if "--compare" in sys.argv:
        old, old_drone = sys.argv[sys.argv.index("--compare") + 1:sys.argv.index("--compare") + 3]
        old_name = arg("--old-name", old)
        firsts = {}
        for t, _, fid, clip in cam:
            firsts.setdefault(clip, (t, fid))
        tiles = []
        for clip in KEY:
            t, fid = firsts[clip]
            tiles += [(os.path.join(FR, old, fid + ".png"), clock(t), old_name),
                      (os.path.join(FR, sub, fid + ".png"), clock(t), name)]
        sheet(tiles, 4, 16 / 9, os.path.join(OUT, f"{old_name} vs {name} - key shots.jpg"))
        tiles = []
        for c in "ABCDEF":
            tiles += [(os.path.join(FR, old_drone, f"D_{c}.png"), f"Drone {c}", old_name),
                      (os.path.join(FR, drone, f"D_{c}.png"), f"Drone {c}", name)]
        sheet(tiles, 2, 9 / 16, os.path.join(OUT, f"{old_name} vs {name} - drone.jpg"))
    n = math.ceil(len(cam) / per)
    cols = 4 if per <= 16 else 5
    for s in range(n):
        chunk = cam[s * per:(s + 1) * per]
        tiles = [(os.path.join(FR, sub, fid + ".png"), clock(t), clip) for t, _, fid, clip in chunk]
        sheet(tiles, cols, 16 / 9, os.path.join(OUT, f"{name} stills {s + 1} of {n}.jpg"))
    if "--compare" not in sys.argv:
        tiles = [(os.path.join(FR, drone, f"D_{c}.png"), f"Drone {c}", "") for c in "ABCDEF"]
        sheet(tiles, 2, 9 / 16, os.path.join(OUT, f"{name} drone.jpg"))


if __name__ == "__main__":
    main()

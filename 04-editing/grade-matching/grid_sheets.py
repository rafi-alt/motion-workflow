"""Gridded contact sheets of the exported frames, for marking faces and neutral surfaces by eye.

    python -I -X utf8 grid_sheets.py <frames_subfolder> <out_prefix>

Tiles are numbered in cut order; the grid has a line every 10% with 0-9 along the top and left edges,
so a box can be read off as fractions of the frame (x0, y0, x1, y1).
"""
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFont

G = os.path.dirname(os.path.abspath(__file__))
FR = os.path.join(G, "resolve", "frames")
SUB, PREFIX = sys.argv[1], sys.argv[2]
W, H = 216, 384
PER_ROW, ROWS = 6, 2


def load_map():
    rows = []
    for line in open(os.path.join(FR, "before", "_map.txt"), encoding="utf-8"):
        if line.startswith("MAP|"):
            _, fid, name, note = line.rstrip("\n").split("|", 3)
            t = float(re.search(r"at ([\d.]+) s", note).group(1))
            rows.append((t, fid, name))
    rows.sort()
    return rows


def main():
    rows = load_map()
    font = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 13)
    small = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 10)
    per = PER_ROW * ROWS
    out = []
    for s in range(0, len(rows), per):
        chunk = rows[s:s + per]
        tw, th = W + 22, H + 40
        board = Image.new("RGB", (PER_ROW * tw + 8, ROWS * th + 8), (16, 16, 20))
        d = ImageDraw.Draw(board)
        for j, (t, fid, name) in enumerate(chunk):
            n = s + j + 1
            x = 8 + (j % PER_ROW) * tw + 14
            y = 8 + (j // PER_ROW) * th + 30
            p = os.path.join(FR, SUB, fid + ".png")
            im = Image.open(p).convert("RGB").resize((W, H), Image.BICUBIC) if os.path.exists(p) else Image.new("RGB", (W, H), (90, 0, 0))
            board.paste(im, (x, y))
            for k in range(1, 10):
                gx = x + round(W * k / 10)
                gy = y + round(H * k / 10)
                d.line([(gx, y), (gx, y + H)], fill=(255, 255, 0), width=1)
                d.line([(x, gy), (x + W, gy)], fill=(255, 255, 0), width=1)
            for k in range(10):
                d.text((x + W * k / 10 + 7, y - 12), str(k), font=small, fill=(255, 230, 120))
                d.text((x - 11, y + H * k / 10 + 12), str(k), font=small, fill=(255, 230, 120))
            d.text((x, y - 28), f"{n}  {name}  {int(t // 60)}:{t % 60:04.1f}", font=font, fill=(245, 240, 230))
        path = os.path.join(G, "review", f"{PREFIX}_{s // per + 1}.png")
        board.save(path)
        out.append(path)
    print("\n".join(out))


if __name__ == "__main__":
    main()

"""Side-by-side frames from several grade versions, for judging by eye.

    python -I -X utf8 compare_frames.py <out_name> <ver1,ver2,...> <frame_id> [<frame_id> ...]

Writes review/<out_name>.png: one row per frame, one column per version, labelled.
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

G = os.path.dirname(os.path.abspath(__file__))
FR = os.path.join(G, "resolve", "frames")
W, H = 300, 534


def main():
    out, vers, fids = sys.argv[1], sys.argv[2].split(","), sys.argv[3:]
    names = {}
    try:
        names = {k: v["name"] for k, v in json.load(open(os.path.join(G, "measure_before.json"), encoding="utf-8")).items()}
    except OSError:
        pass
    font = ImageFont.truetype("C:/Windows/Fonts/segoeuib.ttf", 15)
    board = Image.new("RGB", (len(vers) * (W + 8) + 8, len(fids) * (H + 30) + 8), (16, 16, 20))
    d = ImageDraw.Draw(board)
    for r, fid in enumerate(fids):
        for c, v in enumerate(vers):
            x, y = 8 + c * (W + 8), 8 + r * (H + 30)
            p = os.path.join(FR, v, fid + ".png")
            im = Image.open(p).convert("RGB").resize((W, H), Image.LANCZOS) if os.path.exists(p) else Image.new("RGB", (W, H), (90, 0, 0))
            board.paste(im, (x, y + 24))
            d.text((x, y + 2), f"{v}  {names.get(fid, fid)}", font=font, fill=(245, 240, 230))
    path = os.path.join(G, "review", out + ".png")
    board.save(path)
    print(path)


if __name__ == "__main__":
    main()

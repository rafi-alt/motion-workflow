#!/usr/bin/env python3
"""
ChatApp — Closing scene · cyan text bubbles only.

Bubble plus the sender's initials circle, same geometry as the scene-01 group
chat. No name label above, no chrome, no glow layer.

Neutral light-mode iMessage grey — #E9E9EB fill, black text — matching the
scene-01 light thread exactly. Untinted on purpose so the cyan can be applied
in AE.

    python3 generate_closing_bubbles_only.py --out ./ChatApp-closing-bubbles-only
"""

import argparse
import os
import cairosvg
from PIL import ImageFont

AV, GAP = 90, 48
BUB_X = AV + GAP        # 138 — bubble left edge, same as every other scene
TAIL = 28
PAD_X, PAD_Y = 42, 30
RADIUS = 54
FS = 51
BUB_H = FS + PAD_Y * 2 + 9          # 120

BUBBLE = "#E9E9EB"      # iOS light-mode incoming bubble
INK = "#000000"

FONT = "Inter, -apple-system, 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif"
TTF = os.path.expanduser("~/.local/share/fonts/Inter-Regular.ttf")

# Avatar tone is keyed to the sender, not the index — Kate M sends twice and
# must carry the same circle both times.
TONES = {"Kate M": "#5A6472", "Nan": "#4A5568", "Dave P": "#667085"}

MESSAGES = [
    ("Kate M", "KM", "What a game!!",                  "whatagame"),
    ("Nan",    "N",  "So good getting the score live", "scorelive"),
    ("Dave P", "DP", "ChatApp is a game changer",        "gamechanger"),
    ("Kate M", "KM", "Never missing a goal again",     "nevermissing"),
]


def esc(s):
    return (s.replace("&", "&amp;").replace("<", "&lt;")
             .replace(">", "&gt;").replace('"', "&quot;").replace("'", "&#39;"))


def bubble(sender, initials, msg):
    bw = int(ImageFont.truetype(TTF, FS).getlength(msg) + PAD_X * 2)
    cw, ch = BUB_X + bw, BUB_H + 4
    X, Y = BUB_X, BUB_H
    av_cy = Y - AV / 2

    tail = (f'M{X+16},{Y-62} C{X+3},{Y-30} {X-6},{Y-10} {X-TAIL},{Y-2} '
            f'C{X-17},{Y+2} {X+9},{Y-9} {X+34},{Y-26} L{X+34},{Y-62} Z')

    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{cw}" height="{ch}" '
            f'viewBox="0 0 {cw} {ch}" fill="none">'
            f'<circle cx="{AV/2}" cy="{av_cy}" r="{AV/2}" fill="{TONES[sender]}"/>'
            f'<text x="{AV/2}" y="{av_cy+13}" font-family="{FONT}" font-size="38" '
            f'font-weight="600" text-anchor="middle" fill="#FFFFFF" '
            f'fill-opacity="0.95">{esc(initials)}</text>'
            f'<path d="{tail}" fill="{BUBBLE}"/>'
            f'<rect x="{X}" y="0" width="{bw}" height="{BUB_H}" rx="{RADIUS}" '
            f'fill="{BUBBLE}"/>'
            f'<text x="{X+PAD_X}" y="{PAD_Y+FS-9}" font-family="{FONT}" '
            f'font-size="{FS}" font-weight="400" fill="{INK}">{esc(msg)}</text>'
            f'</svg>'), cw, ch


def main(out):
    os.makedirs(out, exist_ok=True)
    for i, (sender, ini, msg, slug) in enumerate(MESSAGES, 1):
        svg, cw, ch = bubble(sender, ini, msg)
        p = os.path.join(out, f"bubble-{i:02d}-{slug}")
        with open(p + ".svg", "w", encoding="utf-8") as f:
            f.write(svg)
        cairosvg.svg2png(bytestring=svg.encode(), write_to=p + ".png",
                         background_color=None)
        print(f"  {cw:>4} x {ch:<4}  {sender:<7} {msg}")


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--out", default="./ChatApp-closing-bubbles-only")
    main(a.parse_args().out)

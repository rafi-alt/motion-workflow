#!/usr/bin/env python3
"""
ChatApp — Scene 01 · iMessage group chat.

The three scripted lines as incoming messages in a group thread. In an iOS
group chat each incoming message carries the sender's avatar at the left and
their name above the bubble, so each file here is one complete message unit:
avatar + name + bubble.

@3x iPhone-native — 1170px screen.

    python3 generate_group_chat.py --out ./ChatApp-scene01-group-chat
"""

import argparse
import os
import cairosvg
from PIL import ImageFont

# ---------------------------------------------------------------- geometry
SCREEN_W, SCREEN_H = 1170, 2532

AV = 90                     # sender avatar diameter (30pt)
GAP = 48                    # avatar right edge -> bubble left edge
BUB_X = AV + GAP            # 138 — bubble left inside the message canvas
TAIL = 28                   # tail reach past the bubble edge

PAD_X, PAD_Y = 42, 30       # bubble inner padding
RADIUS = 54                 # bubble corner radius
FS = 51                     # message text, 17pt @3x
FS_NAME = 36                # sender label, 12pt @3x
BUB_H = FS + PAD_Y * 2 + 9  # 120
NAME_Y = 34                 # sender label baseline
BUB_Y = 54                  # bubble top
CANVAS_H = BUB_Y + BUB_H + 4
MAX_BUB = int(SCREEN_W * 0.70)

FONT = "Inter, -apple-system, 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif"
FONT_TTF = os.path.expanduser("~/.local/share/fonts/Inter-Regular.ttf")

# ---------------------------------------------------------------- palette
# Still colourless by design — no cyan in this scene. Cyan is the live signal
# and should first appear when the product does.
THEMES = {
    "dark": dict(
        ground="#000000", bubble="#3B3B3D", text="#FFFFFF",
        chrome="#1C1C1E", hairline="#38383A", muted="#8E8E93",
        field="#1C1C1E", field_line="#3A3A3C", tint="#0A84FF",
    ),
    "light": dict(
        ground="#FFFFFF", bubble="#E9E9EB", text="#000000",
        chrome="#F6F6F6", hairline="#D1D1D6", muted="#8E8E93",
        field="#FFFFFF", field_line="#D1D1D6", tint="#007AFF",
    ),
}

AVATAR_TONES = ["#5A6472", "#4A5568", "#667085"]

# ---------------------------------------------------------------- copy
GROUP_NAME = "U13B Parents"
# (sender, initials, message, slug) — message text verbatim from the script.
MESSAGES = [
    ("Kate M", "KM", "What's the score???", "score"),
    ("Nan",    "N",  "Who's winning??",     "winning"),
    ("Dave P", "DP", "SCORE PLS",           "pls"),
]


def esc(s):
    return (s.replace("&", "&amp;").replace("<", "&lt;")
             .replace(">", "&gt;").replace('"', "&quot;").replace("'", "&#39;"))


def tw(s, size=FS):
    return ImageFont.truetype(FONT_TTF, size).getlength(s)


def message(sender, initials, msg, tone, theme_name):
    """One complete group-chat message: avatar, sender label, tailed bubble."""
    t = THEMES[theme_name]
    bw = min(int(tw(msg) + PAD_X * 2), MAX_BUB)
    cw = BUB_X + bw
    X, Y = BUB_X, BUB_Y + BUB_H          # bubble left edge, bubble bottom

    tail = (f'M{X+16},{Y-62} '
            f'C{X+3},{Y-30} {X-6},{Y-10} {X-TAIL},{Y-2} '
            f'C{X-17},{Y+2} {X+9},{Y-9} {X+34},{Y-26} '
            f'L{X+34},{Y-62} Z')

    av_cy = Y - AV / 2

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{cw}" height="{CANVAS_H}" '
        f'viewBox="0 0 {cw} {CANVAS_H}" fill="none">'
        # sender avatar, bottom-aligned to the bubble
        f'<circle cx="{AV/2}" cy="{av_cy}" r="{AV/2}" fill="{tone}"/>'
        f'<text x="{AV/2}" y="{av_cy + 13}" font-family="{FONT}" font-size="38" '
        f'font-weight="600" text-anchor="middle" fill="#FFFFFF" '
        f'fill-opacity="0.95">{esc(initials)}</text>'
        # sender name above the bubble
        f'<text x="{BUB_X + 30}" y="{NAME_Y}" font-family="{FONT}" font-size="{FS_NAME}" '
        f'font-weight="400" fill="{t["muted"]}">{esc(sender)}</text>'
        # bubble
        f'<path d="{tail}" fill="{t["bubble"]}"/>'
        f'<rect x="{X}" y="{BUB_Y}" width="{bw}" height="{BUB_H}" rx="{RADIUS}" '
        f'fill="{t["bubble"]}"/>'
        f'<text x="{X + PAD_X}" y="{BUB_Y + PAD_Y + FS - 9}" font-family="{FONT}" '
        f'font-size="{FS}" font-weight="400" fill="{t["text"]}">{esc(msg)}</text>'
        f'</svg>'), cw, CANVAS_H


SB_H = 162   # status bar zone the header fills behind


def header(theme_name):
    """Group header — fills behind the status bar, nav content bottom-aligned."""
    t = THEMES[theme_name]
    cx = SCREEN_W / 2
    T = SB_H
    ring = t["chrome"]
    circles = [(cx, T + 58, 40, "KM", AVATAR_TONES[0]),
               (cx - 34, T + 112, 34, "N", AVATAR_TONES[1]),
               (cx + 34, T + 112, 34, "DP", AVATAR_TONES[2])]
    av = "".join(
        f'<circle cx="{x}" cy="{y}" r="{r+5}" fill="{ring}"/>'
        f'<circle cx="{x}" cy="{y}" r="{r}" fill="{tone}"/>'
        f'<text x="{x}" y="{y + r*0.33:.0f}" font-family="{FONT}" '
        f'font-size="{r*0.85:.0f}" font-weight="600" text-anchor="middle" '
        f'fill="#FFFFFF" fill-opacity="0.95">{i}</text>'
        for x, y, r, i, tone in circles)

    name_w = tw(GROUP_NAME, 39)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{SCREEN_W}" height="{T+270}" '
        f'viewBox="0 0 {SCREEN_W} {T+270}" fill="none">'
        f'<rect width="{SCREEN_W}" height="{T+270}" fill="{t["chrome"]}"/>'
        f'<path d="M92,{T+120} L56,{T+150} L92,{T+180}" stroke="{t["tint"]}" stroke-width="10" '
        f'stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
        f'{av}'
        f'<text x="{cx-14}" y="{T+212}" font-family="{FONT}" font-size="39" font-weight="400" '
        f'text-anchor="middle" fill="{t["text"]}">{esc(GROUP_NAME)}</text>'
        f'<path d="M{cx+name_w/2-2},{T+198} L{cx+name_w/2+10},{T+206} L{cx+name_w/2-2},{T+214}" '
        f'stroke="{t["muted"]}" stroke-width="6" stroke-linecap="round" '
        f'stroke-linejoin="round" fill="none"/>'
        f'<rect x="0" y="{T+268}" width="{SCREEN_W}" height="2" fill="{t["hairline"]}"/>'
        f'</svg>')


def input_bar(theme_name):
    t = THEMES[theme_name]
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{SCREEN_W}" height="180" '
        f'viewBox="0 0 {SCREEN_W} 180" fill="none">'
        f'<rect width="{SCREEN_W}" height="180" fill="{t["ground"]}"/>'
        f'<circle cx="88" cy="90" r="44" fill="{t["muted"]}" fill-opacity="0.22"/>'
        f'<path d="M88,68 V112 M66,90 H110" stroke="{t["muted"]}" stroke-width="8" '
        f'stroke-linecap="round"/>'
        f'<rect x="156" y="42" width="{SCREEN_W-156-64}" height="96" rx="48" '
        f'fill="{t["field"]}" stroke="{t["field_line"]}" stroke-width="3"/>'
        f'<text x="200" y="106" font-family="{FONT}" font-size="{FS}" font-weight="400" '
        f'fill="{t["muted"]}">iMessage</text>'
        f'<circle cx="{SCREEN_W-112}" cy="90" r="38" fill="{t["muted"]}" fill-opacity="0.3"/>'
        f'<path d="M{SCREEN_W-112},108 V72 M{SCREEN_W-130},88 L{SCREEN_W-112},70 '
        f'L{SCREEN_W-94},88" stroke="{t["ground"]}" stroke-width="8" '
        f'stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
        f'</svg>')


def plate(theme_name):
    t = THEMES[theme_name]
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{SCREEN_W}" height="{SCREEN_H}" '
            f'viewBox="0 0 {SCREEN_W} {SCREEN_H}" fill="none">'
            f'<rect width="{SCREEN_W}" height="{SCREEN_H}" fill="{t["ground"]}"/></svg>')


def write(svg, path):
    with open(path + ".svg", "w", encoding="utf-8") as f:
        f.write(svg)
    cairosvg.svg2png(bytestring=svg.encode(), write_to=path + ".png",
                     background_color=None)


def main(out):
    sizes = []
    for theme in THEMES:
        os.makedirs(os.path.join(out, theme), exist_ok=True)
        os.makedirs(os.path.join(out, "chrome"), exist_ok=True)
        for i, (sender, ini, msg, slug) in enumerate(MESSAGES, 1):
            tone = AVATAR_TONES[(i - 1) % len(AVATAR_TONES)]
            svg, w, h = message(sender, ini, msg, tone, theme)
            write(svg, os.path.join(out, theme, f"msg-{theme}-{i:02d}-{slug}"))
            if theme == "dark":
                sizes.append((sender, msg, w, h))
        c = os.path.join(out, "chrome")
        write(header(theme),    os.path.join(c, f"header-group-{theme}"))
        write(input_bar(theme), os.path.join(c, f"inputbar-{theme}"))
        write(plate(theme),     os.path.join(c, f"thread-plate-{theme}"))

    print("message unit sizes @3x (avatar + name + bubble):")
    for s, m, w, h in sizes:
        print(f"  {w:>4} x {h:<4}  {s:<8} {m}")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--out", default="./ChatApp-scene01-group-chat")
    main(p.parse_args().out)

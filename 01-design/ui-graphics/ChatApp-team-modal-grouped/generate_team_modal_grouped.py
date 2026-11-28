#!/usr/bin/env python3
"""
ChatApp — Edit Team Settings, grouped to the annotated layer plan.

  red     -> 01-text      title, close X, both labels, field text, helper
  yellow  -> 02-field     the field container
  white   -> 03-swatches  the whole swatch grid, one file per selected state
  purple  -> 04-cancel
  green   -> 05-save
  (uncoloured)            scrim + plate stay on their own in 00-base

Registered on a full 1440 x 3120 canvas — import all, set every layer to 0,0.
Geometry doubled from the 720 x 1560 screenshots.

    python3 generate_team_modal_grouped.py --out ./ChatApp-team-modal-grouped
"""

import argparse
import os
import cairosvg
from PIL import ImageFont

W, H = 1440, 3120
FONT = "Inter, -apple-system, 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif"
TTF = os.path.expanduser("~/.local/share/fonts/Inter-%s.ttf")

MODAL = dict(x=56, y=778, w=1328, h=1564, r=52)
HEAD_DIV_Y, FOOT_DIV_Y = 992, 2056

FILL_MODAL, FILL_FOOTER, DIVIDER = "#0F2034", "#1B2A3F", "#303F54"
FIELD_FILL, FIELD_LINE = "#0E1A30", "#222E44"
C_TITLE, C_LABEL, C_HELPER, C_PLACE = "#EDF4FB", "#838D9C", "#4F5F71", "#64748B"
CYAN = "#00D3F2"

TITLE_X, TITLE_BASE, TITLE_SIZE = 118, 904, 68
CLOSE = (1275, 885, 40)
INSET = 128
LBL_NAME_BASE, LBL_COLOR_BASE, LBL_SIZE = 1140, 1628, 46
FIELD = dict(x=128, y=1200, w=1184, h=156, r=28)
FIELD_TEXT_X, FIELD_TEXT_BASE, FIELD_SIZE = 188, 1296, 58
HELP_L1, HELP_L2, HELP_SIZE = 1424, 1482, 36
HELP_TEXT = ["Long names are shortened on the scoreboard (first 12 characters +",
             "\u201c\u2026\u201d) \u2014 the full name is kept everywhere else."]

SW_D, SW_PITCH, SW_X0 = 128, 154, 128
SW_ROW_Y = [1740, 1894]
RING_R, RING_SW = 80, 7
UNSEL_OPACITY = 0.60

CANCEL = (405, 2216, 58)
SAVE = dict(x=740, y=2114, w=584, h=168, r=30)
SAVE_GRAD = ("#00B8DB", "#155DFC")
SCRIM_ALPHA = 0.75

TEAM_COLOURS = [
    ("pink",   "#F6339A"), ("indigo", "#615FFF"), ("cyan",   "#00D3F2"),
    ("green",  "#00C950"), ("yellow", "#F0B100"), ("orange", "#FF6900"),
    ("purple", "#AD46FF"), ("red",    "#FB2C36"),
]


def esc(s):
    return (s.replace("&", "&amp;").replace("<", "&lt;")
             .replace(">", "&gt;").replace('"', "&quot;").replace("'", "&#39;"))


def tw(s, size, weight="Bold"):
    return ImageFont.truetype(TTF % weight, size).getlength(s)


def canvas(body, defs=""):
    d = f"<defs>{defs}</defs>" if defs else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
            f'viewBox="0 0 {W} {H}" fill="none">{d}{body}</svg>')


def T(x, y, s, size, weight, fill, anchor="start", ls=None):
    sp = f' letter-spacing="{ls}"' if ls else ""
    return (f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" '
            f'font-weight="{weight}" text-anchor="{anchor}" fill="{fill}"{sp}>'
            f'{esc(s)}</text>')


def sw_centre(i):
    row, col = (0, i) if i < 7 else (1, i - 7)
    return SW_X0 + SW_D / 2 + col * SW_PITCH, SW_ROW_Y[row]


# ------------------------------------------------------------ 00 base
def scrim():
    return canvas(f'<rect width="{W}" height="{H}" fill="#000000" '
                  f'fill-opacity="{SCRIM_ALPHA}"/>')


def plate():
    m = MODAL
    return canvas(
        f'<rect x="{m["x"]}" y="{m["y"]}" width="{m["w"]}" height="{m["h"]}" '
        f'rx="{m["r"]}" fill="{FILL_MODAL}"/>'
        f'<path d="M{m["x"]},{FOOT_DIV_Y} H{m["x"]+m["w"]} V{m["y"]+m["h"]-m["r"]} '
        f'a{m["r"]},{m["r"]} 0 0 1 -{m["r"]},{m["r"]} H{m["x"]+m["r"]} '
        f'a{m["r"]},{m["r"]} 0 0 1 -{m["r"]},-{m["r"]} Z" fill="{FILL_FOOTER}"/>'
        f'<rect x="{m["x"]}" y="{HEAD_DIV_Y}" width="{m["w"]}" height="2" fill="{DIVIDER}"/>'
        f'<rect x="{m["x"]}" y="{FOOT_DIV_Y}" width="{m["w"]}" height="2" fill="{DIVIDER}"/>')


# ------------------------------------------------------------ 01 text  (red)
def text_group(team="A", value=None):
    cx, cy, a = CLOSE
    h = a / 2
    body = [
        T(TITLE_X, TITLE_BASE, f"Edit Team {team} Settings", TITLE_SIZE, 700, C_TITLE),
        f'<path d="M{cx-h},{cy-h} L{cx+h},{cy+h} M{cx+h},{cy-h} L{cx-h},{cy+h}" '
        f'stroke="{C_TITLE}" stroke-width="7" stroke-linecap="round"/>',
        T(INSET, LBL_NAME_BASE, "TEAM NAME", LBL_SIZE, 700, C_LABEL, ls="5"),
        T(INSET, LBL_COLOR_BASE, "TEAM COLOR", LBL_SIZE, 700, C_LABEL, ls="5"),
    ]
    if value:
        body.append(T(FIELD_TEXT_X, FIELD_TEXT_BASE, value, FIELD_SIZE, 700, C_TITLE))
    else:
        body.append(T(FIELD_TEXT_X, FIELD_TEXT_BASE, "Enter team name",
                      FIELD_SIZE, 500, C_PLACE))
    body += [T(INSET, y, t, HELP_SIZE, 400, C_HELPER)
             for y, t in zip([HELP_L1, HELP_L2], HELP_TEXT)]
    return canvas("".join(body))


def caret(value=""):
    x = FIELD_TEXT_X + (tw(value, FIELD_SIZE) + 8 if value else 0)
    return canvas(f'<rect x="{x:.0f}" y="{FIELD["y"]+42}" width="6" height="72" '
                  f'rx="3" fill="{C_TITLE}"/>')


# ------------------------------------------------------------ 02 field (yellow)
def field(focused=False):
    f = FIELD
    return canvas(
        f'<rect x="{f["x"]}" y="{f["y"]}" width="{f["w"]}" height="{f["h"]}" '
        f'rx="{f["r"]}" fill="{FIELD_FILL}" '
        f'stroke="{CYAN if focused else FIELD_LINE}" '
        f'stroke-width="{5 if focused else 3}"/>')


# ------------------------------------------------------------ 03 swatches (white)
def swatch_grid(selected=None):
    """Whole grid as one unit. selected=None is the rest state."""
    body = []
    for i, (n, c) in enumerate(TEAM_COLOURS):
        cx, cy = sw_centre(i)
        on = selected == i
        body.append(f'<circle cx="{cx}" cy="{cy}" r="{SW_D/2}" fill="{c}"'
                    + ("" if on else f' fill-opacity="{UNSEL_OPACITY}"') + '/>')
    if selected is not None:
        cx, cy = sw_centre(selected)
        body.append(f'<circle cx="{cx}" cy="{cy}" r="{RING_R}" fill="none" '
                    f'stroke="#FFFFFF" stroke-width="{RING_SW}"/>')
    return canvas("".join(body))


# ------------------------------------------------------------ 04 cancel (purple)
def cancel(pressed=False):
    x, y, s = CANCEL
    op = "0.55" if pressed else "1"
    return canvas(f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{s}" '
                  f'font-weight="500" text-anchor="middle" fill="{C_TITLE}" '
                  f'fill-opacity="{op}">Cancel</text>')


# ------------------------------------------------------------ 05 save (green)
def save(pressed=False):
    s = SAVE
    c1, c2 = ("#0092B8", "#1447E6") if pressed else SAVE_GRAD
    return canvas(
        f'<rect x="{s["x"]}" y="{s["y"]}" width="{s["w"]}" height="{s["h"]}" '
        f'rx="{s["r"]}" fill="url(#g)"/>'
        + T(s["x"] + s["w"] / 2, s["y"] + s["h"] / 2 + 22, "Save Changes",
            60, 700, "#FFFFFF", "middle"),
        f'<linearGradient id="g" x1="0" y1="0" x2="1" y2="0">'
        f'<stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/>'
        f'</linearGradient>')


def write(s, path):
    with open(path + ".svg", "w", encoding="utf-8") as f:
        f.write(s)
    cairosvg.svg2png(bytestring=s.encode(), write_to=path + ".png",
                     background_color=None)


def main(out):
    # Folder names map to the annotation colours. Stack order, bottom to top:
    # base -> yellow-field -> red-text -> white-swatches -> purple-cancel -> green-save
    d = {k: os.path.join(out, k) for k in
         ["base", "yellow-field", "red-text", "white-swatches",
          "purple-cancel", "green-save"]}
    for v in d.values():
        os.makedirs(v, exist_ok=True)

    write(scrim(), f'{d["base"]}/scrim')
    write(plate(), f'{d["base"]}/plate')

    write(text_group("A"),                f'{d["red-text"]}/text-team-a-placeholder')
    write(text_group("A", "Sunam Fire"),  f'{d["red-text"]}/text-team-a-sunam-fire')
    write(text_group("B"),                f'{d["red-text"]}/text-team-b-placeholder')
    write(text_group("B", "Team B"),      f'{d["red-text"]}/text-team-b-team-b')
    write(caret(),                        f'{d["red-text"]}/caret-start')
    write(caret("Sunam Fire"),            f'{d["red-text"]}/caret-after-sunam-fire')

    write(field(False), f'{d["yellow-field"]}/field')
    write(field(True),  f'{d["yellow-field"]}/field-focused')

    write(swatch_grid(None), f'{d["white-swatches"]}/swatches-rest')
    for i, (n, c) in enumerate(TEAM_COLOURS):
        write(swatch_grid(i), f'{d["white-swatches"]}/swatches-{i+1:02d}-{n}-selected')

    write(cancel(False), f'{d["purple-cancel"]}/cancel-idle')
    write(cancel(True),  f'{d["purple-cancel"]}/cancel-pressed')
    write(save(False),   f'{d["green-save"]}/save-idle')
    write(save(True),    f'{d["green-save"]}/save-pressed')

    print(f"-> {out}")


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--out", default="./ChatApp-team-modal-grouped")
    main(a.parse_args().out)

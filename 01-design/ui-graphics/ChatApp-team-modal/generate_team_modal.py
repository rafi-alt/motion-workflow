#!/usr/bin/env python3
"""
ChatApp — "Edit Team Settings" modal · registered elements.

Rebuilt 1:1 from the supplied screenshots. Every file is a full 1440 x 3120
canvas with the element in position — import all, set every layer to 0,0.

Source screenshots are 720 x 1560, exactly half of 1440 x 3120, so all measured
geometry is doubled with no rounding error.

    python3 generate_team_modal.py --out ./ChatApp-team-modal
"""

import argparse
import os
import cairosvg
from PIL import ImageFont

W, H = 1440, 3120
FONT = "Inter, -apple-system, 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif"
TTF = os.path.expanduser("~/.local/share/fonts/Inter-%s.ttf")

# ---------------------------------------------------------------- measured
MODAL = dict(x=56, y=778, w=1328, h=1564, r=52)
HEAD_DIV_Y = 992
FOOT_DIV_Y = 2056

FILL_MODAL  = "#0F2034"
FILL_FOOTER = "#1B2A3F"
DIVIDER     = "#303F54"
FIELD_FILL  = "#0E1A30"
FIELD_LINE  = "#222E44"

C_TITLE  = "#EDF4FB"
C_LABEL  = "#838D9C"
C_HELPER = "#4F5F71"
C_PLACE  = "#64748B"
C_VALUE  = "#EDF4FB"

TITLE_X, TITLE_BASE, TITLE_SIZE = 118, 904, 68
CLOSE = (1275, 885, 40)                    # cx, cy, arm

INSET = 128                                # content left edge
LBL_NAME_BASE, LBL_COLOR_BASE = 1140, 1628
LBL_SIZE = 46

FIELD = dict(x=128, y=1200, w=1184, h=156, r=28)
FIELD_TEXT_X, FIELD_TEXT_BASE, FIELD_SIZE = 188, 1296, 58

HELP_L1, HELP_L2, HELP_SIZE = 1424, 1482, 36
HELP_TEXT = ["Long names are shortened on the scoreboard (first 12 characters +",
             "\u201c\u2026\u201d) \u2014 the full name is kept everywhere else."]

SW_D, SW_PITCH = 128, 154
SW_X0 = 128                                # left edge of first swatch
SW_ROW_Y = [1740, 1894]                    # centres
RING_R, RING_SW = 80, 7

CANCEL = (405, 2216, 58)
SAVE = dict(x=740, y=2114, w=584, h=168, r=30)
SAVE_GRAD = ("#00B8DB", "#155DFC")         # left → right, not top → bottom

SCRIM_ALPHA = 0.75

# Every swatch is a stock Tailwind 500 (cyan is 400 — one step lighter than
# the rest). The gradient the app renders on the + buttons is 500 → 600.
TEAM_COLOURS = [
    ("pink",   "#F6339A", "#E60076"),
    ("indigo", "#615FFF", "#4F39F6"),
    ("cyan",   "#00D3F2", "#00B8DB"),
    ("green",  "#00C950", "#00A63E"),
    ("yellow", "#F0B100", "#D08700"),
    ("orange", "#FF6900", "#F54A00"),
    ("purple", "#AD46FF", "#9810FA"),
    ("red",    "#FB2C36", "#E7000B"),
]
UNSEL_OPACITY = 0.60


def esc(s):
    return (s.replace("&", "&amp;").replace("<", "&lt;")
             .replace(">", "&gt;").replace('"', "&quot;").replace("'", "&#39;"))


def tw(s, size, weight="SemiBold"):
    return ImageFont.truetype(TTF % weight, size).getlength(s)


def canvas(body, defs=""):
    d = f"<defs>{defs}</defs>" if defs else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
            f'viewBox="0 0 {W} {H}" fill="none">{d}{body}</svg>')


def T(x, y, s, size, weight, fill, anchor="start", ls=None, op="1"):
    sp = f' letter-spacing="{ls}"' if ls else ""
    return (f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" '
            f'font-weight="{weight}" text-anchor="{anchor}" fill="{fill}" '
            f'fill-opacity="{op}"{sp}>{esc(s)}</text>')


def sw_centre(i):
    row, col = (0, i) if i < 7 else (1, i - 7)
    return SW_X0 + SW_D / 2 + col * SW_PITCH, SW_ROW_Y[row]


# ---------------------------------------------------------------- elements
def scrim():
    return canvas(f'<rect width="{W}" height="{H}" fill="#000000" '
                  f'fill-opacity="{SCRIM_ALPHA}"/>')


def plate():
    m = MODAL
    return canvas(
        f'<rect x="{m["x"]}" y="{m["y"]}" width="{m["w"]}" height="{m["h"]}" '
        f'rx="{m["r"]}" fill="{FILL_MODAL}"/>'
        # footer band, clipped to the modal's bottom corners
        f'<path d="M{m["x"]},{FOOT_DIV_Y} H{m["x"]+m["w"]} V{m["y"]+m["h"]-m["r"]} '
        f'a{m["r"]},{m["r"]} 0 0 1 -{m["r"]},{m["r"]} H{m["x"]+m["r"]} '
        f'a{m["r"]},{m["r"]} 0 0 1 -{m["r"]},-{m["r"]} Z" fill="{FILL_FOOTER}"/>'
        f'<rect x="{m["x"]}" y="{HEAD_DIV_Y}" width="{m["w"]}" height="2" fill="{DIVIDER}"/>'
        f'<rect x="{m["x"]}" y="{FOOT_DIV_Y}" width="{m["w"]}" height="2" fill="{DIVIDER}"/>')


def title(team="A"):
    return canvas(T(TITLE_X, TITLE_BASE, f"Edit Team {team} Settings",
                    TITLE_SIZE, 700, C_TITLE))


def close_btn():
    cx, cy, a = CLOSE
    h = a / 2
    return canvas(f'<path d="M{cx-h},{cy-h} L{cx+h},{cy+h} M{cx+h},{cy-h} '
                  f'L{cx-h},{cy+h}" stroke="{C_TITLE}" stroke-width="7" '
                  f'stroke-linecap="round"/>')


def label(which="name"):
    base = LBL_NAME_BASE if which == "name" else LBL_COLOR_BASE
    txt = "TEAM NAME" if which == "name" else "TEAM COLOR"
    return canvas(T(INSET, base, txt, LBL_SIZE, 700, C_LABEL, ls="5"))


def field(value=None):
    f = FIELD
    body = [f'<rect x="{f["x"]}" y="{f["y"]}" width="{f["w"]}" height="{f["h"]}" '
            f'rx="{f["r"]}" fill="{FIELD_FILL}" stroke="{FIELD_LINE}" stroke-width="3"/>']
    if value:
        body.append(T(FIELD_TEXT_X, FIELD_TEXT_BASE, value, FIELD_SIZE, 700, C_VALUE))
    else:
        body.append(T(FIELD_TEXT_X, FIELD_TEXT_BASE, "Enter team name",
                      FIELD_SIZE, 500, C_PLACE))
    return canvas("".join(body))


def caret(value=""):
    x = FIELD_TEXT_X + (tw(value, FIELD_SIZE, "Bold") + 8 if value else 0)
    return canvas(f'<rect x="{x:.0f}" y="{FIELD["y"]+42}" width="6" height="72" '
                  f'rx="3" fill="{C_VALUE}"/>')


def helper():
    return canvas("".join(
        T(INSET, y, t, HELP_SIZE, 400, C_HELPER)
        for y, t in zip([HELP_L1, HELP_L2], HELP_TEXT)))


def swatch_grid():
    """All eight at rest — unselected opacity."""
    body = []
    for i, (n, c1, c2) in enumerate(TEAM_COLOURS):
        cx, cy = sw_centre(i)
        body.append(f'<circle cx="{cx}" cy="{cy}" r="{SW_D/2}" fill="{c1}" '
                    f'fill-opacity="{UNSEL_OPACITY}"/>')
    return canvas("".join(body))


def swatch_active(i):
    """One swatch at full opacity — lay over the grid."""
    n, c1, c2 = TEAM_COLOURS[i]
    cx, cy = sw_centre(i)
    return canvas(f'<circle cx="{cx}" cy="{cy}" r="{SW_D/2}" fill="{c1}"/>')


def ring(i):
    cx, cy = sw_centre(i)
    return canvas(f'<circle cx="{cx}" cy="{cy}" r="{RING_R}" fill="none" '
                  f'stroke="#FFFFFF" stroke-width="{RING_SW}"/>')


def cancel():
    x, y, s = CANCEL
    return canvas(T(x, y, "Cancel", s, 500, C_TITLE, "middle"))


def save(pressed=False):
    s = SAVE
    c1, c2 = SAVE_GRAD
    if pressed:
        c1, c2 = "#0092B8", "#1447E6"
    return canvas(
        f'<rect x="{s["x"]}" y="{s["y"]}" width="{s["w"]}" height="{s["h"]}" '
        f'rx="{s["r"]}" fill="url(#g)"/>'
        + T(s["x"] + s["w"] / 2, s["y"] + s["h"] / 2 + 22, "Save Changes",
            60, 700, "#FFFFFF", "middle"),
        f'<linearGradient id="g" x1="0" y1="0" x2="1" y2="0">'
        f'<stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/>'
        f'</linearGradient>')


def plus_preview(i, which="a"):
    """The + button as the app renders the picked colour: a 500 → 600 gradient."""
    n, c1, c2 = TEAM_COLOURS[i]
    x = 215 if which == "a" else 1002
    y, d = 1820, 224
    cx, cy = x + d / 2, y + d / 2
    return canvas(
        f'<circle cx="{cx}" cy="{cy}" r="{d/2}" fill="url(#g)"/>'
        f'<path d="M{cx},{cy-42} v84 M{cx-42},{cy} h84" stroke="#FFFFFF" '
        f'stroke-width="14" stroke-linecap="round"/>',
        f'<linearGradient id="g" x1="0" y1="0" x2="0" y2="1">'
        f'<stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/>'
        f'</linearGradient>')


# ---------------------------------------------------------------- build
def write(s, path):
    with open(path + ".svg", "w", encoding="utf-8") as f:
        f.write(s)
    cairosvg.svg2png(bytestring=s.encode(), write_to=path + ".png",
                     background_color=None)


def main(out):
    modal = os.path.join(out, "modal")
    picker = os.path.join(out, "colour-panel")
    derived = os.path.join(out, "derived-plus-buttons")
    for p in (modal, picker, derived):
        os.makedirs(p, exist_ok=True)

    write(scrim(),            f"{modal}/scrim")
    write(plate(),            f"{modal}/plate")
    write(title("A"),         f"{modal}/title-team-a")
    write(title("B"),         f"{modal}/title-team-b")
    write(close_btn(),        f"{modal}/btn-close")
    write(label("name"),      f"{modal}/label-team-name")
    write(field(),            f"{modal}/field-empty")
    write(field("Sunam Fire"), f"{modal}/field-sunam-fire")
    write(field("Team B"),    f"{modal}/field-team-b")
    write(caret(),            f"{modal}/caret-start")
    write(caret("Sunam Fire"), f"{modal}/caret-after-sunam-fire")
    write(helper(),           f"{modal}/helper-text")
    write(cancel(),           f"{modal}/btn-cancel")
    write(save(False),        f"{modal}/btn-save-idle")
    write(save(True),         f"{modal}/btn-save-pressed")

    write(label("color"),     f"{picker}/label-team-color")
    write(swatch_grid(),      f"{picker}/swatch-grid-rest")
    for i, (n, c1, c2) in enumerate(TEAM_COLOURS):
        write(swatch_active(i), f"{picker}/swatch-active-{i+1:02d}-{n}")
        write(ring(i),          f"{picker}/ring-{i+1:02d}-{n}")
        write(plus_preview(i, "a"), f"{derived}/plus-a-{i+1:02d}-{n}")
        write(plus_preview(i, "b"), f"{derived}/plus-b-{i+1:02d}-{n}")

    print(f"-> {out}")


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--out", default="./ChatApp-team-modal")
    main(a.parse_args().out)

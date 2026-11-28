#!/usr/bin/env python3
"""
ChatApp — Scene 01 · Phone shell, single layer.

Device outline, status bar icons, Dynamic Island and home indicator merged
into one file with the screen cut out. Drop it over your screen build as a
single element.

Two versions, by icon colour — pick the one that reads against your content:
  white-icons  for a dark screen
  black-icons  for a light screen

Inside, everything is wrapped in named groups (bezel / status-bar /
dynamic-island / home-indicator) so Illustrator still gives you separable
sublayers if you ever need them.

    python3 generate_phone_shell.py --out ./phone-shell
"""

import argparse
import os
import cairosvg

SCREEN_W, SCREEN_H = 1170, 2532
BEZEL = 48
OW, OH = SCREEN_W + BEZEL * 2, SCREEN_H + BEZEL * 2   # 1266 x 2628
R_OUT, R_IN = 216, 168

X0, Y0 = BEZEL, BEZEL          # screen origin inside the shell
SB_H = 162                     # status bar zone

FONT = "Inter, -apple-system, 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif"

VARIANTS = {"white-icons": "#FFFFFF", "black-icons": "#000000"}


def rrect(x, y, w, h, r):
    return (f'M{x+r},{y} H{x+w-r} A{r},{r} 0 0 1 {x+w},{y+r} '
            f'V{y+h-r} A{r},{r} 0 0 1 {x+w-r},{y+h} '
            f'H{x+r} A{r},{r} 0 0 1 {x},{y+h-r} '
            f'V{y+r} A{r},{r} 0 0 1 {x+r},{y} Z')


def shell(c):
    ring = rrect(0, 0, OW, OH, R_OUT) + " " + rrect(X0, Y0, SCREEN_W, SCREEN_H, R_IN)

    # --- status bar, offset into the screen area -----------------------------
    sb = (
        f'<g id="status-bar">'
        f'<text x="{X0+196}" y="{Y0+101}" font-family="{FONT}" font-size="51" '
        f'font-weight="600" text-anchor="middle" fill="{c}">9:41</text>'
        f'<g fill="{c}">'
        f'<rect x="{X0+846}" y="{Y0+83}" width="12" height="14" rx="4"/>'
        f'<rect x="{X0+866}" y="{Y0+75}" width="12" height="22" rx="4"/>'
        f'<rect x="{X0+886}" y="{Y0+67}" width="12" height="30" rx="4"/>'
        f'<rect x="{X0+906}" y="{Y0+59}" width="12" height="38" rx="4"/>'
        f'<path d="M{X0+952},{Y0+63} a58,58 0 0 1 76,0 l-13,15 a38,38 0 0 0 -50,0 Z"/>'
        f'<path d="M{X0+973},{Y0+86} a30,30 0 0 1 34,0 l-17,20 Z"/>'
        f'</g>'
        f'<rect x="{X0+1058}" y="{Y0+61}" width="82" height="40" rx="13" fill="none" '
        f'stroke="{c}" stroke-opacity="0.38" stroke-width="5"/>'
        f'<rect x="{X0+1065}" y="{Y0+68}" width="54" height="26" rx="8" fill="{c}"/>'
        f'<path d="M{X0+1146},{Y0+73} v16 a10,10 0 0 0 0,-16 Z" fill="{c}" '
        f'fill-opacity="0.38"/>'
        f'</g>')

    # --- dynamic island -------------------------------------------------------
    iw, ih = 375, 108
    island = (
        f'<g id="dynamic-island">'
        f'<rect x="{X0+(SCREEN_W-iw)/2}" y="{Y0+33}" width="{iw}" height="{ih}" '
        f'rx="{ih/2}" fill="#000000"/>'
        f'</g>')

    # --- home indicator -------------------------------------------------------
    hw, hh = 417, 15
    home = (
        f'<g id="home-indicator">'
        f'<rect x="{X0+(SCREEN_W-hw)/2}" y="{Y0+SCREEN_H-39}" width="{hw}" '
        f'height="{hh}" rx="{hh/2}" fill="{c}" fill-opacity="0.9"/>'
        f'</g>')

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{OW}" height="{OH}" '
        f'viewBox="0 0 {OW} {OH}" fill="none">'
        f'<g id="bezel">'
        f'<path d="{ring}" fill="#1A1A1C" fill-rule="evenodd"/>'
        f'<path d="{rrect(2, 2, OW-4, OH-4, R_OUT-2)}" fill="none" stroke="#5A5A5E" '
        f'stroke-width="4"/>'
        f'<path d="{rrect(X0-2, Y0-2, SCREEN_W+4, SCREEN_H+4, R_IN+2)}" fill="none" '
        f'stroke="#000000" stroke-opacity="0.85" stroke-width="4"/>'
        f'</g>'
        f'{sb}{island}{home}'
        f'</svg>')


def main(out):
    os.makedirs(out, exist_ok=True)
    for name, c in VARIANTS.items():
        svg = shell(c)
        p = os.path.join(out, f"phone-shell-{name}")
        with open(p + ".svg", "w", encoding="utf-8") as f:
            f.write(svg)
        cairosvg.svg2png(bytestring=svg.encode(), write_to=p + ".png",
                         background_color=None)
    print(f"shell {OW} x {OH}  ·  screen {SCREEN_W} x {SCREEN_H} at {X0},{Y0}  ->  {out}")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--out", default="./phone-shell")
    main(p.parse_args().out)

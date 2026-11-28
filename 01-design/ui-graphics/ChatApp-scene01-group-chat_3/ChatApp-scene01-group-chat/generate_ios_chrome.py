#!/usr/bin/env python3
"""
ChatApp — Scene 01 · iOS system chrome.

The phone UI that sits around the Messages app: status bar, Dynamic Island,
home indicator, and a device bezel with the screen cut out.

@3x iPhone-native — 1170 x 2532 screen. Everything drops at 0,0 against the
screen except the bezel, which frames it.

    python3 generate_ios_chrome.py --out ./ios-chrome
"""

import argparse
import os
import cairosvg

SCREEN_W, SCREEN_H = 1170, 2532
SB_H = 162                    # status bar height (54pt)
BEZEL = 48                    # frame thickness
FONT = "Inter, -apple-system, 'SF Pro Text', 'Helvetica Neue', Arial, sans-serif"

INK = {"dark": "#FFFFFF", "light": "#000000"}


def status_bar(theme):
    c = INK[theme]
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{SCREEN_W}" height="{SB_H}" '
        f'viewBox="0 0 {SCREEN_W} {SB_H}" fill="none">'
        # time, centred in the left ear
        f'<text x="196" y="101" font-family="{FONT}" font-size="51" font-weight="600" '
        f'text-anchor="middle" fill="{c}">9:41</text>'
        # cellular
        f'<g fill="{c}">'
        f'<rect x="846" y="83" width="12" height="14" rx="4"/>'
        f'<rect x="866" y="75" width="12" height="22" rx="4"/>'
        f'<rect x="886" y="67" width="12" height="30" rx="4"/>'
        f'<rect x="906" y="59" width="12" height="38" rx="4"/>'
        f'</g>'
        # wifi
        f'<g fill="{c}">'
        f'<path d="M952,63 a58,58 0 0 1 76,0 l-13,15 a38,38 0 0 0 -50,0 Z"/>'
        f'<path d="M973,86 a30,30 0 0 1 34,0 l-17,20 Z"/>'
        f'</g>'
        # battery
        f'<rect x="1058" y="61" width="82" height="40" rx="13" fill="none" '
        f'stroke="{c}" stroke-opacity="0.38" stroke-width="5"/>'
        f'<rect x="1065" y="68" width="54" height="26" rx="8" fill="{c}"/>'
        f'<path d="M1146,73 v16 a10,10 0 0 0 0,-16 Z" fill="{c}" fill-opacity="0.38"/>'
        f'</svg>')


def dynamic_island():
    w, h = 375, 108
    x = (SCREEN_W - w) / 2
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{SCREEN_W}" height="{SB_H}" '
        f'viewBox="0 0 {SCREEN_W} {SB_H}" fill="none">'
        f'<rect x="{x}" y="33" width="{w}" height="{h}" rx="{h/2}" fill="#000000"/>'
        f'</svg>')


def home_indicator(theme):
    c = INK[theme]
    w, h = 417, 15
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{SCREEN_W}" height="90" '
        f'viewBox="0 0 {SCREEN_W} 90" fill="none">'
        f'<rect x="{(SCREEN_W-w)/2}" y="51" width="{w}" height="{h}" rx="{h/2}" '
        f'fill="{c}" fill-opacity="0.9"/>'
        f'</svg>')


def rrect(x, y, w, h, r):
    """Rounded rect as a path — masks are unreliable across renderers."""
    return (f'M{x+r},{y} H{x+w-r} A{r},{r} 0 0 1 {x+w},{y+r} '
            f'V{y+h-r} A{r},{r} 0 0 1 {x+w-r},{y+h} '
            f'H{x+r} A{r},{r} 0 0 1 {x},{y+h-r} '
            f'V{y+r} A{r},{r} 0 0 1 {x+r},{y} Z')


def bezel():
    """Frame with the screen cut out — composite this over your screen build."""
    ow, oh = SCREEN_W + BEZEL * 2, SCREEN_H + BEZEL * 2
    ring = rrect(0, 0, ow, oh, 216) + " " + rrect(BEZEL, BEZEL, SCREEN_W, SCREEN_H, 168)
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{ow}" height="{oh}" '
        f'viewBox="0 0 {ow} {oh}" fill="none">'
        f'<path d="{ring}" fill="#1A1A1C" fill-rule="evenodd"/>'
        f'<path d="{rrect(2, 2, ow-4, oh-4, 214)}" fill="none" '
        f'stroke="#5A5A5E" stroke-width="4"/>'
        f'<path d="{rrect(BEZEL-2, BEZEL-2, SCREEN_W+4, SCREEN_H+4, 170)}" fill="none" '
        f'stroke="#000000" stroke-opacity="0.85" stroke-width="4"/>'
        f'</svg>')


def write(svg, path):
    with open(path + ".svg", "w", encoding="utf-8") as f:
        f.write(svg)
    cairosvg.svg2png(bytestring=svg.encode(), write_to=path + ".png",
                     background_color=None)


def main(out):
    os.makedirs(out, exist_ok=True)
    for theme in ("dark", "light"):
        write(status_bar(theme),     os.path.join(out, f"status-bar-{theme}"))
        write(home_indicator(theme), os.path.join(out, f"home-indicator-{theme}"))
    write(dynamic_island(), os.path.join(out, "dynamic-island"))
    write(bezel(),          os.path.join(out, "device-bezel"))
    print(f"ios chrome -> {out}")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--out", default="./ios-chrome")
    main(p.parse_args().out)

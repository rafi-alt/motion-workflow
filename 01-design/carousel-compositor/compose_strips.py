"""Slide 07, the reveal, SEVENTH version (27 Nov 2026): the kite against the light, on the brand's strips.

The sixth version's card (build/compose_light.py: the words, the backlit kite, the name, the line) on
slide 04's language: strips of the brand's colours, light to dark, laid side by side by hand. Here they
are tissue, like the kite, lit from behind by the sun the kite hides: each lets more light through near
the kite (more exposure, not a paler colour), and where one strip runs on under the next the doubled
tissue is a darker seam, as the tape is on the kite. Words and the name are plum on the light strips and
cloud on the plum one, split where it begins: the nouns (string, system, content) stand on the plum.

Geometry: build/layout.py, slide 07, SEVENTH version (S07S, KITE7S, JOINT7S, NOTCH7S, STRIPS7).
Run:  bash build/render_type.sh type_s07_v7       (the type mask, at 2x)
      python build/compose_strips.py               ->  out/slide-07.png
"""
import json, math, os, random, sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C
import compose_photo as P
import compose_end as E          # line, paper, word, dot_field, PAPER
from compose_light import kite_layer

# the sun behind the kite's tissue, where the sixth version put it, and how far its light carries
LAMP = {"at": (JOINT7S[0], JOINT7S[1] + 95 * KITE7S["scale"]), "reach": 440.0}
GLOW = {"far": 0.90, "near": 1.30}   # light through each strip: far from the sun, behind the kite (x its colour);
                                     # 1.42 washed jade out to cloud beside the kite and lost the strip's edge
WRAP = 0.30                          # the light wrapping round the kite's edge, as more exposure there
DARK = ("plum",)                     # strips that take cloud ink


def shoulder(x, knee=0.80):
    """Bright light rolls off into white instead of clipping flat."""
    return np.where(x < knee, x, knee + (1 - knee) * np.tanh((x - knee) / (1 - knee)))


def strips(tex, lamp):
    """The strip sheet against the light: the light through it, and where the dark strip lies."""
    yy, xx = np.mgrid[:C.CH, :C.CW].astype(np.float32)
    x, y = (xx + 0.5) / S, (yy + 0.5) / S
    gain = (GLOW["far"] + (GLOW["near"] - GLOW["far"]) * lamp)[..., None]
    trans = np.ones((C.CH, C.CW, 3), np.float32)
    dark = np.zeros((C.CH, C.CW), np.float32)
    for i, (name, left, lean) in enumerate(STRIPS7):
        d_left = x - (left + math.tan(math.radians(lean)) * (y - H / 2))          # units right of this strip's edge
        if i + 1 < len(STRIPS7):
            _, nxt, nlean = STRIPS7[i + 1]
            d_right = (nxt + SEAM7 + math.tan(math.radians(nlean)) * (y - H / 2)) - x
        else:
            d_right = np.full_like(x, W)
        cover = (np.clip(d_left * S + 0.5, 0, 1) * np.clip(d_right * S + 0.5, 0, 1))[..., None]
        grain = tex[::(-1) ** (i // 2), ::(-1) ** i]                              # each sheet its own fibres (mirrored)
        colour = E.PAPER[name]["rgb"] * (np.clip(grain, 0.75, 1.3) ** (0.15 + 0.25 * lamp))[..., None]
        trans = trans * (1 - cover) + trans * colour * cover                       # two sheets at a seam: both filter
        if name in DARK:
            dark = np.maximum(dark, np.clip(d_left * S + 0.5, 0, 1))
    return shoulder(trans * gain), dark


def slide():
    rng = random.Random(9)
    _, tex = C.ground()
    yy, xx = np.mgrid[:C.CH, :C.CW]
    lamp = np.exp(-((xx / S - LAMP["at"][0]) ** 2 + (yy / S - LAMP["at"][1]) ** 2) / (2 * LAMP["reach"] ** 2)).astype(np.float32)
    canvas, dark = strips(tex, lamp)
    canvas = canvas.astype(np.float32)

    mask = C.f32(Image.open(os.path.join(ROOT, "build", "type_s07_v7.png")))
    if mask.shape[:2] != (C.CH, C.CW):
        raise ValueError(f"type mask is {mask.shape[1]}x{mask.shape[0]}, expected {C.CW}x{C.CH}")
    name, words = mask[..., 1], mask[..., 0]
    kite = kite_layer(KITE7S, JOINT7S)
    kite_al = kite[..., 3]
    line = E.line(NOTCH7S, JOINT7S, *STRING7L) * (1 - name)

    # dots: plum on the light strips, wasabi on the plum one; none under the words, the name, the line or the kite
    busy = np.maximum(np.maximum(name, words), np.maximum(line, kite_al))
    E.dot_field(canvas, tex, np.ones_like(lamp), 1 - dark, np.zeros_like(lamp), busy)

    # the words and the name: plum on the light strips, cloud on the dark one
    ink_colour = C.PLUMf * (1 - dark[..., None]) + C.CLOUDf * dark[..., None]
    ink = np.maximum(name, words)[..., None]
    canvas[:] = canvas * (1 - ink) + ink_colour * (0.94 + 0.06 * np.clip(tex, 0.6, 1.4))[..., None] * ink
    title = open(os.path.join(ROOT, "build", "type_s07_v7.txt"), encoding="utf-8").read()
    info = json.loads(title[title.index("{"):title.rindex("}") + 1])
    s = S07S["slot"]
    left, base_y = info["slots"][0]
    E.word(canvas, E.paper(E.PAPER[PIXELS7]["rgb"]), s["text"], left, base_y + s["rows"] * s["pitch"], s["pitch"], rng)

    # the kite in front of the light; round its edge the light wraps a little (more light, same colour)
    halo = C.blur8(kite_al, KITE7S["halo"] * S)
    canvas[:] = shoulder(canvas * (1 + WRAP * halo * (1 - kite_al))[..., None])
    canvas[:] = canvas * (1 - kite_al[..., None]) + kite[..., :3] * kite_al[..., None]

    # the line: a dark thread against the light, in front of everything
    canvas[:] = canvas * (1 - line[..., None]) + (C.PLUMf * 1.15) * line[..., None]

    np.clip(canvas, 0, 1, out=canvas)
    im = Image.fromarray((canvas * 255 + 0.5).astype(np.uint8), "RGB")
    im.save(os.path.join(C.OUT, "slide-07@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(C.OUT, "slide-07.png"))
    P.guides(small).save(os.path.join(C.OUT, "slide-07-guides.png"))
    print("wrote", os.path.join(C.OUT, "slide-07.png"), "kite", round(KITE7S["scale"], 3),
          "joint", tuple(round(v, 1) for v in JOINT7S), "notch", tuple(round(v, 1) for v in NOTCH7S),
          "lean", round((JOINT7S[0] - NOTCH7S[0]) / (NOTCH7S[1] - JOINT7S[1]), 3))


if __name__ == "__main__":
    slide()

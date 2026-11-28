"""Slide 07, the reveal, SIXTH version (27 Nov 2026): the kite against the light.

"We hold the string. We build the system behind your content."
Hold your content up to the light and the system behind it shows: a kite with the sun behind it, its tissue
glowing, its bamboo frame dark through it. Its line runs down the middle of the slide into the K.

    paper   one sheet of Cool Blue, lit from behind: brightest behind the kite, falling off to the edges;
            its fibres show more where it is brighter, as paper does against a lamp
    dark    everything opaque in front of it: the words, the name, the line (plum)
    accent  "string" in persimmon paper pixels

Geometry and type: build/layout.py, slide 07, SIXTH version. The kite: build/cut_kite_light.py.
Run:  bash build/render_type.sh type_s07          (the type mask, at 2x)
      python build/compose_light.py                ->  out/slide-07.png
The fifth version is build/compose_close.py (mask build/type_s07_v5b.png).
"""
import json, math, os, random, sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C
import compose_photo as P
import compose_end as E          # line, paper, word, dot_field
import compose_sky as SKY        # COOLf

# the light behind the paper, on the sun's bright spot in the kite's tissue; far from it the paper is
# Cool Blue raised to 'deep' (purer, not greyer)
LAMP = {"at": (JOINT7L[0], JOINT7L[1] + 95 * KITE7L["scale"]), "reach": 400.0, "deep": 1.5}
PIXELS = "persimmon"
PAD = 400                        # px at 2x round the slide, so nothing of the kite is lost at an edge
INK = C.PLUMf                    # the words, the name, the line: dark against the light


def kite_layer(kite=None, joint=None):
    """Gemini's backlit kite, cut out, scaled and turned (kite: KITE7L) so the crossing of its sticks
    lands on joint (JOINT7L). RGBA, slide size."""
    KITE, JOINT = kite or KITE7L, joint or JOINT7L
    path = os.path.join(ROOT, "build", "kites", "kite_light.png")
    a = np.asarray(Image.open(path), np.float32) / 255
    info = json.load(open(path.replace(".png", ".json")))
    # the lit tissue on brand Wasabi (Gemini's came out a little warm); sticks and patches keep their place
    rgb = a[..., :3]
    yg = (np.minimum(rgb[..., 0], rgb[..., 1]) - rgb[..., 2]) / np.maximum(rgb.max(2), 1e-3)
    tissue = (a[..., 3] > 0.95) & (yg > 0.35) & (rgb @ C.LUMA > 0.55)
    gain = np.clip(C.WASABIf / np.percentile(rgb[tissue][::5], 80, axis=0), 0.9, 1.35)
    a[..., :3] = np.clip(rgb * gain, 0, 1)
    k = KITE["scale"] * S
    cut = C.transform(a, scale=k, turn=KITE["turn"])
    w0, h0 = round(a.shape[1] * k), round(a.shape[0] * k)
    t = math.radians(KITE["turn"])
    dx, dy = info["joint"][0] * k - w0 / 2, info["joint"][1] * k - h0 / 2
    jx = cut.shape[1] / 2 + dx * math.cos(t) + dy * math.sin(t)
    jy = cut.shape[0] / 2 - dx * math.sin(t) + dy * math.cos(t)
    big = np.zeros((C.CH + 2 * PAD, C.CW + 2 * PAD, 4), np.float32)
    x0, y0 = round(JOINT[0] * S - jx) + PAD, round(JOINT[1] * S - jy) + PAD
    xa, ya = max(x0, 0), max(y0, 0)
    xb, yb = min(x0 + cut.shape[1], big.shape[1]), min(y0 + cut.shape[0], big.shape[0])
    big[ya:yb, xa:xb] = cut[ya - y0:yb - y0, xa - x0:xb - x0]
    big[..., 3] = np.clip(big[..., 3], 0, 1)
    return big[PAD:-PAD, PAD:-PAD]


def slide():
    rng = random.Random(9)
    _, tex = C.ground()                                        # the paper's fibre and creases (~1.0)
    yy, xx = np.mgrid[:C.CH, :C.CW]
    lamp = np.exp(-((xx / S - LAMP["at"][0]) ** 2 + (yy / S - LAMP["at"][1]) ** 2) / (2 * LAMP["reach"] ** 2)).astype(np.float32)
    # the sheet against the lamp: Cool Blue at the edges, almost Cloud behind the kite; thick fibres
    # stop more light, so the grain is stronger where the light is
    far = SKY.COOLf ** LAMP["deep"]                            # Cool Blue, a little deeper where the light is weakest
    base = far + (C.CLOUDf * 1.01 - far) * lamp[..., None]
    grain = np.clip(tex, 0.75, 1.3) ** (0.18 + 0.22 * lamp)
    canvas = np.clip(base * grain[..., None], 0, 1).astype(np.float32)

    mask = C.f32(Image.open(os.path.join(ROOT, "build", "type_s07.png")))
    if mask.shape[:2] != (C.CH, C.CW):
        raise ValueError(f"type mask is {mask.shape[1]}x{mask.shape[0]}, expected {C.CW}x{C.CH}")
    name, words = mask[..., 1], mask[..., 0]
    kite = kite_layer()
    kite_al = kite[..., 3]
    line = E.line(NOTCH7L, JOINT7L, *STRING7L) * (1 - name)

    # dots: quiet plum ink, none under the words, the name, the line or the kite
    busy = np.maximum(np.maximum(name, words), np.maximum(line, kite_al))
    one = np.ones_like(lamp)
    E.dot_field(canvas, tex, one, one, np.zeros_like(lamp), busy)

    # the words and the name: plum ink, with a little of the paper's grain through it
    ink = np.maximum(name, words)[..., None]
    canvas[:] = canvas * (1 - ink) + INK * (0.94 + 0.06 * np.clip(tex, 0.6, 1.4))[..., None] * ink
    title = open(os.path.join(ROOT, "build", "type_s07.txt"), encoding="utf-8").read()
    info = json.loads(title[title.index("{"):title.rindex("}") + 1])
    s = S07["slot"]
    left, base_y = info["slots"][0]
    E.word(canvas, E.paper(E.PAPER[PIXELS]["rgb"]), s["text"], left, base_y + s["rows"] * s["pitch"], s["pitch"], rng)

    # the kite in front of the light, a little of the light wrapping round its edges
    halo = C.blur8(kite_al, KITE7L["halo"] * S)
    canvas[:] = canvas + (C.CLOUDf - canvas) * (0.35 * halo * (1 - kite_al))[..., None]
    canvas[:] = canvas * (1 - kite_al[..., None]) + kite[..., :3] * kite_al[..., None]

    # the line: a dark thread against the light, in front of everything
    canvas[:] = canvas * (1 - line[..., None]) + (INK * 1.15) * line[..., None]

    np.clip(canvas, 0, 1, out=canvas)
    im = Image.fromarray((canvas * 255 + 0.5).astype(np.uint8), "RGB")
    im.save(os.path.join(C.OUT, "slide-07@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(C.OUT, "slide-07.png"))
    P.guides(small).save(os.path.join(C.OUT, "slide-07-guides.png"))
    print("wrote", os.path.join(C.OUT, "slide-07.png"), "joint", tuple(round(v, 1) for v in JOINT7L),
          "notch", tuple(round(v, 1) for v in NOTCH7L))


if __name__ == "__main__":
    slide()

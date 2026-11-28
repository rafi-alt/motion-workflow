"""REJECTED first version of slide 04 (kept for reference; the slide is now build/compose_pinch.py).
The turn: the sky is back, and on the ground there is only the string and a hand.

The ground is the photograph itself (assets/raw/hand_*.jpg, Nano Banana): plum paper, the string,
a hand lifting it, with their real hard shadows. The blue sky sheet is drawn over the top 61.8 %
and carries the headline in plum ink; the words "picked up" are raised off it with a shadow.
Run:  python build/layout.py; render build/type_s04.html to .png at 2x; then
      python build/compose_turn.py [photo] [top dx]   ->  out/slide-04.png
"""
import os, random, sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C
import compose_photo as P
import compose_sky as K

HORIZON = H2               # the sky sheet is torn off on the 0.618 line (834)
# the ground photo: which one, where its top edge sits (units; it is as wide as the slide), and a
# sideways shift. Its top hides under the sky sheet.
GROUND = {"name": "hand_a", "top": 742.0, "dx": 0.0}
PINCH = (730.0, 980.0)     # centre of the pool of light on the ground (units)
REACH = 430.0              # how far that light carries before the ground falls to Ink
LIFT = {"turn": 2.0, "up": 4.0, "shadow": (13.0, 19.0), "soft": 7.0}      # how "picked up" leaves the page


def ground_photo():
    """The photo, as wide as the slide, on a slide-sized sheet of its own paper colour."""
    im = Image.open(C.raw(GROUND["name"])).convert("RGB")
    im = im.resize((C.CW, round(im.height * C.CW / im.width)), Image.LANCZOS)
    a = C.f32(im)
    edge = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3)])
    full = np.empty((C.CH, C.CW, 3), np.float32)
    full[:] = np.median(edge, axis=0)                                 # plain sheet above and below the photo
    top = int(GROUND["top"] * S)
    rows = min(a.shape[0], C.CH - top)
    full[top:top + rows] = np.roll(a, int(GROUND["dx"] * S), 1)[:rows]
    return full


def dot_field(canvas, tex, blue, white, busy):
    """Wasabi dots on the ground, clear of the hand, the string and their shadows; plum dots on the sky."""
    keep_out = C.blur8(busy, 15.0 * S) > 0.035
    r = C.GRID_DOT * S
    n = int(r) * 2 + 6
    g = np.arange(n) - n / 2 + 0.5
    for row in range(ROWS):
        for col in range(COLS):
            cx, cy = C.cell_xy(col, row)
            iy, ix = min(int(cy), C.CH - 1), min(int(cx), C.CW - 1)
            on_sky = blue[iy, ix] > 0.99
            if not on_sky and (keep_out[iy, ix] or white[min(iy + int(14 * S), C.CH - 1), ix] > 0.01
                               or white[iy, ix] > 0.01):
                continue
            d = np.hypot(*np.meshgrid(g - (cx - round(cx)), g - (cy - round(cy))))
            a = np.clip(r + 0.5 - d, 0, 1) * (0.20 if on_sky else C.GRID_DOT_ALPHA)
            ink = C.PLUMf if on_sky else C.WASABIf * (0.9 + 0.1 * float(tex[iy, ix]))
            win = C.window(cx, cy, n, n)
            if win:
                c, p = win
                a = a[p][..., None]
                canvas[c] = canvas[c] * (1 - a) + ink * a


def light(canvas, blue):
    """The ground is lit where the hand meets the string and falls to Ink beyond; the sky has its own soft light."""
    yy, xx = np.mgrid[:C.CH, :C.CW]
    x, y = xx / S, yy / S
    ground = 0.44 + 0.68 * np.exp(-((x - PINCH[0]) ** 2 + (y - PINCH[1]) ** 2) / (2 * REACH ** 2))
    sky = 0.74 + 0.32 * np.exp(-((x - 420) ** 2 + (y - 330) ** 2) / (2 * 680.0 ** 2))
    canvas *= np.clip(sky * blue + ground * (1 - blue), 0, 1.08)[..., None]
    np.maximum(canvas, P.INKf * 0.9, out=canvas)


def picked_up(canvas, mask, blue):
    """Raise the lifted line off the sky: turned a little about its left end, with its shadow left behind."""
    ys, xs = np.nonzero(mask > 0.02)
    pad = int(60 * S)
    y0, y1, x0, x1 = ys.min() - pad, ys.max() + pad, max(xs.min() - pad, 0), min(xs.max() + pad, C.CW)
    word = Image.fromarray((mask[y0:y1, x0:x1] * 255).astype(np.uint8), "L")
    w = word.width
    word = word.rotate(LIFT["turn"], Image.BICUBIC, center=(pad, word.height - pad))      # the right end rises
    a = np.asarray(word, np.float32) / 255
    oy = y0 - int(LIFT["up"] * S)
    sh = C.blur8(a, LIFT["soft"] * S) * 0.55
    win = C.clip(x0 + int(LIFT["shadow"][0] * S), oy + int(LIFT["shadow"][1] * S), w, a.shape[0])
    if win:
        c, p = win
        canvas[c] *= 1 - (sh[p] * blue[c])[..., None] * (1 - K.SHADE)
    win = C.clip(x0, oy, w, a.shape[0])
    if win:
        c, p = win
        al = a[p][..., None]
        canvas[c] = canvas[c] * (1 - al) + C.PLUMf * 1.12 * al           # off the page it catches a little more light


def main():
    rng = random.Random(9)
    canvas, busy, _ = P.rebrand(ground_photo(), {"light": "flat"})
    lum = canvas @ C.LUMA
    tex = np.clip(lum / np.maximum(C.lowpass(lum, 260 * S / 2), 1e-3), 0.6, 1.4)
    blue, white = K.sky_sheet(canvas, C.ground()[1], rng, HORIZON)       # the sky sheet has its own paper grain
    dot_field(canvas, tex, blue, white, busy)
    light(canvas, blue)

    m = C.f32(Image.open(os.path.join(ROOT, "build", "type_s04.png")))
    grain = (0.93 + 0.07 * np.clip(tex, 0.6, 1.4))[..., None]
    ink = C.PLUMf * blue[..., None] + C.CLOUDf * (1 - blue[..., None])   # plum ink on the sky, cloud on the ground
    a = m[..., 0:1]
    canvas[:] = canvas * (1 - a) + ink * grain * a
    a = m[..., 1:2]                                                      # the logo, plum on the sky
    canvas[:] = canvas * (1 - a) + C.PLUMf * grain * a
    picked_up(canvas, m[..., 2], blue)

    sheet = C.wasabi_sheet()
    ic = S04["icon"]
    P.word(canvas, sheet, P.SWIPE, ic["right"] - len(C.GLYPHS[P.SWIPE][0]) * ic["pitch"], ic["baseline"], ic["pitch"], rng)

    im = Image.fromarray(np.clip(canvas * 255 + 0.5, 0, 255).astype(np.uint8), "RGB")
    im.save(os.path.join(C.OUT, "slide-04@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(C.OUT, "slide-04.png"))
    P.guides(small).save(os.path.join(C.OUT, "slide-04-guides.png"))
    print("wrote", os.path.join(C.OUT, "slide-04.png"))


if __name__ == "__main__":
    args = sys.argv[1:]
    if args:
        GROUND["name"] = args[0]
    for key, val in zip(("top", "dx"), args[1:]):
        GROUND[key] = float(val)
    main()

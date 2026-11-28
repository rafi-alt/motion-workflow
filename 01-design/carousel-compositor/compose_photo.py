"""Compose a carousel slide from a photographed kite scene on the plum sheet.

The kites are real objects (assets/raw/*.jpg, made with Nano Banana). The brand's bitmap side
stays in what is laid over the photo: the dot field, the paper-pixel words and the swipe mark.
Run:  python build/layout.py, render build/<type>.html to build/<type>.png at 2x and save the
      page title to build/<type>.txt (it carries the slot positions), then
      python build/compose_photo.py <slide> [photo] [suffix] [zoom dx dy]
      ->  out/slide-<slide>[-suffix].png (1080x1350), @2x and -guides
"""
import json, os, random, sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C

# Per slide: its type layout, and its photo with how that sits in the frame (zoom 1 = cover fit;
# dx, dy shift it right / down in units) and how it is lit:
#   "spot": the photo's own fall-off is kept; the sheet inside the light is Plum Noir x pool,
#           and depth darkens the surround further
#   "flat": even light; unevenness is divided out and the whole sheet goes to Plum Noir
PHOTO_SLIDES = {
    "01": {"layout": S01_PHOTO, "type": "type_s01_photo",
           "scene": {"name": "kite_fix_b", "zoom": 1.0, "dx": 45.0, "dy": 0.0, "light": "spot", "pool": 1.5, "depth": 0.25}},
    "02": {"layout": S02, "type": "type_s02",
           "scene": {"name": "s02_a", "zoom": 1.0, "dx": 60.0, "dy": 40.0, "light": "flat"}},
    "03": {"layout": S03, "type": "type_s03",
           "scene": {"name": "s03_b", "zoom": 1.0, "dx": -40.0, "dy": 130.0, "light": "flat"}},
}
DOT_CLEARANCE = 30.0       # dots keep this far from the kites, their strings and torn paper (units)
INKf = np.array(INK, np.float32) / 255

# the swipe cue: two triangles pointing right (the way the carousel moves), on the letters' 7 rows
SWIPE = "»"
C.GLYPHS[SWIPE] = [
    "#....#...",
    "##...##..",
    "###..###.",
    "####.####",
    "###..###.",
    "##...##..",
    "#....#...",
]
# letters the later slides need ("up", "down"), same 5-wide dot matrix as the rest
C.GLYPHS.update({
    "u": [".....", ".....", "#...#", "#...#", "#...#", "#...#", ".###."],
    "p": [".....", ".....", "####.", "#...#", "#...#", "#...#", "####.", "#....", "#...."],
    "w": [".....", ".....", "#...#", "#...#", "#.#.#", "#.#.#", ".#.#."],
})


def scene(sc):
    im = Image.open(C.raw(sc["name"])).convert("RGB")
    k = max(C.CW / im.width, C.CH / im.height) * sc["zoom"]
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    l = (im.width - C.CW) // 2 - round(sc["dx"] * S)
    t = (im.height - C.CH) // 2 - round(sc["dy"] * S)
    a = C.f32(im)
    # a shift past the photo's edge is allowed: the missing strip is plain sheet, mirrored
    pad = ((max(-t, 0), max(t + C.CH - im.height, 0)), (max(-l, 0), max(l + C.CW - im.width, 0)), (0, 0))
    if any(p for side in pad for p in side):
        a = np.pad(a, pad, mode="reflect")
        l, t = l + pad[1][0], t + pad[0][0]
    return np.ascontiguousarray(a[t:t + C.CH, l:l + C.CW])


def rebrand(a, sc):
    """Pull the photo onto the brand colours: the sheet to Plum Noir, the lit tissue to Wasabi.
    Returns the picture, a soft mask of everything that is not plain sheet, and the light on the sheet (0..1)."""
    lum = a @ C.LUMA
    yg = (np.minimum(a[..., 0], a[..., 1]) - a[..., 2]) / np.maximum(a.max(2), 1e-3)
    # the kites, their bamboo and string are yellow or bright; everything else is sheet
    thing = C.blur8(np.maximum(C.smooth(yg, 0.14, 0.30), C.smooth(lum, 0.44, 0.62)), 1.5 * S)
    if sc.get("skin"):                                   # a hand in the picture: brown skin is neither yellow nor
        skin = C.smooth((a[..., 0] - a[..., 2]) / np.maximum(a.max(2), 1e-3), 0.36, 0.46) * (lum > 0.06)   # bright, and
        thing = np.maximum(thing, C.blur8(skin, 1.5 * S))                                                     # must not be re-inked
    w = thing[..., None]
    is_sheet = thing < 0.04
    med = np.median(a[is_sheet][::11], axis=0)
    med_l = float(med @ C.LUMA)

    if sc["light"] == "spot":
        # the light on the sheet, read from the sheet itself (kites and holes left out)
        seen = (is_sheet & (lum > 0.02)).astype(np.float32)
        low = C.lowpass(lum * seen, 70 * S) / np.maximum(C.lowpass(seen, 70 * S), 0.05)
        lit = float(np.percentile(low[is_sheet][::11], 92))             # sheet brightness inside the light
        pool = np.median(a[is_sheet & (low > 0.8 * lit) & (np.abs(lum / lit - 1) < 0.25)][::7], axis=0)
        gain = C.PLUMf * sc.get("pool", 1.5) / pool                     # hue is read where the sheet is lit
        light = np.clip(low / lit, 0.0, 1.0)
        local = lum / np.maximum(low, 1e-3)
        a = a * (1 - sc.get("depth", 0.25) * (1 - light) ** 1.2)[..., None]   # deepen the dark around the light
    else:
        plain = (is_sheet & (np.abs(lum / med_l - 1) < 0.30)).astype(np.float32)
        low = C.lowpass(lum * plain, 200 * S) / np.maximum(C.lowpass(plain, 200 * S), 0.05)
        a = a / np.clip(low / med_l, 0.75, 1.35)[..., None]
        gain = C.PLUMf / med
        light = np.ones_like(lum)
        local = (a @ C.LUMA) / med_l

    out = a * (np.clip(gain, 0.4, 2.6) * (1 - w) + w)
    out = np.maximum(out, INKf * 1.1 * (1 - w))          # the dark stays Ink, never dead black

    # the kites: nudge their lit tissue to brand wasabi without flattening the wrinkles
    tissue = (yg > 0.35) & (lum > 0.45)
    if tissue.sum() > 2000:
        ref = np.percentile(a[tissue][::7], 80, axis=0)
        wk = C.smooth(yg, 0.20, 0.40)[..., None]
        out = out * (1 - wk) + np.clip(out * np.clip(C.WASABIf / ref, 0.9, 1.12), 0, 1) * wk
        # hard light washes the tissue's highlights toward white: hold them yellow-green
        out[..., 2] -= wk[..., 0] * 0.7 * np.maximum(out[..., 2] - 0.6 * out[..., 1], 0)
    out = np.clip(out, 0, 1).astype(np.float32)
    if sc["light"] == "spot":
        # the near-black corners carry amplified JPEG speckle: smooth the sheet where it is dark
        soft = C.f32(Image.fromarray((out * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.5 * S)))
        k = ((1 - thing) * C.smooth(0.35 - light, 0.0, 0.2))[..., None]
        out = out * (1 - k) + soft * k
    # not plain sheet: the kites, plus torn flaps, holes and hard shadows
    rough = C.smooth(np.abs(C.blur8(np.clip(local / 2, 0, 1), 3 * S) - 0.5), 0.16, 0.30)
    return out, np.maximum(thing, rough), light.astype(np.float32)


def dot_field(canvas, tex, busy, light):
    """The brand dot field, kept off the kites and torn paper, dimming with the light."""
    keep_out = C.blur8(busy, DOT_CLEARANCE * 0.5 * S) > 0.035
    r = C.GRID_DOT * S
    n = int(r) * 2 + 6
    g = np.arange(n) - n / 2 + 0.5
    for row in range(ROWS):
        for col in range(COLS):
            cx, cy = C.cell_xy(col, row)
            iy, ix = min(int(cy), C.CH - 1), min(int(cx), C.CW - 1)
            if keep_out[iy, ix]:
                continue
            d = np.hypot(*np.meshgrid(g - (cx - round(cx)), g - (cy - round(cy))))
            a = np.clip(r + 0.5 - d, 0, 1) * C.GRID_DOT_ALPHA * (0.3 + 0.7 * float(light[iy, ix]))
            win = C.window(cx, cy, n, n)
            if win:
                c, p = win
                a = a[p][..., None]
                canvas[c] = canvas[c] * (1 - a) + C.WASABIf * (0.9 + 0.1 * tex[c][..., None]) * a


def word(canvas, sheet, text, x, baseline, pitch, rng):
    """A word in paper pixels, its left edge at x and its baseline at `baseline` (units)."""
    C.TEXT_BIT = pitch
    return C.bits(canvas, sheet, text, x, baseline, rng)


def guides(im):
    g = im.convert("RGBA")
    ov = Image.new("RGBA", g.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    blue = (215, 239, 255, 215)
    font = ImageFont.truetype(os.path.join(ROOT, "assets", "fonts", "FunnelSans.ttf"), 21)
    for x, lab in ((V1, "0.382"), (V2, "0.618")):
        d.line([(x, 0), (x, H)], fill=blue, width=2)
        d.text((x + 8, H - 34), lab, font=font, fill=blue)
    for y, lab in ((H1, "0.382"), (H2, "0.618")):
        d.line([(0, y), (W, y)], fill=blue, width=2)
        d.text((W - 66, y + 6), lab, font=font, fill=blue)
    for x in (V1, V2):
        for y in (H1, H2):
            d.ellipse([x - 7, y - 7, x + 7, y + 7], outline=blue, width=2)
    return Image.alpha_composite(g, ov).convert("RGB")


def main(slide, name):
    rng = random.Random(9)
    layout, sc = slide["layout"], slide["scene"]
    canvas, busy, light = rebrand(scene(sc), sc)
    lum = canvas @ C.LUMA
    tex = np.clip(lum / np.maximum(C.lowpass(lum, 260 * S / 2), 1e-3), 0.6, 1.4)
    dot_field(canvas, tex, busy, light)
    C.type_layer(canvas, tex, os.path.join(ROOT, "build", slide["type"] + ".png"))
    sheet = C.wasabi_sheet()

    if "bits" in layout:                              # a paper-pixel line of its own (slide 01)
        b = layout["bits"]
        word(canvas, sheet, b["text"], b["x"], b["baseline"], b["pitch"], rng)
    if "slot" in layout:                              # a paper-pixel word inside the headline
        s = layout["slot"]
        title = open(os.path.join(ROOT, "build", slide["type"] + ".txt"), encoding="utf-8").read()
        left, base = json.loads(title[title.index("{"):title.rindex("}") + 1])["slots"][0]
        word(canvas, sheet, s["text"], left, base + s["rows"] * s["pitch"], s["pitch"], rng)
        for dx, dy, turn in s.get("loose", []):          # pixels of the word that have come loose
            px = s["pitch"] * S
            al, (cx, cy) = C.quad((left + dx) * S, (base + dy) * S, px * 0.9, turn, 0.4, rng)
            C.cast(canvas, al, cx, cy, 1.6 * S, 2.2 * S, 1.2 * S, 0.45)
            sy, sx = rng.randrange(sheet.shape[0] - 60), rng.randrange(sheet.shape[1] - 60)
            C.paste(canvas, np.dstack([sheet[sy:sy + al.shape[0], sx:sx + al.shape[1]], al]), cx, cy)
    ic = layout["icon"]                               # the swipe mark, flush with the right margin
    word(canvas, sheet, SWIPE, ic["right"] - len(C.GLYPHS[SWIPE][0]) * ic["pitch"], ic["baseline"], ic["pitch"], rng)

    os.makedirs(C.OUT, exist_ok=True)
    im = Image.fromarray(np.clip(canvas * 255 + 0.5, 0, 255).astype(np.uint8), "RGB")
    im.save(os.path.join(C.OUT, name + "@2x.png"))
    small = im.resize((W, H), Image.LANCZOS)
    small.save(os.path.join(C.OUT, name + ".png"))
    guides(small).save(os.path.join(C.OUT, name + "-guides.png"))
    print("wrote", os.path.join(C.OUT, name + ".png"))


if __name__ == "__main__":
    args = sys.argv[1:]
    slide = PHOTO_SLIDES[args[0] if args else "01"]
    name = "slide-" + (args[0] if args else "01")
    if len(args) > 1:
        slide["scene"]["name"] = args[1]
    if len(args) > 2:
        name += "-" + args[2]
    for key, val in zip(("zoom", "dx", "dy"), args[3:]):
        slide["scene"][key] = float(val)
    main(slide, name)

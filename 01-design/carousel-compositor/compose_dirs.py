"""Slide 07, new directions (27 Nov 2026). The user on v7 (v6's card on slide 04's strips): "Dont just copy
what you did previously man". So neither v6's centred card nor slide 04's vertical strips.

  b   The system behind: a patang so close it fills the slide, held up against the sun. Its tissue panels
      are the brand's colours; its bamboo frame shows through them: the system behind the content.
      The kite: build/patang.py (drawn in code, so it stays sharp this big).

Run:  python build/compose_dirs.py b [--bare]   ->  out/slide-07-dir-b.png  (--bare: no type, for the geometry)
"""
import json, math, os, random, sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layout import *  # noqa: F401,F403
import compose as C
import compose_end as E
import patang as K

# ---- b: the system behind ---------------------------------------------------------------------------
# the crossing right of the middle, turned 8 deg: the spine runs down between the explanation (bottom left)
# and the name (bottom right), the nose stands clear of the headline (top left)
# (searched for the most room: 70 units past the hem to the headline, 58 from the spine to the explanation
# and to the name, the bottom left corner 160 inside the kite. The first frame's (690, 490, 3.1) left a
# sliver of sky in that corner.)
POSE_B = {"joint": (680.0, 600.0), "scale": 3.5, "turn": 9.0}
# a patang of four tissues, the cap split by the spine as many are: the whole palette, Cloud for the line's
# own colour elsewhere in the set and Ink for nothing
PANELS_B = {"cap_left": "plum", "cap_right": "jade", "left": "persimmon", "right": "wasabi"}
# the bridle: two legs from the crossing and from the spine lower down, tied in front of the kite; the
# line runs from the knot to the K (lean 0.23, between the K's shoulder 0.069 and the P 0.281)
BRIDLE_B = {"knot": (46.0, 60.0), "low": (0.0, 130.0)}          # kite units; its lower leg ends above the name
LINE_B = (3.0, 2.4)                                            # the line's width at the K and at the knot
SUN_B = {"at": (40.0, 90.0), "reach": 520.0, "disc": 130.0}  # behind the kite (kite units from the crossing);
                                                              # 430 left the explanation's far corner at 3.9:1
                                                              # reach and the sun's own glow (disc), in units


def shoulder(x, knee=0.80):
    return np.where(x < knee, x, knee + (1 - knee) * np.tanh((x - knee) / (1 - knee)))


def direction_b(bare=False):
    _, tex = C.ground()
    pose = K.Pose(**POSE_B)
    sun = pose.units([SUN_B["at"]])[0]
    yy, xx = np.mgrid[:C.CH, :C.CW]
    r2 = (xx / S - sun[0]) ** 2 + (yy / S - sun[1]) ** 2
    lamp = np.exp(-r2 / (2 * SUN_B["reach"] ** 2)).astype(np.float32)
    disc = np.exp(-r2 / (2 * SUN_B["disc"] ** 2)).astype(np.float32)          # the sun itself, a hot spot in the tissue
    # the sky: Cool Blue, brighter toward the sun
    sky = E.PAPER["cool"]["rgb"] * (0.80 + 0.36 * lamp)[..., None] * (np.clip(tex, 0.75, 1.3) ** 0.3)[..., None]
    canvas = shoulder(sky).astype(np.float32)
    colours = {k: E.PAPER[v]["rgb"] for k, v in PANELS_B.items()}
    # far from the sun the tissue still passes 0.8 of the light: plum type on the persimmon's far corner
    # needs it (0.52 there gave 1.9:1)
    rgb, alpha, frame = K.render(pose, colours, tex, lamp, gain=(0.80, 1.30))
    hot = (disc * (1 - frame))[..., None]
    rgb = shoulder(rgb * (1 + 0.75 * hot) + 0.10 * hot)                         # a warm bloom, not a white ball
    wrap = C.blur8(alpha, 14 * S) * (1 - alpha)
    canvas = shoulder(canvas * (1 + 0.25 * wrap)[..., None])
    canvas = canvas * (1 - alpha[..., None]) + rgb * alpha[..., None]

    if not bare:
        mask = C.f32(Image.open(os.path.join(ROOT, "build", "type_s07_b.png")))
        name, words = mask[..., 1], mask[..., 0]
        knot, joint, low = pose.units([BRIDLE_B["knot"], (0.0, 0.0), BRIDLE_B["low"]])
        line = E.line(NOTCH7B, tuple(knot), *LINE_B) * (1 - name)
        legs = np.maximum(E.line(tuple(knot), tuple(joint), 1.8, 1.8), E.line(tuple(knot), tuple(low), 1.8, 1.8))
        yy2, xx2 = np.mgrid[:C.CH, :C.CW]
        tie = np.clip(4.2 - np.hypot(xx2 / S - knot[0], (yy2 / S - knot[1]) * 1.3), 0, 1).astype(np.float32)  # the knot
        thread = np.maximum.reduce([line, legs, tie])
        # the brand's dots on the sky only, clear of the type
        busy = np.maximum.reduce([alpha, name, words, thread])
        E.dot_field(canvas, tex, np.ones_like(lamp), 1 - alpha, np.zeros_like(lamp), busy)
        ink = np.maximum(name, words)[..., None]
        canvas = canvas * (1 - ink) + C.PLUMf * (0.94 + 0.06 * np.clip(tex, 0.6, 1.4))[..., None] * ink
        title = open(os.path.join(ROOT, "build", "type_s07_b.txt"), encoding="utf-8").read()
        left, base_y = json.loads(title[title.index("{"):title.rindex("}") + 1])["slots"][0]
        s = S07_B["slot"]
        canvas = np.ascontiguousarray(canvas, np.float32)
        E.word(canvas, E.paper(E.PAPER["persimmon"]["rgb"]), s["text"], left, base_y + s["rows"] * s["pitch"],
               s["pitch"], random.Random(9))
        # the line and the bridle: dark threads against the light, in front of the kite
        canvas = canvas * (1 - thread[..., None]) + (C.PLUMf * 0.9) * thread[..., None]
        print("knot", tuple(round(v) for v in knot), "lean", round((knot[0] - NOTCH7B[0]) / (NOTCH7B[1] - knot[1]), 3))

    out = os.path.join(C.OUT, "slide-07-dir-b.png")
    im = Image.fromarray((np.clip(canvas, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    im.save(out.replace(".png", "@2x.png"))
    im.resize((W, H), Image.LANCZOS).save(out)
    for name, p in (("nose", K.NOSE), ("left", K.LEFT), ("right", K.RIGHT), ("foot", K.FOOT), ("joint", (0, 0))):
        print(name, tuple(round(v) for v in pose.units([p])[0]))
    print("wrote", out)


# ---- a: all eight, held ------------------------------------------------------------------------------
# On slide 02 the eight were lost: no two the same way, loose lines. Here every line is taut and runs
# from one knot; each kite leans along its own line. Fanned out from the knot (deg from straight up),
# how far along its line it flies (units), its size (1 = 165 units across). Near and far alternate so
# neighbours do not crowd; the wasabi kite, the one held on 04 to 06, is the nearest and biggest.
FAN_A = [
    ("dots", 8.0, 560, 0.70),
    ("band", 15.7, 700, 0.74),
    ("diamond", 23.4, 520, 0.80),
    ("split", 31.1, 900, 0.76),
    ("wasabi", 38.9, 640, 1.15),
    ("border", 46.6, 1000, 0.80),
    ("stripes", 54.3, 760, 0.86),
    ("panels", 62.0, 930, 0.90),
]
LEAN_A = 0.7                     # how much of its line's angle a kite leans (all of it looked like falling)


def cutout(name):
    """A kite of slide 02, its spine's own lean (deg, nose right +) and where its body's middle is (px)."""
    im = np.asarray(Image.open(os.path.join(ROOT, "build", "kites", "k_" + name + ".png")), np.float32) / 255
    al = im[..., 3] > 0.5
    ys, xs = np.nonzero(al)
    top = xs[ys <= ys.min() + 6].mean(), ys.min()
    low = xs[ys >= ys.max() - 6].mean(), ys.max()
    lean = math.degrees(math.atan2(top[0] - low[0], low[1] - top[1]))
    body = al[: int(ys.min() + 0.72 * (ys.max() - ys.min()))]                 # without the tail
    by, bx = np.nonzero(body)
    return im, lean, (bx.mean(), by.mean())


def direction_a(bare=False):
    import compose_sky as SKY
    rng = random.Random(9)
    canvas, tex = C.ground()
    blue, white = SKY.sky_sheet(canvas, tex, rng, horizon=GROUND7A)
    SKY.dot_field(canvas, tex, blue, white)

    placed = []
    for name, ang, dist, size in FAN_A:
        im, lean, mid = cutout(name)
        t = math.radians(ang)
        at = (KNOT7A[0] + dist * math.sin(t), KNOT7A[1] - dist * math.cos(t))
        turn = lean - LEAN_A * ang                     # PIL turns counter-clockwise
        k = 165 * size * S / (max(im.shape[:2]) / 1.55)
        # paste so the body's middle lands on `at`: offset of the middle from the picture's centre, turned
        dx, dy = (mid[0] - im.shape[1] / 2) * k, (mid[1] - im.shape[0] / 2) * k
        r = math.radians(turn)
        ox, oy = dx * math.cos(r) + dy * math.sin(r), -dx * math.sin(r) + dy * math.cos(r)
        cut = C.transform(im, scale=k, turn=turn)
        placed.append((name, cut, at, (at[0] - ox / S, at[1] - oy / S), size))
    lift = 34.0
    for name, cut, at, centre, size in placed:                     # every line, taut, from the knot
        C.thread(canvas, [KNOT7A, at], 2.2, lift * 0.25)
    C.thread(canvas, [NOTCH7A, KNOT7A], 3.0, 2.0)                  # the one string into the K
    for name, cut, at, centre, size in placed:                     # shadows on the sky, then the kites
        pad = int(lift * 0.5 * S) + 4
        sh = C.blur8(np.pad(cut[..., 3], pad), (1.2 + lift * 0.11) * S) * 0.92
        win = C.window((centre[0] + lift * 0.62) * S, (centre[1] + lift * 0.95) * S, sh.shape[1], sh.shape[0])
        if win:
            c, p = win
            canvas[c] *= 1 - (sh[p] * blue[c])[..., None] * (1 - SKY.SHADE)
    for name, cut, at, centre, size in placed:
        C.paste(canvas, cut, centre[0] * S, centre[1] * S)
    # the knot: a few turns of thread
    kn = C.f32(Image.new("L", (1, 1)))
    yy, xx = np.mgrid[:C.CH, :C.CW]
    d = np.hypot(xx / S - KNOT7A[0], (yy / S - KNOT7A[1]) * 1.25)
    knot = np.clip(5.5 - d, 0, 1)[..., None]
    canvas[:] = canvas * (1 - knot) + C.CLOUDf * 0.92 * knot
    SKY.SUN = (620.0, 380.0)
    SKY.light(canvas, blue)
    np.maximum(canvas, (np.array((23, 13, 18), np.float32) / 255) * 0.9, out=canvas)

    if not bare:
        m = C.f32(Image.open(os.path.join(ROOT, "build", "type_s07_a.png")))
        grain = (0.93 + 0.07 * np.clip(tex, 0.6, 1.4))[..., None]
        words, name_ = m[..., 0:1], m[..., 1:2]
        sky = blue[..., None]
        ink = C.PLUMf * sky + C.CLOUDf * (1 - sky)
        canvas[:] = canvas * (1 - words) + ink * grain * words
        canvas[:] = canvas * (1 - name_) + C.WASABIf * grain * name_
        title = open(os.path.join(ROOT, "build", "type_s07_a.txt"), encoding="utf-8").read()
        left, base_y = json.loads(title[title.index("{"):title.rindex("}") + 1])["slots"][0]
        s = S07_A["slot"]
        E.word(canvas, E.paper(E.PAPER["persimmon"]["rgb"]), s["text"], left, base_y + s["rows"] * s["pitch"],
               s["pitch"], rng)
        # the string runs into the K over the name, as on 06
        C.thread(canvas, [(NOTCH7A[0], NOTCH7A[1] - 0.5), (NOTCH7A[0] + 0.12 * 40, NOTCH7A[1] - 40)], 3.0, 0.0)

    out = os.path.join(C.OUT, "slide-07-dir-a.png")
    im = Image.fromarray((np.clip(canvas, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    im.save(out.replace(".png", "@2x.png"))
    im.resize((W, H), Image.LANCZOS).save(out)
    print("knot", tuple(round(v, 1) for v in KNOT7A), "notch", tuple(round(v, 1) for v in NOTCH7A))
    print("wrote", out)


if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "b"
    {"a": direction_a, "b": direction_b}[which](bare="--bare" in sys.argv)

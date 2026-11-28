"""A patang drawn in code, held up against the light (slide 07, direction B, 27 Nov 2026).

Tissue panels in the brand's colours glued on a bamboo frame: the spine runs nose to foot, the bow arcs
through the crossing to the wing tips. With the sun behind it the tissue glows and everything thicker
shows dark through it: the sticks, the lashing, and wherever the tissue is doubled (the seams between
panels, the tape at the corners, the hem folded over the edge thread).

Kite units: the crossing of the sticks at (0, 0), y down. Measured off Gemini's backlit kite
(build/kites/kite_light.png): nose 130 above the crossing, wing tips 330 out and 160 down, foot 460 down.
"""
import math

import numpy as np
from PIL import Image, ImageDraw

import compose as C
from layout import W, H, S

NOSE, LEFT, RIGHT, FOOT = (0.0, -130.0), (-330.0, 160.0), (330.0, 160.0), (0.0, 460.0)
BOW_C = (0.0, -160.0)            # the bow's quadratic control point: so it passes through the crossing
FLAP = [(-64.0, 446.0), (64.0, 446.0), (0.0, 528.0)]      # the little tail flap glued on at the foot
CUT = 318.0                      # where the foot patch's seam runs across (kite units down)
STICK = {"spine": (5.6, 4.2), "bow": 4.2}                  # widths (kite units): spine at nose and foot, bow
SS = 2                           # supersampling for the drawn masks


def bow(n=96):
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2 = (np.array(v) for v in (LEFT, BOW_C, RIGHT))
    return (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t ** 2 * p2


class Pose:
    """Where the kite is on the slide: its crossing (units), its scale (units per kite unit), its turn (deg,
    clockwise on the slide)."""

    def __init__(self, joint, scale, turn):
        self.joint, self.scale, self.turn = joint, scale, turn
        t = math.radians(turn)
        self.c, self.s = math.cos(t), math.sin(t)

    def units(self, pts):
        pts = np.asarray(pts, np.float64).reshape(-1, 2)
        x = self.joint[0] + self.scale * (pts[:, 0] * self.c - pts[:, 1] * self.s)
        y = self.joint[1] + self.scale * (pts[:, 0] * self.s + pts[:, 1] * self.c)
        return np.stack([x, y], 1)

    def px(self, pts):
        return self.units(pts) * S * SS


def _canvas():
    return Image.new("L", (C.CW * SS, C.CH * SS), 0)


def _done(im):
    return np.asarray(im.resize((C.CW, C.CH), Image.BOX), np.float32) / 255


def poly(pose, pts):
    im = _canvas()
    ImageDraw.Draw(im).polygon([tuple(p) for p in pose.px(pts)], fill=255)
    return _done(im)


def stroke(pose, pts, width):
    """A line through pts (kite units), width in kite units, round ends."""
    im = _canvas()
    d = ImageDraw.Draw(im)
    p = [tuple(q) for q in pose.px(pts)]
    w = max(1, round(width * pose.scale * S * SS))
    d.line(p, fill=255, width=w, joint="curve")
    for q in (p[0], p[-1]):
        d.ellipse([q[0] - w / 2, q[1] - w / 2, q[0] + w / 2, q[1] + w / 2], fill=255)
    return _done(im)


def tapered(pose, a, b, w0, w1):
    """A straight stick from a to b (kite units) whose width runs from w0 to w1."""
    (ax, ay), (bx, by) = a, b
    d = math.hypot(bx - ax, by - ay)
    nx, ny = -(by - ay) / d, (bx - ax) / d
    pts = [(ax + nx * w0 / 2, ay + ny * w0 / 2), (bx + nx * w1 / 2, by + ny * w1 / 2),
           (bx - nx * w1 / 2, by - ny * w1 / 2), (ax - nx * w0 / 2, ay - ny * w0 / 2)]
    return poly(pose, pts)


def panels(pose, colours):
    """Masks of the tissue panels: cap (above the bow), left and right (under it, either side of the
    spine), foot (the patch across the bottom corner) and flap. Later ones lie over earlier ones."""
    b = bow()
    half = len(b) // 2
    k = (FOOT[1] - CUT) / (FOOT[1] - LEFT[1])
    out = {
        "cap": poly(pose, [LEFT, NOSE, RIGHT] + [tuple(p) for p in b[::-1]]),
        "cap_left": poly(pose, [LEFT, NOSE, (0.0, 0.0)] + [tuple(p) for p in b[half::-1]]),
        "cap_right": poly(pose, [NOSE, RIGHT] + [tuple(p) for p in b[:half - 1:-1]] + [(0.0, 0.0)]),
        "left": poly(pose, [tuple(p) for p in b[:half + 1]] + [(0.0, 0.0), FOOT]),
        "right": poly(pose, [(0.0, 0.0)] + [tuple(p) for p in b[half:]] + [FOOT]),
        "foot": poly(pose, [(LEFT[0] * k, CUT), (RIGHT[0] * k, CUT), FOOT]),
        "flap": poly(pose, FLAP),
    }
    return {n: m for n, m in out.items() if n in colours}


def doubled(pose):
    """Where the tissue is two layers: the hem round the edge, the seam over the foot patch, tape at the
    nose and the wing tips, a patch where the bow is tied to the spine. 0..1."""
    k = (FOOT[1] - CUT) / (FOOT[1] - LEFT[1])
    hem = stroke(pose, [LEFT, NOSE, RIGHT, FOOT, LEFT], 9.0)
    seam = stroke(pose, [(LEFT[0] * k, CUT), (RIGHT[0] * k, CUT)], 8.0)
    tape = np.zeros_like(hem)
    for (cx, cy), turn in ((NOSE, 0.0), (LEFT, -62.0), (RIGHT, 62.0), (FOOT, 180.0)):
        t = math.radians(turn)
        sq = [(-26, -8), (26, -8), (26, 46), (-26, 46)]
        pts = [(cx + x * math.cos(t) - y * math.sin(t), cy + x * math.sin(t) + y * math.cos(t)) for x, y in sq]
        tape = np.maximum(tape, poly(pose, pts))
    patch = poly(pose, [(-20, -22), (20, -22), (20, 26), (-20, 26)])
    # tape is thinner paper than the tissue: it darkens it about half as much as a second sheet
    return np.clip(np.maximum.reduce([hem, seam, 0.5 * tape, 0.6 * patch]), 0, 1)


NODES = {"spine": (-74.0, 96.0, 268.0, 424.0), "bow": (0.16, 0.34, 0.66, 0.84)}   # bamboo nodes: v down the
                                                                                  # spine, t along the bow


def sticks(pose):
    """The frame: spine and bow with their bamboo nodes, and the lashing where they cross."""
    spine = tapered(pose, (NOSE[0], NOSE[1] - 3), (FOOT[0], FOOT[1] + 58), *STICK["spine"])
    b = bow()
    bw = stroke(pose, [tuple(p) for p in b], STICK["bow"])
    for v in NODES["spine"]:                                   # a node is a little thicker for a short way
        w = STICK["spine"][0] + (STICK["spine"][1] - STICK["spine"][0]) * (v - NOSE[1]) / (FOOT[1] - NOSE[1])
        spine = np.maximum(spine, stroke(pose, [(0.0, v - 1.6), (0.0, v + 1.6)], w + 1.8))
    for t in NODES["bow"]:
        i = int(t * (len(b) - 1))
        d = b[i + 1] - b[i - 1]
        d = d / np.hypot(*d) * 1.6
        bw = np.maximum(bw, stroke(pose, [tuple(b[i] - d), tuple(b[i] + d)], STICK["bow"] + 1.6))
    # the lashing: thread wound crosswise over the crossing, a small knot of it, not a block
    lash = np.maximum.reduce([stroke(pose, [(-3.6, -3.6), (3.6, 3.6)], 2.6), stroke(pose, [(-3.6, 3.6), (3.6, -3.6)], 2.6),
                              stroke(pose, [(-1.5, 0), (1.5, 0)], 7.5)])
    return np.maximum.reduce([spine, bw, lash]), spine, bw


def shoulder(x, knee=0.80):
    return np.where(x < knee, x, knee + (1 - knee) * np.tanh((x - knee) / (1 - knee)))


def render(pose, colours, tex, lamp, gain=(0.70, 1.28)):
    """The kite against the light. colours: panel -> rgb. lamp: 0..1 field (the sun behind). Returns the
    kite's colour (slide size), its alpha (tissue and sticks), and the sticks' mask."""
    masks = panels(pose, colours)
    rgb = np.zeros((C.CH, C.CW, 3), np.float32)
    alpha = np.zeros((C.CH, C.CW), np.float32)
    for name, m in masks.items():
        rgb = rgb * (1 - m[..., None]) + np.asarray(colours[name], np.float32) * m[..., None]
        alpha = np.maximum(alpha, m)
    two = doubled(pose) * alpha
    # light through two sheets: deeper and a little darker, but a dark sheet doubled is not black
    rgb = rgb * (1 - two[..., None]) + (rgb * (0.56 + 0.40 * rgb)) * two[..., None]
    light = (gain[0] + (gain[1] - gain[0]) * lamp)[..., None]
    fibre = (np.clip(tex, 0.7, 1.35) ** (0.35 + 0.45 * lamp))[..., None]                   # fibres show in the light
    rgb = shoulder(rgb * light * fibre)
    # the thread round the edge, inside the folded hem: a thin dark line through one sheet
    edge_thread = stroke(pose, [LEFT, NOSE, RIGHT, FOOT, LEFT], 1.3) * alpha
    rgb = rgb * (1 - 0.55 * edge_thread[..., None])
    frame, spine, bw = sticks(pose)
    # backlit bamboo: dark, warm, a little amber light through its thin edges
    core = np.asarray((0.15, 0.10, 0.06), np.float32) * (0.85 + 0.3 * lamp)[..., None]
    rim = np.clip(frame - C.blur8(frame, 1.2 * S) * 0.0, 0, 1)
    rgb = rgb * (1 - frame[..., None]) + core * frame[..., None]
    edge = np.clip(C.blur8(frame, 0.9 * S) - frame * 0.82, 0, 1) * alpha
    rgb = rgb * (1 - 0.6 * edge[..., None]) + np.asarray((0.42, 0.28, 0.10), np.float32) * 0.6 * edge[..., None]
    alpha = np.maximum(alpha, frame)
    return np.clip(rgb, 0, 1), alpha, frame

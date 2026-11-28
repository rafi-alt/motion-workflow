"""Composite and encode the Saizuddin pilot.
Per frame: plate (decode -> paint-out -> push-in warp -> grade) then layers in order
card -> super -> captions -> ring (with its title clipped inside) -> end card.
The ring is drawn here, not in the browser, so its edge stays concentric with the wall's painted rings:
centres come from setup.json ring_centre mapped through each shot's crop and push-in.

Usage:
  python -I pilot_build.py --stills 0,140,200,630,700,1000,4100,5100   -> review/pilot/frames/f<t>.png
  python -I pilot_build.py --strip 600:740:6                           -> frames 600,606,... as a contact sheet
  python -I pilot_build.py --encode                                     -> renders/<video>_video.mp4 (no audio)
"""
import argparse
import json
import math
import os
import subprocess
import sys
import time

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import graph_parts as GP
from pilot_lib import (EDL_PATH, PILOT, PROJ, FFMPEG, OW, OH, read_shot, load_track, push_zoom, to_output, render_plate,
                       make_lut, PaintOut, ease_inout, ease_out, ease_in)

sys.stdout.reconfigure(encoding="utf-8")
SETUP = os.path.join(PILOT, "setup")
GFX = os.path.join(PILOT, "gfx")
edl = json.load(open(EDL_PATH, encoding="utf-8"))
setup = json.load(open(os.path.join(SETUP, "setup.json")))
SHOTS = setup["shots"]
SETUPS = setup["setups"]
EV = edl["events"]
TOTAL = edl["total_frames"]

# ---------------------------------------------------------------- motion constants (frames at 59.94 fps)
ENTER = 24        # 400 ms text entrance
RISE = 24         # px, text rises into place
PANEL_SUPER = 24  # 400 ms super panel reveal
PANEL_CARD = 30   # 500 ms card reveal
EXIT = 16         # 260 ms exit (about 65% of the entrance)
CAP_IN, CAP_OUT = 4, 3
SHADOW = dict(dy=16, sigma=20, alpha=0.18, bgr=(64, 32, 0))  # 0 16px 40px rgba(0,32,64,.18)

# ring gradient, from the approved style frames (sRGB stops)
STOPS_R = np.float32([0, 760, 1350, 1900])
STOPS_BGR = np.float32([[0xA0, 0x61, 0x00], [0xDA, 0x90, 0x00], [0xC0, 0xAF, 0x3F], [0x4E, 0xCE, 0xA4]])
LINES = [(560, 0.22), (940, 0.18), (1380, 0.14)]  # radius, white alpha; 2 px wide

YY, XX = np.mgrid[0:OH, 0:OW].astype(np.float32)
CORNERS = [(0, 0), (OW, 0), (0, OH), (OW, OH)]

# ---------------------------------------------------------------- layers
LAY = json.load(open(os.path.join(GFX, "layers.json")))


def load_layer(name):
    im = cv2.imread(os.path.join(GFX, name + ".png"), cv2.IMREAD_UNCHANGED).astype(np.float32)
    a = im[..., 3:4] / 255.0
    pm = np.concatenate([im[..., :3] * a, a], axis=2)  # premultiplied BGRA, so sub-pixel shifts don't fringe
    L = LAY[name]
    return {"pm": pm, "x": L["x"], "y": L["y"], "w": L["w"], "h": L["h"]}


LAYERS = {n: load_layer(n) for n in LAY}


def shifted(L, dx=0.0, dy=0.0):
    """Layer pixels translated by a fractional offset; returns (pm, x0, y0) on an integer grid."""
    ix, iy = math.floor(dx), math.floor(dy)
    fx, fy = dx - ix, dy - iy
    pm = L["pm"]
    if fx or fy:
        pad = cv2.copyMakeBorder(pm, 1, 0, 1, 0, cv2.BORDER_CONSTANT, value=0)
        M = np.float32([[1, 0, fx], [0, 1, fy]])
        pm = cv2.warpAffine(pad, M, (pad.shape[1], pad.shape[0]), flags=cv2.INTER_LINEAR,
                            borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        return pm, L["x"] + ix - 1, L["y"] + iy - 1
    return pm, L["x"] + ix, L["y"] + iy


def comp(dst, pm, x0, y0, opacity=1.0, clip_x=None, clip_y=None, mult=None):
    """Premultiplied 'over' onto dst (float32 BGR). clip_x / clip_y = visible (from, to) span in output px;
    mult = optional per-pixel opacity array the size of pm."""
    if opacity <= 0:
        return
    h, w = pm.shape[:2]
    X0, Y0, X1, Y1 = max(x0, 0), max(y0, 0), min(x0 + w, OW), min(y0 + h, OH)
    if X0 >= X1 or Y0 >= Y1:
        return
    p = pm[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]
    k = np.full((1, X1 - X0, 1), opacity, np.float32)
    if clip_x is not None:
        cx = np.arange(X0, X1, dtype=np.float32) + 0.5
        k *= np.clip(np.minimum(cx - clip_x[0], clip_x[1] - cx) + 0.5, 0, 1)[None, :, None]
    if clip_y is not None:
        cy = np.arange(Y0, Y1, dtype=np.float32) + 0.5
        k = k * np.clip(np.minimum(cy - clip_y[0], clip_y[1] - cy) + 0.5, 0, 1)[:, None, None]
    if mult is not None:
        k = k * mult[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0, None]
    a = p[..., 3:4] * k
    d = dst[Y0:Y1, X0:X1]
    d *= 1 - a
    d += p[..., :3] * k


def shadow(dst, L, opacity, clip_x):
    """Soft drop shadow from the (clipped) panel alpha, like CSS box-shadow 0 16px 40px."""
    m = 64
    a = np.zeros((L["h"] + 2 * m, L["w"] + 2 * m), np.float32)
    cx = np.arange(L["x"], L["x"] + L["w"], dtype=np.float32) + 0.5
    k = np.clip(np.minimum(cx - clip_x[0], clip_x[1] - cx) + 0.5, 0, 1)
    a[m:m + L["h"], m:m + L["w"]] = L["pm"][..., 3] * k[None, :]
    a = cv2.GaussianBlur(a, (0, 0), SHADOW["sigma"]) * SHADOW["alpha"] * opacity
    pm = np.concatenate([a[..., None] * np.float32(SHADOW["bgr"]), a[..., None]], axis=2)
    comp(dst, pm, L["x"] - m, L["y"] - m + SHADOW["dy"])


def text_in(dst, name, t, t0, clip_x=None, opacity=1.0):
    """Text part: rises RISE px and fades in over ENTER frames from t0."""
    if t < t0:
        return
    u = (t - t0) / ENTER
    e = ease_out(u)
    pm, x0, y0 = shifted(LAYERS[name], 0.0, RISE * (1 - e))
    comp(dst, pm, x0, y0, opacity * ease_out(min(u * 1.5, 1.0)), clip_x)


def fade_in(dst, name, t, t0, n=12, clip_x=None):
    """Chart part: fades in over n frames from t0, no movement (data marks stay put)."""
    if t < t0:
        return
    comp(dst, *shifted(LAYERS[name]), opacity=ease_out((t - t0 + 1) / n), clip_x=clip_x)


def both(a, b):
    return (max(a[0], b[0]), min(a[1], b[1]))


BAR_RISE, BAR_STAGGER = 16, 4      # deposit bars: each rises over 16 frames, one every 4 frames
DOT_STAGGER, DOT_FADE = 0.6, 6     # dots: one starts every 0.6 frame, each fades in over 6 frames
_dot_idx = {}


def dot_index(name, total, cols):
    """Per-pixel dot number for a dot layer (cells of the grid), from the chart geometry."""
    if name not in _dot_idx:
        L = LAYERS[name]
        pitch = GP.W / cols
        r = min(GP.DOT_R, pitch * 0.33)
        ox = L["x"] - (pitch / 2 - r)  # chart origin: first dot's cell corner
        oy = L["y"] - (pitch / 2 - r)
        xs = np.arange(L["x"], L["x"] + L["w"]) + 0.5
        ys = np.arange(L["y"], L["y"] + L["h"]) + 0.5
        col = np.clip(((xs - ox) // pitch).astype(int), 0, cols - 1)
        row = ((ys - oy) // pitch).astype(int)
        _dot_idx[name] = np.clip(row[:, None] * cols + col[None, :], 0, total - 1)
    return _dot_idx[name]


def rise(f, name, t, t0, span):
    """Bar part: grows up from its baseline over BAR_RISE frames from t0."""
    if t < t0:
        return
    B = LAYERS[name]
    bottom = B["y"] + B["h"]
    top = bottom - B["h"] * ease_out((t - t0 + 1) / BAR_RISE)
    comp(f, *shifted(B), clip_x=span, clip_y=(top, bottom))


def draw_chart(f, c, t, span):
    cid, kind, a = c["id"], c["chart"], c.get("chart_args", {})
    if kind == "range":
        t_fill = c["number_at"] + 12
        fade_in(f, f"{cid}_track", t, c["number_at"] + 6, clip_x=span)
        for k in ("lmin", "lmax"):
            if f"{cid}_{k}" in LAYERS:
                fade_in(f, f"{cid}_{k}", t, c["number_at"] + 6, clip_x=span)
        if t >= t_fill:
            F = LAYERS[f"{cid}_fill"]
            reveal = (F["x"], F["x"] + F["w"] * ease_out((t - t_fill + 1) / 30))
            comp(f, *shifted(F), clip_x=both(span, reveal))
        fade_in(f, f"{cid}_llo", t, t_fill, clip_x=span)
        fade_in(f, f"{cid}_lhi", t, t_fill + 20, clip_x=span)
    elif kind == "deposit":
        fade_in(f, f"{cid}_base", t, c["number_at"] + 4, clip_x=span)
        for i in range(1, a.get("n", 12) + 1):
            rise(f, f"{cid}_b{i}", t, c["number_at"] + 10 + BAR_STAGGER * (i - 1), span)
        text_in(f, f"{cid}_total", t, c["total_at"], span)
    elif kind == "steps":  # one bar per spoken step: at the given times, else staggered after the number
        fade_in(f, f"{cid}_base", t, c["number_at"] + 4, clip_x=span)
        at = c.get("steps_at") or [c["number_at"] + 10 + 8 * i for i in range(len(a.get("values", (0, 0, 0))))]
        for i, t0 in enumerate(at, 1):
            rise(f, f"{cid}_s{i}", t, t0, span)
    elif kind == "dots":
        total, cols = a.get("total", 90), a.get("cols", 15)
        fade_in(f, f"{cid}_dtrack", t, c["start"] + 10, clip_x=span)
        if f"{cid}_key" in LAYERS:
            fade_in(f, f"{cid}_key", t, c["start"] + 14, clip_x=span)
        if t >= c["number_at"]:
            name = f"{cid}_dfill"
            k = np.arange(total)
            o = np.clip((t - c["number_at"] + 1 - DOT_STAGGER * k) / DOT_FADE, 0, 1)
            o = np.array([ease_out(v) for v in o], np.float32)
            comp(f, *shifted(LAYERS[name]), clip_x=span, mult=o[dot_index(name, total, cols)])


def panel_span(L, t, start, reveal, end):
    """Visible (left, right) of a panel revealed left->right, retracted right->left at exit."""
    left = L["x"]
    full = L["x"] + L["w"]
    r = left + L["w"] * ease_out((t - start) / reveal)
    if end is not None and t >= end - EXIT:
        r = left + (r - left) * (1 - ease_in((t - (end - EXIT)) / EXIT))
    return (left, min(r, full))


# ---------------------------------------------------------------- shots and ring centres
def shot_at(t):
    for s in SHOTS:
        if s["tl_in"] <= t < s["tl_out"] + s["tail_frames"]:
            return s
    return None


def shot_by_id(i):
    return next(s for s in SHOTS if s["id"] == i)


def zoom(s, t):
    i = t - s["tl_in"]
    return push_zoom(min(max(i, 0), s["frames"] - 1), s["frames"])


def centre_out(s, t):
    c = SETUPS[s["clip"]]["ring_centre"]
    return to_output(c, s["crop"], zoom(s, t))


def cover_radius(c, extra=6.0):
    return max(math.hypot(c[0] - x, c[1] - y) for x, y in CORNERS) + extra


def near_radius(c):
    """Distance from c to the nearest point of the frame: radii start here, so no part of a move
    happens off-screen (the wall's ring centre sits above the frame)."""
    dx = max(0.0, -c[0], c[0] - OW)
    dy = max(0.0, -c[1], c[1] - OH)
    return math.hypot(dx, dy)


def radius(c, u, du=0.0):
    """Radius at progress u along the move curve, from the frame edge to full cover; du = speed probe."""
    r0, r1 = near_radius(c), cover_radius(c)
    return r0 + (r1 - r0) * ease_inout(u + du)


def radius_speed(c, t, t0, n):
    return abs(radius(c, (t + 0.5 - t0) / n) - radius(c, (t - 0.5 - t0) / n))


_grad_cache = {}


def ring_rgb(c):
    key = (round(c[0], 1), round(c[1], 1))
    if key in _grad_cache:
        return _grad_cache[key]
    d = np.hypot(XX - c[0], YY - c[1])
    rgb = np.stack([np.interp(d, STOPS_R, STOPS_BGR[:, ch]) for ch in range(3)], axis=2).astype(np.float32)
    for r, al in LINES:
        cov = np.clip(1.5 - np.abs(d - (r + 1.0)), 0, 1) * al
        rgb += (255.0 - rgb) * cov[..., None]
    if len(_grad_cache) > 8:
        _grad_cache.clear()
    _grad_cache[key] = (rgb, d)
    return rgb, d


def blur_w(v):
    """Edge ramp for a ring edge moving v px/frame: a 0.35 shutter, at least 1 px, capped at 40 px
    so the edge still reads as a ring line at peak speed."""
    return min(40.0, max(1.0, 0.35 * v))


def edge(d_or_c, R, w):
    """Inside-disc coverage with an edge ramp w px wide (w > 1 = motion blur at a 180-degree shutter)."""
    return np.clip((R - d_or_c) / w + 0.5, 0, 1)


def ring_state(t):
    """Returns None or dict(grad_c, disc=(c, R, w) or None, hole=(c, H, w) or None, title=(prefix, t_in))."""
    for k, e in enumerate(EV):
        if e["type"] == "opener" and e["start"] <= t < e["open_end"]:
            s = shot_by_id(e["open_shot"])
            c = centre_out(s, max(t, s["tl_in"]))
            st = {"grad_c": c, "disc": None, "hole": None, "title": ("opener", None)}
            if t >= e["hold_end"]:
                n = e["open_end"] - e["hold_end"]
                H = radius(c, (t - e["hold_end"]) / n)
                st["hole"] = (c, H, blur_w(radius_speed(c, t, e["hold_end"], n)))
            return st
        if e["type"] == "ring" and e["start"] <= t < e["open_end"]:
            so, si = shot_by_id(e["grow_shot"]), shot_by_id(e["open_shot"])
            co = centre_out(so, e["grow_end"] - 1)
            ci = centre_out(si, max(t, si["tl_in"]))
            ci0 = centre_out(si, si["tl_in"])
            idx = sum(1 for x in EV[:k] if x["type"] == "ring") + 1
            st = {"disc": None, "hole": None, "title": (f"ch{idx}", e["start"] + 24)}
            if t < e["grow_end"]:
                n = e["grow_end"] - e["start"]
                R = radius(co, (t - e["start"]) / n)
                st["grad_c"] = co
                st["disc"] = (co, R, blur_w(radius_speed(co, t, e["start"], n)))
            elif t < e["open_start"]:
                # hold: the gradient centre glides from the outgoing to the incoming shot's ring centre
                u = ease_inout((t - e["grow_end"]) / max(e["open_start"] - e["grow_end"] - 1, 1))
                st["grad_c"] = (co[0] + (ci0[0] - co[0]) * u, co[1] + (ci0[1] - co[1]) * u)
            else:
                n = e["open_end"] - e["open_start"]
                H = radius(ci, (t - e["open_start"]) / n)
                st["grad_c"] = ci
                st["hole"] = (ci, H, blur_w(radius_speed(ci, t, e["open_start"], n)))
            return st
    return None


def draw_ring(dst, t, st):
    rgb, d = ring_rgb(st["grad_c"])
    a = np.ones((OH, OW), np.float32)
    if st["disc"]:
        c, R, w = st["disc"]
        dd = d if c == st["grad_c"] else np.hypot(XX - c[0], YY - c[1])
        a *= edge(dd, R, w)
    if st["hole"]:
        c, H, w = st["hole"]
        dd = d if c == st["grad_c"] else np.hypot(XX - c[0], YY - c[1])
        a *= 1 - edge(dd, H, w)
    layer = rgb.copy()
    prefix, t_in = st["title"]
    if prefix == "opener":
        for p in ("series", "who", "role"):
            pm, x0, y0 = shifted(LAYERS[f"opener_{p}"])
            comp(layer, pm, x0, y0)
    elif t_in is not None:
        text_in(layer, f"{prefix}_bn", t, t_in)
        text_in(layer, f"{prefix}_en", t, t_in + 5)
    a = a[..., None]
    dst *= 1 - a
    dst += layer * a


# ---------------------------------------------------------------- per-frame graphics
CAPS = edl["captions"]


def draw_graphics(f, t):
    # key-line cards
    for c in edl["cards"]:
        end = c["end"]
        hard_end = end if end is not None else next(e["grow_end"] for e in EV if e["type"] == "ring" and e["start"] > c["start"])
        if not (c["start"] <= t < hard_end):
            continue
        P = LAYERS[f'{c["id"]}_panel']
        span = panel_span(P, t, c["start"], PANEL_CARD, end)
        shadow(f, P, 1.0, span)
        comp(f, *shifted(P), clip_x=span)
        text_in(f, f'{c["id"]}_eyebrow', t, c["start"] + 4, span)
        text_in(f, f'{c["id"]}_big', t, c["number_at"], span)
        text_in(f, f'{c["id"]}_unit', t, c["number_at"] + 6, span)
        if c.get("chart"):
            draw_chart(f, c, t, span)
        if c.get("key") and c.get("chart") != "dots":  # the dot chart fades its own key in
            fade_in(f, f'{c["id"]}_key', t, c["number_at"] + 18, clip_x=span)
    # name super
    for s in edl["supers"]:
        if not (s["start"] <= t < s["end"]):
            continue
        P = LAYERS[f'{s["id"]}_panel']
        span = panel_span(P, t, s["start"], PANEL_SUPER, s["end"])
        shadow(f, P, 1.0, span)
        comp(f, *shifted(P), clip_x=span)
        text_in(f, f'{s["id"]}_name', t, s["start"] + 6, span)
        text_in(f, f'{s["id"]}_role', t, s["start"] + 10, span)
    # captions: short fade unless they butt against a neighbour
    for k, c in enumerate(CAPS):
        if not (c["start"] <= t < c["end"]):
            continue
        prev_abuts = k > 0 and c["start"] - CAPS[k - 1]["end"] <= 1
        next_abuts = k + 1 < len(CAPS) and CAPS[k + 1]["start"] - c["end"] <= 1
        o = 1.0
        if not prev_abuts:
            o *= ease_out((t - c["start"] + 1) / CAP_IN)
        if not next_abuts:
            o *= 1 - ease_in((t - (c["end"] - CAP_OUT) + 1) / CAP_OUT) if t >= c["end"] - CAP_OUT else 1.0
        comp(f, *shifted(LAYERS[f"cap{k + 1:02d}"]), opacity=o)


END = next(e for e in EV if e["type"] == "end")


def draw_end(f, t):
    f[:] = 255.0
    u = (t - END["start"]) / (END["leaf_end"] - END["start"])
    comp(f, *shifted(LAYERS["end_leaf"], 720 * (1 - ease_out(u)), 0))
    t0 = END["start"] + 18
    # 19 Nov (user): the "Manager Impressions · NN Name" series line is off the end card; logo, Bangla and English titles stay
    for k, p in enumerate(("logo", "bn", "en")):
        text_in(f, f"end_{p}", t, t0 + 4 * k)


# ---------------------------------------------------------------- plates
TRACKS = {cid: load_track(cid) for cid in SETUPS}
PO = {cid: PaintOut(SETUP, cid) for cid in SETUPS}
LUTS = {cid: make_lut(p) for cid, p in SETUPS.items()}


class PlateSource:
    """Sequential plate reader: keeps one decoder open per shot while frames are requested in order."""

    def __init__(self):
        self.shot, self.gen, self.next_i = None, None, None

    def plate(self, s, t):
        i = t - s["tl_in"]
        if self.shot is not s or self.next_i != i:
            if self.gen is not None:
                self.gen.close()
            n = s["frames"] + s["tail_frames"] - i
            self.gen = read_shot(s["clip"], s["src_in_frame"] + i, n, tuple(s["crop"]), TRACKS[s["clip"]])
            self.shot = s
        raw = next(self.gen).copy()
        self.next_i = i + 1
        crop = tuple(s["crop"])
        return render_plate(PO[s["clip"]].apply(raw, crop), crop, zoom(s, t), LUTS[s["clip"]])


def frame(t, src):
    if t >= END["start"]:
        f = np.empty((OH, OW, 3), np.float32)
        draw_end(f, t)
        return f
    st = ring_state(t)
    covered = st is not None and st["disc"] is None and (st["hole"] is None or st["hole"][1] <= 0)
    s = shot_at(t)
    if s is not None and not covered:
        f = src.plate(s, t).astype(np.float32)
    else:
        f = np.zeros((OH, OW, 3), np.float32)
    draw_graphics(f, t)
    if st is not None:
        draw_ring(f, t, st)
    return f


def to8(f):
    return np.clip(f + 0.5, 0, 255).astype(np.uint8)


# ---------------------------------------------------------------- main
ap = argparse.ArgumentParser()
ap.add_argument("--stills")
ap.add_argument("--strip")
ap.add_argument("--encode", action="store_true")
args = ap.parse_args()

if args.stills or args.strip:
    out_dir = os.path.join(PILOT, "frames")
    os.makedirs(out_dir, exist_ok=True)
    if args.stills:
        ts = [int(x) for x in args.stills.split(",")]
    else:
        a, b, step = (int(x) for x in args.strip.split(":"))
        ts = list(range(a, b + 1, step))
    imgs = []
    for t in ts:
        f = to8(frame(t, PlateSource()))
        if args.stills:
            cv2.imwrite(os.path.join(out_dir, f"f{t:04d}.png"), f)
        imgs.append(f)
        print("frame", t, flush=True)
    if args.strip:
        th = [cv2.resize(im, (480, 270), interpolation=cv2.INTER_AREA) for im in imgs]
        for im, t in zip(th, ts):
            cv2.putText(im, str(t), (8, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 255), 2)
        cols = 6
        while len(th) % cols:
            th.append(np.zeros_like(th[0]))
        sheet = np.vstack([np.hstack(th[r:r + cols]) for r in range(0, len(th), cols)])
        cv2.imwrite(os.path.join(out_dir, f"strip_{args.strip.replace(':', '_')}.jpg"), sheet,
                    [cv2.IMWRITE_JPEG_QUALITY, 90])

if args.encode:
    out_dir = os.path.join(PROJ, "renders")
    os.makedirs(out_dir, exist_ok=True)
    out = os.path.join(out_dir, f'{edl["video"]}_video.mp4')
    cmd = [FFMPEG, "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{OW}x{OH}",
           "-r", "60000/1001", "-i", "pipe:0",
           "-vf", "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p",
           "-c:v", "libx264", "-preset", "slow", "-crf", "10",  # master quality: visually lossless, no rate cap
           "-profile:v", "high", "-g", "120", "-colorspace", "bt709", "-color_primaries", "bt709",
           "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart", out]
    enc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    src = PlateSource()
    t0 = time.time()
    for t in range(TOTAL):
        enc.stdin.write(to8(frame(t, src)).tobytes())
        if t % 300 == 0:
            el = time.time() - t0
            print(f"frame {t}/{TOTAL}  {el:6.0f}s  eta {el / max(t, 1) * (TOTAL - t):5.0f}s", flush=True)
    enc.stdin.close()
    enc.wait()
    print("wrote", out, "in", round(time.time() - t0), "s")

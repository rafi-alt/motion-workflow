"""Grade v3: neutral colour, built the way Declan Jenkinson's "EXACT SYSTEM" tutorial grades (Jan 2026).

    python -I -X utf8 plan_v3.py <measure_json> <out_version> [--from <plan_json>]

Node tree on every clip (between Resolve's colour management, which does his CST IN / CST OUT:
S-Gamut3.Cine/S-Log3 or Rec.709 -> DaVinci Wide Gamut/Intermediate -> Rec.709 Gamma 2.2):
  1 EXP      exposure only: one offset on all channels (in DaVinci Intermediate an offset is a linear gain,
             i.e. his HDR "Global" exposure)
  2 WB       white balance: per-channel offsets (linear gains), solved so that
               - skin sits on the vectorscope skin-tone line (123 deg) where people are in shot, and
               - whites/blacks carry no colour on the parade (the main target where nobody is in shot)
  3 CON      contrast around a pivot pulled left of mid grey (his "open up the pivot")
  4 HSV SAT  node in HSV with channels 1 and 3 off: gamma lifts the less saturated areas, gain is global
  5 VIG      soft inverted oval window, a quarter stop down outside it (his vignette, kept subtle)
No creative LUT: the user asked for neutral colour.

From the ungraded frames (first pass) the WB is solved from scratch; with --from it nudges an earlier
version using frames rendered with it (feedback). Exposure follows the skin band on people shots and a
highlight guard elsewhere.
"""
import json
import math
import os
import sys

import numpy as np

G = os.path.dirname(os.path.abspath(__file__))
C = 0.07329248                      # DaVinci Intermediate code values per stop
KR, KB = 0.2126, 0.0722
I_LINE = 123.0

CON = {"slope": 1.08, "pivot": 0.30}                 # contrast 1.08 around 0.30 (mid grey is 0.336)
HSV = {"gain": 1.0, "gamma": 0.97}                   # S' = (S * gain) ^ gamma on the saturation channel only;
                                                     # 0.97 = about +8% on skin, +12% on near-greys (tested 18 Nov)
VIG = {"stops": -0.33}                               # full strength (corners); about -0.14 at the edge midpoints

SKIN_BAND = (0.47, 0.56)            # display code value of skin, Rec.709 Gamma 2.2 output
P50_MAX = 0.70                      # frame median, shots without people
P50_PEOPLE_MAX = 0.66               # never light a darker face by blowing out a white room
CLIP_MAX = 0.03                     # more than 3% of the frame clipped white: pull down (lights alone stay under)
NIGHT = {"6073", "6074", "6081"}    # night: skin band does not apply; keep it dark, neutralise the light
DAMP, MAX_STEP = 0.85, 1.0


def k_of(v):
    """How much log2(code value) moves per stop at a given code value (measured on 6021, 18 Nov)."""
    xs, ys = [0.0, 0.08, 0.48, 0.88, 1.0], [1.0, 0.94, 0.44, 0.15, 0.08]
    return np.interp(v, xs, ys)


def kc_of(v):
    """How much log2(code value) moves per stop of a luma-neutral white-balance change. Fitted on the v3a -> v3b
    change (fit_wb_gain.py, 18 Nov): about 0.6 from shadows to bright whites; the output transform keeps colour
    ratios through its highlight roll-off, so colour does not compress the way brightness does (k_of)."""
    return np.interp(v, [0.0, 0.45, 0.70, 0.95, 1.0], [0.66, 0.60, 0.60, 0.42, 0.30])


def rgb_from(y, cb, cr):
    r = y + 2 * (1 - KR) * cr
    b = y + 2 * (1 - KB) * cb
    g = (y - KR * r - KB * b) / (1 - KR - KB)
    return np.array([r, g, b])


def ycc(v):
    y = KR * v[0] + (1 - KR - KB) * v[1] + KB * v[2]
    return y, (v[2] - y) / (2 * (1 - KB)), (v[0] - y) / (2 * (1 - KR))


def moved(v, e):
    """Code values after a luma-neutral white-balance change of e stops (R, G, B)."""
    return np.clip(v * np.power(2.0, kc_of(v) * e), 0, 1.2)


def luma_neutral(e):
    return e - (KR * e[0] + (1 - KR - KB) * e[1] + KB * e[2])


SKIN_FREE = 5.0                     # degrees either side of the skin line that cost nothing


def solve_wb(groups, people):
    """groups: dict of skin/whites/blacks -> code values. Returns e (stops per channel, luma-neutral).
    Neutrals lead (the user asked for neutral colour): whites weigh most; skin may sit SKIN_FREE degrees either
    side of the line for free and only pulls back beyond that; blacks (dark clothes, hair) count little."""
    ws = (1.0, 1.0, 0.25) if people else (0.0, 1.0, 0.25)
    best, be = 1e18, np.zeros(3)
    grid = np.arange(-0.9, 0.9001, 0.02)
    u = np.array([math.cos(math.radians(I_LINE)), math.sin(math.radians(I_LINE))])
    for er in grid:
        for eb in grid:
            e = luma_neutral(np.array([er, 0.0, eb]))
            cost = ((er ** 2 + eb ** 2) / 0.6 ** 2)
            if "skin" in groups and ws[0]:
                _, cb, cr = ycc(moved(groups["skin"], e))
                d = u[0] * cr - u[1] * cb            # signed distance from the skin line
                free = math.hypot(cb, cr) * math.sin(math.radians(SKIN_FREE))
                cost += ws[0] * (max(0.0, abs(d) - free) / 0.004) ** 2
            if "whites" in groups and ws[1]:
                _, cb, cr = ycc(moved(groups["whites"], e))
                cost += ws[1] * ((cb / 0.006) ** 2 + (cr / 0.006) ** 2)
            if "blacks" in groups and ws[2]:
                _, cb, cr = ycc(moved(groups["blacks"], e))
                cost += ws[2] * ((cb / 0.006) ** 2 + (cr / 0.006) ** 2)
            if cost < best:
                best, be = cost, e
    return be          # already luma-neutral: exposure is node 1's job


def clip_key(name):
    return name.split(" ")[0]


def main():
    meas = json.load(open(os.path.join(G, sys.argv[1]), encoding="utf-8"))
    out_ver = sys.argv[2]
    prev = json.load(open(os.path.join(G, sys.argv[sys.argv.index("--from") + 1]), encoding="utf-8")) if "--from" in sys.argv else None
    v2 = json.load(open(os.path.join(G, "grade_plan_v2.json"), encoding="utf-8"))["clips"]
    first = prev is None
    # gather the measurements of every use of a clip
    by_clip = {}
    for fid, m in meas.items():
        by_clip.setdefault(clip_key(m["name"]), []).append(m)
    plan = {"version": out_ver, "nodes": ["EXP", "WB", "CON", "HSV SAT", "VIG"], "con": CON, "hsv": HSV, "vig": VIG,
            "output": "Rec.709 Gamma 2.2", "clips": {}}
    print(f"{'clip':10s} {'people':6s} {'skin hue':>8} {'white cb/cr':>14} | {'eR':>6} {'eB':>6} | {'skinY':>5} {'p50':>5} {'p99':>5} {'clip%':>5} | {'exp':>6}")
    for key in sorted(by_clip):
        ms = by_clip[key]
        groups = {}
        for g in ("skin", "whites", "blacks"):
            vals = [m[g] for m in ms if g in m]
            if vals:
                w = np.array([v["n"] for v in vals], float)
                y = np.average([v["y"] for v in vals], weights=w)
                cb = np.average([v["cb"] for v in vals], weights=w)
                cr = np.average([v["cr"] for v in vals], weights=w)
                groups[g] = rgb_from(y, cb, cr)
        people = "skin" in groups
        p50 = float(np.mean([m["p50"] for m in ms]))
        p99 = float(np.mean([m["p99"] for m in ms]))
        clip = float(np.max([m.get("clip", 0.0) for m in ms]))
        skin_y = float(np.mean([m["skin"]["y"] for m in ms if "skin" in m])) if people else None
        prev_c = prev["clips"].get(key) if prev else None
        # --- white balance ---------------------------------------------------------------------------------
        e_wb = solve_wb(groups, people)
        if prev_c:
            e_wb = np.array(prev_c["wb_stops"]) + DAMP * e_wb
        # --- exposure -------------------------------------------------------------------------------------
        exp0 = prev_c["exp_stops"] if prev_c else (v2.get(key, {}).get("exposure_stops") or 0.0)
        step = 0.0
        if not first:
            if people and key not in NIGHT:
                lo, hi = SKIN_BAND
                if skin_y < lo or skin_y > hi:
                    tgt = lo if skin_y < lo else hi
                    step = math.log2(tgt / skin_y) / float(k_of(skin_y))
                if step > 0:      # lifting a face: the room's median may not pass P50_PEOPLE_MAX
                    step = min(step, max(0.0, math.log2(P50_PEOPLE_MAX / p50) / float(k_of(p50))))
                    if clip > CLIP_MAX:
                        step = 0.0
                if p50 > P50_MAX + 0.02:
                    step = min(step, math.log2(P50_MAX / p50) / float(k_of(p50)))
            elif key not in NIGHT:
                if p50 > P50_MAX:
                    step = math.log2(P50_MAX / p50) / float(k_of(p50))
                if clip > CLIP_MAX:
                    step = min(step, -0.25)
            step = max(-MAX_STEP, min(MAX_STEP, DAMP * step))
        exp = exp0 + step
        hue = None
        if people:
            _, cb, cr = ycc(groups["skin"])
            hue = math.degrees(math.atan2(cr, cb)) % 360
        wh = ycc(groups["whites"])[1:] if "whites" in groups else None
        plan["clips"][key] = {"file": (v2.get(key) or {}).get("file") or (key + ".mov"), "people": people,
                              "exp_stops": round(exp, 3), "wb_stops": [round(float(x), 3) for x in e_wb],
                              "measured": {"skin_hue": hue, "skin_y": skin_y, "p50": p50, "p99": p99, "clip": clip,
                                           "white_cbcr": [round(float(x), 4) for x in wh] if wh else None}}
        print(f"{key:10s} {str(people):6s} {'' if hue is None else f'{hue:8.1f}':>8} "
              f"{'' if wh is None else f'{wh[0]:+.3f}/{wh[1]:+.3f}':>14} | {e_wb[0]:+.2f} {e_wb[2]:+.2f} | "
              f"{'' if skin_y is None else f'{skin_y:.2f}':>5} {p50:.2f} {p99:.2f} {100 * clip:5.1f} | {exp:+.2f}")
    json.dump(plan, open(os.path.join(G, f"grade_plan_{out_ver}.json"), "w", encoding="utf-8"), indent=1)
    print("written grade_plan_" + out_ver + ".json with", len(plan["clips"]), "clips")


if __name__ == "__main__":
    main()

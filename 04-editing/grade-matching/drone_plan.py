"""Grade plan for the six drone shots, on the drone timeline's own display working space (Rec.709 Gamma 2.2,
DaVinci tone mapping off there), so node slopes and offsets act like display gain and lift.

    python -I -X utf8 drone_plan.py <out_ver>                              first pass from measure_drone_before.json
    python -I -X utf8 drone_plan.py <out_ver> --from <sub> --prev <ver>    feedback: corrects plan <ver> by what
                                                                           measure_<sub>.json (its graded frames) shows

Same five nodes as the Sony and phone clips:
  1 EXP      slope = exposure as display gain (2^(stops/2.2)); 0 by default, the drone is exposed right
  2 WB       one gain per channel, shared by all six shots (one camera, one pre-grade): the median cast of the
             white and grey buildings in A, C, D, E, F (B's reading is the train's roof, which mirrors the sky),
             made luma-neutral
  3 CON      slope around a 0.5 pivot, per shot, so the darkest 1% lands near 0.08 like the film (the drone's
             blacks arrive lifted at 0.07-0.17); kept between 1.0 and 1.2. The saturation cut lives here too, as
             the CDL saturation (keeps luma): the coloured pixels keep 0.9x the chroma they arrived with. Pass 1
             cut it in the HSV node instead, and that keeps each pixel's brightest channel, so the blue Hospital
             facade went pastel (luma +0.05 to +0.11).
  4 HSV SAT  left at identity on the drone, for the reason above
  5 VIG      off: this 16:9 footage will be reframed for the 9:16 edit, and a baked vignette would put dark
             edges wherever the crop lands
Feedback reads the white cast on the same pixels as the ungraded frames (drone_measure.py "same"), the share of
chroma the coloured pixels kept ("cscale"), and the darkest 1%.
"""
import json
import os
import sys

G = os.path.dirname(os.path.abspath(__file__))
KR, KB = 0.2126, 0.0722
KG = 1 - KR - KB
PIVOT = 0.5
P1_TARGET = 0.08
SLOPE_RANGE = (1.0, 1.2)
SAT_KEEP = 0.90
WB_SHOTS = "ACDEF"
TRIM_OVER = 0.03
DAMP = 0.85


def load(name):
    return json.load(open(os.path.join(G, name), encoding="utf-8"))


def median(v):
    v = sorted(v)
    n = len(v)
    return v[n // 2] if n % 2 else (v[n // 2 - 1] + v[n // 2]) / 2


def luma_neutral_gains(r_g, b_g):
    """Gains that zero a cast of log2(R/G)=r_g, log2(B/G)=b_g and leave the luma of a white where it was."""
    r, b = 2 ** -r_g, 2 ** -b_g
    k = 1 / (KR * r + KG + KB * b)
    return [r * k, k, b * k]


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def main():
    out_ver = sys.argv[1]
    before = load("measure_drone_before.json")
    shots = {}
    if "--from" not in sys.argv:
        r_g = median([before["drone" + L]["whites"]["r_g"] for L in WB_SHOTS])
        b_g = median([before["drone" + L]["whites"]["b_g"] for L in WB_SHOTS])
        wb = luma_neutral_gains(r_g, b_g)
        print(f"white cast (median {WB_SHOTS}): r/g {r_g:+.3f} b/g {b_g:+.3f} -> gains {wb[0]:.4f} {wb[1]:.4f} {wb[2]:.4f}")
        for L in "ABCDEF":
            b = before["drone" + L]
            slope = clamp((PIVOT - P1_TARGET) / (PIVOT - b["p1"]), *SLOPE_RANGE)
            # a display-space contrast stretch scales chroma by about the slope, so the cut starts at keep/slope
            shots[L] = {"exp_stops": 0.0, "wb": wb, "slope": round(slope, 4), "sat": round(SAT_KEEP / slope, 4), "hsv_gain": 1.0}
    else:
        sub = sys.argv[sys.argv.index("--from") + 1]
        prev = load(f"grade_plan_drone{sys.argv[sys.argv.index('--prev') + 1]}.json")["shots"]
        after = load(f"measure_{sub}.json")
        # one residual cast for all shots, read on the same white pixels as the ungraded frames
        r_g = median([after["drone" + L]["same"]["r_g"] for L in WB_SHOTS])
        b_g = median([after["drone" + L]["same"]["b_g"] for L in WB_SHOTS])
        fix = luma_neutral_gains(DAMP * r_g, DAMP * b_g)
        print(f"residual white cast (same pixels): r/g {r_g:+.3f} b/g {b_g:+.3f} -> extra gains {fix[0]:.4f} {fix[1]:.4f} {fix[2]:.4f}")
        for L in "ABCDEF":
            p, a = prev[L], after["drone" + L]
            wb = [round(x * y, 5) for x, y in zip(p["wb"], fix)]
            # a shot whose own whites still sit off the shared balance by more than 0.03 log2 (2%) gets its own
            # trim; B is left alone, its white reading is the train roof mirroring the sky
            own = (a["same"]["r_g"] - r_g, a["same"]["b_g"] - b_g)
            if L != "B" and max(abs(own[0]), abs(own[1])) > TRIM_OVER:
                trim = luma_neutral_gains(DAMP * own[0], DAMP * own[1])
                wb = [round(x * y, 5) for x, y in zip(wb, trim)]
                print(f"{L}: own white trim r/g {own[0]:+.3f} b/g {own[1]:+.3f} -> {trim[0]:.4f} {trim[1]:.4f} {trim[2]:.4f}")
            # blacks: move the slope by what is still off at the darkest 1%
            slope = p["slope"]
            if p["slope"] > SLOPE_RANGE[0] or a["p1"] > P1_TARGET:
                want = (PIVOT - P1_TARGET) / (PIVOT - a["p1"]) * slope
                slope = clamp(slope + DAMP * (want - slope), *SLOPE_RANGE)
            # saturation: what the coloured pixels kept against the 0.9x aim (a slope change moves it too)
            sat = p["sat"] * (SAT_KEEP / a["cscale"]) ** DAMP * (p["slope"] / slope)
            shots[L] = {"exp_stops": p["exp_stops"], "wb": wb, "slope": round(slope, 4), "sat": round(sat, 4), "hsv_gain": 1.0}
    for L, s in shots.items():
        s["con_offset"] = round(PIVOT * (1 - s["slope"]), 5)
        s["exp_gain"] = round(2 ** (s["exp_stops"] / 2.2), 5)
        s["wb"] = [round(x, 5) for x in s["wb"]]
        print(f"{L}: exp {s['exp_stops']:+.2f} | wb {s['wb'][0]:.4f} {s['wb'][1]:.4f} {s['wb'][2]:.4f} | slope {s['slope']:.3f} offset {s['con_offset']:+.4f} | CDL sat {s['sat']:.3f} | hsv {s['hsv_gain']:.2f}")
    plan = {"version": out_ver, "space": "drone timeline: working space Rec.709 Gamma 2.2, output Rec.709 Gamma 2.2, DaVinci tone mapping off",
            "pivot": PIVOT, "p1_target": P1_TARGET, "sat_keep": SAT_KEEP, "shots": shots}
    json.dump(plan, open(os.path.join(G, f"grade_plan_drone{out_ver}.json"), "w", encoding="utf-8"), indent=1)
    print(f"written grade_plan_drone{out_ver}.json")


if __name__ == "__main__":
    main()

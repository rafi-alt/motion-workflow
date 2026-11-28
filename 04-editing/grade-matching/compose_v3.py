"""Builds a grade plan from the per-scene white-balance calls in wb_calls_v3.json.

    python -I -X utf8 compose_v3.py <out_version> <exposure_plan_version>

Exposure comes from grade_plan_<exposure_plan_version>.json for every clip; the white balance of each clip
comes from the plan its scene call names (skin-led v3c, neutral-led v3d, night at half strength).
"""
import json
import os
import sys

G = os.path.dirname(os.path.abspath(__file__))


def load(v):
    return json.load(open(os.path.join(G, f"grade_plan_{v}.json"), encoding="utf-8"))


def main():
    out_ver, exp_ver = sys.argv[1], sys.argv[2]
    calls = json.load(open(os.path.join(G, "wb_calls_v3.json"), encoding="utf-8"))
    base = load(exp_ver)
    plans = {}
    plan = dict(base, version=out_ver, clips={})
    for key, c in base["clips"].items():
        man = calls.get("manual", {}).get(key)
        if man:
            src = man["from"]
            plans.setdefault(src, load(src))
            e = [a + b for a, b in zip(plans[src]["clips"][key]["wb_stops"], man["add"])]
            lum = 0.2126 * e[0] + 0.7152 * e[1] + 0.0722 * e[2]          # keep it luma-neutral
            wb = [round(x - lum, 3) for x in e]
            plan["clips"][key] = dict(c, wb_stops=wb, wb_call=f"manual ({src} + {man['add']})")
            print(f"{key:9s} {'manual':12s} wb {wb[0]:+.2f} {wb[1]:+.2f} {wb[2]:+.2f} | exp {c['exp_stops']:+.2f}")
            continue
        if key in calls["neutral_led"]["clips"]:
            call, scale = "neutral_led", 1.0
        elif key in calls["night_half"]["clips"]:
            call, scale = "night_half", calls["night_half"]["scale"]
        elif not c["people"]:
            call, scale = "no_people", 1.0
        else:
            call, scale = "skin_led", 1.0
        src = calls[call]["from"]
        plans.setdefault(src, load(src))
        wb = [round(scale * x, 3) for x in plans[src]["clips"][key]["wb_stops"]]
        plan["clips"][key] = dict(c, wb_stops=wb, wb_call=f"{call} ({src}{'' if scale == 1 else f' x{scale}'})")
        print(f"{key:9s} {call:12s} wb {wb[0]:+.2f} {wb[1]:+.2f} {wb[2]:+.2f} | exp {c['exp_stops']:+.2f}")
    json.dump(plan, open(os.path.join(G, f"grade_plan_{out_ver}.json"), "w", encoding="utf-8"), indent=1)
    print("written grade_plan_" + out_ver + ".json")


if __name__ == "__main__":
    main()

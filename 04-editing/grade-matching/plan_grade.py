"""Turn the measurements into Resolve CDL values: node 1 "Balance" per clip, node 2 "Look" for all.

    python -I -X utf8 plan_grade.py [version]

Node 1 works on DaVinci Intermediate values, so an offset of C*log2(gain) is a gain in linear light
(C = 0.07329248 per stop). White: remove a share of each shot's measured cast (share set per room).
Exposure: bring skin to a target in scene-linear; shots without reliable skin follow their room.
Writes grade_plan.json and resolve/lua/apply_grade_<version>.lua.
"""
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import analyze  # noqa: E402

C = 0.07329248
PIVOT = (math.log2(0.18 + 0.0075) + 7.0) * C  # DaVinci Intermediate value of mid grey
VERSION = sys.argv[1] if len(sys.argv) > 1 else "v1"

ROOMS = {
    "lab": "6021 6006 5929 5931 5935 5940 6026 6034 5796",
    "mri": "6014 6044 6037 6022 6045",
    "reception": "5986 5987 6056 5752 5754 5905 5993 6055 5896",
    "night": "6073 6074 6081",
    "vital": "5871 5876 5874 5884 5881 5890 5892 5888 5909 6050",
    "blood": "5911 5914 5916 5918 5917 5922 6066 5923",
    "equipment": "5771 5799",
    "other": "6004 6011 5956 5975 5913 6003",
}
ROOM_OF = {f: r for r, fs in ROOMS.items() for f in fs.split()}
# share of the measured cast to remove, and the skin target (scene-linear luminance in DWG)
WB_SHARE = {"lab": 0.85, "mri": 0.6, "reception": 0.7, "night": 0.6, "vital": 0.8, "blood": 0.9, "equipment": 0.9, "other": 0.8}
SKIN_TARGET = {"night": 0.20}
SKIN_TARGET_DAY = 0.31
# shots where the skin mask catches wood, glass or machines, or the person is too small to trust
SKIN_UNRELIABLE = {"6011", "5896", "6022", "5799", "6037", "6045", "5771", "6004", "5911", "5931", "6055", "5913"}
MAX_UP, MAX_DOWN = 1.0, -1.5

# node 2 "Look": a little more contrast around grey, warmer highlights / cooler shadows, a touch more colour
LOOK = {"contrast": (1.10, 1.09, 1.07), "warm": (0.004, 0.0, -0.004), "sat": 1.06}


def key(name):
    return name.split(" ")[0].replace("RM20261116_", "").split(".")[0]


def wb_gains(white, share):
    w = np.array(white)
    g = 1.0 / w
    g = g ** share
    y = analyze.Y_DWG
    return g * (w @ y) / ((g * w) @ y)


def main():
    res = json.load(open(os.path.join(HERE, "analysis.json"), encoding="utf-8"))
    per_use = []
    for r in res:
        k = key(r["file"])
        room = ROOM_OF.get(k, "other")
        g = wb_gains(r["white_rgb"], WB_SHARE[room]) if "white_rgb" in r else np.ones(3)
        skin_ok = "skin_Y" in r and r.get("skin_px", 0) > 1500 and k not in SKIN_UNRELIABLE
        tgt = SKIN_TARGET.get(room, SKIN_TARGET_DAY)
        e = math.log2(tgt / r["skin_Y"]) if skin_ok else None
        per_use.append({**r, "key": k, "room": room, "gains": g, "exp_skin": e})
    # rooms: typical exposure change of the shots with skin, applied to the shots without
    room_exp = {}
    for room in ROOMS:
        v = [u["exp_skin"] for u in per_use if u["room"] == room and u["exp_skin"] is not None]
        room_exp[room] = float(np.median(v)) if v else None
    all_v = [u["exp_skin"] for u in per_use if u["exp_skin"] is not None]
    glob = float(np.median(all_v))
    plan = {}
    for u in per_use:
        e = u["exp_skin"] if u["exp_skin"] is not None else (room_exp[u["room"]] if room_exp[u["room"]] is not None else glob)
        e = max(MAX_DOWN, min(MAX_UP, e))
        u["exp"] = e
        plan.setdefault(u["key"], []).append(u)
    out = {}
    for k, us in plan.items():
        e = float(np.mean([u["exp"] for u in us]))
        g = np.exp(np.mean([np.log(u["gains"]) for u in us], axis=0))
        off = [C * math.log2((2 ** e) * gc) for gc in g]
        skin_after = None
        s = [u for u in us if "skin_rgb" in u]
        if s:
            sr = np.array(s[0]["skin_rgb"]) * g
            skin_after = (sr / sr[1]).round(3).tolist()
        out[k] = {"file": us[0]["file"].replace(".MP4", ".mov"), "room": us[0]["room"], "uses": [u["name"] for u in us], "exposure_stops": round(e, 3),
                  "wb_gains": [round(float(x), 4) for x in g], "offset": [round(o, 5) for o in off], "sat": 1.0,
                  "skin_after_wb": skin_after, "skin_based": any(u["exp_skin"] is not None for u in us)}
    look = {"slope": [round(c, 4) for c in LOOK["contrast"]],
            "offset": [round(PIVOT * (1 - c) + w, 5) for c, w in zip(LOOK["contrast"], LOOK["warm"])], "sat": LOOK["sat"]}
    json.dump({"version": VERSION, "pivot": PIVOT, "look": look, "rooms": room_exp, "clips": out}, open(os.path.join(HERE, f"grade_plan_{VERSION}.json"), "w", encoding="utf-8"), indent=1)
    for k, v in sorted(out.items(), key=lambda kv: kv[1]["room"]):
        print(f"{k} {v['room']:9s} exp {v['exposure_stops']:+.2f} {'skin' if v['skin_based'] else 'room'}  wb {v['wb_gains']}  skin after {v['skin_after_wb']}")
    print("room exposure medians:", {k: (round(v, 2) if v is not None else None) for k, v in room_exp.items()}, "global", round(glob, 2))
    print("look:", look)
    # Lua
    rows = []
    for k, v in out.items():
        o = " ".join(f"{x:.5f}" for x in v["offset"])
        rows.append(f'["{v["file"]}"] = {{o = "{o}", s = "{v["sat"]:.3f}"}}')
    lua = open(os.path.join(HERE, "resolve", "lua", "apply_grade.template.lua"), encoding="utf-8").read()
    lua = lua.replace("__CLIPS__", "{" + ", ".join(rows) + "}")
    lua = lua.replace("__LOOK_SLOPE__", " ".join(f"{x:.4f}" for x in look["slope"])).replace("__LOOK_OFFSET__", " ".join(f"{x:.5f}" for x in look["offset"])).replace("__LOOK_SAT__", f"{look['sat']:.3f}")
    lua = lua.replace("__OUTDIR__", VERSION)
    open(os.path.join(HERE, "resolve", "lua", f"apply_grade_{VERSION}.lua"), "w", encoding="utf-8").write(lua)
    print("lua written", len(lua), "chars")


if __name__ == "__main__":
    main()

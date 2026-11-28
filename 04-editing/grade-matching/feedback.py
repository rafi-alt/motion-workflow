"""Next grade version from the frames Resolve rendered with the last one.

    python -I -X utf8 feedback.py <from_version> <to_version>

Reads grade_plan_<from>.json (node 1 "Balance" offsets per clip, node 2 "Look") and the frames
resolve/frames/<from>/ (one per used range, exported by Resolve with that grade). Measures each frame
and nudges node 1 per clip:
  exposure - skin into a band (day shots with a reliable skin mask), and a highlight guard so white
             rooms do not wash out;
  white    - bright low-saturation pixels toward a per-room target tint.
How far the display moves per stop comes from the calibration frames cal_6021_{-1,0,1}.png
(the same frame rendered at -1, 0 and +1 stop on node 1).
Writes grade_plan_<to>.json, resolve/lua/apply_grade_<to>.lua and a table of what changed.
"""
import json
import math
import os
import re
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
FR = os.path.join(HERE, "resolve", "frames")
C = 0.07329248
LUMA = np.array([0.2126, 0.7152, 0.0722])
SRC, DST = sys.argv[1], sys.argv[2]

# --- targets -------------------------------------------------------------------------------------
SKIN_BAND = (0.47, 0.56)          # display luma of skin, day shots (the reception is high-key)
P50_MAX = 0.70                    # highlight guard for shots without people: median display luma
P50_MAX_SKIN = 0.72               # ... and for people shots, where skin decides and clipped windows are fine
P99_MAX = 0.955                   # 99th percentile guard (no-people shots), unless the ungraded frame was already there
NO_SKIN_MAX_PUSH = 0.4            # a no-people shot that was already well exposed ungraded: at most this many stops brighter
WHITE_TARGET = {"default": (1.005, 0.985), "reception": (1.010, 0.978), "mri": (0.985, 0.995)}
WHITE_TOL = 0.008                 # leave whites alone inside this tolerance
# White feedback only where a look at the frames showed a real cast: most "warm whites" the mask finds are
# cream paint, beige stone or mint glass, and neutralising them turns the coats and ceilings blue (checked 18 Nov).
WB_FEEDBACK = {"6050"}
NO_SKIN = {"6011", "5896", "6022", "5799", "6037", "6045", "5771", "6004", "5911", "5931", "6055", "5913", "5796",
           "IMG_2376", "IMG_2392", "IMG_2374"}
NIGHT = {"6073", "6074", "6081"}  # keep the night exposure and warmth as graded
DAMP = 0.85                       # move this share of the computed correction
MAX_STEP = 1.0                    # stops, per version


def room_of(plan, key):
    c = plan["clips"].get(key)
    return c["room"] if c else "phone"


def load_map():
    rows = []
    for line in open(os.path.join(FR, "before", "_map.txt"), encoding="utf-8"):
        if line.startswith("MAP|"):
            _, fid, name, note = line.rstrip("\n").split("|", 3)
            t = float(re.search(r"at ([\d.]+) s", note).group(1))
            rows.append((t, fid, name, name.split(" ")[0]))
    rows.sort()
    return rows


def img(folder, fid):
    p = os.path.join(FR, folder, fid + ".png")
    return np.asarray(Image.open(p).convert("RGB").resize((270, 480), Image.LANCZOS)).astype(float) / 255


def metrics(a):
    h, w, _ = a.shape
    y = a @ LUMA
    mx, mn = a.max(axis=2), a.min(axis=2)
    s = (mx - mn) / (mx + 1e-6)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    d = mx - mn + 1e-6
    hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    yy, xx = np.mgrid[0:h, 0:w]
    centre = (xx > w * 0.2) & (xx < w * 0.8) & (yy > h * 0.08) & (yy < h * 0.75)
    skin = centre & (hue > 4) & (hue < 38) & (s > 0.2) & (s < 0.65) & (mx > 0.25) & (mx < 0.97)
    lo, hi = np.percentile(y, [85, 99])
    white = (y >= lo) & (y <= hi) & (s < 0.12) & (mx < 0.985)
    m = {"p1": float(np.percentile(y, 1)), "p50": float(np.median(y)), "p95": float(np.percentile(y, 95)),
         "p99": float(np.percentile(y, 99)), "skin": None, "hue": None, "white": None}
    if skin.sum() > 300:
        m["skin"] = float(np.median(y[skin]))
        m["hue"] = float(np.median(hue[skin]))
        m["skin_sat"] = float(np.median(s[skin]))
    if white.sum() > 300:
        wm = a[white].mean(axis=0)
        m["white"] = (wm / wm[1]).tolist()
        m["white_y"] = float(np.median(y[white]))
    return m


def calibration():
    """Display change per stop, as a function of display luma, from the -1/0/+1 stop frames."""
    f = {s: np.asarray(Image.open(os.path.join(FR, f"cal_6021_{s}.png")).convert("RGB")).astype(float) / 255 for s in (-1, 0, 1)}
    y = {s: f[s] @ LUMA for s in f}
    ok = (f[1].max(axis=2) < 0.985) & (f[-1].min(axis=2) > 0.01)
    edges = np.linspace(0.02, 0.98, 25)
    lv, dv, kv = [], [], []
    for a, b in zip(edges[:-1], edges[1:]):
        sel = ok & (y[0] >= a) & (y[0] < b)
        if sel.sum() > 200:
            lv.append((a + b) / 2)
            dv.append(float(np.mean((y[1][sel] - y[-1][sel]) / 2)))
            kv.append(float(np.mean(np.log2(np.maximum(y[1][sel], 1e-4) / np.maximum(y[-1][sel], 1e-4)) / 2)))
    return np.array(lv), np.array(dv), np.array(kv)


def main():
    plan = json.load(open(os.path.join(HERE, f"grade_plan_{SRC}.json"), encoding="utf-8"))
    lv, dv, kv = calibration()
    print("display per stop by level:", " ".join(f"{l:.2f}:{d:.3f}" for l, d in zip(lv, dv)))
    print("log2(display) per stop   :", " ".join(f"{l:.2f}:{k:.2f}" for l, k in zip(lv, kv)))

    def per_stop(v):
        return float(np.interp(v, lv, dv))

    def log_per_stop(v):
        return float(np.interp(v, lv, kv))

    rows = load_map()
    per_clip = {}
    for t, fid, name, key in rows:
        mb, ma = metrics(img("before", fid)), metrics(img(SRC, fid))
        per_clip.setdefault(key, []).append((t, fid, name, mb, ma))

    out = json.loads(json.dumps(plan))
    out["version"] = DST
    report = []
    for key, uses in per_clip.items():
        room = room_of(plan, key)
        if key not in out["clips"]:  # phone clips: start from no balance
            out["clips"][key] = {"file": key + ".mov", "room": "phone", "uses": [u[2] for u in uses], "exposure_stops": 0.0,
                                 "wb_gains": [1, 1, 1], "offset": [0.0, 0.0, 0.0], "sat": 1.0}
            phone_new = SRC not in plan.get("phone_graded_in", [])
        else:
            phone_new = False
        de_list, dwb_list, why = [], [], []
        for t, fid, name, mb, ma in uses:
            # a phone clip measured without the look: add the look's mean warm shift first
            if phone_new and ma["white"]:
                lw = plan["look"]["offset"][0] - (out["pivot"] * (1 - plan["look"]["slope"][0]))
                bw = plan["look"]["offset"][2] - (out["pivot"] * (1 - plan["look"]["slope"][2]))
                k = log_per_stop(ma.get("white_y", 0.8))
                ma["white"] = [ma["white"][0] * 2 ** (k * lw / C), 1.0, ma["white"][2] * 2 ** (k * bw / C)]
            de = 0.0
            if key not in NIGHT:
                people = ma["skin"] is not None and key not in NO_SKIN
                p50_max = P50_MAX_SKIN if people else P50_MAX
                if people:
                    lo, hi = SKIN_BAND
                    if ma["skin"] < lo:
                        de = (lo - ma["skin"]) / per_stop(ma["skin"]); why.append(f"skin {ma['skin']:.2f} up")
                    elif ma["skin"] > hi:
                        de = (hi - ma["skin"]) / per_stop(ma["skin"]); why.append(f"skin {ma['skin']:.2f} down")
                # never brighten past the guard; pull back shots the grade pushed past it
                if de > 0:
                    de = min(de, max(0.0, (p50_max - ma["p50"]) / per_stop(ma["p50"])))
                guard = 0.0
                if ma["p50"] > p50_max:
                    guard = min(guard, (p50_max - ma["p50"]) / per_stop(ma["p50"]))
                if not people:
                    if ma["p99"] > P99_MAX and ma["p99"] > mb["p99"] + 0.015:
                        guard = min(guard, (max(P99_MAX, mb["p99"]) - ma["p99"]) / max(per_stop(ma["p99"]), 0.04))
                    e_now = out["clips"][key].get("exposure_stops", 0.0)
                    if mb["p50"] > 0.45 and e_now > NO_SKIN_MAX_PUSH:
                        guard = min(guard, (NO_SKIN_MAX_PUSH - e_now) / DAMP)
                if guard < 0 and guard < de:
                    why.append(f"highlights p50 {ma['p50']:.2f} p99 {ma['p99']:.3f}")
                    de = guard
            de_list.append(de)
            if room != "night" and ma["white"] and key in WB_FEEDBACK:
                tr, tb = WHITE_TARGET.get(room, WHITE_TARGET["default"])
                k = log_per_stop(ma.get("white_y", 0.8))
                r_, b_ = ma["white"][0], ma["white"][2]
                dr = math.log2(tr / r_) / k if abs(r_ / tr - 1) > WHITE_TOL else 0.0
                db = math.log2(tb / b_) / k if abs(b_ / tb - 1) > WHITE_TOL else 0.0
                dwb_list.append((dr, db))
                if dr or db:
                    why.append(f"white {r_:.3f}/{b_:.3f}")
        de = DAMP * float(np.mean(de_list)) if de_list else 0.0
        de = max(-MAX_STEP, min(MAX_STEP, de))
        dr, db = (DAMP * float(np.mean([x[0] for x in dwb_list])), DAMP * float(np.mean([x[1] for x in dwb_list]))) if dwb_list else (0.0, 0.0)
        dr, db = max(-0.35, min(0.35, dr)), max(-0.35, min(0.35, db))
        # keep luminance: shift green so the weighted mean of the three channel changes is the exposure change
        dg = -(0.2126 * dr + 0.0722 * db) / 0.7152
        c = out["clips"][key]
        c["offset"] = [round(o + C * (de + d), 5) for o, d in zip(c["offset"], (dr, dg, db))]
        c["exposure_stops"] = round(c.get("exposure_stops", 0.0) + de, 3)
        report.append((uses[0][0], key, room, de, dr, db, uses, why))
    out["phone_graded_in"] = sorted(set(plan.get("phone_graded_in", [])) | {DST})
    json.dump(out, open(os.path.join(HERE, f"grade_plan_{DST}.json"), "w", encoding="utf-8"), indent=1)

    print(f"\n{'cut':>6} {'clip':9s} {'room':9s} {'exp':>6} {'R':>6} {'B':>6}  per use: skin b>a | p50 b>a | p99 a | white a (R/G B/G) | skin hue a")
    for t, key, room, de, dr, db, uses, why in sorted(report):
        print(f"{int(t // 60)}:{t % 60:04.1f} {key:9s} {room:9s} {de:+.2f} {dr:+.2f} {db:+.2f}  {'; '.join(why)}")
        for _, fid, name, mb, ma in uses:
            sk = f"{mb['skin']:.2f}>{ma['skin']:.2f}" if mb["skin"] and ma["skin"] else "   -     "
            wh = f"{ma['white'][0]:.3f}/{ma['white'][2]:.3f}" if ma["white"] else "    -      "
            hu = f"{ma['hue']:.0f}" if ma["hue"] else "-"
            print(f"{'':36s}{name[:14]:14s} {sk} | {mb['p50']:.2f}>{ma['p50']:.2f} | {ma['p99']:.3f} | {wh} | {hu}")

    rows_lua = []
    for k, v in out["clips"].items():
        o = " ".join(f"{x:.5f}" for x in v["offset"])
        rows_lua.append(f'["{v["file"]}"] = {{o = "{o}", s = "{v["sat"]:.3f}"}}')
    look = out["look"]
    lua = open(os.path.join(HERE, "resolve", "lua", "apply_grade.template.lua"), encoding="utf-8").read()
    lua = lua.replace("__CLIPS__", "{" + ", ".join(rows_lua) + "}")
    lua = lua.replace("__LOOK_SLOPE__", " ".join(f"{x:.4f}" for x in look["slope"])).replace("__LOOK_OFFSET__", " ".join(f"{x:.5f}" for x in look["offset"])).replace("__LOOK_SAT__", f"{look['sat']:.3f}")
    lua = lua.replace("__OUTDIR__", DST)
    open(os.path.join(HERE, "resolve", "lua", f"apply_grade_{DST}.lua"), "w", encoding="utf-8").write(lua)
    os.makedirs(os.path.join(FR, DST), exist_ok=True)
    print("\nplan + lua written for", DST, "-", len(out["clips"]), "clips")


if __name__ == "__main__":
    main()

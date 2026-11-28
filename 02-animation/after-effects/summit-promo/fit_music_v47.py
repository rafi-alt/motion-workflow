"""v4.7 (27 Nov, Redwanul's notes): scene 12 removed; MW (TV news wall: 4 news lines, one reporter at a time, the
others murmur 22 dB under) added before 16; holds of 03 05 13 17 18 20 cut to 8 beats, 14 to 10, 31 to 12 beats; the splice moves
to the cut into 13 (12 is gone); music ducks 9 dB under speech (was 12), 10 dB under the news wall.
v4.5 (25 Nov, the user's 2 notes on v4.4): SAMPLE runs to the end of "important." (clip 19.08, cut at 19.40; v4.4 cut it at 18.72, inside the word). The layout stays v4.4's: scene 25 gives up its first 0.40 s, so no other scene moves.
v4.4 (24 Nov night, the user's 4 notes): every speaker finishes the sentence. SAMPLE runs to "...is very important."
(clip 18.72); 08 = 8 keynote shots: 4 speak in their own stage voice (Piotr, Fauzia, Shankar, Neranjan from interview 22),
each cut in the pause after a finished sentence; the 4 clips the camera recorded with no sound (Shamim, Suresh, Arindam,
Wasi) play at half speed and end on the next beat >= 1.7 s. 23 (dup of 19's posts) and 34 (photos) removed to stay under 4:00;
21 now opens off the grid after 33 and runs to the next downbeat >= 2.0 s.
v4.3 (24 Nov, the 18 notes): bites run to the end of their sentence (cuts from measured silences, CUTS below);
15 removed; 08 = 7 named keynote shots on the beat; 31 = more band footage; 14/20 open on a big title (+1.3 s).
v4.2 (24 Nov): v4.1 with every voice scene cut 2 frames after its last word (no silent talking), not snapped to the beat;
the next scene snaps back onto the grid. R may be negative (skip bars) now that the bites are shorter.
v4.1 (23 Nov, the 4:00 order). Track A now plays straight on from the hook through its first two sections; one splice at the
cut into 28 repeats R whole bars so the drop still lands on 16's 12x12 -> 32x32 match cut; the outro splice at the KV cut is as before.
Every scene start snaps to the beat grid of the section that is playing (downbeats, then half bars, preferred within ~0.3 s).
Bites never end before their speech + 1.2 s; 31 (concert) is exactly 8 beats, its internal cuts sit on beats 3 and 6.
Run with the earshot venv:  python -I fit_music_v41.py <trackA.wav> <music out dir> <out music_fit.json>
Nothing is played. Grid as measured 22 Nov (scratchpad/music/gridA.json)."""
import json
import os
import sys

import numpy as np
import soundfile as sf

FPS = 25
TRACK, OUTDIR, OUTJSON = sys.argv[1], sys.argv[2], sys.argv[3]
S1 = (20.357, 0.631440)    # 19.7-58.2 s: intro -> full; full entrance hit at 20.36
S2 = (62.984, 0.631590)    # 60.6-139.3 s: after break 2; breakdown from a downbeat (k = 91)
S3 = (144.146, 0.631450)   # 142.2-178.8 s: build, break 3, the drop at 161.827
S4 = (184.249, 0.631540)   # 182.5-243.5 s: after break 4; outro tail from the downbeat at 239.825
SECT = [(-1e9, S1), (60.6, S2), (142.2, S3), (182.5, S4)]
DROP = 161.827
OUTRO = S4[0] + 22 * 4 * S4[1]
TRACK_END = 243.5
HOOK_END = 9.04
oA = S1[0] - HOOK_END
fr = lambda t: round(t * FPS) / FPS

ORDER = ["24", "02", "03", "SAMPLE", "25", "05", "06", "07", "26", "08", "09", "10", "11", "27", "13", "28", "29", "14",
         "30", "31", "32", "MW", "16", "17", "18", "19", "20", "33", "21", "22"]
NAT = {"24": 4.4, "02": 3.8, "03": 5.05, "25": 4.6, "05": 5.05, "06": 7.6, "07": 6.28, "26": 8.2, "08": 5.7, "09": 5.04,
       "10": 7.56, "11": 5.08, "27": 5.0, "13": 5.05, "28": 12.0, "29": 4.6, "14": 6.32, "30": 10.2, "32": 3.8,
       "17": 5.05, "18": 5.05, "19": 5.05, "23": 6.34, "20": 5.05, "33": 5.64, "34": 4.8}   # 05 17 23: +1.3 s holds (plan)
TAIL = 0.08                                           # picture after the last word (2 frames), then cut
BEATS = {"31": int(os.environ.get("B31", 12))}
FT0 = "<project>"
# 08: ("V", clip, in, out, first word after in) speaks; ("S", clip, src in) has no sound on the camera: half speed, ends on a beat
SEQ08 = [("S", "C2231.MP4", 1.0), ("V", "C0208.MP4", 0.00, 5.56, 0.16), ("S", "Rkb6914.MP4", 1.2),
         ("V", "C0213.MP4", 0.00, 5.96, 0.00), ("S", "C2344.MP4", 6.3), ("V", "C0112.MP4", 46.70, 51.90, 0.26),
         ("S", "C2312.MP4", 0.7), ("V", "Client assets 22 Nov/Interview Reel/22.mp4", 22.52, 27.40, 0.12)]
LV08 = [float(x) for x in os.environ.get("LV08", "0,0,0,0").split(",")]   # gains of the 4 voiced shots (measured)
S08 = []
# speech in scene time (first word, last word end): the duck windows; bites may not end before speech end + 1.2 s
# picture cut per bite in scene time (24 Nov re-measure: last word end from the envelope, cut inside the silence after it)
CUTS = {"SAMPLE": 19.00, "06": 6.54, "07": 3.61, "10": 9.66, "26": 6.58, "MW": 18.06, "28": 12.91, "30": 8.86, "33": 4.02}
LEAD = {"07": 0.45, "MW": 0.20}
SPEECH = {k: (LEAD.get(k, 0.40), round(c - TAIL, 3)) for k, c in CUTS.items()}   # duck windows; cut = end + TAIL
SAMPLE_RUN_ON = 0.40      # v4.5: "important." ends at scene 19.32; the cut moves to 19.40 and 25 starts 0.40 s later
DUCK = dict(SPEECH); DUCK["SAMPLE"] = (SPEECH["SAMPLE"][0], round(SPEECH["SAMPLE"][1] + SAMPLE_RUN_ON, 3))   # the duck follows the longer voice; the layout keeps SPEECH
SPLICE_AT = "13"          # v4.3: the repeat must come before the breakdown (track 120.46), so it moved from 28 to 12
BAR_END = {"27", "33", "34"}   # ends on a downbeat: the splice cut (into 12) and 33, so 34 gets two full bars
FLEX = os.environ.get("FLEX", "32,25,29,24,27").split(",")   # where whole beats go to land 16 on the drop (no speech, no internal timing)


def grid(tau):
    for lo, s in reversed(SECT):
        if tau >= lo:
            return s


def snap(t, o, lo_lim, bar_only=False):
    tau = t + o
    s0, b = grid(tau)
    n = (tau - s0) / b
    best, bs = None, 1e9
    for k in range(int(np.floor(n)) - 6, int(np.ceil(n)) + 7):
        c = s0 + k * b - o
        if c < lo_lim - 1e-6 or (bar_only and k % 4):
            continue
        sc = abs(c - t) + (0 if k % 4 == 0 else (0.12 if k % 2 == 0 else 0.3))
        if sc < bs:
            best, bs = c, sc
    return best


def layout(R, extra):
    """Scene starts from the hook to 16 for a splice of R bars; extra = beats added per scene."""
    oB = oA - R * 4 * S2[1]
    starts, t, X1 = {}, HOOK_END, None
    for i, k in enumerate(ORDER[:ORDER.index("16")]):
        if k == SPLICE_AT:
            X1 = t
        o = oA if X1 is None else oB
        starts[k] = t
        b = grid(t + o)[1]
        if k == "08":                                     # voices cut on their pauses; silent shots end on a beat
            tt, S08[:] = t, []
            for sh in SEQ08:
                if sh[0] == "V":
                    e = fr(tt + sh[3] - sh[2])
                else:
                    tau = tt + o; s0_, b_ = grid(tau)
                    e = fr(s0_ + np.ceil((tau + 1.7 - s0_) / b_ - 1e-9) * b_ - o)
                S08.append((round(tt - t, 2), round(e - t, 2)))
                tt = e
            t = tt
            continue
        if k in BEATS:
            t = snap(t + BEATS[k] * b, o, t + BEATS[k] * b - 0.05)
            continue
        if k in SPEECH:                                   # voice scene: cut on the voice
            t = fr(t + SPEECH[k][1] + TAIL)
            continue
        want = NAT[k] + extra.get(k, 0) * b
        lo = t + want - (1.3 if k in BAR_END else 0.4)
        t = snap(t + want, o, lo, bar_only=(k in BAR_END))
    return starts, t, X1, oB


def fit16(R):
    oB = oA - R * 4 * S2[1]
    TM = 4 * S3[1]
    return DROP - oB - TM, TM


# --- choose R (bars repeated) and the beats that land 16 exactly -------------------------------------------------
best = None
for R in range(-6, 17):
    st, t16, X1, oB = layout(R, {})
    tgt, TM = fit16(R)
    if best is None or abs(tgt - t16) < abs(best[1]):
        best = (R, tgt - t16)
R = int(os.environ.get("R", best[0]))   # v4.4: R=17 keeps the film under 4:00 (18 would be 4:00.2)
extra = {}
for it in range(12):
    st, t16, X1, oB = layout(R, extra)
    tgt, TM = fit16(R)
    res = tgt - t16
    if abs(res) < 0.02:
        break
    b = S3[1]
    nb = int(round(res / b)) or (1 if res > 0 else -1)
    for j in range(abs(nb)):
        k = FLEX[(it * 3 + j) % len(FLEX)]
        extra[k] = extra.get(k, 0) + (1 if nb > 0 else -1)
print(f"R = {R} bars repeated at the cut into {SPLICE_AT}; residual {res:+.3f} s; extra beats {extra}")
if abs(res) > float(os.environ.get("TOL", 0.05)):   # v4.7: MW (a voice scene right before 16) absorbs up to 2 frames
    raise SystemExit("could not land 16 on the drop")
starts = dict(st)
starts["16"] = tgt
F_DROP = tgt + TM
# --- after the drop -------------------------------------------------------------------------------------------------
t = snap(tgt + TM + 8 * S3[1], oB, tgt + TM + 8 * S3[1] - 0.05)
for k in ["17", "18", "19", "20", "33"]:
    starts[k] = t
    if k in SPEECH:
        t = fr(t + SPEECH[k][1] + TAIL)
        continue
    want = NAT[k]
    lo = t + want - (1.3 if k in BAR_END else 0.4)
    t = snap(t + want, oB, lo, bar_only=(k in BAR_END))
    if k == "19" and abs(t - (S4[0] - oB)) < 1.6:       # 20 opens on the first downbeat after break 4 when it is close
        t = S4[0] - oB
starts["21"] = t
X2 = snap(t + 4 * S4[1], oB, t + 2.0, bar_only=True)   # 21 runs from the end of 33 to a downbeat (the outro splice)
starts["22"] = X2
TY = X2 + 2 * 4 * S4[1]
oC = OUTRO - TY
END = X2 + (TRACK_END - (X2 + oC)) + 0.4
assert X2 + oC > X2 + oB, "outro splice must jump forward"
# 31 (concert) starts off the grid after the 30 bite: its two internal cuts go on the grid beats 3 and 6 after its start
s31 = starts["31"]; o31 = oA if s31 < X1 else oB; g0, gb = grid(s31 + o31)
kk = int(np.ceil((s31 + o31 - g0) / gb - 1e-6)); first = g0 + kk * gb - o31
S31_CUTS = [fr(first + 2 * gb - s31), fr(first + 5 * gb - s31)]
def beat_grid(k):
    s0 = starts[k]; o = oA if s0 < X1 else oB; g, b_ = grid(s0 + o)
    q = int(np.ceil((s0 + o - g) / b_ - 1e-6)); f = g + q * b_ - o
    return [fr(f + i * b_ - s0) for i in range(BEATS[k] + 2)]
GRID = {k: beat_grid(k) for k in ("31",)}

fs = {k: fr(v) for k, v in starts.items()}
slots = {}
for i, k in enumerate(ORDER):
    nxt = fs[ORDER[i + 1]] if i + 1 < len(ORDER) else fr(END)
    slots[k] = round(nxt - fs[k], 2)

# --- music edit ------------------------------------------------------------------------------------------------------
y, sr = sf.read(TRACK, always_2d=True)
n_film = int(round(fr(END) * sr))
out = np.zeros((n_film, y.shape[1]))


def place(f0, f1, off, xf=0.015):
    a, b = int(round(f0 * sr)), int(round(f1 * sr))
    t0 = int(round((f0 + off) * sr))
    seg = y[t0:t0 + (b - a)].copy()
    if len(seg) < b - a:
        seg = np.vstack([seg, np.zeros((b - a - len(seg), y.shape[1]))])
    n = int(xf * sr)                     # equal-power edges; the neighbour overlaps by the same amount
    if a > 0:
        pre = y[t0 - n:t0]; w = np.sin(np.linspace(0, np.pi / 2, n))[:, None]
        out[a - n:a] = out[a - n:a] * np.cos(np.linspace(0, np.pi / 2, n))[:, None] + pre * w
    out[a:b] = seg


X1 = starts[SPLICE_AT]
segs = [(0, X1, oA), (X1, X2, oB), (X2, fr(END), oC)] if R else [(0, X2, oA), (X2, fr(END), oC)]
for f0, f1, off in segs:
    place(f0, f1, off)
t = np.arange(n_film) / sr
g_db = np.full(n_film, -5.8)            # track's full sections are -9.3 LUFS -> about -15 LUFS here
g_db += np.where(t < 1.0, -40 * (1 - np.sin(np.clip(t, 0, 1) * np.pi / 2)), 0)   # 1 s fade-in under the hook
duck = np.zeros(n_film)
win = []
for k, (a, b) in DUCK.items():
    s0, s1 = fs[k] + a, fs[k] + b
    win.append([round(s0, 3), round(s1, 3)])
    att0, rel1 = s0 - 0.25, s1 + 0.5
    m = np.minimum(np.clip((t - att0) / 0.25, 0, 1), np.clip((rel1 - t) / 0.5, 0, 1))
    duck = np.maximum(duck, m * m * (3 - 2 * m))
for sh, (a, b) in zip(SEQ08, S08):                      # the keynote voices in 08
    if sh[0] != "V":
        continue
    s0, s1 = fs["08"] + a + sh[4], fs["08"] + b - TAIL
    win.append([round(s0, 3), round(s1, 3)])
    att0, rel1 = s0 - 0.25, s1 + 0.5
    m = np.minimum(np.clip((t - att0) / 0.25, 0, 1), np.clip((rel1 - t) / 0.5, 0, 1))
    duck = np.maximum(duck, m * m * (3 - 2 * m))
g_db += -float(os.environ.get("DUCK_DB", 9)) * duck
mw0, mw1 = fs["MW"] + SPEECH["MW"][0] - 0.25, fs["MW"] + SPEECH["MW"][1] + 0.5      # the news wall ducks 1 dB more
g_db += np.where((t > mw0) & (t < mw1), -1.0, 0)
out *= (10 ** (g_db / 20))[:, None]
peak = np.abs(out).max()
wav = OUTDIR.rstrip("/\\") + "/v4.7 music - track A fit.wav"
sf.write(wav, out, sr, subtype="PCM_24")

FT = "<project>"
IV = FT + "Client assets 22 Nov/Interview Reel/"
LV = {"SAMPLE": -2.9, "06": -3.4, "10": -1.0, "26": -1.7, "28": -0.2, "30": 2.0, "33": 11.0}   # all bites at about -14 LUFS
bites = [["SAMPLE", IV + "18.mp4", 0.12, 19.08, 0.40, LV["SAMPLE"]], ["06", IV + "8.mp4", 3.10, 9.24, 0.40, LV["06"]],
         ["07", FT + "C0013.MP4", 0.0, 3.16, 0.45, 16], ["10", IV + "29.mp4", 5.40, 14.66, 0.40, LV["10"]],
         ["26", IV + "28.mp4", 21.10, 27.28, 0.40, LV["26"]],
         ["28", IV + "20.mp4", 38.79, 51.30, 0.40, LV["28"]], ["30", IV + "15.mp4", 13.58, 18.58, 0.40, LV["30"]],
         ["30", IV + "15.mp4", 32.90, 36.36, 5.40, LV["30"]], ["33", IV + "27.mp4", 41.62, 45.24, 0.40, LV["33"]]]
s08, vi = [], 0
for sh, (a, b) in zip(SEQ08, S08):
    if sh[0] == "V":
        bites.append(["08", FT0 + sh[1], sh[2], round(sh[2] + b - a, 3), a, LV08[vi]])
        s08.append({"kind": "V", "clip": sh[1], "src": sh[2], "t0": a, "t1": b, "fw": sh[4], "gain": LV08[vi]}); vi += 1
    else:
        s08.append({"kind": "S", "clip": sh[1], "src": sh[2], "t0": a, "t1": b, "speed": 0.5})
import glob
def tv(key): return [f for f in glob.glob(FT + "*.mp4") if key in f][0]
MUR = -22.0
POPS = [("J", 0.20, 5.32, 1.4), ("B", 5.32, 10.80, 5.9), ("I", 10.80, 14.10, -1.1), ("I", 14.20, 17.98, -2.0)]
def env_for(k):
    pts = []
    base = {"J": 1.4, "B": 5.9, "I": -1.1}[k]
    for kk, a, b, g in POPS:
        if kk != k: continue
        pts += [[round(a - 0.12, 2), base + MUR], [a, g], [b, g], [round(b + 0.12, 2), base + MUR]]
    return pts
mw = {"tracks": [
  {"key": "J", "tile": "top", "file": tv("JamunaTV"), "pieces": [[0.00, 18.06, 7.50]], "gain_pts": env_for("J"), "floor_db": 1.4 + MUR},
  {"key": "B", "tile": "bottom right", "file": tv("BVNEWS24"), "pieces": [[0.52, 18.06, -0.52]], "gain_pts": env_for("B"), "floor_db": 5.9 + MUR},
  {"key": "I", "tile": "bottom left", "file": tv("Independent"), "pieces": [[0.06, 14.10, 141.60], [14.10, 18.06, 216.66]], "gain_pts": env_for("I"), "floor_db": -1.1 + MUR}],
  "pops": [{"track": k, "t0": a, "t1": b, "gain_db": g} for k, a, b, g in POPS],
  "lines": ["J 7.70-12.82: 23-27 June Summit 2026 to be held in Dhaka", "B 4.80-10.28: two-day international Summit 2026 began in the capital",
            "I 152.40-155.70: more than 10,000 people took part in this summit", "I 230.86-234.64: Summit is over, but the message it left is clear"]}
seg_json = [{"film": [round(f0, 5), round(f1, 5)], "track_offset": round(off, 5)} for f0, f1, off in segs]
slots["SAMPLE"] = fr(slots["SAMPLE"] + SAMPLE_RUN_ON); fs["25"] = fr(fs["25"] + SAMPLE_RUN_ON); slots["25"] = fr(slots["25"] - SAMPLE_RUN_ON)
fit = {"made": "27 Nov 2026 (v4.7, Redwanul's notes)", "mw": mw, "s08": s08, "s31_cuts": S31_CUTS, "grid": GRID, "track": "cyberpunk mix track 2 (mix 4:00-8:03.5)", "bpm": 95.0,
       "slots": slots, "starts": fs, "end": fr(END), "s16_tm": fr(TM),
       "s22": {"push1": fr(1.5 * 4 * S4[1]), "ty": fr(TY - X2), "sy": fr(TY - X2 + S4[1]), "D": slots["22"]},
       "s21_frames": [int(round(i * slots["21"] * FPS / 8)) for i in range(9)],
       "levels_db": LV, "campus_question_db": 16, "bites": bites, "repeat_bars": R, "extra_beats": extra,
       "music": {"file": wav, "segments": seg_json, "drop_film": F_DROP, "thank_you_film": TY, "speech_windows": win, "peak": round(float(peak), 3)}}
json.dump(fit, open(OUTJSON, "w"), indent=1)
print(f"splice 1 at film {X1:.3f} (track {X1 + oA:.3f} -> {X1 + oB:.3f}); splice 2 at {X2:.3f} (track {X2 + oB:.3f} -> {X2 + oC:.3f})")
print(f"drop on the match cut at film {F_DROP:.3f} (16 at {fs['16']:.2f} + {fr(TM):.2f}); thank you at {TY:.3f}; end {fr(END):.2f}")
for k in ORDER:
    tau = starts[k] + (oA if starts[k] < X1 else (oB if starts[k] < X2 else oC))
    s0, b = grid(tau); kk = (tau - s0) / b
    print(f"  {k:6s} start {fs[k]:7.2f}  slot {slots[k]:5.2f}  nat {NAT.get(k, BEATS.get(k, 0)):5}  beat {kk % 4:4.2f} of bar")
print("music:", wav, f"peak {peak:.3f}")

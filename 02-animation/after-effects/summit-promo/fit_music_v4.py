"""v4 (23 Nov): the v3 fit with one more bar for "Partners on show" (was the 3.8 s gate); everything after it moves by a whole bar,
so the drop still lands on the coverage match cut and the splice keeps its bar phase.
Fit track A (cyberpunk mix, track 2) to the v4 film: beat-snapped scene cuts + the music edit, ducked under speech.
Run with the earshot venv:  python -I fit_music.py <trackA.wav> <out dir for the music wav> <out music_fit.json>
Nothing is played. Grid: 4 sections with their own fitted beat (95.0 BPM; the track's phase jumps at its breaks),
downbeats read from where the breaks and the breakdown start (kick / snare profile per beat position)."""
import json
import sys

import numpy as np
import soundfile as sf

FPS = 25
TRACK, OUTDIR, OUTJSON = sys.argv[1], sys.argv[2], sys.argv[3]

# --- the track's grid (measured 22 Nov; see scratchpad/music/gridA.json) -----------------------------
# section: (first downbeat in track seconds, beat length s)
S1 = (20.357, 0.631440)    # 19.7-58.2 s: intro -> full; full entrance hit at 20.36
S2 = (62.984, 0.631590)    # 60.6-139.3 s: after break 2; breakdown starts on a downbeat (k = 91)
S3 = (144.146, 0.631450)   # 142.2-178.8 s: build, break 3, the drop at 161.827
S4 = (184.249, 0.631540)   # 182.5-243.5 s: after break 4; outro tail from the downbeat at 239.825
DROP = 161.827
OUTRO = S4[0] + 22 * 4 * S4[1]          # 239.825: the last full bar ends, the tail decays to 243.5
TRACK_END = 243.5
HOOK_END = 9.04                          # v2 hook, fixed: the full entrance lands on the cut to 10,000+


def bar(s):
    return 4 * s[1]


# --- seg A: film = track - oA (S1 then S2 grid) -------------------------------------------------------
oA = S1[0] - HOOK_END
s1f = (S1[0] - oA, bar(S1))              # S1 downbeats in film time
s2f = (S2[0] - oA, bar(S2))
cut = {}                                 # scene id -> film start (exact, before frame rounding)
cut["02"] = HOOK_END
cut["03"] = s1f[0] + 1.5 * s1f[1]
cut["SAMPLE"] = s1f[0] + 4 * s1f[1]
cut["05"] = s1f[0] + 6 * s1f[1]
cut["06"] = s1f[0] + 8 * s1f[1]
cut["07"] = s1f[0] + 11 * s1f[1]
cut["08"] = s1f[0] + 13.5 * s1f[1]
cut["09"] = s2f[0] - 1 * s2f[1]          # the downbeat where break 2 ends
cut["10"] = s2f[0] + 1 * s2f[1]
cut["11"] = s2f[0] + 4 * s2f[1]
cut["12"] = s2f[0] + 6 * s2f[1]
cut["13"] = s2f[0] + 9.5 * s2f[1]
cut["14"] = s2f[0] + 12 * s2f[1]
X1 = s2f[0] + 14.5 * s2f[1]              # gate cut = splice 1 (beat 3 in both grids)
cut["15"] = X1
# --- seg B: the build, break 3 under the coverage pull-out, the drop on the 12x12 -> 32x32 match cut ----
F_DROP = X1 + 3.5 * bar(S3)             # v4: +1 bar for the partners scene
oB = DROP - F_DROP
s3f = (S3[0] - oB, bar(S3))
s4f = (S4[0] - oB, bar(S4))
n3 = round((X1 - s3f[0]) / s3f[1] * 2) / 2
cut["16"] = s3f[0] + (n3 + 2.5) * s3f[1]
TM = F_DROP - cut["16"]                  # match cut inside the coverage scene (1 bar)
cut["17"] = s3f[0] + (n3 + 5.5) * s3f[1]
cut["18"] = s3f[0] + (n3 + 7.5) * s3f[1]
cut["19"] = s3f[0] + (n3 + 10) * s3f[1]
cut["23"] = s4f[0]                       # first downbeat after break 4
cut["20"] = s4f[0] + 2 * s4f[1]
cut["21"] = s4f[0] + 4 * s4f[1]
X2 = s4f[0] + 5 * s4f[1]                 # KV cut = splice 2
cut["22"] = X2
# --- seg C: the ending; the outro downbeat lands with "Thank you", 2 bars after the KV cut -------------
TY = X2 + 2 * s4f[1]
oC = OUTRO - TY
END = X2 + (TRACK_END - (X2 + oC)) + 0.4
order = ["02", "03", "SAMPLE", "05", "06", "07", "08", "09", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "23", "20", "21", "22"]

fr = lambda t: round(t * FPS) / FPS
starts = {k: fr(cut[k]) for k in order}
slots = {}
for i, k in enumerate(order):
    nxt = starts[order[i + 1]] if i + 1 < len(order) else fr(END)
    slots[k] = round(nxt - starts[k], 2)

# --- music edit ------------------------------------------------------------------------------------
y, sr = sf.read(TRACK, always_2d=True)
n_film = int(round(fr(END) * sr))
out = np.zeros((n_film, y.shape[1]))


def place(f0, f1, off, xf=0.015):
    a, b = int(round(f0 * sr)), int(round(f1 * sr))
    t0 = int(round((f0 + off) * sr))
    seg = y[t0:t0 + (b - a)].copy()
    if len(seg) < b - a: seg = np.vstack([seg, np.zeros((b - a - len(seg), y.shape[1]))])
    n = int(xf * sr)                     # equal-power edges; the neighbour overlaps by the same amount
    if a > 0:
        pre = y[t0 - n:t0]; w = np.sin(np.linspace(0, np.pi / 2, n))[:, None]
        out[a - n:a] = out[a - n:a] * np.cos(np.linspace(0, np.pi / 2, n))[:, None] + pre * w
    out[a:b] = seg


place(0, X1, oA)
place(X1, X2, oB)
place(X2, fr(END), oC)
t = np.arange(n_film) / sr
g_db = np.full(n_film, -5.8)            # track's full sections are -9.3 LUFS -> about -15 LUFS here
g_db += np.where(t < 1.0, -40 * (1 - np.sin(np.clip(t, 0, 1) * np.pi / 2)), 0)   # 1 s fade-in under the hook
# speech windows (film): bite card speech from its audio keys
speech = {"SAMPLE": (0.40, 3.72), "06": (0.40, 6.28), "07": (0.45, 3.33), "10": (0.40, 6.13), "12": (0.40, 7.15)}
duck = np.zeros(n_film)
win = []
for k, (a, b) in speech.items():
    s0, s1 = starts[k] + a, starts[k] + b
    win.append([round(s0, 3), round(s1, 3)])
    att0, rel1 = s0 - 0.25, s1 + 0.5
    ramp_in = np.clip((t - att0) / 0.25, 0, 1); ramp_out = np.clip((rel1 - t) / 0.5, 0, 1)
    m = np.minimum(ramp_in, ramp_out)
    m = m * m * (3 - 2 * m)
    duck = np.maximum(duck, m)
g_db += -12 * duck
out *= (10 ** (g_db / 20))[:, None]
peak = np.abs(out).max()
wav = OUTDIR.rstrip("/\\") + "/v4 music - track A fit.wav"
sf.write(wav, out, sr, subtype="PCM_24")

fit = {"made": "23 Nov 2026 (v4)", "track": "cyberpunk mix track 2 (mix 4:00-8:03.5)", "bpm": 95.0,
       "slots": slots, "starts": starts, "end": fr(END), "s16_tm": fr(TM),
       "s22": {"push1": fr(1.5 * s4f[1]), "ty": fr(TY - X2), "sy": fr(TY - X2 + s4f[1] / 4), "D": slots["22"]},
       "s21_frames": [int(round(i * slots["21"] * FPS / 8)) for i in range(9)],
       "levels_db": {"SAMPLE": -2.9, "06": -3.4, "10": -1.0, "12": -0.1}, "campus_question_db": 16,
       "music": {"file": wav, "segments": [{"film": [0, X1], "track_offset": oA}, {"film": [X1, X2], "track_offset": oB},
                                            {"film": [X2, fr(END)], "track_offset": oC}],
                 "drop_film": F_DROP, "thank_you_film": TY, "speech_windows": win, "peak": round(float(peak), 3)}}
json.dump(fit, open(OUTJSON, "w"), indent=1)
print(f"splices at film {X1:.3f} (track {X1 + oA:.3f} -> {X1 + oB:.3f}) and {X2:.3f} (track {X2 + oB:.3f} -> {X2 + oC:.3f})")
print(f"drop on the match cut at film {F_DROP:.3f} (coverage start {starts['16']:.2f} + {fr(TM):.2f}); thank you at {TY:.3f}; end {fr(END):.2f}")
for k in order:
    print(f"  {k:6s} start {starts[k]:7.2f}  slot {slots[k]:5.2f}  (exact {cut[k]:.3f})")
print("music:", wav, f"peak {peak:.3f}", "duck windows", win)

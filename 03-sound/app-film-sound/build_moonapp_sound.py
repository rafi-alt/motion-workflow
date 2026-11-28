# Moonapp Quran film: ambience and sound effects, no music. 49 s at 30 fps (1,470 frames), 48 kHz.
# Every cue is spotted to a film frame, timed from the scene scripts and from preview v6's
# measured motion (motion_profile.json). Sounds come only from the user's own library
# (D:\Editing\Assets\SFX), screened for tonal or musical content by tonal_scan.py: nothing
# from the musical, melodic, chime, sparkle or DJ folders, nothing that scored as tonal.
# Prints two stems that sum exactly to the mix: ambience (the beds) and effects.
# Reuses the EP1 toolkit (audiolib, mixlib) unchanged.
import sys, os, json, csv, re, time
import numpy as np
sys.path.insert(0, r"<scratch>")
from mixlib import *
sys.stdout.reconfigure(encoding="utf8")
t0 = time.time()

FPS = 30
N_FR = 1470
LEN = int(round(N_FR / FPS * SR))
VER = sys.argv[1] if len(sys.argv) > 1 else "v1"
OFFSET_DB = 15.2         # one fixed gain from the spotting levels to the printed level: the balance is set by ear-free measurement against the picture, and the loudness falls where it falls (see README_sound.txt)
CEIL = -1.5              # true peak, dBTP
OUTDIR = r"<project>"
WORKDIR = r"<scratch>"
os.makedirs(OUTDIR, exist_ok=True); os.makedirs(WORKDIR, exist_ok=True)

def S(f):
    return int(round(f / FPS * SR))

# ---------------------------------------------------------------- the library
def nn(s): return re.sub(r"\s+", " ", s.rsplit(".", 1)[0]).strip().lower()
CAT = {}
for p in (r"<scratch>", r"<scratch>"):
    for e in json.load(open(p, encoding="utf8")): CAT.setdefault(nn(e["name"]), e)
TONAL = {e["path"]: e for e in json.load(open(r"<scratch>", encoding="utf8"))}
BANNED = ["Music Transtion", "DJ Spinner", "\\Musical\\", "Sparkle", "Sample & Melody", "BG (Atmosphere)", "Musical"]

def entry(name):
    k = nn(name + ".x")
    if k in CAT: return CAT[k]
    for c, e in CAT.items():
        if c.startswith(k): return e
    raise KeyError(name)

_cache = {}
def load(name):
    if name not in _cache:
        e = entry(name)
        if any(b in e["path"] for b in BANNED): raise ValueError("musical folder: " + e["path"])
        t = TONAL.get(e["path"])
        if t is None or t["tonal"] > 0.12: raise ValueError("not screened as non-tonal: %s (%s)" % (name, t and t["tonal"]))
        _cache[name] = (decode_any(e["path"], sr=SR).astype(np.float64), e)
    return _cache[name]

def env(x, ms=10):
    m = np.abs(x).max(axis=1); w = max(1, int(SR * ms / 1000))
    c = np.concatenate([[0.0], np.cumsum(m * m)]); r = np.sqrt((c[w:] - c[:-w]) / w)
    return np.concatenate([r, np.full(w - 1, r[-1])])

def marks(x):
    e = env(x, 50); pk = e.max(); tp = int(np.argmax(e))
    above = np.nonzero(env(x, 5) > pk * 10 ** (-30 / 20))[0]
    on = int(above[0]) if len(above) else 0
    return on / SR, tp / SR

# ---------------------------------------------------------------- the user's graphs, for the fastest point of a move
CURVES = {"G1": (0.40, 0, 0, 1), "G2": (0.64, 0, 0.99, 0), "G3": (0.01, 1, 0.36, 1), "G4": (0.84, 0, 0.16, 1),
          "G5": (0.54, 0, 0.20, 1), "G6": (0.60, 0, 0, 1), "B1": (0.66, 0, 0.99, 0.02), "EVO": (0.068, 0.988, 0.36, 1)}
def bez(curve):
    x1, y1, x2, y2 = CURVES[curve]; t = np.linspace(0, 1, 40001)
    return (3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t ** 2 * x2 + t ** 3,
            3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t ** 2 * y2 + t ** 3)
def fastest(curve, a, b):
    bx, by = bez(curve)
    v = np.gradient(by) / np.maximum(np.gradient(bx), 1e-12)
    return a + bx[int(np.argmax(v))] * (b - a)
def ease(curve, u):
    bx, by = bez(curve); return np.interp(u, bx, by)

# ---------------------------------------------------------------- one sound, ready to place
_prep = {}
def prep(name, st=0.0, hp=None, lp=None, rv=False, dur=None, fade=0.05):
    k = (name, round(st, 3), hp, lp, rv, dur, fade)
    if k in _prep: return _prep[k]
    x, e = load(name); x = x.copy()
    if rv: x = x[::-1].copy()
    if abs(st) > 0.01: x = resample_ratio(x, 2 ** (st / 12.0))
    if hp: x = apply_eq(x, [("hp", hp, 0.541, 0), ("hp", hp, 1.307, 0)], SR)
    if lp: x = apply_eq(x, [("lp", lp, 0.707, 0)], SR)
    on, tp = marks(x)
    if dur:
        a = int((on + dur) * SR)
        if a < x.shape[0]:
            f = int(fade * SR); x = x[:a].copy(); x[-f:] *= np.linspace(1, 0, f)[:, None]
    f = min(int(0.01 * SR), x.shape[0] // 4); x[-f:] *= np.linspace(1, 0, f)[:, None]
    g = min(int(0.002 * SR), x.shape[0] // 4); x[:g] *= np.linspace(0, 1, g)[:, None]
    x = x * undb(-k_momentary_peak(x))
    on, tp = marks(x)
    _prep[k] = (x, on, tp, e); return _prep[k]

cues = []
def C(f, name, lvl, anchor="tp", st=0.0, hp=None, lp=None, pan=0, rev=None, hall=None, rv=False, dur=None,
      fade=0.05, start_f=None, stop_f=None, ramp=None, tag=""):
    # ramp=(from frame, to frame, dB at the start, graph): a level that climbs to the cue's own on the picture's graph
    cues.append(dict(f=float(f), name=name, lvl=float(lvl), anchor=anchor, st=float(st), hp=hp, lp=lp, pan=pan,
                     rev=rev, hall=hall, rv=rv, dur=dur, fade=fade, start_f=start_f, stop_f=stop_f, ramp=ramp, tag=tag))

# ---------------------------------------------------------------- the spotting, film frames
# Intro, the approved Blender plate: the night meadow, the closed mushaf over the stump.
C(84, "Paper Flip (2)", -31, st=-3, hp=150, lp=7000, pan=-0.05, rev=-18, tag="the cover swings open")
C(93, "Paper Flip (1)", -33, st=-2, hp=200, lp=6500, pan=0.12, rev=-18, tag="the pages settle")
C(96, "Deep, Mini, Whoosh (6)", -35, st=-4, hp=120, lp=4000, pan=(-0.15, 0.15), rev=-22, tag="the camera moves in with the opening")
C(100, "Filmkid_Thud Air Blow", -33, st=-2, lp=1500, rev=-20, tag="the cover comes to rest")
C(204, "Granular, Button, Select (11)", -33.5, anchor="on", hp=250, pan=0.35, rev=-20, tag="a fingertip taps verse 2")
C(222, "Whoosh (8)", -29, hp=40, lp=5000, rev=-20, hall=-18, tag="the verse expands to fill the frame")
C(220, "Deep, Mini, Whoosh (3)", -33, hp=600, lp=12000, pan=(0.25, -0.1), rev=-20, tag="air of the expand")
# R03: the light sweeps the verse right to left.
C(342, "Deep, Mini, Whoosh (5)", -32, st=-5, hp=200, lp=6000, pan=(0.6, -0.5), rev=-16, hall=-20, tag="light sweeps the verse, right to left")
# R04: the verse lifts as one line, the camera flies into the lines (round 2), then the crest rises to the meeting.
C(416, "Filmkid_Cold AIr Swing", -31.5, st=1, hp=200, lp=9000, pan=0.15, rev=-18, tag="the verse lifts")
C(fastest("G5", 454, 524), "Filmkid_Simple Swoosh Deep Long", -33.5, hp=60, lp=5000, rev=-20, hall=-20, tag="the camera flies into the lines")
C(fastest("G6", 508, 536), "Filmkid_Simple Swoosh Wind Short", -35.5, rv=True, hp=150, lp=6000, rev=-16, hall=-20, tag="the crest rises to the meeting")
# R05: li- on the right, the Name on the left.
C(612, "Deep, Mini, Whoosh (9)", -32, hp=250, lp=10000, pan=(0.35, -0.45), rev=-18, tag="wipe to lillahi")
C(677, "Stretch 2", -33, hp=400, lp=9000, pan=(0.4, -0.35), rev=-18, tag="the arrow draws from li- to the Name")
C(678, "Hit Impact (with fx) (4)", -27.5, anchor="on", lp=600, hall=-14, tag="the Name's glow takes the arrival")
C(fastest("G5", 664, 756), "Filmkid_Simple Swoosh Wind Short", -35.5, st=-4, hp=100, lp=5000, pan=(-0.55, 0.1), rev=-18, hall=-22, tag="the rings turn in round the Name")
# R06: the camera starts close on the tree's heart, travels left to the bark (round 2), and pulls out under the end of the travel.
C(fastest("G5", 764, 826), "Filmkid_Low Wind Blow", -35, hp=80, lp=7000, pan=(-0.45, 0.45), rev=-20, tag="the camera travels to the bark")
PULL = fastest("G1", 808, 846)
C(PULL, "Filmkid_Crisp Wind Long Echo", -33.5, hp=80, lp=9000, pan=(0.15, 0.4), rev=-20, tag="pulling out of the tree")
C(PULL - 6, "Whoosh (24)", -34, hp=30, lp=700, tag="weight of the pull-out")
C(872, "Deep, Mini, Whoosh (10)", -37, rv=True, hp=300, lp=7000, rev=-16, hall=-18, tag="the band of rings lights")
# R07: the star lights as the heart goes, and the camera pulls back through the system.
C(945, "Deep, Mini, Whoosh (4)", -32, hp=300, lp=11000, pan=(0.35, -0.05), rev=-18, tag="wipe to al-alamin")
C(fastest("G6", 952, 1052), "Filmkid_Put It In Slow Mo", -33, hp=25, lp=3200, rev=-22, hall=-14, tag="the camera pulls back through the worlds")
# R08: the four pictures come back as columns, right to left, then the camera builds into the light.
C(1121, "Deep, Mini, Whoosh (10)", -32, hp=250, lp=9000, pan=(0.3, -0.25), rev=-18, tag="wipe to Together")
COLS = [(1128, 1166), (1136, 1170), (1142, 1180), (1148, 1192)]
GRAIN = [("Granular, Transform, Move, Splash (33)", -4), ("Granular, Transform, Move, Splash (35)", -5),
         ("Granular, Transform, Move, Splash (18)", -3), ("Granular, Transform, Move, Splash (19)", -5)]
for i, ((a, b), (g, st), p) in enumerate(zip(COLS, GRAIN, [0.55, 0.2, -0.2, -0.55])):
    C(fastest("G5", a, b), g, -37 - (i % 2), st=st, hp=300, lp=6500, pan=p, rev=-16, tag="column %d comes back" % (i + 1))
C(1275.6, "Whoosh (10)", -24, rv=True, hp=30, lp=4000, start_f=1232, stop_f=1276, ramp=(1236, 1275.6, -12, "B1"), hall=-22, tag="the light builds into the cut")
C(1275.6, "Deep, Mini, Whoosh (3)", -27.5, rv=True, hp=800, lp=12000, stop_f=1276, tag="air drawn into the cut")
# The cut at 1276, inside the user's gold flood.
C(1276, "Hit Impact (No FX) (1)", -24, anchor="on", lp=300, hall=-12, tag="the gold flood, the cut")
C(1279, "Deep, Mini, Whoosh (5)", -29, st=-3, hp=300, lp=9000, pan=(-0.3, 0.3), hall=-16, tag="the gold fills the frame")
C(1291, "Filmkid_Heavy Depth Air", -33, hp=60, lp=3500, rev=-18, hall=-18, tag="the gold opens into the night")
# R10, the End.
C(fastest("G1", 1316, 1340), "Granular Combo (34)", -40, hp=400, lp=8000, rev=-16, dur=2.2, fade=0.4, tag="the wordmark pours down")
C(fastest("G5", 1372, 1394), "Filmkid_Cold AIr Swing", -38, st=3, hp=400, lp=10000, pan=(0.3, -0.3), rev=-16, tag="the rail draws under the tagline")
C(1444, "Paper Flip (2)", -36, st=-4, hp=250, lp=6000, pan=0.1, rev=-18, tag="back to his book")

# ---------------------------------------------------------------- the beds
def momentary(x, win=0.4, hop=0.1):
    k = k_weight(x, SR); e = np.sum(k * k, axis=1); w = int(win * SR); h = int(hop * SR)
    c = np.concatenate([[0.0], np.cumsum(e)]); idx = np.arange(0, len(e) - w, h)
    return 10 * np.log10((c[idx + w] - c[idx]) / w + 1e-20) - 0.691

def calm_start(name, length_s, avoid=None, edge=2.0):
    # where in the recording a stretch of this length is steadiest: least spread between its loudest moment and its median
    x, e = load(name); m = momentary(x); n = int(length_s / 0.1); best = None
    for i in range(int(edge / 0.1), len(m) - n - int(edge / 0.1), 5):
        s = i * 0.1
        if avoid and abs(s - avoid) < length_s + 1: continue
        seg = m[i:i + n]; sc = seg.max() - np.median(seg)
        if best is None or sc < best[0]: best = (sc, s)
    return best[1], best[0]

def curve(pts, a, b):
    # a gain or blend curve over film frames a..b, eased between points (raised cosine), held outside them
    n = S(b) - S(a); t = a + np.arange(n) / SR * FPS; out = np.empty(n)
    fr = [p[0] for p in pts]; v = [p[1] for p in pts]
    out[t <= fr[0]] = v[0]; out[t >= fr[-1]] = v[-1]
    for (f0, v0), (f1, v1) in zip(pts[:-1], pts[1:]):
        m = (t >= f0) & (t < f1)
        if f1 > f0: u = (t[m] - f0) / (f1 - f0); out[m] = v0 + (v1 - v0) * (0.5 - 0.5 * np.cos(np.pi * u))
    return out

beds = []
def bed(name, a, b, lvl, start_s, st=0.0, hp=None, lp=None, eq=None, gain=None, blend=None, blend_lp=800, breathe=0.8, seed=1, tag=""):
    x, e = load(name)
    r = 2 ** (st / 12.0); need = (b - a) / FPS
    src = x[int(start_s * SR): int(start_s * SR) + int((need / r + 0.2) * SR)].copy()
    if abs(st) > 0.01: src = resample_ratio(src, r)
    src = src[: S(b) - S(a)]
    if src.shape[0] < S(b) - S(a): raise ValueError("bed too short: " + name)
    if hp: src = apply_eq(src, [("hp", hp, 0.541, 0), ("hp", hp, 1.307, 0)], SR)
    if lp: src = apply_eq(src, [("lp", lp, 0.707, 0)], SR)
    if eq: src = apply_eq(src, eq, SR)
    st_l = lufs(src, SR)[1]; med = float(np.median([v for v in st_l if v > -70])) if len(st_l) else lufs(src, SR)[0]
    src = src * undb(lvl - med)
    if blend:
        dark = apply_eq(src, [("lp", blend_lp, 0.707, 0), ("lp", blend_lp, 0.707, 0)], SR)
        m = curve(blend, a, b)[:, None]; src = (1 - m) * src + m * dark
    g = curve(gain or [(a, 0), (b, 0)], a, b)
    if breathe:
        rng = np.random.default_rng(seed); n = src.shape[0]; k = np.arange(n) / SR
        g = g + breathe * (0.6 * np.sin(2 * np.pi * 0.061 * k + rng.uniform(0, 6.28)) + 0.4 * np.sin(2 * np.pi * 0.143 * k + rng.uniform(0, 6.28)))
    src = src * undb(g)[:, None]
    beds.append(dict(a=a, b=b, x=src, name=name, start=start_s, st=st, lvl=lvl, tag=tag, e=e))

# The insects sit round 4-5 kHz, and a phone speaker puts them right in front: a soft dip keeps the night from turning shrill.
SOFT = [("bell", 4500, 1.0, -4.0), ("hs", 9000, 0.707, -3.0)]
NIGHT = "Ambience, Nature, Night"
s_in, sc_in = calm_start(NIGHT, 9.0)
s_end, sc_end = calm_start(NIGHT, 6.5, avoid=s_in)
AIR = "Ambience, Nature (1)"; s_air, sc_air = calm_start(AIR, 36.0)
DEEP = "Ambience, Nature (7)"
print("calm windows: night %.1f s (spread %.1f dB), night end %.1f s (%.1f), air %.1f s (%.1f)" % (s_in, sc_in, s_end, sc_end, s_air, sc_air))
OFF = -120
# The night meadow of the intro, swallowed as the page fills the frame.
bed(NIGHT, 0, 252, -41, s_in, hp=120, eq=SOFT, gain=[(0, OFF), (5, 0), (212, 0), (246, -30), (252, OFF)], blend=[(208, 0), (240, 1)], blend_lp=700, seed=3, tag="night meadow")
# The dark air the word pictures sit in; it opens up round the tree and goes deep for the worlds, then gives way to the build.
bed(AIR, 212, 1276, -40, s_air, hp=70, lp=3500,
    gain=[(212, OFF), (248, 0), (1234, 0), (1262, OFF)],
    blend=[(248, 0.35), (780, 0.35), (806, 0.2), (924, 0.2), (956, 0.5), (1100, 0.5), (1126, 0.35)], blend_lp=900, seed=5, tag="dark air")
bed(DEEP, 928, 1112, -43, 0.4, st=-3, hp=25, lp=320, gain=[(928, OFF), (966, 0), (1084, 0), (1112, OFF)], breathe=0.5, seed=7, tag="the deep under the worlds")
# The app's own night on the End: the meadow's night again, farther off.
bed(NIGHT, 1286, 1470, -42.5, s_end, hp=160, eq=SOFT, gain=[(1286, OFF), (1332, 0), (1455, 0), (1470, OFF)], seed=9, tag="the night on the End")

# ---------------------------------------------------------------- print
def ir(seconds, rt60, pre_ms, hp, lp, seed):
    r = np.random.default_rng(seed); n = int(seconds * SR); tt = np.arange(n) / SR
    h = r.normal(size=(n, 2)) * np.exp(-tt * 6.9 / rt60)[:, None]; h[: int(pre_ms / 1000 * SR)] = 0
    h = apply_eq(h, [("hp", hp, 0.707, 0), ("lp", lp, 0.707, 0)], SR)
    return h / np.sqrt(np.sum(h ** 2, axis=0, keepdims=True))
ROOM = ir(1.0, 0.7, 12, 300, 6000, 7)
HALL = ir(3.2, 2.2, 25, 200, 3500, 11)

def pan_gains(p, n):
    if isinstance(p, tuple):
        q = np.linspace(p[0], p[1], n)
        return np.stack([np.where(q > 0, np.cos(q * np.pi / 2), 1.0), np.where(q < 0, np.cos(-q * np.pi / 2), 1.0)], axis=1)
    if p: return np.array([np.cos(p * np.pi / 2) if p > 0 else 1.0, np.cos(-p * np.pi / 2) if p < 0 else 1.0])
    return 1.0

fx = np.zeros((LEN, 2)); room = np.zeros((LEN, 2)); hall = np.zeros((LEN, 2)); rows = []; used = {}
for c in sorted(cues, key=lambda c: c["f"]):
    x, on, tp, e = prep(c["name"], c["st"], c["hp"], c["lp"], c["rv"], c["dur"], c["fade"])
    anch = on if c["anchor"] == "on" else tp
    s = S(c["f"]) - int(round(anch * SR)); a = max(0, s); b = min(LEN, s + x.shape[0])
    seg = x[a - s: b - s] * undb(c["lvl"])
    if c["stop_f"] is not None:
        z = S(c["stop_f"]) - a; f8 = int(0.008 * SR)
        if 0 < z < seg.shape[0]: seg[z - f8: z] *= np.linspace(1, 0, f8)[:, None]; seg[z:] = 0
    if c["start_f"] is not None:
        z = S(c["start_f"]) - a; fi = int(0.5 * SR)
        if z > 0: seg[: min(z, seg.shape[0])] = 0; seg[z: z + fi] *= np.linspace(0, 1, len(seg[z: z + fi]))[:, None]
    if c["ramp"] is not None:
        f0, f1, d0, cv = c["ramp"]; fr = (a + np.arange(seg.shape[0])) / SR * FPS
        u = np.clip((fr - f0) / (f1 - f0), 0, 1); seg = seg * undb(d0 * (1 - ease(cv, u)))[:, None]
    seg = seg * pan_gains(c["pan"], seg.shape[0])
    fx[a:b] += seg
    if c["rev"] is not None: room[a:b] += seg * undb(c["rev"])
    if c["hall"] is not None: hall[a:b] += seg * undb(c["hall"])
    used[e["path"]] = used.get(e["path"], 0) + 1
    rows.append(dict(frame=round(c["f"], 1), time_s=round(c["f"] / FPS, 3), moment=c["tag"], pack=e["lib"], file=e["name"],
                     path=e["path"], pitch_semitones=c["st"], reversed="yes" if c["rv"] else "", level_db=c["lvl"],
                     aligned_on="onset" if c["anchor"] == "on" else "peak", highpass_hz=c["hp"] or "", lowpass_hz=c["lp"] or "",
                     pan=str(c["pan"]) if c["pan"] else "", room_db=c["rev"] if c["rev"] is not None else "",
                     hall_db=c["hall"] if c["hall"] is not None else "", tonal_score=TONAL[e["path"]]["tonal"]))
fx = fx + np.stack([fftconv(room[:, k], ROOM[:, k])[:LEN] for k in range(2)], axis=1) \
        + np.stack([fftconv(hall[:, k], HALL[:, k])[:LEN] for k in range(2)], axis=1)

amb = np.zeros((LEN, 2))
for bd in beds:
    a = S(bd["a"]); amb[a: a + bd["x"].shape[0]] += bd["x"]
    used[bd["e"]["path"]] = used.get(bd["e"]["path"], 0) + 1

def mono_lows(x):
    lo, hi = split_bands(x, [110]); return hi + np.repeat(lo.mean(1, keepdims=True), 2, axis=1)
fx = mono_lows(fx); amb = mono_lows(amb)

# The film ends on 1469: everything is down by then.
end = np.ones(LEN); z = S(N_FR - 8); end[z:] = np.cos(np.linspace(0, np.pi / 2, LEN - z)) ** 2
fx *= end[:, None]; amb *= end[:, None]

# One gain for both stems to the target, then one true-peak gain curve, worked out on their sum and applied to each, so the stems still add up to the mix exactly.
mix = fx + amb; I0 = lufs(mix, SR)[0]; off = OFFSET_DB
fx *= undb(off); amb *= undb(off); mix = fx + amb
lim = true_peak_limit(mix, ceiling_db=CEIL - 0.1)
with np.errstate(divide="ignore", invalid="ignore"):
    gm = np.abs(lim).sum(1) / np.maximum(np.abs(mix).sum(1), 1e-12)
gm = np.where(np.abs(mix).sum(1) > 1e-6, np.minimum(gm, 1.0), 1.0)
gp = np.pad(gm, 48, mode="edge")
gm = np.minimum.reduce([gp[48 + k: 48 + k + LEN] for k in range(-48, 49, 8)])   # hold the dips a millisecond either side so the curve is smooth
fx *= gm[:, None]; amb *= gm[:, None]; mix = fx + amb
hit = np.nonzero(gm < undb(-0.5))[0]
if len(hit):
    fr = np.unique((hit / SR * FPS).astype(int))
    runs = np.split(fr, np.nonzero(np.diff(fr) > 2)[0] + 1)
    for r in runs: print("  peak curve at frames %d-%d, down to %.1f dB" % (r[0], r[-1], db(gm[S(r[0]):S(r[-1] + 1)].min())))
I, st_l = lufs(mix, SR); tp = true_peak(mix)
print("offset %+.1f dB; after the peak curve: %.2f LUFS integrated, %.2f dBTP, gain curve min %.2f dB" % (off, I, tp, db(gm.min())))
print("stems: ambience %.1f LUFS, %.2f dBTP; effects %.1f LUFS, %.2f dBTP" % (lufs(amb, SR)[0], true_peak(amb), lufs(fx, SR)[0], true_peak(fx)))

base = "moonapp_sound_%s" % VER
write_wav(os.path.join(OUTDIR, base + "_ambience.wav"), amb, SR, bits=32)
write_wav(os.path.join(OUTDIR, base + "_effects.wav"), fx, SR, bits=32)
write_wav(os.path.join(OUTDIR, base + "_mix.wav"), mix, SR, bits=32)
with open(os.path.join(OUTDIR, base + "_cues.csv"), "w", newline="", encoding="utf-8-sig") as fh:
    w = csv.DictWriter(fh, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
    fh.write("\n")
    w2 = csv.writer(fh); w2.writerow(["bed", "from_frame", "to_frame", "file", "path", "start_in_file_s", "pitch_semitones", "short_term_lufs_before_master"])
    for bd in beds: w2.writerow([bd["tag"], bd["a"], bd["b"], bd["e"]["name"], bd["e"]["path"], round(bd["start"], 1), bd["st"], bd["lvl"]])
json.dump(dict(version=VER, offset_db=off, lufs=I, true_peak=tp, cues=len(rows), files=sorted(used)), open(os.path.join(WORKDIR, base + "_report.json"), "w"), indent=1)
np.save(os.path.join(WORKDIR, base + "_mix.npy"), mix.astype(np.float32))
print("cues", len(rows), "beds", len(beds), "different files", len(used))
print("done", round(time.time() - t0, 1), "s")

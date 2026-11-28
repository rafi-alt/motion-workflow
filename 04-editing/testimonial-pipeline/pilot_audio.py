"""Audio for the pilot: voice segments from the EDL with 2-frame equal-power crossfades at every join,
music bed (edited to land its final hit on the end card, ducked under speech, lifted in the opener, rings and end),
each clip's own room tone under the opener, ring holds and end card; then a light dialogue chain and loudness to
-14 LUFS integrated, true peak <= -1 dBTP. Nothing is played; levels are measured with ffmpeg.
Usage: python -I pilot_audio.py   -> renders/<video>_mix.wav (48 kHz, 24-bit, dual mono)
"""
import json
import os
import re
import subprocess
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilot_lib import EDL_PATH, PILOT, PROJ, REV, FFMPEG, FPS, VID, clip_path, _clips

sys.stdout.reconfigure(encoding="utf-8")
SR = 48000
edl = json.load(open(EDL_PATH, encoding="utf-8"))
TOTAL = edl["total_frames"]
N = int(round(TOTAL / FPS * SR))
XF = int(round(2 / FPS * SR))     # 2-frame crossfade, 1602 samples
HALF = XF // 2
OUT_DIR = os.path.join(PROJ, "renders")
os.makedirs(OUT_DIR, exist_ok=True)


# voice source: the cleaned clip from voice_clean.py (room echo and background noise turned down, sample-aligned
# with the camera audio) when it exists; MHSP_CLEAN=0 mixes from the camera audio instead
CLEAN_DIR = os.path.join(REV, "audio_clean")
_CLEAN_LV = json.load(open(os.path.join(CLEAN_DIR, "levels.json"))) if os.path.exists(
    os.path.join(CLEAN_DIR, "levels.json")) else {}
USE_CLEAN = os.environ.get("MHSP_CLEAN", "1") != "0"


def voice_src(cid):
    p = os.path.join(CLEAN_DIR, f"{cid}.wav")
    return p if USE_CLEAN and cid in _CLEAN_LV and os.path.exists(p) else clip_path(cid)


def src_lufs(cid):
    return _CLEAN_LV[cid]["lufs_i"] if voice_src(cid) != clip_path(cid) else _clips[cid]["lufs_i"]


# per-clip gain so clips recorded at different levels (Nov 2 about -14 LUFS, Nov 3 down to -25.5) sit together
# before the shared chain; the pilot (01) keeps its approved mix, whose clips already matched
CLIP_GAIN = {}
for _c in dict.fromkeys(s["clip"] for s in edl["shots"]):
    print(f"voice {_c}: {'cleaned' if voice_src(_c) != clip_path(_c) else 'camera audio'}")
    if VID != "01":
        CLIP_GAIN[_c] = 10 ** ((-16.0 - src_lufs(_c)) / 20)


def read(cid, t0, n):
    """n mono samples from clip cid starting at t0 seconds (the sources are dual mono, so take L)."""
    raw = subprocess.run([FFMPEG, "-v", "error", "-ss", f"{max(t0, 0):.6f}", "-i", voice_src(cid), "-vn",
                          "-ac", "2", "-ar", str(SR), "-frames:a", "1000000", "-t", f"{n / SR + 0.05:.6f}",
                          "-f", "f32le", "pipe:1"], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32).reshape(-1, 2)[:, 0]
    out = np.zeros(n, np.float32)
    out[:min(n, len(a))] = a[:n]
    return out * CLIP_GAIN.get(cid, 1.0)


def find_tones(cid, need=4.0):
    """Clean pauses in the clip (energy within 6 dB of its floor, at least 0.3 s, away from the ends), longest first
    until they add up to `need` seconds, returned in time order as [(start, end), ...] in seconds."""
    dur = _clips[cid]["dur_s"]
    a = read(cid, 0, int(dur * SR)) / CLIP_GAIN.get(cid, 1.0)
    hop = int(0.01 * SR)
    n = len(a) // hop
    db = 10 * np.log10(np.mean(a[:n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
    # the cleaned voice tracks have a lower, less steady floor between words than the camera audio, so the 6 dB
    # band can find no 0.4 s run; widen it in steps until it does
    for band in (6, 9, 12, 15):
        quiet = db < np.percentile(db, 10) + band
        quiet[:50] = quiet[-50:] = False
        runs, i = [], 0
        while i < n:
            if quiet[i]:
                j = i
                while j < n and quiet[j]:
                    j += 1
                if j - i >= 40:  # 0.4 s, trimmed 50 ms each side -> at least 0.3 s
                    runs.append(((i + 5) / 100, (j - 5) / 100))
                i = j
            i += 1
        if runs:
            break
    if band > 6:
        print(f"room tone {cid}: no 0.4 s pause within 6 dB of the floor; used {band} dB")
    runs.sort(key=lambda r: r[0] - r[1])
    out, tot = [], 0.0
    for r in runs:
        out.append((round(r[0], 2), round(r[1], 2)))
        tot += r[1] - r[0]
        if tot >= need:
            break
    return sorted(out)


def stitch(parts, xf=int(0.06 * SR)):
    """Concatenate room-tone pieces with 60 ms equal-power crossfades."""
    out = parts[0].copy()
    for p in parts[1:]:
        m = min(xf, len(out), len(p))
        r = (np.arange(m, dtype=np.float32) + 0.5) / m
        out[-m:] = out[-m:] * np.cos(0.5 * np.pi * r) + p[:m] * np.sin(0.5 * np.pi * r)
        out = np.concatenate([out, p[m:]])
    return out


def ramp(n, rising=True):
    x = (np.arange(n, dtype=np.float32) + 0.5) / n
    r = np.sin(0.5 * np.pi * x)  # equal power
    return r if rising else r[::-1]


mix = np.zeros(N, np.float32)


def place(sig, start, fade_in=XF, fade_out=XF):
    """sig already includes HALF samples before the join and after; ramps are centred on the joins."""
    s = sig.copy()
    if fade_in:
        s[:fade_in] *= ramp(fade_in, True)
    if fade_out:
        s[-fade_out:] *= ramp(fade_out, False)
    a, b = max(start, 0), min(start + len(s), N)
    mix[a:b] += s[a - start:b - start]


# room tone per camera setup, from a clean pause in that clip (0662's room is 12.6 dB noisier than the
# other two, so each ring hands over from the outgoing clip's background to the incoming one's)
if VID == "01":
    TONES = {"Nov02_0645_1425": (8.10, 10.50), "Nov02_0662_1512": (22.30, 24.80), "Nov02_0647_1429": (13.40, 15.20)}
else:  # chosen in the EDL, else the longest clean pause in each clip
    TONES = {c: edl.get("tones", {}).get(c) or find_tones(c) for c in dict.fromkeys(s["clip"] for s in edl["shots"])}
TONES = {c: [tuple(v)] if isinstance(v[0], (int, float)) else [tuple(x) for x in v] for c, v in TONES.items()}
for c, v in TONES.items():
    print(f"room tone source {c}: " + ", ".join(f"{a:.2f}-{b:.2f}" for a, b in v) + f"  ({sum(b - a for a, b in v):.2f} s)")
RTS = {cid: stitch([read(cid, a, int((b - a) * SR)) for a, b in v]) for cid, v in TONES.items()}


def room(cid, n, offset=0):
    """n samples of cid's room tone, looped with a 0.2 s equal-power seam when longer than the recording."""
    RT = RTS[cid]
    seam = int(0.2 * SR)
    out = np.zeros(n, np.float32)
    pos, src = 0, offset % (len(RT) - seam)
    while pos < n:
        chunk = RT[src:]
        k = min(len(chunk), n - pos)
        seg = chunk[:k].copy()
        if pos > 0:  # crossfade the seam with what is already there
            m = min(seam, k)
            seg[:m] *= ramp(m, True)
            out[pos:pos + m] *= ramp(m, False)
        out[pos:pos + k] += seg
        pos += k - (seam if pos + k < n else 0)
        src = 0
    return out


def sample(frame):
    return int(round(frame / FPS * SR))


shots = edl["shots"]
ev = edl["events"]
# voice, with a per-shot gain so a shot spoken softer or louder than the rest sits with them (02's close came out
# 4.3 dB down, 09's hook 4.3 dB up): a shot's speech level (mean of the loudest half of its 50 ms frames) more than
# 1.5 dB from the video's median is brought to the median, by at most 6 dB; the pilot (01) keeps its approved mix
segs = []
for s in shots:
    a, b = sample(s["tl_in"]), sample(s["tl_out"])
    segs.append((read(s["clip"], s["src_in_frame"] / FPS - HALF / SR, b - a + 2 * HALF), a - HALF))


def speech_level(x, hop=2400):
    n = len(x) // hop
    e = 10 * np.log10(np.mean(x[:n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
    return float(np.mean(np.sort(e)[n // 2:]))


levels = [speech_level(x) for x, _ in segs]
med = float(np.median(levels))
for s, (x, start), lv in zip(shots, segs, levels):
    # 01's intro (added 11 Nov) is new material, so it is matched like any other video's shots (it came out 2.5 dB down)
    keep = VID == "01" and s["id"] != "intro"
    g = 0.0 if keep or abs(lv - med) <= 1.5 else max(-6.0, min(6.0, med - lv))
    if g:
        print(f"shot {s['id']}: speech {lv - med:+.1f} dB from the median -> gain {g:+.1f} dB")
    place(x * np.float32(10 ** (g / 20)), start)

# room tone fills: opener, every gap between shots (ring tails and holds), end card
fills = [(0, shots[0]["tl_in"], 6 * int(SR / FPS), shots[0]["clip"], shots[0]["clip"])]
for p, q in zip(shots, shots[1:]):
    if q["tl_in"] > p["tl_out"]:
        fills.append((p["tl_out"], q["tl_in"], XF, p["clip"], q["clip"]))
fills.append((shots[-1]["tl_out"], TOTAL, XF, shots[-1]["clip"], shots[-1]["clip"]))
for k, (f0, f1, fin, ca, cb) in enumerate(fills):
    a, b = sample(f0), sample(f1)
    lead = 0 if f0 == 0 else HALF
    tail = HALF if f1 < TOTAL else 0
    n = b - a + lead + tail
    sig = room(ca, n, offset=k * int(0.37 * SR))
    if cb != ca:  # hand over between 40% and 90% of the fill, i.e. under the full ring
        x0, x1 = int(0.4 * n), int(0.9 * n)
        sb = room(cb, n, offset=k * int(0.37 * SR))
        g = np.zeros(n, np.float32)
        g[x0:x1] = (np.arange(x1 - x0, dtype=np.float32) + 0.5) / (x1 - x0)
        g[x1:] = 1.0
        sig = sig * np.cos(0.5 * np.pi * g) + sb * np.sin(0.5 * np.pi * g)
    fout = XF if f1 < TOTAL else int(0.5 * SR)  # the end card fades out over its last 0.5 s
    place(sig, a - lead, fade_in=fin, fade_out=fout)
    print(f"room tone {f0:5d}-{f1:5d}  ({(f1 - f0) / FPS:4.2f}s)  {ca[6:10]} -> {cb[6:10]}")

print(f"raw voice peak {20 * np.log10(np.abs(mix).max()):.2f} dBFS, clipped samples {(np.abs(mix) >= 0.999).sum()}")

# ---------------------------------------------------------------- voice stem: dialogue chain
CHAIN = "highpass=f=70:poles=2,acompressor=threshold=-20dB:ratio=2:attack=8:release=160:knee=4"


def ff_filter(sig, chain, channels):
    """Run a float32 signal through an ffmpeg audio filter chain and return it (same length)."""
    out = subprocess.run([FFMPEG, "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", str(channels), "-i", "pipe:0",
                          "-af", chain, "-f", "f32le", "-ar", str(SR), "-ac", str(channels), "pipe:1"],
                         input=np.ascontiguousarray(sig, np.float32).tobytes(), capture_output=True, check=True).stdout
    y = np.frombuffer(out, np.float32).reshape(-1, channels) if channels > 1 else np.frombuffer(out, np.float32)
    z = np.zeros_like(sig)
    z[:min(len(y), len(sig))] = y[:len(sig)]
    return z


voice = ff_filter(mix, CHAIN, 1)

# ---------------------------------------------------------------- music stem
# "Interview - Interview Music" by JonasBlakewood (Pixabay Content License), 95.0 BPM, beats at 0.148 s + k*0.63156 s.
# Edit: the video opens 0.047 s into the track; at a downbeat under speech (video 20.31 s) it jumps 23 bars ahead,
# so the track's final hit (downbeat at 141.618 s) lands on the cut to the end card. Splice alignment measured at
# 0 ms (onset correlation r = 0.75).
MUSIC = os.path.join(REV, "music", "jonasblakewood-interview-interview-music-519888.mp3")
BEAT = 0.63156
BAR = 4 * BEAT
HIT_TRACK = 141.618
end_ev = next(e for e in ev if e["type"] == "end")
HIT_VIDEO = end_ev["start"] / FPS
D2 = HIT_TRACK - HIT_VIDEO
BED_DB, LIFT_DB = -24.0, -14.5  # relative to the track's own level (full sections about -8.5 LUFS)

raw = subprocess.run([FFMPEG, "-v", "error", "-i", MUSIC, "-af", "highpass=f=45:poles=2,equalizer=f=2500:t=o:w=1.5:g=-3",
                      "-ac", "2", "-ar", str(SR), "-f", "f32le", "pipe:1"], capture_output=True, check=True).stdout
trk = np.frombuffer(raw, np.float32).reshape(-1, 2)
tv = np.arange(N) / SR

if VID == "01":
    D1 = D2 - 23 * BAR
    SPLICE = (0.148 - D1) + 8 * BAR  # 9th bar line of the video: inside S2, under speech
else:
    # open on the track's first bar (D1 in [0, 1 bar)), jump whole bars ahead once, under speech, so the final
    # hit lands on the cut to the end card. The jump goes at the bar line where the two takes sound most alike
    # (log-spectrum correlation over the bar either side), between 8 s and 45% of the video.
    k_jump = int(D2 // BAR)
    D1 = D2 - k_jump * BAR
    caps_ = edl["captions"]
    speaking = lambda t: any(c["start"] / FPS + 0.3 < t < c["speech_end"] / FPS - 0.3 for c in caps_)
    mono = trk.mean(1)

    def spec(t0):
        i = int(t0 * SR)
        seg = mono[max(i, 0):i + int(BAR * SR)]
        if len(seg) < int(BAR * SR) * 0.9:
            return None
        return np.log1p(np.abs(np.fft.rfft(seg * np.hanning(len(seg)), 16384))[:2000])

    cands = []
    b = 0
    while True:
        t = (0.148 - D1) + b * BAR
        b += 1
        if t < 8.0:
            continue
        if t > max(0.45 * HIT_VIDEO, 12.0):
            break
        if not speaking(t):
            continue
        A1, B1 = spec(t - BAR + D1), spec(t + D2)  # bar before the cut in take 1, bar after it in take 2
        A2, B2 = spec(t + D1), spec(t - BAR + D2)  # what each take would have played instead
        if any(x is None for x in (A1, B1, A2, B2)):
            continue
        cands.append((float(np.corrcoef(A2, B1)[0, 1] + np.corrcoef(A1, B2)[0, 1]) / 2, t))
    if not cands:
        raise RuntimeError("no bar line under speech for the music jump")
    score, SPLICE = max(cands)
    print(f"music jump: {k_jump} bars, at video {SPLICE:.3f}s (similarity {score:.3f}, {len(cands)} bar lines tried)")


def take(offset):
    idx = np.round((tv + offset) * SR).astype(np.int64)
    ok = (idx >= 0) & (idx < len(trk))
    y = np.zeros((N, 2), np.float32)
    y[ok] = trk[idx[ok]]
    return y


seg1, seg2 = take(D1), take(D2)
xf0, xf1 = SPLICE - 0.05, SPLICE + 0.01  # 60 ms equal-power, mostly before the downbeat so its transient stays whole
u = np.clip((tv - xf0) / (xf1 - xf0), 0, 1)[:, None]
music = seg1 * np.cos(0.5 * np.pi * u) + seg2 * np.sin(0.5 * np.pi * u)
print(f"music edit: track +{D1:.3f}s, splice at video {SPLICE:.3f}s -> track +{D2:.3f}s, final hit at video {HIT_VIDEO:.3f}s")

# level: a bed under speech, lifted where nobody speaks (opener, ring holds, end card)
caps = edl["captions"]
first_word = lambda f: min(c["start"] for c in caps if c["start"] >= f) / FPS
last_word = lambda f: max(c.get("speech_end", c["end"]) for c in caps if c["end"] <= f) / FPS
lifts = [(-1.0, first_word(0))]
for p, q in zip(shots, shots[1:]):
    if q["tl_in"] > p["tl_out"]:
        lifts.append((last_word(p["tl_out"]), first_word(q["tl_in"])))
lifts.append((last_word(end_ev["start"]), 1e9))
UP, DOWN = 0.40, 0.35
g = np.full(N, BED_DB, np.float32)
for a, b in lifts:
    up0 = a + 0.05
    up1 = min(up0 + UP, HIT_VIDEO) if b > 1e8 else up0 + UP
    dn1 = b - 0.02
    dn0 = dn1 - DOWN
    ramp_up = np.clip((tv - up0) / max(up1 - up0, 1e-3), 0, 1)
    ramp_dn = 1 - np.clip((tv - dn0) / DOWN, 0, 1)
    w = (0.5 - 0.5 * np.cos(np.pi * np.minimum(ramp_up, ramp_dn))).astype(np.float32)
    g = np.maximum(g, BED_DB + (LIFT_DB - BED_DB) * w)
    print(f"  lift {max(a, 0):6.2f}-{min(b, N / SR):6.2f}s")
gain = 10 ** (g / 20)
fade = np.clip((N / SR - tv) / 0.5, 0, 1)  # last 0.5 s fades to silence under the end card
music *= (gain * fade)[:, None]

stereo = music + voice[:, None]
pre = os.path.join(OUT_DIR, "_mix_pre.wav")
subprocess.run([FFMPEG, "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "pipe:0",
                "-c:a", "pcm_f32le", pre], input=np.ascontiguousarray(stereo, np.float32).tobytes(), check=True)


def measure(path, chain):
    r = subprocess.run([FFMPEG, "-hide_banner", "-nostats", "-i", path, "-af",
                        f"{chain},loudnorm=I=-14:TP=-1:LRA=11:print_format=json", "-f", "null", "-"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    j = json.loads(re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", r.stderr, re.S).group(0))
    return float(j["input_i"]), float(j["input_tp"]), float(j["input_lra"])


def lufs_of(sig):
    tmp = os.path.join(OUT_DIR, "_stem.wav")
    st = sig if sig.ndim == 2 else np.repeat(sig[:, None], 2, axis=1)
    subprocess.run([FFMPEG, "-y", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "pipe:0",
                    "-c:a", "pcm_f32le", tmp], input=np.ascontiguousarray(st, np.float32).tobytes(), check=True)
    v = measure(tmp, "anull")[0]
    os.remove(tmp)
    return v


Iv, Im = lufs_of(voice), lufs_of(music)
spk = np.zeros(N, bool)
for c in caps:
    spk[sample(c["start"]):sample(c["speech_end"])] = True
rings_ = [e for e in ev if e["type"] == "ring"]
windows = [("all speech", spk)]
if rings_:
    m_ = np.zeros(N, bool); m_[sample(rings_[0]["grow_end"]):sample(rings_[0]["open_start"])] = True
    windows.append(("ring 1 hold", m_))
m_ = np.zeros(N, bool); m_[sample(end_ev["start"]):] = True
windows.append(("end card", m_))
for name, m_ in windows:
    lv, lm = lufs_of(voice[m_]), lufs_of(music[m_])
    print(f"  {name:12s} voice {lv:6.1f} LUFS  music {lm:6.1f} LUFS  ({lv - lm:+.1f} LU voice over music)")
I0, TP0, LRA0 = measure(pre, "anull")
print(f"stems: voice {Iv:.2f} LUFS, music {Im:.2f} LUFS ({Iv - Im:.1f} LU under the voice); sum {I0:.2f} LUFS")
gain_db = -14.0 - I0
for _ in range(3):
    chain = f"volume={gain_db:.3f}dB,alimiter=limit=0.8414:attack=4:release=60:level=disabled:asc=1"
    I, TP, LRA = measure(pre, chain)
    print(f"  gain {gain_db:+.2f} dB -> {I:.2f} LUFS, {TP:.2f} dBTP")
    if abs(I + 14.0) < 0.15:
        break
    gain_db += -14.0 - I

out = os.path.join(OUT_DIR, f'{edl["video"]}_mix.wav')
subprocess.run([FFMPEG, "-y", "-v", "error", "-i", pre, "-af", chain, "-ar", str(SR), "-c:a", "pcm_s24le", out],
               check=True)
I, TP, LRA = measure(out, "anull")
print(f"final {out}\n  {I:.2f} LUFS integrated, {TP:.2f} dBTP, LRA {LRA:.1f}, {N / SR:.3f} s")
os.remove(pre)

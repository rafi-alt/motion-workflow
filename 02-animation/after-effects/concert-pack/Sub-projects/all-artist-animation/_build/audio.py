"""Build the soundtrack from the Suno track (screen-recorded) + synth SFX, and export beat timing.

Usage: python audio.py <suno_rec.wav> <out_dir>
Writes <out_dir>/soundtrack.wav and <out_dir>/timing.json
"""
import sys, json, wave
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt

SRC, OUT = sys.argv[1], sys.argv[2]
SR = 48000
BPM = 179.03
BEAT = 60.0 / BPM
BAR = 4 * BEAT
GRID_DOWN0 = 1.7818 + BEAT        # first downbeat on the global grid (recording time)
START = 1.98                       # recording time that becomes video t=0 (song swell begins ~2.0s)
FINAL_BAR = 27                     # bar whose downbeat is the final hit
TAIL = 3.2                         # seconds after the final hit until the video ends

w = wave.open(SRC, 'rb')
assert w.getframerate() == SR
x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2).astype(np.float32) / 32768.0
mono = x.mean(1)

# ---------- snap each downbeat to the local onset peak ----------
n_fft, hop = 1024, 128
frames = 1 + (len(mono) - n_fft) // hop
idx = np.arange(n_fft)[None, :] + hop * np.arange(frames)[:, None]
S = np.abs(np.fft.rfft(mono[idx] * np.hanning(n_fft).astype(np.float32), axis=1))
fl = np.maximum(0, np.diff(np.log1p(100 * S), axis=0))
onset = np.concatenate([[0], fl.sum(1)])
onset = np.maximum(onset - np.convolve(onset, np.ones(64) / 64, mode='same'), 0)
ofps = SR / hop

def snap(t, win=0.05):
    a, b = int((t - win) * ofps), int((t + win) * ofps)
    seg = onset[a:b]
    return (a + int(np.argmax(seg))) / ofps

n_bars = FINAL_BAR + 3
raw = np.array([snap(GRID_DOWN0 + k * BAR) - (GRID_DOWN0 + k * BAR) for k in range(n_bars)])
# robust smoothing of the offsets (median of 5 neighbours), the grid itself is very stable
off = np.array([np.median(raw[max(0, k - 2):k + 3]) for k in range(n_bars)])
# the opening swell has no clear transients; reuse the first reliable offset
off[:3] = off[3]
down_rec = GRID_DOWN0 + np.arange(n_bars) * BAR + off
down_vid = down_rec - START
print('downbeat offsets (ms):', np.round(off * 1000).astype(int).tolist())

# ---------- music bed ----------
end_hit_rec = down_rec[FINAL_BAR]
music = x[int(START * SR):int((end_hit_rec + 0.6) * SR)].copy()
fade_in = int(0.03 * SR)
music[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
total_len = int((down_vid[FINAL_BAR] + TAIL) * SR)
out = np.zeros((total_len, 2), np.float32)
hit_i = int(down_vid[FINAL_BAR] * SR)
# music up to the final hit, then a short natural decay of the hit itself
keep = hit_i + int(0.26 * SR)
out[:keep] += music[:keep]
rel = int(0.10 * SR)
out[keep:keep + rel] += music[keep:keep + rel] * np.linspace(1, 0, rel)[:, None]

rng = np.random.default_rng(7)

def env_exp(n, tau):
    return np.exp(-np.arange(n) / (tau * SR)).astype(np.float32)

# ---------- ending: freeze the final chord + reverb tail ----------
g0 = int((end_hit_rec + 0.04) * SR)
grain = x[g0:g0 + int(0.18 * SR)].copy()
gl = len(grain)
hann = np.hanning(gl).astype(np.float32)[:, None]
sus_len = int(2.9 * SR)
sustain = np.zeros((sus_len + gl, 2), np.float32)
step = gl // 3
for p in range(0, sus_len, step):
    j = int(rng.integers(0, int(0.12 * SR)))
    gseg = x[g0 + j:g0 + j + gl]
    if len(gseg) < gl:
        break
    sustain[p:p + gl] += gseg * hann * 0.62
sustain = sustain[:sus_len] * env_exp(sus_len, 0.95)[:, None]
sustain[:int(0.08 * SR)] *= np.linspace(0, 1, int(0.08 * SR))[:, None]
ir_len = int(2.6 * SR)
ir = (rng.standard_normal((ir_len, 2)).astype(np.float32) * env_exp(ir_len, 0.55)[:, None])
ir[:, 1] = np.roll(ir[:, 1], 211)
ir /= np.sqrt((ir ** 2).sum(0, keepdims=True))
hit_src = x[int(end_hit_rec * SR):int((end_hit_rec + 0.3) * SR)]
verb = np.stack([fftconvolve(hit_src[:, c], ir[:, c]) for c in range(2)], 1).astype(np.float32) * 0.55
seg_start = hit_i + int(0.02 * SR)
n = min(len(sustain), total_len - seg_start)
out[seg_start:seg_start + n] += sustain[:n]
n = min(len(verb), total_len - hit_i)
out[hit_i:hit_i + n] += verb[:n]

# ---------- synth SFX ----------
def lowpass(sig, fc, order=4):
    sos = butter(order, fc / (SR / 2), btype='low', output='sos')
    return sosfilt(sos, sig, axis=0).astype(np.float32)

def bandpass(sig, lo, hi, order=2):
    sos = butter(order, [lo / (SR / 2), hi / (SR / 2)], btype='band', output='sos')
    return sosfilt(sos, sig, axis=0).astype(np.float32)

def impact(strength=1.0, length=1.6, f0=95, f1=34):
    n = int(length * SR)
    t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t / 0.09)
    ph = 2 * np.pi * np.cumsum(f) / SR
    sub = np.sin(ph) * env_exp(n, 0.42)
    crack = rng.standard_normal(n).astype(np.float32) * env_exp(n, 0.035)
    crack = bandpass(crack, 900, 7000)
    body = lowpass(rng.standard_normal(n).astype(np.float32), 400) * env_exp(n, 0.16) * 1.4
    m = (sub * 0.9 + crack * 0.55 + body * 0.5) * strength
    st = np.stack([m, m], 1)
    st[:, 1] = np.roll(st[:, 1], 37)
    return st

def whoosh(length=0.42, strength=1.0):
    n = int(length * SR)
    t = np.linspace(0, 1, n)
    noise = rng.standard_normal((n, 2)).astype(np.float32)
    out_ = np.zeros_like(noise)
    # moving band-pass: process in chunks with rising centre frequency
    chunks = 12
    for i in range(chunks):
        a, b = i * n // chunks, (i + 1) * n // chunks
        fc = 300 * (14 ** (i / (chunks - 1)))
        out_[a:b] = bandpass(noise[max(0, a - 2000):b], fc * 0.6, min(fc * 1.8, 20000))[-(b - a):]
    env = (t ** 2.2) * (1 - np.clip((t - 0.93) / 0.07, 0, 1))
    return out_ * env[:, None].astype(np.float32) * strength

def riser(length, strength=1.0):
    n = int(length * SR)
    t = np.linspace(0, 1, n)
    f = 180 * (8 ** t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = (np.sin(ph) + 0.5 * np.sin(2.01 * ph)) * 0.25
    noise = bandpass(rng.standard_normal(n).astype(np.float32), 2000, 12000) * 0.6
    sig = (tone + noise) * (t ** 2.5)
    return np.stack([sig, np.roll(sig, 53)], 1).astype(np.float32) * strength

def add(sig, at_s, gain=1.0):
    i = int(at_s * SR)
    if i < 0:
        sig = sig[-i:]; i = 0
    n = min(len(sig), total_len - i)
    if n > 0:
        out[i:i + n] += sig[:n] * gain

V = down_vid
music_rms = np.sqrt((music[int(14 * SR):int(30 * SR)] ** 2).mean())
k = music_rms / 0.12          # scale SFX relative to the music level

# intro card hits (bars 0, 3, 6) and their burn transitions
add(impact(0.55, 1.4), V[0] + 0.0, 0.30 * k)
for b in (3, 6):
    add(whoosh(0.45), V[b] - 0.45, 0.28 * k)
    add(impact(0.6, 1.4), V[b], 0.32 * k)
# riser into the drop
add(riser(V[9] - V[7]), V[7], 0.35 * k)
# band reveals (bars 9, 11, ... 21) + outro (bar 23)
for i, b in enumerate(range(9, 24, 2)):
    big = b in (9, 23)
    add(whoosh(0.40, 1.0), V[b] - 0.40, (0.32 if big else 0.22) * k)
    add(impact(1.0 if big else 0.6, 1.8 if big else 1.2), V[b], (0.55 if big else 0.28) * k)
# final hit
add(impact(1.2, 3.0, f0=80, f1=28), V[FINAL_BAR], 0.6 * k)

# ---------- master ----------
peak_target = 10 ** (-1.0 / 20)
# gentle soft-clip limiter
gain = 0.30 / max(1e-6, np.sqrt((out[int(12 * SR):int(30 * SR)] ** 2).mean()))
gain = min(gain, 3.5)
y = out * gain
y = np.tanh(y * 1.2) / np.tanh(1.2)
y *= peak_target / max(1e-6, np.abs(y).max())
# final fade
fo = int(0.9 * SR)
y[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
pcm = (np.clip(y, -1, 1) * 32767).astype(np.int16)
with wave.open(OUT + '/soundtrack.wav', 'wb') as ww:
    ww.setnchannels(2); ww.setsampwidth(2); ww.setframerate(SR)
    ww.writeframes(pcm.tobytes())
timing = {'bpm': BPM, 'beat': BEAT, 'bar': BAR, 'start_rec': START,
          'down': [float(v) for v in down_vid], 'final_bar': FINAL_BAR,
          'duration': total_len / SR}
json.dump(timing, open(OUT + '/timing.json', 'w'), indent=1)
print('duration', round(total_len / SR, 3), 's; drop at', round(V[9], 3), 'outro at', round(V[23], 3), 'final hit', round(V[FINAL_BAR], 3))
print('gain', round(gain, 3))

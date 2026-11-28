# Reads a rendered preview (nothing is played): its streams, then its sound against the printed mix:
# loudness, peak, sync (cross-correlation of the loudness envelopes) and the level at the key cues.
import sys, av, numpy as np
sys.path.insert(0, r"<scratch>")
from mixlib import *
SRC, MIX = sys.argv[1], sys.argv[2]
c = av.open(SRC)
for s in c.streams:
    if s.type == "video": print("video:", s.codec_context.name, s.codec_context.width, "x", s.codec_context.height, float(s.average_rate), "fps,", s.frames, "frames")
    if s.type == "audio": print("audio:", s.codec_context.name, s.codec_context.sample_rate, "Hz,", s.codec_context.channels, "ch,", round(float(s.duration * s.time_base), 3) if s.duration else "?", "s,", s.bit_rate, "bit/s")
if not c.streams.audio: sys.exit("NO AUDIO STREAM")
st = c.streams.audio[0]; parts = []
for fr in c.decode(st):
    a = fr.to_ndarray()
    parts.append(a.T if a.shape[0] == st.codec_context.channels else a.reshape(-1, st.codec_context.channels))
x = np.concatenate(parts).astype(np.float64); c.close()
m = np.load(MIX).astype(np.float64)
print("decoded %d samples (%.3f s); printed mix %d samples (%.3f s)" % (len(x), len(x) / SR, len(m), len(m) / SR))
Ix, Im = lufs(x, SR)[0], lufs(m, SR)[0]
print("render %.2f LUFS, %.2f dBTP; printed mix %.2f LUFS, %.2f dBTP" % (Ix, true_peak(x), Im, true_peak(m)))
def envl(y, hop=480):
    k = k_weight(y, SR); e = np.sum(k * k, axis=1); n = len(e) // hop
    return 10 * np.log10(e[: n * hop].reshape(n, hop).mean(1) + 1e-12)
ex, em = envl(x), envl(m); n = min(len(ex), len(em)); ex, em = ex[:n] - ex[:n].mean(), em[:n] - em[:n].mean()
lags = range(-50, 51); cc = [np.corrcoef(np.roll(ex, -L)[60:-60], em[60:-60])[0, 1] for L in lags]
best = list(lags)[int(np.argmax(cc))]
print("sync: best lag %+d ms (%+.2f frames), envelope correlation %.3f" % (best * 10, best * 10 / 1000 * 30, max(cc)))
n = min(len(x), len(m)); r = x[:n] - m[:n]
print("difference from the printed mix: %.1f dB below it" % (10 * np.log10(np.mean(m[:n] ** 2) / max(np.mean(r ** 2), 1e-20))))
def mom(y, f):
    a = int((f / 30 - 0.2) * SR); k = k_weight(y[a: a + int(0.4 * SR)], SR); return 10 * np.log10(np.mean(np.sum(k * k, axis=1)) + 1e-20) - 0.691
for f, t in [(96, "cover"), (206, "tap"), (219, "expand"), (680, "the Name"), (986, "worlds"), (1278, "the cut"), (1446, "the book")]:
    print("  %-9s frame %4d: render %6.1f, printed %6.1f LUFS momentary" % (t, f, mom(x, f), mom(m, f)))

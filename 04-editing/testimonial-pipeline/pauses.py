"""Print speech/pause map for a clip's 16 kHz WAV (no playback): runs of speech and pauses >= 120 ms.
Usage: python -I pauses.py <clip_id> [t0 t1]
"""
import sys, wave
import numpy as np

cid = sys.argv[1]
t0 = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0
t1 = float(sys.argv[3]) if len(sys.argv) > 3 else 1e9
with wave.open(rf"<scratch>", "rb") as wf:
    sr = wf.getframerate()
    a = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
hop = int(sr * 0.01)
n = len(a) // hop
rms = np.sqrt(np.mean(a[: n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
db = 20 * np.log10(rms)
floor = np.percentile(db, 10)
thr = floor + 12  # speech = 12 dB over the noise floor
speech = db > thr
# close tiny gaps (< 60 ms) and drop blips (< 50 ms)
for i in range(1, n - 6):
    if not speech[i] and speech[i - 1] and speech[i:i + 6].any():
        j = i + np.argmax(speech[i:i + 6])
        speech[i:j] = True
runs, i = [], 0
while i < n:
    j = i
    while j < n and speech[j] == speech[i]:
        j += 1
    runs.append((speech[i], i / 100, j / 100))
    i = j
print(f"{cid}: floor {floor:.1f} dBFS, threshold {thr:.1f} dBFS")
for sp, s, e in runs:
    if e < t0 or s > t1:
        continue
    if sp:
        print(f"  speech {s:7.2f}-{e:7.2f}  ({e - s:4.2f}s)  peak {db[int(s*100):int(e*100)].max():5.1f}")
    elif e - s >= 0.12:
        k = int(s * 100) + int(np.argmin(db[int(s * 100):int(e * 100)]))
        print(f"  ---- pause {s:7.2f}-{e:7.2f} ({e - s:4.2f}s)  quietest {k / 100:.2f}")

# Reads the printed stems (nothing is played) and prints a loudness map against the film's frames:
# momentary loudness (400 ms) of the mix and of each stem, every 6 frames, with the cues that land in each row.
import sys, csv, os
import numpy as np
sys.path.insert(0, r"<scratch>")
from mixlib import *
VER = sys.argv[1] if len(sys.argv) > 1 else "v1"
D = r"<project>"
amb, _ = read_wav(os.path.join(D, "moonapp_sound_%s_ambience.wav" % VER))
fx, _ = read_wav(os.path.join(D, "moonapp_sound_%s_effects.wav" % VER))
mix = amb + fx
# a phone or iPad speaker gives almost nothing under 300 Hz: the same mix with that cut, to judge what a phone keeps
phone = apply_eq(mix, [("hp", 300, 0.541, 0), ("hp", 300, 1.307, 0)], SR)
FPS = 30
def mom(x, t, win=0.4):
    a = max(0, int((t - win / 2) * SR)); b = min(len(x), a + int(win * SR))
    k = k_weight(x[a:b], SR); return 10 * np.log10(np.mean(np.sum(k * k, axis=1)) + 1e-20) - 0.691
cues = []
with open(os.path.join(D, "moonapp_sound_%s_cues.csv" % VER), encoding="utf-8-sig") as fh:
    for r in csv.reader(fh):
        if len(r) > 3 and r[0] not in ("frame", "bed") and r[0]:
            try: cues.append((float(r[0]), r[2]))
            except ValueError: pass
step = int(sys.argv[2]) if len(sys.argv) > 2 else 6
for f in range(0, 1470, step):
    t = (f + step / 2) / FPS
    m, a, e, ph = mom(mix, t), mom(amb, t), mom(fx, t), mom(phone, t)
    seg = mix[int(f / FPS * SR): int((f + step) / FPS * SR)]
    pk = 20 * np.log10(np.abs(seg).max() + 1e-12)
    here = [c[1] for c in cues if f <= c[0] < f + step]
    print("%5d %5.2fs mix %6.1f amb %6.1f fx %6.1f phone %6.1f pk %6.1f  %s" % (f, f / FPS, m, a, e, ph, pk, "; ".join(here)[:60]))

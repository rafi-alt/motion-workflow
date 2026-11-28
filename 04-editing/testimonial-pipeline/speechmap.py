"""Fine speech map for editing joins (no playback): speech runs and every gap >= 40 ms at 10 ms resolution, with the
quietest 10 ms in each gap (the cut point). Speech = 12 dB over the clip's noise floor, as pauses.py.
Usage: python -I speechmap.py <clip>:<t0>:<t1> [...]
"""
import sys, wave
import numpy as np
sys.stdout.reconfigure(encoding="utf-8")
for arg in sys.argv[1:]:
    cid, t0, t1 = arg.split(":"); t0, t1 = float(t0), float(t1)
    with wave.open(rf"<scratch>", "rb") as wf:
        sr = wf.getframerate(); a = np.frombuffer(wf.readframes(wf.getnframes()), np.int16).astype(np.float32) / 32768
    hop = sr // 100; n = len(a) // hop
    db = 20 * np.log10(np.sqrt(np.mean(a[:n * hop].reshape(n, hop) ** 2, axis=1)) + 1e-9)
    floor = np.percentile(db, 10); sp = db > floor + 12
    i0, i1 = int(t0 * 100), min(n, int(t1 * 100))
    out, i = [], i0
    while i < i1:
        j = i
        while j < i1 and sp[j] == sp[i]: j += 1
        out.append((bool(sp[i]), i, j)); i = j
    print(f"== {cid} {t0:.2f}-{t1:.2f}  floor {floor:.1f} dB")
    line = []
    for s, i, j in out:
        if s:
            line.append(f"[{i/100:.2f} {db[i:j].max()-floor:+.0f}dB {j/100:.2f}]")
        elif j - i >= 4:
            k = i + int(np.argmin(db[i:j]))
            line.append(f" ~{(j-i)*10}ms q{k/100:.2f}~ ")
    print("".join(line))

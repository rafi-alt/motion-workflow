# Screens SFX files for tonal or musical content, without playing anything.
# For each file: per-frame share of energy sitting in narrow spectral peaks (tonal
# lines standing 12 dB over the local median), energy-weighted over the file;
# periodicity (normalised autocorrelation peak, 2-20 ms lags); long-term spectral
# peak excess. Noise-like sounds (air, wind, paper) score low, drones, chimes,
# synth sweeps and voices score high.
import sys, os, json, csv
import numpy as np
sys.path.insert(0, r"<scratch>")
from audiolib import decode_any

SR = 48000
ROOT = r"D:\Editing\Assets\SFX"
SKIP = ["Music Transtion", "DJ Spinner", "\\Musical", "Sparkle", "Sample & Melody",
        "BG (Atmosphere)", "Cartoon", "Human", "Typing", "Texter", "Gratonal",
        "Countdown", "Glitch & Flicker", "Laser"]
EXT = (".wav", ".mp3", ".aif", ".aiff", ".flac")

def med_filter(x, w):
    # running median over w bins (odd)
    pad = w // 2
    xp = np.pad(x, pad, mode="edge")
    sh = np.lib.stride_tricks.sliding_window_view(xp, w)
    return np.median(sh, axis=1)

def analyse(path, max_s=60.0):
    x = decode_any(path, SR)
    if x.ndim == 2:
        m = x.mean(axis=1)
    else:
        m = x
    m = m[: int(max_s * SR)].astype(np.float64)
    n = 4096; hop = 2048
    if len(m) < n:
        m = np.pad(m, (0, n - len(m)))
    win = np.hanning(n)
    frames = np.lib.stride_tricks.sliding_window_view(m, n)[::hop] * win
    spec = np.abs(np.fft.rfft(frames, axis=1)) ** 2
    f = np.fft.rfftfreq(n, 1 / SR)
    band = (f >= 80) & (f <= 12000)
    S = spec[:, band]
    e = S.sum(axis=1)
    if e.max() <= 0:
        return None
    act = e > e.max() * 10 ** (-40 / 10)  # frames within 40 dB of the loudest
    S = S[act]; e = e[act]
    # tonal share per frame: bins standing 12 dB over a 31-bin running median and a local max
    db = 10 * np.log10(S + 1e-20)
    ton = []
    for row, er in zip(db, e):
        base = med_filter(row, 31)
        pk = (row > base + 12) & (row >= np.roll(row, 1)) & (row >= np.roll(row, -1))
        # count the peak bin and its two neighbours
        mask = pk | np.roll(pk, 1) | np.roll(pk, -1)
        ton.append((10 ** (row[mask] / 10)).sum() / er)
    ton = np.array(ton)
    w = e / e.sum()
    tonal = float((ton * w).sum())
    # periodicity on the loudest frames
    idx = np.argsort(e)[-min(40, len(e)):]
    per = []
    fr = np.lib.stride_tricks.sliding_window_view(m, n)[::hop][act][idx]
    for fr1 in fr:
        fr1 = fr1 - fr1.mean()
        ac = np.fft.irfft(np.abs(np.fft.rfft(fr1, 2 * n)) ** 2)[:n]
        if ac[0] <= 0:
            continue
        ac = ac / ac[0]
        lo, hi = int(0.002 * SR), int(0.020 * SR)
        per.append(ac[lo:hi].max())
    period = float(np.median(per)) if per else 0.0
    # long-term spectrum peak excess
    lt = 10 * np.log10(S.mean(axis=0) + 1e-20)
    ex = lt - med_filter(lt, 61)
    lt_ex = float(np.percentile(ex, 99.5))
    dur = len(x) / SR
    return dict(tonal=round(tonal, 3), period=round(period, 3), lt_ex=round(lt_ex, 1), dur=round(dur, 2))

def main():
    out = []
    files = []
    for dp, dn, fn in os.walk(ROOT):
        for name in fn:
            p = os.path.join(dp, name)
            if not name.lower().endswith(EXT):
                continue
            if any(s in p for s in SKIP):
                continue
            files.append(p)
    files.sort()
    print(len(files), "files", flush=True)
    for i, p in enumerate(files):
        try:
            r = analyse(p)
        except Exception as ex:
            r = None
            print("ERR", p, ex, flush=True)
        if r is None:
            continue
        r["path"] = p
        r["rel"] = p.replace(ROOT + "\\", "")
        out.append(r)
        if i % 50 == 0:
            print(i, flush=True)
    json.dump(out, open(r"<scratch>", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    with open(r"<scratch>", "w", encoding="utf-8") as fh:
        for r in sorted(out, key=lambda r: (r["rel"].rsplit("\\", 1)[0], r["tonal"])):
            fh.write(f"{r['tonal']:5.3f} {r['period']:5.2f} {r['lt_ex']:5.1f} {r['dur']:7.2f}  {r['rel']}\n")
    print("done", len(out))

if __name__ == "__main__":
    main()

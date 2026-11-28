"""Voice clean-up, run once per source clip before mixing: room echo, then background noise.

1. Echo: WPE dereverberation (weighted prediction error, Nakatani/Yoshioka). In the STFT domain each frequency bin's
   late reverb is predicted from the frames 24-104 ms earlier and subtracted. It's linear, so speech keeps its tone
   and there's no gating or watery artefacts. Two-channel clips (Nov 3) use both microphones.
2. Noise and late reverb: spectral suppression. The noise spectrum is tracked as the 10th percentile of each bin over a sliding
   4 s window, so a fan or hum is followed as well as slower crowd sound. Gains are decision-directed Wiener with a
   floor, so the room is turned down, not gated to silence.
   Late reverb is turned down in the same step (see suppress()). Settings per room are in ROOM.

The Nov 3 hall clips (two-mic camera, videos 07-10) go through DeepFilterNet 0.5.6 instead (neural noise suppression,
run on the CPU, delay-compensated, mixed back at a 36 dB attenuation limit). Measured on all four hall clips against
steps 1-2: noise floor 17-20 dB lower, room tail 100 ms after a syllable 5-7 dB lower, the 50 ms tail the same, and
the voice stays continuous where steps 1-2 broke it into islands. Steps 1-2 after DeepFilterNet were tried at floors
of -6 to -18 dB: -6 gains 1.4 dB, -9 and deeper bring the islands back. In the single-mic rooms steps 1-2 stay: they
take the 50 ms tail 10 dB lower than DeepFilterNet does, at about the same noise floor.

Output: review/audio_clean/<clip>.wav, 32-bit float (two identical channels), 48 kHz, sample-aligned with the source (no added latency).
pilot_audio.py reads these when present (set MHSP_CLEAN=0 to mix from the camera audio instead).
Nothing is played: check with echo_survey.py / audio_survey.py numbers and spectro.py stills.
Usage: python -I voice_clean.py [clip ...]        (default: every clip the cuts use)
"""
import json
import os
import subprocess
import sys
import time

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("MHSP_VIDEO", "02")
from pilot_lib import REV, FFMPEG, clip_path, _clips  # noqa: E402

sys.stdout.reconfigure(encoding="utf-8")
SR = 48000
N_FFT, HOP = 1536, 384          # 32 ms frames, 8 ms hop (WPE's usual 512/128 at 16 kHz, scaled to 48 kHz)
TAPS, DELAY, ITERS = 10, 3, 3   # predict from 3-12 frames back (24-104 ms)
OUT_DIR = os.path.join(REV, "audio_clean")
# per room: (gain floor dB, RT60 s for the reverb model, beta), set from before/after sweeps and spectrogram stills.
# "room": the single-mic camera rooms (Nov 2, Nov 3 for video 06, Nov 4) ring for ~0.2-0.35 s, 23-42 dB SNR.
# "hall": the two-mic camera in the Nov 3 hall (videos 07-10) rings for 0.7-1.4 s with 15-18 dB SNR; deeper
# settings there break the voice into isolated islands (a bubbly sound), so it's cleaned more gently.
ROOM = {"room": (-18.0, 0.4, 0.5), "hall": (-12.0, 0.8, 0.25)}
# the hall clips use DeepFilterNet instead (see the top); "hall" above is kept for MHSP_HALL=dsp comparisons
DEEPFILTER = r"<scratch>"
DFN_ATTEN_DB = 36
HALL_METHOD = os.environ.get("MHSP_HALL", "dfn")


def deepfilter(st, cid):
    """DeepFilterNet on the clip's two microphones (one shared mask), delay-compensated; returns channel 1."""
    tmp = os.path.join(OUT_DIR, "_dfn")
    os.makedirs(os.path.join(tmp, "out"), exist_ok=True)
    src = os.path.join(tmp, f"{cid}.wav")
    subprocess.run([FFMPEG, "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "pipe:0",
                    "-c:a", "pcm_f32le", src], input=np.ascontiguousarray(st.T.astype(np.float32)).tobytes(), check=True)
    subprocess.run([DEEPFILTER, "-D", "-a", str(DFN_ATTEN_DB), "-o", os.path.join(tmp, "out"), src],
                   capture_output=True, check=True)
    raw = subprocess.run([FFMPEG, "-v", "error", "-i", os.path.join(tmp, "out", f"{cid}.wav"), "-ac", "2", "-ar", str(SR),
                          "-f", "f32le", "pipe:1"], capture_output=True, check=True).stdout
    y = np.frombuffer(raw, np.float32).reshape(-1, 2)[:, 0].astype(np.float64)
    # with -D it trims its 30 ms lookahead (1440 samples) from the end; the start stays aligned (0-sample lag measured
    # at 25/50/75% of every hall clip), so the end is padded back with silence
    assert 0 <= st.shape[1] - len(y) <= SR // 10, f"DeepFilterNet changed the length: {len(y)} vs {st.shape[1]}"
    return np.pad(y, (0, st.shape[1] - len(y)))


def load(cid):
    """The clip's audio exactly as pilot_audio.read() decodes it: -ss before -i, two channels, 48 kHz."""
    raw = subprocess.run([FFMPEG, "-v", "error", "-ss", "0.000000", "-i", clip_path(cid), "-vn", "-ac", "2",
                          "-ar", str(SR), "-f", "f32le", "pipe:1"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).T.astype(np.float64)


def save(path, x):
    st = np.repeat(np.asarray(x, np.float32)[:, None], 2, axis=1)
    subprocess.run([FFMPEG, "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "pipe:0",
                    "-c:a", "pcm_f32le", path], input=np.ascontiguousarray(st).tobytes(), check=True)


WIN = np.hanning(N_FFT + 1)[:-1]


def stft(x):
    xp = np.pad(x, (N_FFT, N_FFT + HOP))
    fr = np.lib.stride_tricks.sliding_window_view(xp, N_FFT)[::HOP]
    return np.fft.rfft(fr * WIN, axis=1).astype(np.complex64)          # (T, F)


def istft(X, length):
    fr = np.fft.irfft(X, N_FFT, axis=1) * WIN
    n = (len(fr) - 1) * HOP + N_FFT
    out = np.zeros(n)
    wsum = np.zeros(n)
    for i, f in enumerate(fr):                                          # overlap-add
        out[i * HOP:i * HOP + N_FFT] += f
        wsum[i * HOP:i * HOP + N_FFT] += WIN ** 2
    out /= np.maximum(wsum, 1e-3)
    return out[N_FFT:N_FFT + length]


def wpe(Y):
    """Y: (D, T, F) complex STFTs of D microphones -> dereverberated (D, T, F)."""
    D, T, F = Y.shape
    K = TAPS * D
    X = np.empty_like(Y)
    for f0 in range(0, F, 32):
        f1 = min(F, f0 + 32)
        y = np.ascontiguousarray(Y[:, :, f0:f1].transpose(2, 0, 1))      # (Fb, D, T)
        yt = np.zeros((f1 - f0, K, T), np.complex64)
        for k in range(TAPS):
            s = DELAY + k
            yt[:, k * D:(k + 1) * D, s:] = y[:, :, :T - s]
        x = y
        for _ in range(ITERS):
            lam = np.mean(np.abs(x) ** 2, axis=1)                          # (Fb, T)
            lam = np.maximum(lam, 1e-6 * lam.max(axis=1, keepdims=True) + 1e-20)
            ytw = yt / lam[:, None, :]
            R = ytw @ yt.conj().transpose(0, 2, 1)                         # (Fb, K, K)
            P = ytw @ y.conj().transpose(0, 2, 1)                          # (Fb, K, D)
            R += 1e-6 * np.trace(R, axis1=1, axis2=2).real[:, None, None] / K * np.eye(K)
            G = np.linalg.solve(R, P)                                      # (Fb, K, D)
            x = y - G.conj().transpose(0, 2, 1) @ yt                       # (Fb, D, T)
        X[:, :, f0:f1] = x.transpose(1, 2, 0)
    return X


def noise_psd(P):
    """Per-bin noise power over time: 10th percentile of the smoothed power in a 4 s window every 1 s,
    interpolated per frame, corrected for the percentile's bias (x1.5)."""
    T = len(P)
    Ps = np.empty_like(P)
    acc = P[0].copy()
    for t in range(T):                                                  # ~80 ms smoothing
        acc = 0.9 * acc + 0.1 * P[t]
        Ps[t] = acc
    win, step = int(4.0 * SR / HOP), int(1.0 * SR / HOP)
    centres, est = [], []
    for a in range(0, max(T - win, 0) + step, step):
        b = min(T, a + win)
        centres.append((a + b) / 2)
        est.append(np.percentile(Ps[a:b], 10, axis=0))
    est = np.array(est) * 1.5
    if len(centres) == 1:
        return np.repeat(est, T, axis=0)
    t = np.arange(T)
    return np.stack([np.interp(t, centres, est[:, f]) for f in range(P.shape[1])], axis=1)


def suppress(X, floor_db, rt60, beta):
    """Turn down noise and late reverb together. Late reverb at frame t is modelled (Lebart / Habets) as the power
    48 ms earlier decayed by the room's RT60: exp(-2 * delta * 48 ms) * P(t - 6), delta = 3 ln 10 / RT60; beta
    scales that estimate so sustained vowels (whose power hasn't dropped) are left mostly alone."""
    P = np.abs(X) ** 2
    N = np.maximum(noise_psd(P), 1e-20)
    nd = int(round(0.048 * SR / HOP))
    delta = 3 * np.log(10) / rt60
    Ps = P.copy()
    for t in range(1, len(P)):                                          # light smoothing, ~16 ms
        Ps[t] = 0.5 * Ps[t - 1] + 0.5 * P[t]
    R = np.zeros_like(P)
    R[nd:] = beta * np.exp(-2 * delta * nd * HOP / SR) * Ps[:-nd]
    I = N + R
    gmin = 10 ** (floor_db / 20)
    G = np.empty(P.shape, np.float32)
    g_prev = np.ones(P.shape[1])
    gam_prev = np.ones(P.shape[1])
    for t in range(len(P)):
        gam = P[t] / I[t]
        xi = 0.97 * g_prev ** 2 * gam_prev + 0.03 * np.maximum(gam - 1, 0)
        g = xi / (1 + xi)
        g_prev, gam_prev = g, gam
        G[t] = g
    # smooth the gains over 3 frames (~24 ms), and over 3 bins below 1 kHz / 5 bins (~160 Hz) above it, so isolated
    # cells can't twinkle (the "bubbly" artefact) while voice harmonics below 1 kHz stay resolved; then the floor
    Gp = np.pad(G, ((1, 1), (2, 2)), mode="edge")
    F = G.shape[1]
    G3 = (Gp[:, 1:F + 1] + 2 * Gp[:, 2:F + 2] + Gp[:, 3:F + 3]) / 4
    G5 = (Gp[:, 0:F] + 2 * Gp[:, 1:F + 1] + 3 * Gp[:, 2:F + 2] + 2 * Gp[:, 3:F + 3] + Gp[:, 4:F + 4]) / 9
    Gf = np.where(np.fft.rfftfreq(N_FFT, 1 / SR)[None, :] < 1000, G3, G5)
    G = (Gf[:-2] + 2 * Gf[1:-1] + Gf[2:]) / 4
    return X * np.maximum(G, gmin)


def clean(cid):
    t0 = time.time()
    st = load(cid)
    two = np.abs(st[0] - st[1]).max() > 1e-6
    os.makedirs(OUT_DIR, exist_ok=True)
    floor_db, rt60, beta = ROOM["hall" if two else "room"]
    method = "wpe+suppress"
    if two and HALL_METHOD == "dfn":
        y = deepfilter(st, cid)
        method, floor_db, rt60, beta = f"deepfilternet-0.5.6 -a {DFN_ATTEN_DB}", None, None, None
    else:
        chans = st if two else st[:1]
        Y = np.stack([stft(c) for c in chans])
        Xd = wpe(Y)[0]
        Xn = suppress(Xd, floor_db, rt60, beta)
        y = istft(Xn, st.shape[1])
    # written under a temporary name and renamed, so a mix running now never reads a half-written file
    tmp_path = os.path.join(OUT_DIR, f"{cid}.part.wav")
    save(tmp_path, y)   # two identical channels: ffmpeg's mono->stereo upmix would otherwise drop it 3 dB with -ac 2
    os.replace(tmp_path, os.path.join(OUT_DIR, f"{cid}.wav"))
    pk = 20 * np.log10(np.abs(y).max() + 1e-12)
    # integrated loudness of the cleaned clip, for pilot_audio's per-clip gain (it replaces clips.json's lufs_i)
    rep = subprocess.run([FFMPEG, "-hide_banner", "-nostats", "-i", os.path.join(OUT_DIR, f"{cid}.wav"),
                          "-af", "loudnorm=print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
    lufs = float(json.loads(rep[rep.rindex("{"):rep.rindex("}") + 1])["input_i"])
    lv_path = os.path.join(OUT_DIR, "levels.json")
    lv = json.load(open(lv_path)) if os.path.exists(lv_path) else {}
    lv[cid] = dict(lufs_i=lufs, method=method, floor_db=floor_db, rt60=rt60, beta=beta)
    json.dump(lv, open(lv_path + ".part", "w"), indent=1)
    os.replace(lv_path + ".part", lv_path)
    how = method if floor_db is None else f"{method}, floor {floor_db:.0f} dB, RT60 {rt60} s, beta {beta}"
    print(f"{cid}: {'2 mics' if two else '1 mic'}, {how}, {st.shape[1] / SR:.1f} s in "
          f"{time.time() - t0:.0f} s, peak {pk:.1f} dBFS, {lufs:.1f} LUFS (camera {_clips[cid]['lufs_i']:.1f})")


if __name__ == "__main__":
    ids = sys.argv[1:]
    if not ids:
        sys.path.insert(0, r"<scratch>")
        from audio_survey import used_clips
        ids = sorted(used_clips())
    for c in ids:
        clean(c)

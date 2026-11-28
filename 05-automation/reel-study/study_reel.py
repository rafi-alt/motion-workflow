"""Study one reel without playing it.

Downloads an Instagram reel (or takes a local video file), then measures cuts,
pace, colour and sound structure, and writes contact sheets to read by eye.
Nothing is played: sound is analysed as numbers only.

  python -I tools/study_reel.py <url | video file> [options]

Options
  --cookies-from-browser NAME  passed to yt-dlp if Instagram asks for a login
  --name LABEL                 folder label for a local file
  --out DIR                    write here instead of the library (tests)
  --no-transcript              skip faster-whisper
  --grab 1.2,3.4               also save full-size frames at these times (s)

Writes reels/<account>_<code>/ : video.mp4, info.json, facts.json,
measured.md, sheet_hook.jpg, sheet_shots.jpg, sheet_timeline.jpg,
timeline.png, frames/, transcript.txt, and notes.md (created once; the
reading goes there).
"""
import argparse
import datetime
import json
import math
import re
import shutil
import subprocess
import sys
import uuid
from pathlib import Path

import av
import numpy as np
from PIL import Image, ImageDraw, ImageFont

LIB = Path(__file__).resolve().parent.parent
REELS = LIB / "reels"
FFMPEG_DIRS = [
    Path(r"<scratch>"),
    Path(r"D:\Editing\Apps\ShareX"),
]
CUDA_DLLS = Path(r"C:\Program Files\NVIDIA Corporation\NVIDIA Audio Effects SDK")
SHORTCODE = re.compile(r"instagram\.com/(?:[^/?#]+/)?(?:reels?|p|tv)/([A-Za-z0-9_-]+)")
VIDEO_EXT = (".mp4", ".mov", ".m4v", ".webm", ".mkv")


def font(size):
    return ImageFont.load_default(size=size)


def slug(s):
    s = re.sub(r"[^A-Za-z0-9._-]+", "-", str(s)).strip("-.")
    return s[:40] or "unknown"


def tc(t):
    m, s = divmod(max(t, 0), 60)
    return f"{int(m)}:{s:05.2f}"


def ffmpeg_dir():
    for d in FFMPEG_DIRS:
        if (d / "ffmpeg.exe").exists():
            return d
    w = shutil.which("ffmpeg")
    return Path(w).parent if w else None


# ---------------------------------------------------------------- intake

def fetch(url, cookies_browser, out_root):
    m = SHORTCODE.search(url)
    if m:
        for p in out_root.glob(f"*_{m.group(1)}"):
            if any(p.glob("video.*")):
                print(f"already in library: {p.name} (re-measuring)")
                return p
    ytdlp = shutil.which("yt-dlp")
    if not ytdlp:
        sys.exit("yt-dlp is not on PATH")
    tmp = out_root / "_incoming" / uuid.uuid4().hex[:8]
    tmp.mkdir(parents=True)
    cmd = [ytdlp, url, "--no-playlist", "--playlist-items", "1",
           "-f", "bv*+ba/b", "--merge-output-format", "mp4",
           "-o", str(tmp / "video.%(ext)s"), "--write-info-json", "--no-progress"]
    ff = ffmpeg_dir()
    if ff:
        cmd += ["--ffmpeg-location", str(ff)]
    if cookies_browser:
        cmd += ["--cookies-from-browser", cookies_browser]
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode != 0 or not any(tmp.glob("video.*")):
        shutil.rmtree(tmp, ignore_errors=True)
        sys.exit("yt-dlp failed:\n" + (r.stderr or r.stdout)[-2500:])
    info = {}
    for f in tmp.glob("*.info.json"):
        info = json.loads(f.read_text(encoding="utf-8"))
        f.rename(tmp / "info.json")
    account = info.get("channel") or info.get("uploader_id") or info.get("uploader") or "unknown"
    code = info.get("id") or (m.group(1) if m else uuid.uuid4().hex[:8])
    dest = out_root / f"{slug(account)}_{slug(code)}"
    if dest.exists():
        for f in tmp.iterdir():
            shutil.move(str(f), str(dest / f.name))
        shutil.rmtree(tmp, ignore_errors=True)
    else:
        tmp.rename(dest)
    try:
        (out_root / "_incoming").rmdir()
    except OSError:
        pass
    return dest


def intake_file(path, name, out_root):
    src = Path(path)
    dest = out_root / f"local_{slug(name or src.stem)}"
    dest.mkdir(parents=True, exist_ok=True)
    target = dest / ("video" + src.suffix.lower())
    if not target.exists():
        shutil.copy2(src, target)
    info_p = dest / "info.json"
    if not info_p.exists():
        info_p.write_text(json.dumps({"source_file": str(src)}, indent=2), encoding="utf-8")
    return dest


# ---------------------------------------------------------------- picture

def scan_video(path):
    c = av.open(str(path))
    vs = c.streams.video[0]
    vs.thread_type = "AUTO"
    fps = float(vs.average_rate or vs.guessed_rate or 30)
    W, H = vs.codec_context.width, vs.codec_context.height
    times, dl, dh = [], [], []
    rotation = 0
    prev_y = prev_h = None
    w3 = np.array([0.299, 0.587, 0.114], dtype=np.float32)
    for i, fr in enumerate(c.decode(vs)):
        if i == 0:
            rotation = int(getattr(fr, "rotation", 0) or 0)
        t = float(fr.time) if fr.time is not None else i / fps
        a = fr.to_ndarray(width=72, height=128, format="rgb24")
        y = a.astype(np.float32) @ w3
        q = (a // 64).astype(np.int32)
        h = np.bincount((q[..., 0] * 16 + q[..., 1] * 4 + q[..., 2]).ravel(), minlength=64) / (72 * 128)
        if prev_y is None:
            dl.append(0.0)
            dh.append(0.0)
        else:
            dl.append(float(np.abs(y - prev_y).mean() / 255))
            dh.append(float(0.5 * np.abs(h - prev_h).sum()))
        prev_y, prev_h = y, h
        times.append(t)
    c.close()
    t0 = times[0] if times else 0.0
    times = [t - t0 for t in times]
    duration = (times[-1] + 1 / fps) if times else 0.0
    return dict(fps=fps, width=W, height=H, rotation=rotation, times=times,
                dl=dl, dh=dh, duration=duration, frames=len(times))


def find_cuts(v):
    dl, dh, times = np.array(v["dl"]), np.array(v["dh"]), v["times"]
    score = dh + 2 * dl
    cuts = []
    for i in range(1, len(score)):
        hard = dh[i] > 0.30 or (dl[i] > 0.10 and dh[i] > 0.15)
        if not hard:
            continue
        lo, hi = max(1, i - 8), min(len(score), i + 9)
        around = np.concatenate([score[lo:max(lo, i - 1)], score[min(hi, i + 2):hi]])
        base = float(np.median(around)) if around.size else 0.0
        if score[i] < 3 * base + 0.05:
            continue
        if cuts and i - cuts[-1] < 3:
            if score[i] > score[cuts[-1]]:
                cuts[-1] = i
            continue
        cuts.append(i)
    return [dict(frame=i, t=round(times[i], 3), dh=round(float(dh[i]), 3),
                 dl=round(float(dl[i]), 3)) for i in cuts]


def fast_windows(v, cuts, n=3, span=1.0):
    """Start frames of up to n non-overlapping windows with the most picture change.

    Sampling once a second misses fast moves, so these get every frame.
    Hard-cut frames are ignored so a cut alone doesn't count as motion.
    """
    dl = np.array(v["dl"])
    if dl.size < 4:
        return []
    k = max(2, int(round(v["fps"] * span)))
    m = dl.copy()
    for c in cuts:
        m[max(0, c["frame"] - 1):c["frame"] + 2] = 0
    energy = np.convolve(m, np.ones(k) / k, mode="valid")  # energy[i] = window starting at frame i
    floor = max(0.002, 2 * float(np.median(energy)))  # low enough for subtle faux-UI reels
    picks = []
    for i in np.argsort(energy)[::-1]:
        if energy[i] < floor or len(picks) >= n:
            break
        if all(abs(int(i) - j) >= k for j in picks):
            picks.append(int(i))
    return [(i, k) for i in sorted(picks)]


def grab(path, targets, width=None):
    """Return {target_time: PIL image} for the first frame at or after each time."""
    order = sorted(set(round(t, 3) for t in targets))
    out, k = {}, 0
    c = av.open(str(path))
    vs = c.streams.video[0]
    vs.thread_type = "AUTO"
    fps = float(vs.average_rate or vs.guessed_rate or 30)
    t0 = None
    for i, fr in enumerate(c.decode(vs)):
        t = float(fr.time) if fr.time is not None else i / fps
        if t0 is None:
            t0 = t
        t -= t0
        while k < len(order) and t + 0.5 / fps >= order[k]:
            if width:
                h = round(width * fr.height / fr.width / 2) * 2
                out[order[k]] = fr.to_image(width=width, height=h)
            else:
                out[order[k]] = fr.to_image()
            k += 1
        if k >= len(order):
            break
    c.close()
    return out


def sheet(tiles, cols, title, path):
    if not tiles:
        return
    tw, th = tiles[0][0].size
    gap, lab, head = 6, 22, 34
    rows = math.ceil(len(tiles) / cols)
    img = Image.new("RGB", (cols * (tw + gap) + gap, head + rows * (th + lab + gap) + gap), "#111111")
    d = ImageDraw.Draw(img)
    d.text((gap, 8), title, fill="#e6e6e6", font=font(16))
    for n, (im, label) in enumerate(tiles):
        r, cidx = divmod(n, cols)
        x, y = gap + cidx * (tw + gap), head + r * (th + lab + gap)
        img.paste(im.resize((tw, th)), (x, y))
        d.text((x + 2, y + th + 3), label, fill="#bdbdbd", font=font(13))
    img.save(path, quality=88)


def palette(images, n=8):
    if not images:
        return [], {}
    small = [im.convert("RGB").resize((60, 107)) for im in images]
    mos = Image.new("RGB", (60 * len(small), 107))
    for i, im in enumerate(small):
        mos.paste(im, (60 * i, 0))
    q = mos.quantize(colors=n, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()
    counts = sorted(q.getcolors(), reverse=True)
    total = sum(c for c, _ in counts)
    cols = [dict(hex="#%02x%02x%02x" % tuple(pal[i * 3:i * 3 + 3]), share=round(c / total, 3))
            for c, i in counts]
    hsv = np.asarray(mos.convert("HSV")).reshape(-1, 3) / 255.0
    lum = np.asarray(mos.convert("L")).reshape(-1) / 255.0
    stats = dict(mean_saturation=round(float(hsv[:, 1].mean()), 3),
                 mean_luma=round(float(lum.mean()), 3),
                 share_near_black=round(float((lum < 0.1).mean()), 3),
                 share_near_white=round(float((lum > 0.9).mean()), 3),
                 share_grey=round(float((hsv[:, 1] < 0.12).mean()), 3))
    return cols, stats


# ---------------------------------------------------------------- sound

def load_audio(path, rate):
    c = av.open(str(path))
    if not c.streams.audio:
        c.close()
        return None
    res = av.AudioResampler(format="flt", layout="mono", rate=rate)
    chunks = []
    for fr in c.decode(audio=0):
        for o in res.resample(fr):
            chunks.append(o.to_ndarray().reshape(-1))
    for o in res.resample(None):
        chunks.append(o.to_ndarray().reshape(-1))
    c.close()
    return np.concatenate(chunks).astype(np.float32) if chunks else None


def loudness(path):
    ff = ffmpeg_dir()
    if not ff:
        return {}
    r = subprocess.run([str(ff / "ffmpeg.exe"), "-nostats", "-hide_banner", "-i", str(path),
                        "-filter_complex", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    txt = r.stderr.split("Summary:")[-1]
    out = {}
    for key, pat in (("lufs_integrated", r"I:\s+(-?[\d.]+) LUFS"), ("lra_lu", r"LRA:\s+(-?[\d.]+) LU"),
                     ("true_peak_dbfs", r"Peak:\s+(-?[\d.]+) dBFS")):
        m = re.search(pat, txt)
        if m:
            out[key] = float(m.group(1))
    return out


def analyse_audio(y, sr, cuts, fps):
    hop, n = 512, 1024
    rms_win = int(sr * 0.05)
    nwin = len(y) // rms_win
    rms = np.sqrt((y[:nwin * rms_win].reshape(nwin, rms_win) ** 2).mean(1) + 1e-12)
    db = 20 * np.log10(rms + 1e-9)
    frames = np.lib.stride_tricks.sliding_window_view(y, n)[::hop] * np.hanning(n).astype(np.float32)
    mag = np.log1p(100 * np.abs(np.fft.rfft(frames, axis=1)))
    flux = np.maximum(0, np.diff(mag, axis=0)).sum(1)
    flux = np.concatenate([[0], flux])
    flux = flux / (flux.max() + 1e-9)
    ft = np.arange(len(flux)) * hop / sr
    # onsets: local maxima above a moving threshold, 100 ms apart
    k = max(1, int(0.5 * sr / hop))
    mov = np.convolve(flux, np.ones(2 * k + 1) / (2 * k + 1), mode="same")
    thr = mov + 0.08 + 0.5 * flux.std()
    onsets, last = [], -1.0
    for i in range(2, len(flux) - 2):
        if flux[i] >= flux[i - 2:i + 3].max() and flux[i] > thr[i] and ft[i] - last >= 0.1:
            onsets.append(i)
            last = ft[i]
    on_t = ft[onsets] if onsets else np.array([])
    strong = [round(float(ft[i]), 2) for i in onsets if flux[i] >= np.quantile(flux[onsets], 0.9)] if onsets else []
    # tempo by autocorrelation of the onset curve, 60-180 BPM
    f = flux - flux.mean()
    ac = np.correlate(f, f, mode="full")[len(f) - 1:]
    lag_rate = sr / hop
    lo, hi = int(lag_rate * 60 / 180), int(lag_rate * 60 / 60)
    tempo = conf = None
    if hi < len(ac) and ac[0] > 0:
        L = lo + int(np.argmax(ac[lo:hi]))
        tempo, conf = round(60 * lag_rate / L, 1), round(float(ac[L] / ac[0]), 2)
    tol = max(0.07, 1.5 / fps)
    near = []
    for c in cuts:
        if len(on_t):
            near.append(float(np.min(np.abs(on_t - c["t"]))))
    on_beat = sum(1 for d in near if d <= tol)
    # quiet gaps (silence before a hit)
    quiet, start = [], None
    for i, v in enumerate(db):
        t = i * 0.05
        if v < -45 and start is None:
            start = t
        elif v >= -45 and start is not None:
            if t - start >= 0.2:
                quiet.append([round(start, 2), round(t, 2)])
            start = None
    return dict(
        rms_db_50ms=[round(float(v), 1) for v in db],
        onsets=[round(float(t), 3) for t in on_t],
        strong_onsets=strong,
        tempo_bpm_estimate=tempo, tempo_confidence=conf,
        cuts_on_onset=f"{on_beat}/{len(near)} within {int(tol * 1000)} ms",
        cut_to_onset_ms=[round(d * 1000) for d in near],
        quiet_gaps=quiet,
        loudest_at=round(float(np.argmax(db)) * 0.05, 2) if len(db) else None,
    )


def transcribe(y16):
    import ctypes
    import os
    if CUDA_DLLS.is_dir():  # no CUDA toolkit here: preload cuBLAS from the NVIDIA SDK
        os.environ["PATH"] = str(CUDA_DLLS) + os.pathsep + os.environ.get("PATH", "")
        for dll in ("cublasLt64_12.dll", "cublas64_12.dll"):
            try:
                ctypes.WinDLL(str(CUDA_DLLS / dll))
            except OSError:
                pass
    from faster_whisper import WhisperModel

    def run(device, ctype, task):
        model = WhisperModel("large-v3", device=device, compute_type=ctype)
        segs, info = model.transcribe(y16, vad_filter=True, beam_size=5, task=task)
        return [s for s in segs], info

    def go(task):
        try:
            return run("cuda", "float16", task)
        except Exception as e:  # no GPU path: fall back to CPU
            print(f"  whisper on GPU failed ({e.__class__.__name__}), using CPU")
            return run("cpu", "int8", task)

    segs, info = go("transcribe")
    lines = [f"[{tc(s.start)}-{tc(s.end)}] {s.text.strip()}  (no-speech {s.no_speech_prob:.2f})" for s in segs]
    out = dict(language=info.language, language_probability=round(info.language_probability, 2), lines=lines)
    if segs and info.language != "en":
        tsegs, _ = go("translate")
        out["english"] = [f"[{tc(s.start)}-{tc(s.end)}] {s.text.strip()}" for s in tsegs]
    return out


# ---------------------------------------------------------------- charts

def draw_timeline(path, v, shots, cuts, audio):
    dur = v["duration"] or 1
    W, P = 1800, 50
    Hh = 360
    img = Image.new("RGB", (W, Hh), "#111111")
    d = ImageDraw.Draw(img)

    def x(t):
        return P + t / dur * (W - 2 * P)

    step = 1 if dur <= 40 else 2 if dur <= 90 else 5
    for s in range(0, int(dur) + 1, step):
        d.line([(x(s), 26), (x(s), 34)], fill="#777777")
        d.text((x(s) - 6, 6), f"{s}s", fill="#9e9e9e", font=font(12))
    d.text((4, 50), "shots", fill="#9e9e9e", font=font(12))
    for n, (a, b) in enumerate(shots):
        d.rectangle([x(a), 44, x(b) - 1, 84], fill="#3c3c3c" if n % 2 else "#5a5a5a")
        if x(b) - x(a) > 18:
            d.text((x(a) + 3, 56), str(n + 1), fill="#eeeeee", font=font(12))
    d.text((4, 104), "change", fill="#9e9e9e", font=font(12))
    dl = np.array(v["dl"])
    top = max(0.15, float(np.quantile(dl, 0.99))) if len(dl) else 1
    for t, val in zip(v["times"], dl):
        h = min(1, val / top) * 70
        d.line([(x(t), 180), (x(t), 180 - h)], fill="#8ab4f8")
    if audio:
        d.text((4, 200), "sound", fill="#9e9e9e", font=font(12))
        for i, val in enumerate(audio["rms_db_50ms"]):
            h = max(0, (val + 60) / 60) * 100
            d.line([(x(i * 0.05), 320), (x(i * 0.05), 320 - h)], fill="#9ccc65")
        for t in audio["onsets"]:
            d.line([(x(t), 324), (x(t), 334)], fill="#ffb74d")
        for t in audio["strong_onsets"]:
            d.line([(x(t), 324), (x(t), 344)], fill="#ff7043", width=2)
    for c in cuts:
        d.line([(x(c["t"]), 40), (x(c["t"]), 320)], fill="#e5484d", width=2)
    d.text((P, 344), "red = cut   blue = picture change per frame   green = level (-60..0 dBFS)   orange = sound onsets (tall = strongest 10%)",
           fill="#9e9e9e", font=font(12))
    img.save(path)


# ---------------------------------------------------------------- report

def per_window(cuts, dur, win=5.0):
    n = max(1, math.ceil(dur / win))
    counts = [0] * n
    for c in cuts:
        counts[min(n - 1, int(c["t"] // win))] += 1
    return counts


def write_measured(dest, info, v, shots, cuts, pal, pstats, aud, loud, tr):
    lens = [b - a for a, b in shots]
    L = np.array(lens) if lens else np.array([0.0])
    hook_cuts = sum(1 for c in cuts if c["t"] < 3.0)
    lines = [f"# Measured: {dest.name}", "",
             "Machine measurements; nothing was played. The reading lives in notes.md.", ""]
    if info.get("webpage_url"):
        lines += [f"- Link: {info['webpage_url']}"]
    if info.get("channel") or info.get("uploader"):
        lines += [f"- Account: {info.get('channel') or ''} ({info.get('uploader') or ''})"]
    if info.get("timestamp"):
        lines += [f"- Posted: {datetime.datetime.fromtimestamp(info['timestamp']).date()}"]
    counts = [f"{k.split('_')[0]} {info[k]:,}" for k in ("view_count", "like_count", "comment_count") if info.get(k) is not None]
    if counts:
        lines += [f"- At download: {', '.join(counts)}"]
    if info.get("track") or info.get("artist"):
        lines += [f"- Audio: {info.get('artist') or ''} - {info.get('track') or ''}"]
    lines += [f"- Picture: {v['width']}x{v['height']} at {v['fps']:.3g} fps, {v['duration']:.2f} s, {v['frames']} frames"
              + (f", rotation flag {v['rotation']}" if v["rotation"] else ""), ""]
    lines += ["## Cuts and pace", "",
              f"- Shots: {len(shots)}; average {L.mean():.2f} s, median {np.median(L):.2f} s, shortest {L.min():.2f} s, longest {L.max():.2f} s",
              f"- First cut at {cuts[0]['t']:.2f} s; cuts in the first 3 s: {hook_cuts}" if cuts else "- No hard cuts found (one shot, or transitions too soft to detect)",
              f"- Cuts per 5 s: {per_window(cuts, v['duration'])}",
              "- Shots (start, length): " + ", ".join(f"#{i + 1} {tc(a)} {b - a:.2f}s" for i, (a, b) in enumerate(shots)), ""]
    dl = np.array(v["dl"])
    per_s = [round(float(dl[[i for i, t in enumerate(v["times"]) if s <= t < s + 1]].mean() * 100), 1)
             for s in range(int(math.ceil(v["duration"]))) if any(s <= t < s + 1 for t in v["times"])]
    lines += ["## Picture change", "",
              f"- Mean change per frame by second (luma %, higher = more motion): {per_s}", ""]
    lines += ["## Colour", "",
              "- Palette (shot mid-frames): " + ", ".join(f"{c['hex']} {c['share'] * 100:.0f}%" for c in pal),
              f"- {pstats}", ""]
    lines += ["## Sound (structure only, not listened to)", ""]
    if aud:
        lines += [f"- Loudness: {loud or 'ffmpeg not found'}",
                  f"- Tempo estimate: {aud['tempo_bpm_estimate']} BPM (confidence {aud['tempo_confidence']}; may be half or double)",
                  f"- Onsets: {len(aud['onsets'])}; strongest: {aud['strong_onsets']}",
                  f"- Cuts landing on a sound onset: {aud['cuts_on_onset']}",
                  f"- Quiet gaps under -45 dBFS: {aud['quiet_gaps'] or 'none'}",
                  f"- Loudest 50 ms at {aud['loudest_at']} s", ""]
    else:
        lines += ["- No audio stream.", ""]
    if tr:
        lines += [f"## Speech or lyrics (faster-whisper large-v3, language {tr['language']} p={tr['language_probability']})", ""]
        lines += tr["lines"] or ["(nothing detected)"]
        if tr.get("english"):
            lines += ["", "English pass:"] + tr["english"]
        lines += ["", "Music-only reels can produce invented lines; trust high no-speech values less."]
    (dest / "measured.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


NOTES = """# {name}

{link}Added {added}. Measurements: [measured.md](measured.md). Sheets: sheet_hook.jpg, sheet_shots.jpg, sheet_timeline.jpg, timeline.png.

## Idea
One sentence: what the viewer should take away, and the visual event that carries it.

## Hook (0-3 s)
One or two lines: what moves first, and when.

## Structure
Beats with timecodes.

## Type
Typeface style, sizes as % of frame height, placement against the 9:16 safe area (x 60-960, y 210-1600 at 1080x1920), how words arrive.

## Motion and transitions
The main section: the user studies reels to learn motion. Lead move, how the idea is acted out, frame counts and curves read from the every-frame strips (sheet_fast_N.jpg), sequencing and offsets, holds and drift, and where each transition sits on the ladder (cut, motion-connected, match, morph).

## Try it
One short rebuild exercise for After Effects. Mark measured numbers as measured and suggested values (curves, arcs) as suggestions.

## Colour and light

## Sound
Structure only: hits against cuts, quiet before hits, voice versus music.

## Why it works / what is weak

## Use it for
Which kind of job, and the technique with numbers.

## Not ours to copy
Characters, artwork, exact layouts, the creator's signature look.
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("--cookies-from-browser")
    ap.add_argument("--name")
    ap.add_argument("--out")
    ap.add_argument("--no-transcript", action="store_true")
    ap.add_argument("--grab", default="")
    a = ap.parse_args()
    for stream in (sys.stdout, sys.stderr):  # Windows console is cp1252; captions aren't
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except (AttributeError, ValueError):
            pass

    out_root = Path(a.out) if a.out else REELS
    out_root.mkdir(parents=True, exist_ok=True)
    if Path(a.source).suffix.lower() in VIDEO_EXT and Path(a.source).exists():
        dest = intake_file(a.source, a.name, out_root)
    else:
        dest = fetch(a.source, a.cookies_from_browser, out_root)
    video = next(p for p in dest.glob("video.*") if p.suffix.lower() in VIDEO_EXT)
    info_p = dest / "info.json"
    info = json.loads(info_p.read_text(encoding="utf-8")) if info_p.exists() else {}
    print(f"folder: {dest}")

    v = scan_video(video)
    cuts = find_cuts(v)
    bounds = [0.0] + [c["t"] for c in cuts] + [v["duration"]]
    shots = [(bounds[i], bounds[i + 1]) for i in range(len(bounds) - 1)]
    print(f"picture: {v['width']}x{v['height']} {v['fps']:.3g}fps {v['duration']:.2f}s, {len(shots)} shots")

    mids = [(a_ + b) / 2 for a_, b in shots]
    hook = [round(t * 0.25, 2) for t in range(13) if t * 0.25 < v["duration"]]
    every = max(1.0, round(v["duration"] / 60))
    tl = [round(i * every, 2) for i in range(int(v["duration"] // every) + 1) if i * every < v["duration"]]
    extra = [float(t) for t in a.grab.split(",") if t.strip()]
    imgs = grab(video, mids + hook + tl + extra)

    tw = 200 if v["height"] >= v["width"] else 320
    th = round(tw * v["height"] / v["width"])
    tile = lambda t: imgs[round(t, 3)].resize((tw, th))
    sheet([(tile(t), f"{tc(t)}") for t in hook], 7, f"{dest.name} - first 3 s, every 0.25 s", dest / "sheet_hook.jpg")
    sheet([(tile(m), f"#{i + 1} {tc(shots[i][0])} {shots[i][1] - shots[i][0]:.1f}s") for i, m in enumerate(mids)],
          8, f"{dest.name} - one frame per shot (mid-shot)", dest / "sheet_shots.jpg")
    sheet([(tile(t).resize((tw * 3 // 5, th * 3 // 5)), tc(t)) for t in tl], 10,
          f"{dest.name} - every {every:g} s", dest / "sheet_timeline.jpg")
    fr_dir = dest / "frames"
    fr_dir.mkdir(exist_ok=True)
    for i, m in enumerate(mids[:80]):
        im = imgs[round(m, 3)]
        im.resize((540, round(540 * im.height / im.width))).save(fr_dir / f"shot_{i + 1:02d}.jpg", quality=90)
    if extra:
        for t, im in grab(video, extra).items():
            im.save(fr_dir / f"t_{t:06.2f}.png")
    pal, pstats = palette([imgs[round(m, 3)] for m in mids])
    for old in dest.glob("sheet_fast_*.jpg"):
        old.unlink()
    fast = fast_windows(v, cuts)
    for n, (i0, k) in enumerate(fast, 1):
        ts = [round(v["times"][i], 3) for i in range(i0, min(i0 + k, len(v["times"])))]
        fims = grab(video, ts)
        ftw = 108 if v["height"] >= v["width"] else 192
        fth = round(ftw * v["height"] / v["width"])
        sheet([(fims[t].resize((ftw, fth)), f"{tc(t)}") for t in ts if t in fims], 10,
              f"{dest.name} - fast part {n}: every frame from {tc(ts[0])}", dest / f"sheet_fast_{n}.jpg")
    if fast:
        print("fast parts (every frame): " + ", ".join(tc(v["times"][i]) for i, _ in fast))

    y = load_audio(video, 22050)
    aud = analyse_audio(y, 22050, cuts, v["fps"]) if y is not None and len(y) > 22050 * 0.5 else None
    loud = loudness(video) if aud else {}
    draw_timeline(dest / "timeline.png", v, shots, cuts, aud)

    tr = None
    if aud and not a.no_transcript:
        print("transcribing (faster-whisper large-v3)...")
        try:
            tr = transcribe(load_audio(video, 16000))
            txt = tr["lines"] + ([""] + ["English pass:"] + tr["english"] if tr.get("english") else [])
            (dest / "transcript.txt").write_text("\n".join(txt) + "\n", encoding="utf-8")
        except Exception as e:
            print(f"  transcript skipped: {e}")
    if tr is None and (dest / "facts.json").exists():  # keep an earlier transcript on re-measure
        tr = json.loads((dest / "facts.json").read_text(encoding="utf-8")).get("transcript")

    facts = dict(folder=dest.name, measured_on=str(datetime.date.today()),
                 picture={k: v[k] for k in ("width", "height", "fps", "duration", "frames", "rotation")},
                 cuts=cuts, shots=[[round(a_, 3), round(b, 3)] for a_, b in shots],
                 palette=pal, colour_stats=pstats, loudness=loud,
                 fast_parts=[round(v["times"][i], 3) for i, _ in fast],
                 audio={k: aud[k] for k in aud if k != "rms_db_50ms"} if aud else None,
                 transcript=tr)
    (dest / "facts.json").write_text(json.dumps(facts, indent=1, ensure_ascii=False), encoding="utf-8")
    write_measured(dest, info, v, shots, cuts, pal, pstats, aud, loud, tr)
    notes = dest / "notes.md"
    if not notes.exists():
        link = f"[{info['webpage_url']}]({info['webpage_url']}). " if info.get("webpage_url") else ""
        notes.write_text(NOTES.format(name=dest.name, link=link, added=datetime.date.today()), encoding="utf-8")
    print((dest / "measured.md").read_text(encoding="utf-8"))


if __name__ == "__main__":
    main()

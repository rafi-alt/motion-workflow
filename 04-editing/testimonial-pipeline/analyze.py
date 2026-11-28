"""Silent footage review: probe, frame strips, loudness, and 16 kHz WAVs for transcription.

Nothing is played. Audio is only decoded to files and measured.
Usage: python -I analyze.py <ffmpeg_bin_dir>
"""
import json, os, re, subprocess, sys

FF = sys.argv[1]
FFMPEG, FFPROBE = os.path.join(FF, "ffmpeg.exe"), os.path.join(FF, "ffprobe.exe")
PROJ = r"<project>"
FOOT = os.path.join(PROJ, "footage")
REV = os.path.join(PROJ, "review")
STRIPS = os.path.join(REV, "strips")
WAV = r"<scratch>"
TMP = r"<scratch>"
for d in (STRIPS, WAV, TMP):
    os.makedirs(d, exist_ok=True)


def run(args):
    return subprocess.run(args, capture_output=True, text=True, encoding="utf-8", errors="replace")


def short(day, name):
    m = re.search(r"DJI_(\d{8})(\d{6})_(\d{4})", name)
    if m:
        return f"{day.replace(' ', '')}_{m.group(3)}_{m.group(2)[:2]}{m.group(2)[2:4]}"
    return f"{day.replace(' ', '')}_export"


clips = []
for day in sorted(os.listdir(FOOT)):
    p = os.path.join(FOOT, day)
    if not os.path.isdir(p):
        continue
    for n in sorted(os.listdir(p)):
        if n.lower().endswith((".mp4", ".mov")):
            clips.append((day, n, os.path.join(p, n)))

report = []
for day, name, path in clips:
    sid = short(day, name)
    pr = json.loads(run([FFPROBE, "-v", "error", "-print_format", "json", "-show_streams", "-show_format", path]).stdout or "{}")
    dur = float(pr.get("format", {}).get("duration", 0))
    v = next((s for s in pr.get("streams", []) if s["codec_type"] == "video"), {})
    auds = [s for s in pr.get("streams", []) if s["codec_type"] == "audio"]
    tags = pr.get("format", {}).get("tags", {})

    # 8 frames evenly spaced (skip first/last 3%), tiled 4x2 at 480x270
    times = [dur * (0.03 + 0.94 * i / 7) for i in range(8)] if dur > 1 else [0] * 8
    for i, t in enumerate(times):
        run([FFMPEG, "-y", "-v", "error", "-ss", f"{t:.2f}", "-i", path, "-frames:v", "1",
             "-vf", "scale=480:270:force_original_aspect_ratio=decrease,pad=480:270:(ow-iw)/2:(oh-ih)/2",
             os.path.join(TMP, f"{sid}_{i}.jpg")])
    run([FFMPEG, "-y", "-v", "error", "-i", os.path.join(TMP, f"{sid}_%d.jpg"),
         "-vf", "tile=4x2:padding=4:color=black", "-frames:v", "1", "-q:v", "4",
         os.path.join(STRIPS, f"{sid}.jpg")])

    # loudness (EBU R128 integrated + true peak) on the first audio stream
    lufs = tp = lra = None
    if auds:
        e = run([FFMPEG, "-v", "info", "-nostats", "-i", path, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr
        m = re.findall(r"I:\s+(-?[\d.]+) LUFS", e); lufs = float(m[-1]) if m else None
        m = re.findall(r"LRA:\s+(-?[\d.]+) LU", e); lra = float(m[-1]) if m else None
        m = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", e); tp = float(m[-1]) if m else None
        run([FFMPEG, "-y", "-v", "error", "-i", path, "-map", "0:a:0", "-ac", "1", "-ar", "16000",
             "-c:a", "pcm_s16le", os.path.join(WAV, f"{sid}.wav")])

    row = {
        "id": sid, "day": day, "file": name, "dur_s": round(dur, 1),
        "video": f"{v.get('width')}x{v.get('height')} {v.get('codec_name')} {v.get('r_frame_rate')} {v.get('pix_fmt')} {v.get('color_transfer', '')}".strip(),
        "rotation": next((sd.get("rotation") for sd in v.get("side_data_list", []) if "rotation" in sd), None),
        "audio_streams": [f"{a.get('codec_name')} {a.get('channels')}ch {a.get('sample_rate')}Hz" for a in auds],
        "lufs_i": lufs, "lra": lra, "true_peak_dbfs": tp,
        "created": tags.get("creation_time"), "encoder": tags.get("encoder") or tags.get("com.apple.quicktime.model") or tags.get("model"),
    }
    report.append(row)
    print(json.dumps(row), flush=True)

with open(os.path.join(REV, "clips.json"), "w", encoding="utf-8") as f:
    json.dump(report, f, indent=1)

# one-frame-per-clip overview: middle frame of each clip, 8 across
for i, r in enumerate(report):
    src = os.path.join(TMP, f"{r['id']}_3.jpg")
    if os.path.exists(src):
        run([FFMPEG, "-y", "-v", "error", "-i", src, "-vf", "scale=320:180", os.path.join(TMP, f"ov_{i:02d}.jpg")])
run([FFMPEG, "-y", "-v", "error", "-i", os.path.join(TMP, "ov_%02d.jpg"),
     "-vf", "tile=8x4:padding=3:color=black", "-frames:v", "1", "-q:v", "3", os.path.join(REV, "overview.jpg")])
print("done", len(report), "clips")

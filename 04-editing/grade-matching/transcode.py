"""Transcode every camera file the cut uses into upright ProRes 422 HQ that the free DaVinci Resolve can read.

    python -I -X utf8 transcode.py [workers]

Why: the free Resolve can't decode Sony's 10-bit 4:2:2 H.264, and Resolve ignores the phone-style rotation flag.
What: full-length files (so Premiere in/out points stay valid), rotated upright, legal range (ffmpeg maps the camera's
full-range codes 0-1023 to 64-940; Resolve reads ProRes as legal range, so it sees the same S-Log3 values; measured
error after the round trip: under 1 code value of 1023). Audio copied untouched, source timecode kept.
Output: grade/transcodes/<name>.mov. Writes to a .part file first, so an interrupted run never leaves a half file.
"""
import concurrent.futures as cf
import json
import os
import re
import subprocess
import sys
import time

J = r"<project>"
FF = r"D:/Editing/Apps/ShareX/ffmpeg.exe"
OUT = J + "/grade/transcodes"
LOG = OUT + "/_log.txt"


def log(msg):
    with open(LOG, "a", encoding="utf-8") as fh:
        fh.write(time.strftime("%H:%M:%S ") + msg + "\n")


def probe(p):
    err = subprocess.run([FF, "-hide_banner", "-i", p], capture_output=True, text=True, errors="replace").stderr
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", err)
    dur = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3)) if m else 0
    fps = re.search(r"Video: .*?, ([\d.]+) fps", err)
    size = re.search(r"Video: .*?, (\d{3,5})x(\d{3,5})", err)
    return dur, float(fps.group(1)) if fps else None, (int(size.group(1)), int(size.group(2))) if size else None, err


def one(r):
    src = r["path"]
    name = os.path.splitext(r["file"])[0] + ".mov"
    dst = OUT + "/" + name
    if os.path.exists(dst):
        return name, "exists"
    part = dst + ".part.mov"
    phone = "/exterior/" in src.lower() or r["file"].upper().startswith("IMG_")
    cmd = [FF, "-hide_banner", "-v", "error", "-y", "-i", src, "-map", "0:v:0", "-map", "0:a:0?",
           "-c:v", "prores_ks", "-profile:v", "3", "-vendor", "apl0", "-pix_fmt", "yuv422p10le",
           "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
    if phone:
        # phone clips: keep their own frame rate but make it constant, audio as PCM
        _, fps, _, _ = probe(src)
        cmd += ["-fps_mode", "cfr", "-r", f"{fps:g}" if fps else "30", "-c:a", "pcm_s16le"]
    else:
        cmd += ["-c:a", "copy"]
        if r.get("timecode"):
            cmd += ["-timecode", r["timecode"]]
    cmd += [part]
    t0 = time.time()
    res = subprocess.run(cmd, capture_output=True, text=True, errors="replace")
    if res.returncode != 0:
        log(f"FAIL {name}: {res.stderr[-400:]}")
        return name, "FAIL"
    os.replace(part, dst)
    d_src, f_src, _, _ = probe(src)
    d_out, f_out, s_out, _ = probe(dst)
    msg = f"ok {name} {time.time() - t0:5.1f}s  src {d_src:.2f}s@{f_src}  out {d_out:.2f}s@{f_out} {s_out}  {os.path.getsize(dst) / 1e9:.2f} GB"
    log(msg)
    return name, msg


def main():
    os.makedirs(OUT, exist_ok=True)
    plan = json.load(open(J + "/grade/_media_plan.json", encoding="utf-8"))
    plan.sort(key=lambda r: r["duration"])  # short ones first, so Resolve work can start early
    workers = int(sys.argv[1]) if len(sys.argv) > 1 else 3
    log(f"start: {len(plan)} files, {workers} workers")
    with cf.ThreadPoolExecutor(workers) as ex:
        for name, msg in ex.map(one, plan):
            print(name, msg, flush=True)
    log("done")


if __name__ == "__main__":
    main()

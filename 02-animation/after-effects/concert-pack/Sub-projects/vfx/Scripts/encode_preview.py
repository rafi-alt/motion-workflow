"""Mux an AE-rendered TIFF sequence with the song (from 0:30) into an H.264 MP4.

AE 2026's own H.264 output hangs on this machine, so AE renders frames and this script encodes them.
usage: python encode_preview.py <frames_dir> <out.mp4> [song_start_s]
"""
import glob
import os
import subprocess
import sys

import imageio_ffmpeg

VFX = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
frames_dir, out = sys.argv[1], sys.argv[2]
song_start = float(sys.argv[3]) if len(sys.argv) > 3 else 30.0

n = len(glob.glob(os.path.join(frames_dir, "f_*.tif")))
dur = n / 30.0
mp3 = glob.glob(os.path.join(VFX, "(Footage)", "audio", "*.mp3"))[0]
cmd = [
    imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error",
    "-framerate", "30", "-start_number", "0", "-i", os.path.join(frames_dir, "f_%04d.tif"),
    "-ss", str(song_start), "-t", f"{dur:.3f}", "-i", mp3,
    "-map", "0:v", "-map", "1:a",
    "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    "-af", f"afade=t=in:d=0.25,afade=t=out:st={dur - 0.5:.3f}:d=0.5",
    "-c:a", "aac", "-b:a", "192k", out,
]
subprocess.run(cmd, check=True)
print(f"{n} frames, {dur:.2f}s -> {out} ({os.path.getsize(out) / 1e6:.1f} MB)")

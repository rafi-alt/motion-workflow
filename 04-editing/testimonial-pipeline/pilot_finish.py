"""Mux a video's picture and mix into the delivery master, then check the delivered file: streams, duration,
loudness of the AAC, and key frames decoded from the final MP4 (not from the compositor) as a review sheet.
Masters go to the Insurer client folder, named without a version: <project>
(the client's naming since 11 Nov; pilot_lib.master_path)
Usage: MHSP_VIDEO=NN python -I pilot_finish.py
"""
import json
import os
import re
import subprocess
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilot_lib import EDL_PATH, PILOT, PROJ, FFMPEG, FFBIN, FPS, master_path

sys.stdout.reconfigure(encoding="utf-8")
FFPROBE = os.path.join(FFBIN, "ffprobe.exe")
DELIVER = os.path.dirname(PROJ)  # <project>
edl = json.load(open(EDL_PATH, encoding="utf-8"))
R = os.path.join(PROJ, "renders")
video = os.path.join(R, f'{edl["video"]}_video.mp4')
mix = os.path.join(R, f'{edl["video"]}_mix.wav')
out = master_path(edl["video"])
title = edl.get("title") or edl["end_card"]["series"]

subprocess.run([FFMPEG, "-y", "-v", "error", "-i", video, "-i", mix, "-map", "0:v:0", "-map", "1:a:0",
                "-c:v", "copy",
                # write BT.709 primaries/transfer/matrix and limited range into the H.264 VUI itself,
                # so players don't guess the colour (the raw pipe input carries no primaries or transfer)
                "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1"
                          ":video_full_range_flag=0",
                "-c:a", "aac", "-b:a", "320k", "-ar", "48000",
                "-metadata", f"title={title}",
                "-movflags", "+faststart", out], check=True)

pr = json.loads(subprocess.run([FFPROBE, "-v", "error", "-show_streams", "-show_format", "-of", "json", out],
                               capture_output=True, text=True, encoding="utf-8").stdout)
for s in pr["streams"]:
    if s["codec_type"] == "video":
        print(f'video {s["codec_name"]} {s["profile"]} {s["width"]}x{s["height"]} {s["r_frame_rate"]} '
              f'{s.get("pix_fmt")} {s.get("color_space")}/{s.get("color_primaries")}/{s.get("color_transfer")} '
              f'{s.get("color_range")}  frames {s.get("nb_frames")}  {int(s["bit_rate"]) / 1e6:.1f} Mb/s')
    else:
        print(f'audio {s["codec_name"]} {s["sample_rate"]} Hz {s["channels"]} ch {int(s["bit_rate"]) / 1e3:.0f} kb/s  '
              f'{float(s["duration"]):.3f} s')
print(f'file {float(pr["format"]["duration"]):.3f} s, {int(pr["format"]["size"]) / 1e6:.1f} MB -> {out}')

r = subprocess.run([FFMPEG, "-hide_banner", "-nostats", "-i", out, "-map", "0:a", "-af",
                    "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8",
                   errors="replace").stderr
summ = r[r.rfind("Summary:"):]
I = re.search(r"I:\s+(-?[\d.]+) LUFS", summ).group(1)
LRA = re.search(r"LRA:\s+(-?[\d.]+) LU", summ).group(1)
TP = re.search(r"Peak:\s+(-?[\d.]+) dBFS", summ).group(1)
print(f"delivered audio: {I} LUFS integrated, true peak {TP} dBFS, LRA {LRA} LU")

# key frames from the delivered file: opener, ring open, super, each chapter title, each card, close, end card
ev = edl["events"]
op = next(e for e in ev if e["type"] == "opener")
end = next(e for e in ev if e["type"] == "end")
KEY = [(0, "opener / thumbnail"), (op["open_end"] - 10, "ring opens")]
if edl["supers"]:
    KEY.append((edl["supers"][0]["start"] + 60, "super + caption"))
for k, e in enumerate([e for e in ev if e["type"] == "ring"], 1):
    KEY.append((e["grow_end"] + 40, f"chapter {k}"))
for c in edl["cards"]:
    KEY.append((min(c["number_at"] + 90, (c["end"] or c["number_at"] + 91) - 1), f'{c["id"]}: {c["big"]}'))
KEY.append((end["start"] - 90, "close"))
KEY.append((end["end"] - 20, "end card"))
KEY = sorted(KEY)[:15]
tiles = []
for f, label in KEY:
    raw = subprocess.run([FFMPEG, "-v", "error", "-ss", f"{(f - 0.25) / FPS:.6f}", "-i", out, "-frames:v", "1",
                          "-vf", "scale=960:540:flags=area:in_color_matrix=bt709:in_range=tv,format=bgr24",
                          "-f", "rawvideo", "pipe:1"], capture_output=True).stdout
    im = np.frombuffer(raw, np.uint8).reshape(540, 960, 3).copy()
    t = f / FPS
    tag = f"{int(t // 60):02d}:{t % 60:05.2f}  {label}"
    cv2.rectangle(im, (0, 0), (12 + 11 * len(tag), 30), (0, 0, 0), -1)
    cv2.putText(im, tag, (8, 21), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1, cv2.LINE_AA)
    tiles.append(im)
while len(tiles) % 3:
    tiles.append(np.full_like(tiles[0], 32))
sheet = np.vstack([np.hstack(tiles[r:r + 3]) for r in range(0, len(tiles), 3)])
p = os.path.join(PILOT, "frames", "keyframes.jpg")
os.makedirs(os.path.dirname(p), exist_ok=True)
cv2.imwrite(p, sheet, [cv2.IMWRITE_JPEG_QUALITY, 88])
print("key frames ->", p)

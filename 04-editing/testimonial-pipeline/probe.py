"""Prove cut points by their words: transcribe exact windows of the camera audio (no padding, so nothing from
outside the window can appear) and print what's said in each. One model load for all windows.
Usage: python -I probe.py clip:t0:t1 [clip:t0:t1 ...]
"""
import importlib
import importlib.util
import os
import subprocess
import sys

import numpy as np

sys.stdout.reconfigure(encoding="utf-8")
os.environ.setdefault("HF_HOME", r"<scratch>")
for pkg in ("nvidia.cublas", "nvidia.cudnn"):
    spec = importlib.util.find_spec(pkg)
    if spec and spec.submodule_search_locations:
        b = os.path.join(list(spec.submodule_search_locations)[0], "bin")
        if os.path.isdir(b):
            os.add_dll_directory(b)
            os.environ["PATH"] = b + os.pathsep + os.environ["PATH"]
from faster_whisper import WhisperModel  # noqa: E402

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("MHSP_VIDEO", "02")
from pilot_lib import FFMPEG, clip_path  # noqa: E402

model = WhisperModel("large-v3", device="cuda", compute_type="float16")


def audio(cid, t0, t1):
    raw = subprocess.run([FFMPEG, "-v", "error", "-ss", f"{t0:.3f}", "-t", f"{t1 - t0:.3f}", "-i", clip_path(cid),
                          "-vn", "-ac", "2", "-ar", "16000", "-f", "f32le", "pipe:1"],
                         capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.float32).reshape(-1, 2)[:, 0].copy()
    return np.concatenate([np.zeros(4000, np.float32), a, np.zeros(4000, np.float32)])  # 0.25 s of silence each side


for spec_ in sys.argv[1:]:
    cid, t0, t1 = spec_.split(":")
    segs, _ = model.transcribe(audio(cid, float(t0), float(t1)), language="bn", beam_size=5,
                               vad_filter=False, condition_on_previous_text=False)
    text = " ".join(s.text.strip() for s in segs)
    print(f"{cid} {float(t0):7.2f}-{float(t1):7.2f}  | {text}", flush=True)

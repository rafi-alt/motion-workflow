"""Re-transcribe short ranges of a clip (faster-whisper large-v3, Bangla, word timestamps) with no chunk
boundaries inside the range, to recover words the full-clip pass lost at its 10 s chunk joins. No playback.
Usage: python -I asr_range.py <clip_id>:<t0>:<t1> [<clip_id>:<t0>:<t1> ...]   (prints words with clip times)
"""
import importlib.util
import os
import sys
import wave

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
from faster_whisper import WhisperModel

WAV = r"<scratch>"
model = WhisperModel("large-v3", device="cuda", compute_type="float16")
for arg in sys.argv[1:]:
    cid, t0, t1 = arg.split(":")
    t0, t1 = float(t0), float(t1)
    with wave.open(os.path.join(WAV, cid + ".wav"), "rb") as wf:
        sr = wf.getframerate()
        a = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    seg_audio = a[int(t0 * sr):int(t1 * sr)]
    for beam in (5,):
        segs, _ = model.transcribe(seg_audio, language="bn", vad_filter=False, beam_size=beam, word_timestamps=True,
                                   condition_on_previous_text=False, temperature=0.0)
        out = []
        for s in segs:
            for w in s.words or []:
                out.append(f"{w.start + t0:.2f}-{w.end + t0:.2f} {w.word.strip()}")
        print(f"== {cid} {t0:.2f}-{t1:.2f}:\n   " + "  ".join(out), flush=True)

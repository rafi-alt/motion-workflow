"""Whole-clip transcription in overlapping 14 s windows (step 11 s), so every passage is read once with no
chunk join inside it. Writes review/words/<clip>.win.txt (one line per window, words with clip times). No playback.
Usage: python -I asr_windows.py <clip_id> ...
"""
import importlib.util, os, sys, wave
import numpy as np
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
OUT = r"<project>"
model = WhisperModel("large-v3", device="cuda", compute_type="float16")
for cid in sys.argv[1:]:
    with wave.open(os.path.join(WAV, cid + ".wav"), "rb") as wf:
        sr = wf.getframerate()
        a = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    dur = len(a) / sr
    lines, t0 = [], 0.0
    while t0 < dur - 1.0:
        t1 = min(t0 + 14.0, dur)
        segs, _ = model.transcribe(a[int(t0 * sr):int(t1 * sr)], language="bn", vad_filter=False, beam_size=5,
                                   word_timestamps=True, condition_on_previous_text=False, temperature=0.0)
        ws = [f"{w.start + t0:.2f} {w.word.strip()}" for s in segs for w in (s.words or [])]
        lines.append(f"[{t0:6.2f}-{t1:6.2f}] " + "  ".join(ws))
        t0 += 11.0
    open(os.path.join(OUT, cid + ".win.txt"), "w", encoding="utf-8").write("\n".join(lines) + "\n")
    print(cid, len(lines), "windows", flush=True)

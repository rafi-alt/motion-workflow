"""Transcribe voice notes (Bangla + English pass) without playing them. Writes <folder>/transcripts.md.
Usage: python transcribe_notes.py <folder with .ogg files>"""
import ctypes
import os
import sys
from pathlib import Path

import av
import numpy as np

sys.stdout.reconfigure(encoding="utf-8")
CUDA_DLLS = Path(r"C:\Program Files\NVIDIA Corporation\NVIDIA Audio Effects SDK")
if CUDA_DLLS.is_dir():  # no CUDA toolkit here: preload cuBLAS from the NVIDIA SDK
    os.environ["PATH"] = str(CUDA_DLLS) + os.pathsep + os.environ.get("PATH", "")
    for dll in ("cublasLt64_12.dll", "cublas64_12.dll"):
        try:
            ctypes.WinDLL(str(CUDA_DLLS / dll))
        except OSError:
            pass
from faster_whisper import WhisperModel


def load(path, rate=16000):
    c = av.open(str(path))
    res = av.AudioResampler(format="flt", layout="mono", rate=rate)
    out = [o.to_ndarray().reshape(-1) for fr in c.decode(audio=0) for o in res.resample(fr)]
    return np.concatenate(out).astype(np.float32)


tc = lambda s: f"{int(s // 60)}:{int(s % 60):02d}"
model = WhisperModel("large-v3", device="cuda", compute_type="float16")
folder = Path(sys.argv[1])
md = ["# the client's voice notes, transcribed (not played)\n", "Machine transcription: Bangla pass, then an English translation pass. Check names and numbers by ear.\n"]
for f in sorted(folder.glob("*.ogg")):
    y = load(f)
    md.append(f"\n## {f.stem} ({len(y) / 16000:.0f} s)\n")
    for task, lang in (("transcribe", "bn"), ("translate", "bn")):
        segs, _ = model.transcribe(y, language=lang, task=task, vad_filter=True, beam_size=5)
        md.append(f"\n**{'Bangla' if task == 'transcribe' else 'English'}**\n")
        md += [f"- [{tc(s.start)}] {s.text.strip()}" for s in segs]
    print("done", f.name)
(folder / "transcripts.md").write_text("\n".join(md), encoding="utf-8")

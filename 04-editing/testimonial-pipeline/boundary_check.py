"""Prove each cut point with words (no playback): transcribe the first and last 1.8 s of every shot as cut, so the
first and last words heard can be read against the captions. A pause on the energy map can sit inside connected
speech (02's hook: the 70 ms dip at 18.84 s was between "আজকে" and "আমি", not after "পাইনি"); this catches that.
Usage: python -I boundary_check.py <video>
"""
import importlib.util, json, os, sys, wave
import numpy as np
sys.stdout.reconfigure(encoding="utf-8")
os.environ.setdefault("HF_HOME", r"<scratch>")
for pkg in ("nvidia.cublas", "nvidia.cudnn"):
    spec = importlib.util.find_spec(pkg)
    if spec and spec.submodule_search_locations:
        b = os.path.join(list(spec.submodule_search_locations)[0], "bin")
        if os.path.isdir(b):
            os.add_dll_directory(b); os.environ["PATH"] = b + os.pathsep + os.environ["PATH"]
from faster_whisper import WhisperModel

REV = r"<project>"
v = sys.argv[1]
edl = json.load(open(os.path.join(REV, "pilot", "edl_saizuddin.json") if v == "01" else os.path.join(REV, "videos", v, "edl.json"),
                     encoding="utf-8"))
m = WhisperModel("large-v3", device="cuda", compute_type="float16")
W = {}


def asr(cid, a, b):
    if cid not in W:
        with wave.open(rf"<scratch>", "rb") as wf:
            W[cid] = np.frombuffer(wf.readframes(wf.getnframes()), np.int16).astype(np.float32) / 32768
    segs, _ = m.transcribe(W[cid][int(a * 16000):int(b * 16000)], language="bn", beam_size=5, temperature=0.0,
                           vad_filter=False, condition_on_previous_text=False)
    return " ".join(s.text.strip() for s in segs)


HALF = 1 / (60000 / 1001)  # the 2-frame crossfade reaches 1 frame past each cut
for s in edl["shots"]:
    caps = [c["text"].replace("\n", " ") for c in edl["captions"] if c["shot"] == s["id"]]
    a, b = s["src_in"] - HALF / 2, s["src_out"] + HALF / 2
    print(f"[{s['id']}] {s['clip']} {s['src_in']:.2f}-{s['src_out']:.2f}")
    print(f"   starts: {asr(s['clip'], a, min(b, a + 1.8))}   | caption: {caps[0][:40] if caps else '-'}")
    print(f"   ends:   {asr(s['clip'], max(a, b - 1.8), b)}   | caption: {caps[-1][-40:] if caps else '-'}")

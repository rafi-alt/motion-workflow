"""Word-level timestamps for chosen clips (faster-whisper large-v3, Bangla). No playback.
Usage: <venv python> words.py Nov02_0645_1425 Nov02_0662_1512 ...
Writes review/words/<id>.json  [{"w": word, "s": start, "e": end, "p": prob}, ...] and a readable .txt
"""
import json, os, sys, wave
import numpy as np

os.environ.setdefault("HF_HOME", r"<scratch>")
import importlib.util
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
os.makedirs(OUT, exist_ok=True)
model = WhisperModel("large-v3", device="cuda", compute_type="float16")
for cid in sys.argv[1:]:
    with wave.open(os.path.join(WAV, cid + ".wav"), "rb") as wf:
        audio = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    segs, _ = model.transcribe(audio, language="bn", vad_filter=True, beam_size=5, chunk_length=10,
                               condition_on_previous_text=False, word_timestamps=True,
                               vad_parameters=dict(max_speech_duration_s=9, min_silence_duration_ms=300))
    words = []
    for s in segs:
        for w in s.words or []:
            words.append({"w": w.word.strip(), "s": round(w.start, 2), "e": round(w.end, 2), "p": round(w.probability, 2)})
    json.dump(words, open(os.path.join(OUT, cid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    with open(os.path.join(OUT, cid + ".txt"), "w", encoding="utf-8") as f:
        for i, w in enumerate(words):
            gap = w["s"] - words[i - 1]["e"] if i else 0
            f.write(f"{w['s']:7.2f}-{w['e']:6.2f} {'|' if gap > 0.35 else ' '} {w['w']}\n")
    print(cid, len(words), "words", flush=True)

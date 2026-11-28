"""Transcribe the clip WAVs with faster-whisper on the GPU. No playback.
Usage: <venv python> transcribe.py [model] [language]
Writes review/transcripts/<id>.txt (timestamped) and transcripts.json.
"""
import glob, json, os, sys, time, wave
import numpy as np

os.environ.setdefault("HF_HOME", r"<scratch>")
# put the pip-installed CUDA DLLs on the search path (Windows)
import importlib.util
for pkg in ("nvidia.cublas", "nvidia.cudnn"):
    spec = importlib.util.find_spec(pkg)
    if spec and spec.submodule_search_locations:
        b = os.path.join(list(spec.submodule_search_locations)[0], "bin")
        if os.path.isdir(b):
            os.add_dll_directory(b)
            os.environ["PATH"] = b + os.pathsep + os.environ["PATH"]

from faster_whisper import WhisperModel

MODEL = sys.argv[1] if len(sys.argv) > 1 else "large-v3"
LANG = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != "auto" else None
WAV = r"<scratch>"
OUT = r"<project>"
os.makedirs(OUT, exist_ok=True)


def ts(s):
    return f"{int(s // 60):02d}:{s % 60:05.2f}"


model = WhisperModel(MODEL, device="cuda", compute_type="float16")
allres = {}
for w in sorted(glob.glob(os.path.join(WAV, "*.wav"))):
    cid = os.path.splitext(os.path.basename(w))[0]
    t0 = time.time()
    with wave.open(w, "rb") as wf:  # 16 kHz mono s16le from ffmpeg; skips PyAV entirely
        audio = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    # Bangla eats Whisper's per-window token budget, so 30 s windows get cut off mid-sentence.
    # Short VAD chunks + a 10 s window keep each decode inside the budget.
    segs, info = model.transcribe(audio, language=LANG, vad_filter=True, beam_size=5,
                                  chunk_length=10, condition_on_previous_text=False,
                                  vad_parameters=dict(max_speech_duration_s=9, min_silence_duration_ms=300))
    segs = list(segs)
    lines = [f"[{ts(s.start)} - {ts(s.end)}] {s.text.strip()}" for s in segs]
    with open(os.path.join(OUT, f"{cid}.txt"), "w", encoding="utf-8") as f:
        f.write(f"# {cid}  lang={info.language} p={info.language_probability:.2f}  speech={sum(s.end - s.start for s in segs):.1f}s\n")
        f.write("\n".join(lines) + "\n")
    allres[cid] = {"lang": info.language, "lang_p": round(info.language_probability, 2),
                   "segments": [{"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip(),
                                 "avg_logprob": round(s.avg_logprob, 2), "no_speech": round(s.no_speech_prob, 2)} for s in segs]}
    print(f"{cid}: {info.language} ({info.language_probability:.2f}), {len(segs)} segs, {time.time() - t0:.0f}s", flush=True)

with open(os.path.join(OUT, "transcripts.json"), "w", encoding="utf-8") as f:
    json.dump(allres, f, ensure_ascii=False, indent=1)
print("done")

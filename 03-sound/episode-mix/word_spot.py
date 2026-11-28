# the disputed words: what does speech recognition hear in the raw edit, the finished voice and the master, spot by spot
import sys,os
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
from faster_whisper import WhisperModel
sys.stdout.reconfigure(encoding='utf8')
SP=[(0.0,5.0),(59.5,63.5),(80.5,85.0),(179.5,183.5),(243.5,248.5),(250.0,254.0)]
F=(("raw edit",os.path.join(WORK,"dx_edit_raw.wav")),("voice",os.path.join(WORK,"DX.wav")),("master",os.path.join(OUT,"EP1_soundtrack_MASTER_48k24.wav")))
sig={n:decode_any(p,sr=16000,layout='mono')[:,0] for n,p in F}
m=WhisperModel("medium.en",device="cpu",compute_type="int8",local_files_only=True)
for a,b in SP:
    print(f"--- {a:.1f} to {b:.1f}")
    for n,x in sig.items():
        segs,_=m.transcribe(x[int(a*16000):int(b*16000)],language="en",word_timestamps=False,vad_filter=False,condition_on_previous_text=False,beam_size=5)
        print(f"  {n:9s}: "+" ".join(s.text.strip() for s in segs))
print("done")

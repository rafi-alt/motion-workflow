# transcribe a mix file (usage: transcribe_mix.py <wav> <out json>) with word times, on the same model as the earlier passes
import sys,json,os
sys.path.insert(0,r"<scratch>")
import numpy as np
from audiolib import *
from faster_whisper import WhisperModel
sys.stdout.reconfigure(encoding='utf8')
p,o=sys.argv[1],sys.argv[2]
x=decode_any(p,sr=16000,layout='mono')[:,0]
m=WhisperModel("medium.en",device="cpu",compute_type="int8",local_files_only=True)
segs,info=m.transcribe(x,language="en",word_timestamps=True,vad_filter=False,condition_on_previous_text=False,beam_size=5)
out=[]; txt=[]
for s in segs:
    txt.append(f"[{s.start:7.2f}] {s.text.strip()}")
    for w in s.words: out.append(dict(w=w.word.strip(),s=round(w.start,3),e=round(w.end,3),p=round(w.probability,3)))
json.dump(out,open(o,"w",encoding="utf8"),ensure_ascii=False)
print("\n".join(txt)); print("words",len(out))

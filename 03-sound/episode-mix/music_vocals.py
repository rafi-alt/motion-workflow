# is anyone singing or rapping on the finalists: speech recognition over the full track, loudest confident words printed. background hip hop without vocals gives nothing or a handful of low-confidence guesses
import sys,os,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from audiolib import decode_any
from faster_whisper import WhisperModel
sys.stdout.reconfigure(encoding='utf8')
D=r"<scratch>"
F=json.load(open(os.path.join(D,"full.json"),encoding='utf8'))
m=WhisperModel("medium.en",device="cpu",compute_type="int8",local_files_only=True)
for k in sys.argv[1:]:
    r=F[k]; x=decode_any(r['file'],sr=16000,layout='mono')[:,0].astype(np.float32)
    segs,_=m.transcribe(x,language="en",word_timestamps=True,vad_filter=True,condition_on_previous_text=False,beam_size=3,no_speech_threshold=.5)
    ws=[(w.word.strip(),round(w.start,1),round(w.probability,2)) for s in segs for w in s.words]
    good=[w for w in ws if w[2]>.6]
    print(k,r['album'],'/',r['title'],"| words",len(ws),"confident",len(good),"|",good[:24],flush=True)
print("done")

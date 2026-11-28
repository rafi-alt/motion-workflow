# the top of the final master: the hook line reads right, nothing plays before the first word, no click where the camera patch sits
import sys,os
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
from faster_whisper import WhisperModel
sys.stdout.reconfigure(encoding='utf8')
P=os.path.join(OUT,"EP1_soundtrack_MASTER_48k24.wav")
ma=read_wav(P)[0].astype(np.float64); dx=read_wav(os.path.join(WORK,"DX.wav"))[0][:,0].astype(np.float64)
print("master length",len(ma),"peak",round(float(db(np.abs(ma).max())),2))
print("master peak in first 300 ms",round(float(db(np.abs(ma[:int(.3*SR)]).max()+1e-12)),1),"; voice",round(float(db(np.abs(dx[:int(.3*SR)]).max()+1e-12)),1))
hp=split_bands(dx,[3000],width=.3)[1]
for t in (1.92,2.05):
    a=int((t-.03)*SR); b=int((t+.03)*SR); fr=int(.002*SR); s=np.abs(hp[a:b]); pk=[db(s[i:i+fr].max()+1e-12) for i in range(0,len(s)-fr,fr)]
    print(f"high band peaks every 2 ms around the patch edge {t}:",np.round(pk,0).astype(int).tolist())
x=decode_any(P,sr=16000,layout='mono')[:,0]
m=WhisperModel("medium.en",device="cpu",compute_type="int8",local_files_only=True)
for a,b in ((0.0,5.0),(0.33,2.75),(0.0,3.2),(0.0,10.0)):
    segs,_=m.transcribe(x[int(a*16000):int(b*16000)],language="en",word_timestamps=True,vad_filter=False,condition_on_previous_text=False,beam_size=5)
    print(f"{a}-{b}:"," ".join(f"{w.word.strip()}" + (f"[{w.probability:.2f}]" if w.word.strip().lower() in ("have","had") else "") for s in segs for w in s.words))
print("done")

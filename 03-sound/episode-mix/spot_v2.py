# the one word the master changed against the voice alone: what is said around it and what recognition hears on voice, voice+music and master. usage: spot_v2.py <from> <to>
import sys,os,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
from faster_whisper import WhisperModel
sys.stdout.reconfigure(encoding='utf8')
A,B=float(sys.argv[1]),float(sys.argv[2])
W=json.load(open(os.path.join(WORK,"dx_words.json"),encoding='utf8'))
print("reference:"," ".join(w['w'] if 'w' in w else str(w) for w in W if A<=w['s']<=B))
H=json.load(open(os.path.join(WORK,"master_v2_heard.json"),encoding='utf8'))
print("heard on master:"," ".join(w['w'] if 'w' in w else str(w) for w in H if A<=w['s']<=B))
S=os.path.join(OUT,"stems_v2")
def to16(x):
    y=x.mean(1) if x.ndim>1 else x
    n=int(len(y)/3)
    return y[:n*3].reshape(-1,3).mean(1).astype(np.float32)
a,b=int(A*SR),int(B*SR)
dx=read_wav(os.path.join(S,"EP1_stem_DX_voice.wav"))[0][a:b]
mx=read_wav(os.path.join(S,"EP1_stem_MX_music.wav"))[0][a:b]
fx=read_wav(os.path.join(S,"EP1_stem_FX_sfx.wav"))[0][a:b]
ma=read_wav(os.path.join(OUT,"EP1_soundtrack_v2_MASTER_48k24.wav"))[0][a:b]
m=WhisperModel("medium.en",device="cpu",compute_type="int8",local_files_only=True)
for n,x in (("voice",dx),("voice+music",dx+mx),("voice+effects",dx+fx),("master",ma)):
    seg,_=m.transcribe(to16(x),language="en",beam_size=5,vad_filter=False)
    print(f"{n:14s}"," ".join(s.text.strip() for s in seg))
print("done")

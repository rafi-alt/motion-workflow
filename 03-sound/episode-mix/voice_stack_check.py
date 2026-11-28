# the Premiere stack against the camera: export delay at several points of the take, and what speech recognition hears on the disputed words with no context to lean on
import sys,os
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
from faster_whisper import WhisperModel
sys.stdout.reconfigure(encoding='utf8')
SRC=r"<project>"
a,fs=read_wav(SRC); a=a.mean(1).astype(np.float64)
c,fc=read_wav(r"<scratch>"); c=c[:,0].astype(np.float64) if c.ndim>1 else c.astype(np.float64)
print("rates",fs,fc,"lengths",len(a),len(c))
for t in (5,40,90,150,220,300,360,430,470):
    i=int(t*SR); n=SR*4
    if i+n>min(len(a),len(c)): continue
    x=a[i:i+n]; y=c[i:i+n]
    x=x-np.mean(x); y=y-np.mean(y)
    F=np.fft.rfft(x,2*n)*np.conj(np.fft.rfft(y,2*n)); F/=np.abs(F)+1e-9     # phase transform, so the EQ's colour does not pull the peak
    r=np.fft.irfft(F); k=int(np.argmax(np.abs(r[:2000]))) ; k2=int(np.argmax(np.abs(r[-2000:])))
    p1=np.abs(r[:2000]).max(); p2=np.abs(r[-2000:]).max()
    lag=k if p1>=p2 else k2-2000
    print(f"  t={t:3d}s lag {lag:+d} samples ({lag/SR*1000:+.2f} ms) peak {max(p1,p2):.3f}")
SP=[(0.33,3.2,"have"),(90.5,93.5,"match"),(80.5,85.0,"camera op"),(179.5,183.5,"shoot"),(250.0,254.0,"so")]
F=(("raw edit",os.path.join(WORK,"dx_edit_raw.wav")),("Premiere stack",os.path.join(WORK,"DX_stack.wav")))
sig={n:decode_any(p,sr=16000,layout='mono')[:,0] for n,p in F}
m=WhisperModel("medium.en",device="cpu",compute_type="int8",local_files_only=True)
for a_,b_,w in SP:
    print(f"--- {w} {a_:.2f} to {b_:.2f}")
    for n,x in sig.items():
        segs,_=m.transcribe(x[int(a_*16000):int(b_*16000)],language="en",word_timestamps=False,vad_filter=False,condition_on_previous_text=False,beam_size=5)
        print(f"  {n:15s}: "+" ".join(s.text.strip() for s in segs))
print("done")

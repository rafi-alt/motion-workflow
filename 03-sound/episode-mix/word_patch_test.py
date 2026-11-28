# restoring the v of "have" from the camera into Adobe's speech: try patch sizes, ask speech recognition after each
import sys,os,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
from faster_whisper import WhisperModel
sys.stdout.reconfigure(encoding='utf8')
raw=read_wav(os.path.join(WORK,"dx_edit_raw.wav"))[0][:,0].astype(np.float64); enh=read_wav(os.path.join(WORK,"dx_edit.wav"))[0][:,0].astype(np.float64)
print("t: raw+7.3 / adobe, 5 ms rms, plus the band over 1.5 kHz")
hr=split_bands(raw,[1500],width=.3)[1]; he=split_bands(enh,[1500],width=.3)[1]
for i in range(int(1.78/.005),int(2.14/.005)):
    a=int(i*.005*SR); b=a+int(.005*SR)
    print(f"  {i*.005:.3f}: {db(np.sqrt(np.mean(raw[a:b]**2))+1e-12)+7.3:6.1f} {db(np.sqrt(np.mean(enh[a:b]**2))+1e-12):6.1f}   hi {db(np.sqrt(np.mean(hr[a:b]**2))+1e-12)+7.3:6.1f} {db(np.sqrt(np.mean(he[a:b]**2))+1e-12):6.1f}")
# adobe minus camera, active speech, from the probe of the full take
FB=np.array([63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000],float)
DF=np.array([-1.5,10.4,13.2,10.2,8.1,4.6,6.1,8.1,7.2,8.3,6.3,9.1,7.2,5.7,7.2,5.2,2.8,3.0,1.9,2.7,3.7,8.5,10.3,9.4,7.6,5.1])
a0=int(1.2*SR); b0=int(2.8*SR)
seg=eq_curve(raw[a0:b0],np.concatenate([[20],FB,[24000]]),np.concatenate([[DF[0]],DF,[DF[-1]]]))
print("matched camera vs adobe rms over the word",round(float(db(np.sqrt(np.mean(seg[int(.62*SR):int(.83*SR)]**2))/np.sqrt(np.mean(enh[int(1.82*SR):int(2.03*SR)]**2)))),2))
def patch(t0,t1,fade,g=1.0):
    y=enh.copy(); a=int(t0*SR); b=int(t1*SR); F=int(fade*SR); e=np.ones(b-a); e[:F]=ramp(F); e[-F:]=ramp(F)[::-1]
    s=seg[a-a0:b-a0]*g; y[a:b]=y[a:b]*(1-e)+s*e; return y
V=[("adobe",enh),("raw",raw),("v only 1.96-2.05",patch(1.96,2.05,.012)),("tail 1.92-2.05",patch(1.92,2.05,.015)),("whole word 1.80-2.05",patch(1.80,2.05,.015)),("v 1.985-2.045",patch(1.985,2.045,.010))]
m=WhisperModel("medium.en",device="cpu",compute_type="int8",local_files_only=True)
for nm,x in V:
    out=[]
    for a,b in ((1.0,2.75),(0.9,2.5),(0.33,2.75),(1.3,2.6),(0.33,3.2),(0.33,5.0)):
        n16=int((b-a)*16000); y=np.interp(np.arange(n16)*3.0,np.arange(int((b-a)*SR)),x[int(a*SR):int(b*SR)]).astype(np.float32)
        segs,_=m.transcribe(y,language="en",word_timestamps=True,vad_filter=False,condition_on_previous_text=False,beam_size=5)
        ws=[(w_.word.strip(),round(float(w_.probability),2)) for s in segs for w_ in s.words]
        got=[w for w in ws if w[0].lower().strip(".,") in ("have","had","has","have,")]
        out.append(got[0] if got else ("?",0))
    print(f"{nm:24s}",out)
print("done")

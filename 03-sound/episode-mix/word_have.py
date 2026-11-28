# "where you have no team": the same stretch in the camera and in Adobe's speech, side by side, and what speech recognition makes of each with no context to lean on
import sys,os,json
sys.path.insert(0,r"<scratch>")
import numpy as np
from PIL import Image,ImageDraw
from mixlib import *
from faster_whisper import WhisperModel
sys.stdout.reconfigure(encoding='utf8')
W=json.load(open(os.path.join(WORK,"dx_words.json"),encoding='utf8'))
print("words:",[(w.get('w') or w.get('word'),w['s'],w['e']) for w in W if 1.2<=w['s']<=3.0])
print("around 245:",[(w.get('w') or w.get('word'),w['s'],w['e']) for w in W if 244.5<=w['s']<=250.0])
raw=read_wav(os.path.join(WORK,"dx_edit_raw.wav"))[0][:,0].astype(np.float64); enh=read_wav(os.path.join(WORK,"dx_edit.wav"))[0][:,0].astype(np.float64); new=read_wav(os.path.join(WORK,"DX.wav"))[0][:,0].astype(np.float64); old=read_wav(os.path.join(WORK,"DX_localchain.wav"))[0][:,0].astype(np.float64)
T0,T1=1.25,2.75
def spectro(x,t0,t1,W_=880,H=300,fmax=9000):
    a=int(t0*SR); b=int(t1*SR); N=1024; hop=max(1,(b-a-N)//W_); win=np.hanning(N); col=[]
    for i in range(W_):
        s=x[a+i*hop:a+i*hop+N]*win; col.append(np.abs(np.fft.rfft(s))+1e-9)
    S=20*np.log10(np.array(col).T); nb=int(fmax/(SR/N)); S=S[:nb]; S=S-S.max(); S=np.clip((S+70)/70,0,1)
    im=Image.fromarray((S[::-1]*255).astype(np.uint8)).resize((W_,H)); return im.convert("RGB")
c=Image.new("RGB",(900*2,320*2+10),(16,16,18)); d=ImageDraw.Draw(c)
for k,(nm,x) in enumerate((("raw camera edit",raw),("Adobe speech edit",enh),("old chain",old),("Adobe through chain",new))):
    px=(k%2)*900+10; py=(k//2)*325+18; c.paste(spectro(x,T0,T1),(px,py)); d.text((px,py-14),f"{nm}  {T0}-{T1} s, 0-9 kHz",fill=(220,220,220))
    for w in W:
        if T0<=w['s']<=T1:
            xx=px+int((w['s']-T0)/(T1-T0)*880); d.line([(xx,py),(xx,py+300)],fill=(240,120,120)); d.text((xx+2,py+2),w.get('w') or w.get('word'),fill=(255,220,120))
c.save(os.path.join(WORK,"view_have.png"))
m=WhisperModel("medium.en",device="cpu",compute_type="int8",local_files_only=True)
for a,b in ((1.0,2.75),(0.9,2.5),(0.33,2.75),(1.3,2.6),(0.33,3.2)):
    for nm,x in (("raw",raw),("adobe edit",enh),("adobe chain",new),("old chain",old)):
        y=decode_any.__globals__['np'].interp(np.arange(int((b-a)*16000)),np.arange(int((b-a)*SR))/3,x[int(a*SR):int(b*SR)][:int((b-a)*SR)]).astype(np.float32)
        segs,_=m.transcribe(y,language="en",word_timestamps=True,vad_filter=False,condition_on_previous_text=False,beam_size=5)
        ws=[(w_.word.strip(),round(w_.probability,2)) for s in segs for w_ in s.words]
        print(f"  {a}-{b} {nm:12s}",ws)
print("done")

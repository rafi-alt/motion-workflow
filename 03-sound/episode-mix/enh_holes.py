# the words where Adobe's speech dips hardest against the camera: are these stop closures or real dropouts?
import sys,os
sys.path.insert(0,r"<scratch>")
import numpy as np
from PIL import Image,ImageDraw
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
D=r"<project>"
ch0=read_wav(r"<scratch>")[0][:,0].astype(np.float64)
E=read_wav(os.path.join(D,"enhanced_speech.wav"))[0][:,0].astype(np.float64)
A=[]
for l in open(r"<scratch>",encoding='utf8'):
    r=l.rstrip('\n').split('\t'); A.append(dict(i=int(r[0]),tin=float(r[2]),tout=float(r[3]),st=float(r[4])))
def src_time(t):
    for c in A:
        if c['tin']-1e-3<=t<c['tout']+1e-3: return t-c['st']
    return None
L=[(192.18,'four'),(133.88,'to'),(65.52,'people'),(242.52,'your'),(179.94,'certificate'),(170.32,'two'),(12.78,'two'),(155.68,'back'),(139.78,'keep'),(109.22,'before'),(80.76,'teleprompter'),(27.84,'but')]
PW,PH=600,190; im=Image.new("RGB",(PW*3,PH*4),(16,16,18)); d=ImageDraw.Draw(im)
eC,_=rms_ctrl(ch0,SR,5.0,hop_ms=1.0); eE,_=rms_ctrl(E,SR,5.0,hop_ms=1.0); LC=db(eC)+7.3; LE=db(eE)
for k,(t,nm) in enumerate(L):
    ts=src_time(t); x0=(k%3)*PW; y0=(k//3)*PH
    a=int((ts-.15)*1000); b=int((ts+.55)*1000); n=b-a
    d.rectangle([x0+2,y0+2,x0+PW-3,y0+PH-3],outline=(60,60,60)); d.text((x0+6,y0+5),f"{t:.2f} '{nm}'  orange camera +7.3 dB, white Adobe speech",fill=(200,200,200))
    for sig,col in ((LC,(240,150,50)),(LE,(235,235,235))):
        pts=[(x0+int(i/n*(PW-4))+2,y0+PH-4-int(np.clip((sig[a+i]+80)/80,0,1)*(PH-24))) for i in range(n)]
        d.line(pts,fill=col)
    x=x0+int(.15/.7*(PW-4))+2; d.line([(x,y0+18),(x,y0+PH-4)],fill=(200,70,70))
im.save(os.path.join(WORK,"view_holes.png")); print("ok")

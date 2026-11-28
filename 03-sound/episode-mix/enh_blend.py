# the take the voice chain works from: Adobe's speech plus half of its reverb stem, so the real room tail stays under the words. its background stem (hum, room noise) stays out
import sys,os
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
D=r"<project>"
E=read_wav(os.path.join(D,"adobe_enhance_speech","enhanced_speech.wav"))[0][:,0].astype(np.float64)
R=read_wav(os.path.join(D,"adobe_enhance_speech","reverb.wav"))[0][:,0].astype(np.float64)
x=E+R*undb(-6.0)
print("blend: peak",round(float(db(np.abs(x).max())),2),"LUFS",round(lufs(x,SR)[0],2),"length",len(x))
write_wav(os.path.join(D,"voice_enhanced_blend_48k.wav"),x,SR,bits=32)
print("done")

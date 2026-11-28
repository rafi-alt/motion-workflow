# the untouched full take from camera track 1, as 48k 24-bit mono, to feed Enhance Speech
import sys,os
sys.path.insert(0,r"<scratch>")
import numpy as np
from audiolib import *
x,sr=read_wav(r"<scratch>")
p=r"<project>"
write_wav(p,x,sr,bits=24,dither=False); print(p,os.path.getsize(p),len(x)/sr)

# the dialogue edit from the AE edit list, on its own so any take can be cut the same way. assemble(src) gives the whole timeline
import sys
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
A=[]
for l in open(r"<scratch>",encoding='utf8'):
    r=l.rstrip('\n').split('\t'); A.append(dict(i=int(r[0]),tin=float(r[2]),tout=float(r[3]),st=float(r[4])))
A.sort(key=lambda c:c['tin'])
# where one clip hands over to the next. the two pairs AE plays on top of each other switch in the room tone before the next word
SW={(68,69):55.046,(89,90):156.205}
def assemble(src):
    out=np.zeros(LEN)
    def level_at(c,t,ms=10):
        a=int((t-c['st'])*SR); b=a+int(SR*ms/1000); s=src[a:b]; return float(db(np.sqrt(np.mean(s*s))+1e-12))
    for k,c in enumerate(A):
        ts=c['tin']; te=c['tout']; fi=fo=0.020
        if k:
            p=A[k-1]; ts=SW.get((p['i'],c['i']),c['tin'])
            if ts-p['tout']<=1e-3:   # touching or overlapping
                quiet=max(level_at(c,ts-.005),level_at(p,ts-.005))<-42
                fi=0.020 if quiet else 0.006
        if k<len(A)-1:
            q=A[k+1]; te=SW.get((c['i'],q['i']),q['tin']) if q['tin']-c['tout']<=1e-3 else c['tout']
            if q['tin']-c['tout']<=1e-3:
                quiet=max(level_at(c,te-.005),level_at(q,te-.005))<-42
                fo=0.020 if quiet else 0.006
        a=int(round(ts*SR)); b=min(LEN,int(round(te*SR))); off=int(round(-c['st']*SR))
        F0=int(fi*SR); F1=int(fo*SR); ia=max(0,a-F0//2); ib=min(LEN,b+F1//2)
        seg=src[ia+off:ib+off].copy()
        if len(seg)<ib-ia: seg=np.pad(seg,(0,ib-ia-len(seg)))
        env=np.ones(ib-ia); r0=ramp(F0); r1=ramp(F1)[::-1]; env[:F0]*=r0[:ib-ia]; env[-F1:]*=r1
        out[ia:ib]+=seg*env
    return out

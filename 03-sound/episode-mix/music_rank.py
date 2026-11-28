import json,sys
sys.stdout.reconfigure(encoding='utf8')
R=json.load(open(r"<scratch>",encoding='utf8'))
print(len(R),"tracks")
import numpy as np
for k in ('bpm','pulse','perc','voicetone','voiceall','sub','top','dyn'):
    v=np.array([r[k] for r in R]); print(k,"p10/50/90",np.round(np.percentile(v,[10,50,90]),2))
def score(r):
    b=r['bpm']; 
    tempo=1.0 if 80<=b<=115 or 135<=b<=175 else 0.4
    minor=r['rmi']-r['rma']
    s=0
    s+=2.0*(r['pulse']-0.25)            # a clear beat
    s+=2.0*(r['perc']-0.30)             # drums more than tones
    s+=-0.06*(r['voicetone']+9)         # not much melody in the speech band
    s+=0.04*(r['sub']+7)                # weight in the sub
    s+=0.03*(r['top']+20)               # hats that are not dull
    s+=0.6*minor                        # darker rather than sweet
    s+=-0.08*max(0,r['dyn']-1.5)
    s*=1 if tempo==1 else .7
    return s
for r in R: r['s']=round(score(r),3)
R.sort(key=lambda r:-r['s'])
print("rank  score bpm pulse perc vtone vall sub top dyn  key(min/maj r)  album / title dur")
for k,r in enumerate(R[:45]):
    print(f"{k+1:3d} {r['s']:+.2f} {r['bpm']:5.1f} {r['pulse']:.2f} {r['perc']:.2f} {r['voicetone']:5.1f} {r['voiceall']:5.1f} {r['sub']:5.1f} {r['top']:5.1f} {r['dyn']:.1f} {r['keymin']:>2}m{r['rmi']:.2f}/{r['keymaj']:>2}{r['rma']:.2f} {r['album']} / {r['title']} {r['dur']:.0f}")

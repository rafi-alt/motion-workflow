# the mapped shortlist read side by side: one line per four bars, plus a contact sheet of the pictures
import json,sys,os,glob
import numpy as np
from PIL import Image
sys.stdout.reconfigure(encoding='utf8')
D=r"<scratch>"
M=json.load(open(os.path.join(D,"full_map.json"),encoding='utf8'))
want=sys.argv[1:]
for k,r in M.items():
    if want and k not in want: continue
    print(f"## {k} {r['album']} / {r['title']} {r['dur']:.0f}s  {r['bpm']:.2f}bpm beat {r['beat']:.4f} ph {r['phase']:.3f} key {r['key'][:2]} side {r['side']}")
    rows=r['rows']; g=4
    line=[]
    for i in range(0,len(rows),g):
        s=rows[i:i+g]
        f=lambda n: np.mean([x[n] for x in s])
        print(f"  {s[0]['t']:6.1f} rms{f('rms'):5.0f} sub{f('sub'):4.0f} low{f('low'):4.0f} mid{f('mid'):4.0f} prs{f('prs'):4.0f} air{f('air'):4.0f} tone{f('tone'):4.0f} on{f('on'):5.1f} kick{f('lon'):5.1f}")
if not want:
    P=sorted(glob.glob(os.path.join(D,"full_pics","*.png")))
    W=700;H=120
    c=Image.new("RGB",(W*2+10,(H+6)*((len(P)+1)//2)),(10,10,12))
    for n,p in enumerate(P):
        im=Image.open(p).resize((W,H)); c.paste(im,((n%2)*(W+10),(n//2)*(H+6)))
    c.save(os.path.join(D,"full_sheet.png"))

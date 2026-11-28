# finish the print folder: cue sheet next to the master, counts for the notes, the same clean top on the fallback master
import sys,os,csv,json,shutil
sys.path.insert(0,r"<scratch>")
import numpy as np
from mixlib import *
sys.stdout.reconfigure(encoding='utf8')
shutil.copy2(os.path.join(WORK,"cue_sheet.csv"),os.path.join(OUT,"EP1_sfx_cue_sheet.csv"))
rows=list(csv.DictReader(open(os.path.join(WORK,"cue_sheet.csv"),encoding='utf-8-sig')))
print("cue sheet columns",list(rows[0].keys()))
k=[c for c in rows[0].keys() if c.lower() in ("file","source","sfx","path")]; print("file column",k)
fl=[r[k[0]] for r in rows]; print("sounds",len(rows),"files",len(set(fl)))
print("botanica",sum(1 for x in fl if 'bitanica' in x.lower() or 'botanica' in x.lower()),"filmkid",sum(1 for x in fl if 'filmkid' in x.lower() or 'whoosh' in x.lower()))
print("first rows",rows[:2])
p=os.path.join(OUT,"alt","EP1_soundtrack_MASTER_localvoice_48k24.wav")
x,fs=read_wav(p); x=x.astype(np.float64); print("fallback before: first 300 ms peak",round(float(db(np.abs(x[:int(.3*SR)]).max()+1e-12)),1))
print("music and sfx in the first 300 ms: ",round(float(db(np.abs(read_wav(os.path.join(OUT,"stems","EP1_stem_MX_music.wav"))[0][:int(.32*SR)]).max()+1e-12)),1),round(float(db(np.abs(read_wav(os.path.join(OUT,"stems","EP1_stem_FX_sfx.wav"))[0][:int(.32*SR)]).max()+1e-12)),1))
m0=int(.300*SR); m1=int(.315*SR); x[:m0]=0; x[m0:m1]*=ramp(m1-m0)[:,None]
write_wav(p,x,fs,bits=24); print("fallback after: first 300 ms peak",round(float(db(np.abs(read_wav(p)[0][:int(.3*SR)]).max()+1e-12)),1),"LUFS",round(lufs(x,fs)[0],2))
W=json.load(open(os.path.join(WORK,"dx_words.json"),encoding='utf8')); M=json.load(open(os.path.join(WORK,"master_words_enh.json"),encoding='utf8'))
print("ref 253-255:",[w['w'] for w in W if 253<=w['s']<=255]); print("master 253-255:",[w['w'] for w in M if 253<=w['s']<=255])
print("done")

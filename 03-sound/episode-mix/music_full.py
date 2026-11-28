# the shortlist in full, from the public stream, each in music_web\full\NNN.mp3. stream links carry a time stamp, so if one has gone stale the album page is read again
import json,os,subprocess,sys,re,html,time
sys.stdout.reconfigure(encoding='utf8')
D=r"<scratch>"; O=os.path.join(D,"full"); os.makedirs(O,exist_ok=True)
R=json.load(open(os.path.join(D,"bc_tracks.json"),encoding='utf8'))
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
WANT=[l.strip() for l in open(sys.argv[1],encoding='utf8') if l.strip() and not l.startswith('#')]
idx={}
for i,r in enumerate(R):
    if 'StreamBeats' in r['album']: continue
    idx[(r['album'].lower(),r['title'].lower())]=i
out={}
for w in WANT:
    a,t=[s.strip() for s in w.split('/',1)]
    i=idx.get((a.lower(),t.lower()))
    if i is None: print("not found",w); continue
    r=R[i]; p=os.path.join(O,f"{i:03d}.mp3"); out[i]=dict(album=r['album'],title=r['title'],dur=r['dur'],page=r['page'],file=p)
    if os.path.exists(p) and os.path.getsize(p)>r['dur']*15000: continue
    subprocess.run(["curl.exe","-sL","-m","90","-A",UA,"-o",p,r['url']])
    print(i,w,os.path.getsize(p) if os.path.exists(p) else 0,flush=True)
    time.sleep(.3)
json.dump(out,open(os.path.join(D,"full.json"),"w",encoding='utf8'),ensure_ascii=False,indent=0)
print("files",len(out))

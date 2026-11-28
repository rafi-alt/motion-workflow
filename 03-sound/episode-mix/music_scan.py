# for each candidate: the middle of the public stream, 50 s or so, enough to judge drums, bass and how busy the voice band is. writes music_web\scan\*.mp3
import json,os,subprocess,sys,time
D=r"<scratch>"; O=os.path.join(D,"scan"); os.makedirs(O,exist_ok=True)
R=json.load(open(os.path.join(D,"bc_tracks.json"),encoding='utf8'))
n=0
for i,r in enumerate(R):
    if 'StreamBeats' in r['album'] or not r['url']: continue   # the album with the artist's name in the title is the synthwave Midnight
    p=os.path.join(O,f"{i:03d}.mp3")
    if os.path.exists(p) and os.path.getsize(p)>200000: continue
    a=int(16000*40); b=int(16000*92)
    subprocess.run(["curl.exe","-sL","-m","40","-r",f"{a}-{b}","-o",p,r['url']])
    n+=1
    if n%25==0: print(n,flush=True)
    time.sleep(.25)
print("fetched",n)

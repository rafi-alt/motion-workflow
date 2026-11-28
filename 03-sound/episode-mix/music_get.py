# download licensed stock wavs with curl (python's urllib hung here): each into its own new, empty folder. urls come from a json file that is deleted once all arrive
import sys,os,json,re,subprocess,urllib.parse
sys.stdout.reconfigure(encoding='utf8')
J=r"<scratch>"
BASE=r"<project>"
U=json.load(open(J,encoding='utf8')); jobs=[]
for aid,url in U.items():
    d=os.path.join(BASE,aid); os.makedirs(d,exist_ok=True)
    m=re.search(r'filename%3D%22(.+?)%22',url); name=urllib.parse.unquote(m.group(1)) if m else aid+".wav"
    name=re.sub(r'[^A-Za-z0-9._() &-]','_',name); p=os.path.join(d,name)
    if os.path.exists(p) and os.path.getsize(p)==0: os.remove(p)
    jobs.append((aid,p,subprocess.Popen(["curl.exe","-sS","-L","--retry","3","--max-time","1500","-o",p,url])))
ok=True
for aid,p,j in jobs:
    rc=j.wait(); sz=os.path.getsize(p) if os.path.exists(p) else -1; print(aid,os.path.basename(p),"rc",rc,"bytes",sz,flush=True); ok=ok and rc==0 and sz>0
if ok: os.remove(J)
print("all ok" if ok else "some failed")

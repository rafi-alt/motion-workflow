# usage: put_blocks.py <file> <blocksize> <url1> <url2> ...   PUT each block with curl, in parallel
import sys,os,subprocess
sys.stdout.reconfigure(encoding='utf8')
f,bs=sys.argv[1],int(sys.argv[2]); urls=sys.argv[3:]
T=r"<scratch>"; os.makedirs(T,exist_ok=True); jobs=[]
with open(f,'rb') as h:
    for i,u in enumerate(urls):
        b=h.read(bs)
        if not b: print("no data for block",i); break
        p=os.path.join(T,f"b{i}.bin"); open(p,'wb').write(b)
        jobs.append((i,p,subprocess.Popen(["curl.exe","-sS","-L","-T",p,"-H","Content-Type: audio/wav","-o","NUL","-w","%{http_code} %{size_upload} %{speed_upload}",u],stdout=subprocess.PIPE,text=True)))
    rest=h.read(1)
ok=True
for i,p,j in jobs:
    out,_=j.communicate(); print("block",i,"rc",j.returncode,out,flush=True); ok=ok and j.returncode==0 and out.startswith("20"); os.remove(p)
print("leftover bytes" if rest else "all bytes sent", "OK" if ok else "FAILED")

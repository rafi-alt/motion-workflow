# does Premiere expose Enhance Speech to scripting? look for the names around it in the app binary and its script/type files
import mmap,re,sys,os,glob
sys.stdout.reconfigure(encoding='utf8')
R=r"D:\adobe apps\Adobe Premiere Pro 2026"
p=os.path.join(R,"Adobe Premiere Pro.exe"); seen=set()
with open(p,'rb') as f:
    m=mmap.mmap(f.fileno(),0,access=mmap.ACCESS_READ)
    for h in re.finditer(rb'[ -~]{0,70}[Ee]nhance_?[Ss]peech[ -~]{0,70}',m):
        s=h.group(0).decode('ascii','ignore')
        if s not in seen: seen.add(s)
    m.close()
print("exe strings:",len(seen))
for s in sorted(seen)[:70]: print(" ",s)
hits=[]
for pat in ("**/*.dll",):
    for d in glob.glob(os.path.join(R,"*.dll")):
        try:
            if os.path.getsize(d)>400_000_000: continue
            with open(d,'rb') as f:
                m=mmap.mmap(f.fileno(),0,access=mmap.ACCESS_READ)
                if m.find(b'EnhanceSpeech')>=0 or m.find(b'enhanceSpeech')>=0: hits.append(os.path.basename(d))
                m.close()
        except Exception: pass
print("dlls mentioning it:",hits[:40])

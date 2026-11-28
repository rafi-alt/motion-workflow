# list every album on the StreamBeats Bandcamp page, read each album page's public track data. writes music_web\bc_tracks.json
import sys,os,re,json,html,subprocess,time
sys.stdout.reconfigure(encoding='utf8')
D=r"<scratch>"
UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
def get(u,fn):
    p=os.path.join(D,fn)
    if not os.path.exists(p) or os.path.getsize(p)<5000:
        subprocess.run(["curl.exe","-sL","-m","30","-A",UA,"-o",p,u]); time.sleep(.6)
    return open(p,encoding='utf8',errors='replace').read()
root=open(os.path.join(D,"bc_root.html"),encoding='utf8',errors='replace').read()
data=re.search(r'data-client-items="([^"]+)"',root)
albums=[]
for m in re.finditer(r'<li[^>]*data-item-id="(album|track)-(\d+)"[^>]*>(.*?)</li>',root,flags=re.S):
    a=re.search(r'href="([^"]+)"',m.group(3)); t=re.search(r'<p class="title">(.*?)</p>',m.group(3),flags=re.S)
    if a and t: albums.append((html.unescape(re.sub(r'\s+',' ',re.sub(r'<[^>]+>',' ',t.group(1)))).strip(),a.group(1)))
if data:
    for it in json.loads(html.unescape(data.group(1))):
        albums.append((it.get('title'),it.get('page_url')))
seen=set(); A=[]
for t,u in albums:
    if u and u not in seen: seen.add(u); A.append((t,u))
print("items on page",len(A))
for t,u in A: print(" ",t,u)
want=set(sys.argv[1:])
rows=[]
for t,u in A:
    if not u.startswith('/album'): continue
    if want and not any(w.lower() in t.lower() for w in want): continue
    s=get("https://streambeats.bandcamp.com"+u,"bc_"+re.sub(r'\W','_',u)+".html")
    m=re.search(r'data-tralbum="([^"]+)"',s)
    if not m: print("no data",t); continue
    d=json.loads(html.unescape(m.group(1)))
    meta=re.search(r'<meta name="description" content="([^"]*)"',s)
    cur=d.get('current',{})
    tags=[html.unescape(x) for x in re.findall(r'class="tag"[^>]*>([^<]+)<',s)]
    print(t,"| tracks",len(d.get('trackinfo',[])),"| price",cur.get('minimum_price'),"free",d.get('freeDownloadPage'),"| tags",tags[:10])
    for tr in d.get('trackinfo',[]):
        f=(tr.get('file') or {}).get('mp3-128')
        rows.append(dict(album=t,title=tr.get('title'),dur=tr.get('duration'),url=f,page=tr.get('title_link'),album_url=u))
json.dump(rows,open(os.path.join(D,"bc_tracks.json"),"w",encoding='utf8'),ensure_ascii=False,indent=0)
print("tracks",len(rows))

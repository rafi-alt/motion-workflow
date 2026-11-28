# usage: web_text.py <html file> [max chars]   page text and links, as data to read
import sys,re,html
sys.stdout.reconfigure(encoding='utf8')
s=open(sys.argv[1],encoding='utf8',errors='replace').read()
mx=int(sys.argv[2]) if len(sys.argv)>2 else 6000
links=re.findall(r'href="([^"]+)"',s)
media=sorted(set(re.findall(r'https?://[^"\'\s\\]+?\.(?:mp3|wav|m4a|ogg|flac|zip)[^"\'\s\\]*',s)))
b=re.sub(r'(?is)<(script|style)[^>]*>.*?</\1>',' ',s); b=re.sub(r'(?s)<[^>]+>',' ',b); b=html.unescape(b); b=re.sub(r'\s+',' ',b)
print(b[:mx]); print("\nLINKS",len(links)); print("\n".join(sorted(set(l for l in links if not l.startswith('#')))[:80])); print("\nMEDIA",len(media)); print("\n".join(media[:60]))

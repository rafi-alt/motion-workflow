# usage: sfx_v4_detail.py <regex on category or name> [max dur]   full numbers for the matching sounds in Botanica v4
import json,re,os,sys
sys.stdout.reconfigure(encoding='utf8')
R=json.load(open(r"<scratch>",encoding='utf8'))
rx=re.compile(sys.argv[1],re.I); mx=float(sys.argv[2]) if len(sys.argv)>2 else 1e9
last=None
for r in R:
    d=os.path.dirname(r['rel']).split(os.sep,1)[-1].encode('ascii','ignore').decode().strip()
    if not (rx.search(d) or rx.search(r['name'])) or r['dur']>mx: continue
    if d!=last: print("##",d); last=d
    print(f"{r['name'][:-4][:44]:44} d{r['dur']:.2f} on{r['on']:.2f} tp{r['tpk']:.2f} end{r['end']:.2f} dec{r['dec']:.2f} pk{r['peak']:.0f} cen{r['cen']} f0{r['f0']} lo{r['lo']:.2f} mi{r['mi']:.2f} hm{r['hm']:.2f} hi{r['hi']:.2f} fl{r['flat']:.2f}")

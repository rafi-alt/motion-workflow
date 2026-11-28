# find the most seamless bar positions for each planned music edit
import sys,json
import numpy as np
sys.stdout.reconfigure(encoding='utf8')
Z=np.load(r"<scratch>"); C=Z['chroma']; B=Z['bands']; L=Z['L']
G=json.load(open(r"<scratch>")); beat=G['beat']; ph=G['phase']
T=lambda b: ph+b*beat
def dist(a,b,n=4):
    # how different n beats from a are from n beats from b: harmony + spectrum + level
    ch=np.mean([1-np.dot(C[a+k],C[b+k]) for k in range(n)])
    bd=np.mean(np.abs(B[a:a+n]-B[b:b+n]))/10
    lv=abs(L[a:a+n].mean()-L[b:b+n].mean())/3
    return ch*3+bd+lv
def search(lo,hi,span,name,delta,topn=6):
    # span>0: remove span beats starting at i (play ..i-1 then i+span..). span<0: repeat -span beats (play ..i-1 then i+span..)
    res=[]
    for i in range(lo,hi,4):
        j=i+span
        if j<4 or j+8>=len(L) or i+8>=len(L): continue
        c=dist(i,j,4)+dist(i-4,j-4,4)
        res.append((c,i,j))
    res.sort()
    print(f"\n{name}  (beats {lo}-{hi}, jump {span:+d})")
    for c,i,j in res[:topn]:
        print(f"  cost {c:5.2f}  out at b{i} t{T(i):7.3f} -> in at b{j} t{T(j):7.3f}   picture {T(i)+delta:7.3f}   levels {L[i-2:i+2].mean():.1f}/{L[j-2:j+2].mean():.1f}")
search(8,92,-4,"A: repeat one bar",1.306)
search(100,190,8,"B: remove two bars",4.856)
search(248,292,4,"C: remove one bar",0.697)
search(476,500,16,"End: remove four bars",-1.382)
search(476,497,12,"End alt: remove three bars",-1.382)

# usage: mp4_edits.py <mp4>   the edit lists and first timestamps of each track: does a player skip the AAC priming?
import sys,struct
import av
sys.stdout.reconfigure(encoding='utf8')
p=sys.argv[1]; d=open(p,'rb').read()
def boxes(a,b,depth=0,path=""):
    i=a
    while i+8<=b:
        sz,tp=struct.unpack('>I4s',d[i:i+8]); tp=tp.decode('latin1'); h=8
        if sz==1: sz=struct.unpack('>Q',d[i+8:i+16])[0]; h=16
        if sz==0: sz=b-i
        if sz<8: break
        q=path+"/"+tp
        if tp in('moov','trak','edts','mdia','minf','stbl'): boxes(i+h,i+sz,depth+1,q)
        elif tp=='elst':
            v=d[i+h]; n=struct.unpack('>I',d[i+h+4:i+h+8])[0]; j=i+h+8; es=[]
            for _ in range(n):
                if v==1: dur,mt=struct.unpack('>Qq',d[j:j+16]); j+=20
                else: dur,mt=struct.unpack('>Ii',d[j:j+8]); j+=12
                es.append((dur,mt))
            print(q,"entries (segment duration, media time):",es)
        elif tp=='mdhd':
            v=d[i+h]; ts=struct.unpack('>I',d[i+h+(20 if v==1 else 12):i+h+(24 if v==1 else 16)])[0]; print(q,"timescale",ts)
        elif tp=='hdlr': print(q,d[i+h+8:i+h+12].decode('latin1'))
        elif tp=='mvhd':
            v=d[i+h]; ts=struct.unpack('>I',d[i+h+(20 if v==1 else 12):i+h+(24 if v==1 else 16)])[0]; print(q,"movie timescale",ts)
        i+=sz
boxes(0,len(d))
c=av.open(p)
for s in c.streams: print(s.type,"start_time",s.start_time,"time_base",s.time_base,"duration",s.duration)
fa=None; fv=None
for pk in c.demux():
    if pk.pts is None: continue
    if pk.stream.type=='audio' and fa is None: fa=float(pk.pts*pk.stream.time_base)
    if pk.stream.type=='video' and fv is None: fv=float(pk.pts*pk.stream.time_base)
    if fa is not None and fv is not None: break
print("first packet times: audio",fa,"video",fv)
c.close()

# shared audio helpers: wav read/write, decode via PyAV, loudness (BS.1770), fft filters
import struct, os, numpy as np

def wav_info(path):
    fmt=None; data=None; size=os.path.getsize(path)
    with open(path,'rb') as f:
        h=f.read(12)
        if len(h)<12 or h[:4] not in (b'RIFF',b'RF64') or h[8:12]!=b'WAVE': raise ValueError('not a wav: '+path)
        while True:
            ch=f.read(8)
            if len(ch)<8: break
            cid,sz=struct.unpack('<4sI',ch); pos=f.tell()
            if cid==b'fmt ':
                b=f.read(min(sz,40)); tag,nch,sr,br,ba,bits=struct.unpack('<HHIIHH',b[:16])
                if tag==0xFFFE and len(b)>=26: tag=struct.unpack('<H',b[24:26])[0]
                fmt=(tag,nch,sr,ba,bits)
            elif cid==b'data':
                data=(pos,min(sz,size-pos))
                if fmt: break
            f.seek(pos+sz+(sz&1))
    if not fmt or not data: raise ValueError('no fmt/data: '+path)
    tag,nch,sr,ba,bits=fmt
    return dict(tag=tag,ch=nch,sr=sr,ba=ba,bits=bits,offset=data[0],bytes=data[1],frames=data[1]//ba)

def read_wav(path):
    i=wav_info(path)
    with open(path,'rb') as f:
        f.seek(i['offset']); raw=f.read(i['frames']*i['ba'])
    t,b,c=i['tag'],i['bits'],i['ch']
    if t==3: x=np.frombuffer(raw,dtype='<f4' if b==32 else '<f8').astype(np.float32)
    elif b==16: x=np.frombuffer(raw,dtype='<i2').astype(np.float32)/32768.0
    elif b==24:
        a=np.frombuffer(raw,dtype=np.uint8).reshape(-1,3)
        v=(a[:,0].astype(np.int32)|(a[:,1].astype(np.int32)<<8)|(a[:,2].astype(np.int32)<<16))
        v=np.where(v>=1<<23,v-(1<<24),v); x=v.astype(np.float32)/8388608.0
    elif b==32: x=(np.frombuffer(raw,dtype='<i4').astype(np.float64)/2147483648.0).astype(np.float32)
    elif b==8: x=(np.frombuffer(raw,dtype=np.uint8).astype(np.float32)-128)/128.0
    else: raise ValueError('bits %d'%b)
    return x.reshape(-1,c), i['sr']

def write_wav(path,x,sr,bits=24,dither=True,seed=1):
    # x float (n,ch) or (n,). 24-bit PCM with TPDF dither, or 32-bit float
    x=np.asarray(x,dtype=np.float64)
    if x.ndim==1: x=x[:,None]
    n,c=x.shape
    os.makedirs(os.path.dirname(path),exist_ok=True)
    if bits==32:
        raw=x.astype('<f4').tobytes(); tag,ba=3,4*c
    else:
        v=x*8388607.0
        if dither:
            r=np.random.default_rng(seed); v=v+r.random(v.shape)-r.random(v.shape)
        v=np.clip(np.round(v),-8388608,8388607).astype(np.int32)
        b=np.empty((n*c,3),dtype=np.uint8); f=v.reshape(-1)
        b[:,0]=f&255; b[:,1]=(f>>8)&255; b[:,2]=(f>>16)&255
        raw=b.tobytes(); tag,ba=1,3*c
    with open(path,'wb') as f:
        f.write(b'RIFF'+struct.pack('<I',36+len(raw))+b'WAVEfmt '+struct.pack('<IHHIIHH',16,tag,c,sr,sr*ba,ba,ba*8//c))
        f.write(b'data'+struct.pack('<I',len(raw))); f.write(raw)

def decode_any(path,sr=48000,stream=0,layout='stereo'):
    # decode any audio file through PyAV to float32 (n,ch) at sr
    import av
    out=[]
    with av.open(path) as c:
        st=c.streams.audio[stream]
        rs=av.AudioResampler(format='fltp',layout=layout,rate=sr)
        for p in c.demux(st):
            for fr in p.decode():
                for o in rs.resample(fr): out.append(o.to_ndarray())
        for o in rs.resample(None): out.append(o.to_ndarray())
    return np.concatenate(out,axis=1).T.astype(np.float32)

def db(v): return 20*np.log10(np.maximum(v,1e-12))
def undb(d): return 10.0**(np.asarray(d)/20.0)

def fftconv(x,h):
    # linear convolution along axis 0, same length as x (h aligned at index 0)
    x=np.asarray(x); n=x.shape[0]+len(h)-1
    N=1<<int(np.ceil(np.log2(n)))
    H=np.fft.rfft(h,N)
    if x.ndim==1: return np.fft.irfft(np.fft.rfft(x,N)*H,N)[:x.shape[0]]
    return np.stack([np.fft.irfft(np.fft.rfft(x[:,i],N)*H,N)[:x.shape[0]] for i in range(x.shape[1])],axis=1)

def biquad_coefs(kind,f,sr,q=0.707,gain=0.0):
    # RBJ cookbook
    A=10**(gain/40.0); w=2*np.pi*f/sr; cw,sw=np.cos(w),np.sin(w); al=sw/(2*q)
    if kind=='lp': b=[(1-cw)/2,1-cw,(1-cw)/2]; a=[1+al,-2*cw,1-al]
    elif kind=='hp': b=[(1+cw)/2,-(1+cw),(1+cw)/2]; a=[1+al,-2*cw,1-al]
    elif kind=='bell': b=[1+al*A,-2*cw,1-al*A]; a=[1+al/A,-2*cw,1-al/A]
    elif kind=='ls':
        s=2*np.sqrt(A)*al
        b=[A*((A+1)-(A-1)*cw+s),2*A*((A-1)-(A+1)*cw),A*((A+1)-(A-1)*cw-s)]
        a=[(A+1)+(A-1)*cw+s,-2*((A-1)+(A+1)*cw),(A+1)+(A-1)*cw-s]
    elif kind=='hs':
        s=2*np.sqrt(A)*al
        b=[A*((A+1)+(A-1)*cw+s),-2*A*((A-1)+(A+1)*cw),A*((A+1)+(A-1)*cw-s)]
        a=[(A+1)-(A-1)*cw+s,2*((A-1)-(A+1)*cw),(A+1)-(A-1)*cw-s]
    else: raise ValueError(kind)
    return np.array(b)/a[0],np.array(a)/a[0]

def eq_response(bands,sr,nfft):
    # complex frequency response of a cascade of biquads on rfft bins
    z=np.exp(-1j*2*np.pi*np.arange(nfft//2+1)/nfft); H=np.ones(nfft//2+1,dtype=complex)
    for kind,f,q,g in bands:
        b,a=biquad_coefs(kind,f,sr,q,g)
        H*=(b[0]+b[1]*z+b[2]*z*z)/(a[0]+a[1]*z+a[2]*z*z)
    return H

def apply_eq(x,bands,sr):
    # minimum-phase cascade, applied exactly in the frequency domain (same phase as analog-style IIR)
    x=np.asarray(x,dtype=np.float64); n=x.shape[0]; N=1<<int(np.ceil(np.log2(n+sr)))
    H=eq_response(bands,sr,N)
    if x.ndim==1: return np.fft.irfft(np.fft.rfft(x,N)*H,N)[:n]
    return np.stack([np.fft.irfft(np.fft.rfft(x[:,i],N)*H,N)[:n] for i in range(x.shape[1])],axis=1)

def k_weight(x,sr):
    # BS.1770 K-weighting: pre-filter (high shelf) + RLB high-pass
    return apply_eq(x,[('hs',1681.974450955533,0.7071752369554196,3.999843853973347),('hp',38.13547087602444,0.5003270373238773,0.0)],sr)

def lufs(x,sr):
    # integrated loudness with the -70 / -10 gates; returns (I, LRA-ish short-term list per 400ms block)
    x=np.asarray(x,dtype=np.float64)
    if x.ndim==1: x=x[:,None]
    k=k_weight(x,sr); hop=int(sr*0.1); win=int(sr*0.4); e=np.sum(k*k,axis=1); c=np.concatenate([[0.0],np.cumsum(e)])
    st=np.arange(0,max(1,len(e)-win+1),hop); m=(c[st+win]-c[st])/win
    L=-0.691+10*np.log10(np.maximum(m,1e-15)); keep=L>-70
    if not keep.any(): return -99.0,L
    r=-0.691+10*np.log10(np.mean(m[keep]))-10; keep2=L>r
    if not keep2.any(): return -99.0,L
    return float(-0.691+10*np.log10(np.mean(m[keep2]))),L

def true_peak(x,over=4):
    # dBTP by band-limited 4x oversampling in blocks
    x=np.asarray(x,dtype=np.float64)
    if x.ndim==1: x=x[:,None]
    pk=0.0; B=1<<20
    for c in range(x.shape[1]):
        for s in range(0,x.shape[0],B-2048):
            b=x[s:s+B,c]
            if len(b)<8: continue
            X=np.fft.rfft(b); Y=np.zeros(len(b)*over//2+1,dtype=complex); Y[:len(X)]=X
            pk=max(pk,float(np.max(np.abs(np.fft.irfft(Y,len(b)*over)))*over))
    return 20*np.log10(max(pk,1e-12))

def env_rms(mono,sr,ms=10):
    w=max(1,int(sr*ms/1000)); e=mono*mono; c=np.concatenate([[0.0],np.cumsum(e)])
    n=len(mono)//w
    return np.sqrt(np.maximum((c[np.arange(1,n+1)*w]-c[np.arange(n)*w])/w,0)),w

# Checks an encode against the rendered frames (nothing is played): streams and tags, the box order (moov before mdat),
# bitrate per second, and the picture: every frame decoded and compared, in Y'CbCr, with the same conversion of its TIFF.
#   python verify_video.py <mp4> <frames dir> [first] [step]
import av, numpy as np, os, sys, struct
from PIL import Image

MP4, SRC = sys.argv[1], sys.argv[2]
FIRST = int(sys.argv[3]) if len(sys.argv) > 3 else 0
STEP = int(sys.argv[4]) if len(sys.argv) > 4 else 1
W, H = 2048, 1536

def boxes(path):
    out, f = [], open(path, "rb")
    size = os.path.getsize(path); pos = 0
    while pos < size:
        f.seek(pos); hd = f.read(16)
        n, t = struct.unpack(">I4s", hd[:8])
        if n == 1: n = struct.unpack(">Q", hd[8:16])[0]
        out.append((t.decode("latin1"), n)); pos += n if n else size
    f.close(); return out
top = boxes(MP4)
print("top-level boxes:", " ".join("%s(%d)" % b for b in top))
raw = open(MP4, "rb").read(min(os.path.getsize(MP4), 8 << 20))
mo = raw.find(b"moov")
for tag in (b"colr", b"elst", b"avcC", b"esds"):
    print("  %s in moov: %s" % (tag.decode(), raw.find(tag, mo) > 0))
k = raw.find(b"colr", mo)
if k > 0: print("  colr:", raw[k + 4: k + 8], struct.unpack(">HHH", raw[k + 8: k + 14]), "full range" if raw[k + 14] & 0x80 else "limited range")

c = av.open(MP4)
v = c.streams.video[0]; a = c.streams.audio[0] if c.streams.audio else None
x = v.codec_context
print("video: %s %s level %s, %dx%d %s, %s fps, %s frames, %.2f Mbit/s, tags range %s space %s prim %s trc %s" % (
    x.name, x.profile, getattr(x, "level", "?"), v.width, v.height, x.pix_fmt, v.average_rate, v.frames, (v.bit_rate or 0) / 1e6,
    x.color_range, x.colorspace, x.color_primaries, x.color_trc))
if a: print("audio: %s %s %d Hz %s, %.1f kbit/s, %s frames" % (a.codec_context.name, a.codec_context.profile, a.rate, a.layout.name, (a.bit_rate or 0) / 1e3, a.frames))
print("container: %.3f s, %.2f Mbit/s overall, %.1f MB" % (c.duration / 1e6, c.bit_rate / 1e6, os.path.getsize(MP4) / 1e6))

# bitrate per second, from the video packets
sec = {}
for p in c.demux(v):
    if p.size and p.pts is not None:
        s = int(float(p.pts * p.time_base)); sec[s] = sec.get(s, 0) + p.size * 8
mb = [sec[s] / 1e6 for s in sorted(sec)]
print("video Mbit/s per second: mean %.1f, min %.1f, max %.1f (second %d)" % (np.mean(mb), min(mb), max(mb), sorted(sec)[int(np.argmax(mb))]))
c.close()

def rgba(path):
    tg = Image.open(path).tag_v2
    with open(path, "rb") as fh:
        parts = []
        for o, n in zip(tg[273], tg[279]):
            fh.seek(o); parts.append(fh.read(n))
    return np.frombuffer(b"".join(parts), np.uint8).reshape(H, W, 4)
KR, KB = 0.2126, 0.0722; KG = 1 - KR - KB
def sub420(cc):
    left = np.concatenate([cc[:, :1], cc[:, 1:-1:2]], axis=1)
    h = (left + 2.0 * cc[:, 0::2] + cc[:, 1::2]) * 0.25
    return (h[0::2] + h[1::2]) * 0.5
def ref_planes(path):
    f = rgba(path)[..., :3].astype(np.float32); r, g, b = f[..., 0], f[..., 1], f[..., 2]
    y = KR * r + KG * g + KB * b
    return (np.clip(np.rint(16 + y * 219 / 255), 0, 255), np.clip(np.rint(128 + sub420((b - y) * (0.5 / (1 - KB))) * 224 / 255), 0, 255),
            np.clip(np.rint(128 + sub420((r - y) * (0.5 / (1 - KR))) * 224 / 255), 0, 255))
def psnr(a, b):
    m = np.mean((a.astype(np.float64) - b) ** 2); return 99.0 if m == 0 else 10 * np.log10(255 ** 2 / m)

c = av.open(MP4); res = []
for i, fr in enumerate(c.decode(video=0)):
    if i % STEP: continue
    ys = [np.asarray(fr.planes[p]).reshape(-1)[: (W if p == 0 else W // 2) * (H if p == 0 else H // 2)] for p in range(3)]
    # planes may carry line padding: read them row by row through to_ndarray instead
    yuv = fr.to_ndarray()          # (H*3/2, W) for yuv420p
    Y = yuv[:H]; U = yuv[H: H + H // 4].reshape(H // 2, W // 2); V = yuv[H + H // 4:].reshape(H // 2, W // 2)
    rY, rU, rV = ref_planes(os.path.join(SRC, "f_%05d.tif" % (FIRST + i)))
    res.append((FIRST + i, psnr(Y, rY), psnr(U, rU), psnr(V, rV), int(np.abs(Y.astype(int) - rY).max())))
c.close()
r = np.array(res)
print("compared %d frames: PSNR Y mean %.2f min %.2f (frame %d), U mean %.2f min %.2f, V mean %.2f min %.2f; worst luma error %d codes" % (
    len(r), r[:, 1].mean(), r[:, 1].min(), int(r[np.argmin(r[:, 1]), 0]), r[:, 2].mean(), r[:, 2].min(), r[:, 3].mean(), r[:, 3].min(), int(r[:, 4].max())))

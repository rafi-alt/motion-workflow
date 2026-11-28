# Encodes the film's full-size frames (After Effects, aerender, Best Settings, 8-bit TIFF) and its printed sound into
# one H.264 that an iPad plays in hardware: High profile, level 5.1, 8-bit 4:2:0, BT.709 limited range (tagged 1-1-1,
# as the previews were), CRF 10 on x264's "slower" preset with adaptive quantisation tuned for dark frames, peaks
# capped at 120 Mbps; AAC-LC 320 kbps, 48 kHz stereo, as the earlier finals. Nothing is played.
#   python encode_final.py <frames dir> <sound wav> <out.mp4> [first count]     (first/count only for a test)
import av, numpy as np, os, sys, time
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

SRC, AUD, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
FIRST = int(sys.argv[4]) if len(sys.argv) > 4 else 0
N = int(sys.argv[5]) if len(sys.argv) > 5 else 1470
W, H, FPS = 2048, 1536, 30
if os.path.exists(OUT):
    sys.exit("REFUSED: " + OUT + " already exists")
frames = [os.path.join(SRC, "f_%05d.tif" % (FIRST + i)) for i in range(N)]
missing = [f for f in frames if not os.path.exists(f)]
if missing:
    sys.exit("MISSING %d frames, first %s" % (len(missing), missing[0]))

def rgba(path):
    # aerender's "TIFF Sequence with Alpha": uncompressed, chunky RGBA, 8 bits a sample; the header's length varies.
    tg = Image.open(path).tag_v2
    assert tg[258] == (8, 8, 8, 8) and tg[259] == 1 and tg[256] == W and tg[257] == H, path
    with open(path, "rb") as fh:
        parts = []
        for o, c in zip(tg[273], tg[279]):
            fh.seek(o); parts.append(fh.read(c))
    return np.frombuffer(b"".join(parts), np.uint8).reshape(H, W, 4)

KR, KB = 0.2126, 0.0722
KG = 1.0 - KR - KB
def sub420(c):
    # 4:2:0 with chroma sited as H.264 assumes by default (type 0): [1 2 1]/4 across on even columns, [1 1]/2 down.
    left = np.concatenate([c[:, :1], c[:, 1:-1:2]], axis=1)
    h = (left + 2.0 * c[:, 0::2] + c[:, 1::2]) * 0.25
    return (h[0::2] + h[1::2]) * 0.5

def load(i):
    a = rgba(frames[i])
    amin = int(a[..., 3].min())
    f = a[..., :3].astype(np.float32)          # all opaque in this film (checked); RGB is the picture as AE shows it
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    y = KR * r + KG * g + KB * b
    cb = (b - y) * (0.5 / (1.0 - KB))
    cr = (r - y) * (0.5 / (1.0 - KR))
    Y = np.clip(np.rint(16.0 + y * (219.0 / 255.0)), 0, 255).astype(np.uint8)
    U = np.clip(np.rint(128.0 + sub420(cb) * (224.0 / 255.0)), 0, 255).astype(np.uint8)
    V = np.clip(np.rint(128.0 + sub420(cr) * (224.0 / 255.0)), 0, 255).astype(np.uint8)
    return np.concatenate([Y, U.reshape(H // 4, W), V.reshape(H // 4, W)]), amin

tmp = OUT[:-4] + "_encoding.mp4"
if os.path.exists(tmp):
    sys.exit("REFUSED: " + tmp + " already exists")
out = av.open(tmp, "w", options={"movflags": "+faststart"})
vs = out.add_stream("libx264", rate=FPS)
vs.width, vs.height, vs.pix_fmt = W, H, "yuv420p"
vs.options = {
    "crf": "10", "preset": "slower", "profile": "high", "level": "5.1",
    "x264-params": "keyint=60:min-keyint=30:aq-mode=3:vbv-maxrate=120000:vbv-bufsize=240000:"
                   "colorprim=bt709:transfer=bt709:colormatrix=bt709:range=tv",
}
cc = vs.codec_context
for k, v in (("color_range", 1), ("colorspace", 1), ("color_primaries", 1), ("color_trc", 1)):   # MPEG range, BT.709
    try:
        setattr(cc, k, v)
    except Exception as e:
        print("couldn't set", k, e)
aus = out.add_stream("aac", rate=48000)
aus.layout, aus.bit_rate = "stereo", 320000

# The sound is encoded first and held, then muxed in step with the pictures so the file interleaves.
t0 = time.time()
src = av.open(AUD)
rs = av.AudioResampler(format="fltp", layout="stereo", rate=48000)
apk, nsamp = [], 0
for fr in src.decode(audio=0):
    for r in rs.resample(fr):
        nsamp += r.samples
        apk += aus.encode(r)
for r in rs.resample(None):
    nsamp += r.samples
    apk += aus.encode(r)
apk += aus.encode(None)
src.close()
print("sound: %d samples (%.3f s) in %d packets, first pts %s" % (nsamp, nsamp / 48000.0, len(apk), apk[0].pts), flush=True)

aj = 0
def mux_sound_to(t):
    global aj
    while aj < len(apk) and float(apk[aj].pts * apk[aj].time_base) <= t:
        out.mux(apk[aj]); aj += 1

amin_all, see_through = 255, []
pool = ThreadPoolExecutor(4)
q, nxt = deque(), 0
for i in range(N):
    while nxt < N and len(q) < 10:
        q.append(pool.submit(load, nxt)); nxt += 1
    yuv, amin = q.popleft().result()
    if amin < 255:
        see_through.append(FIRST + i)
    amin_all = min(amin_all, amin)
    vf = av.VideoFrame.from_ndarray(yuv, format="yuv420p")
    vf.pts = i
    for p in vs.encode(vf):
        out.mux(p)
    mux_sound_to(i / FPS + 0.5)
    if i % 100 == 0:
        print("frame %d, %.0f s" % (FIRST + i, time.time() - t0), flush=True)
for p in vs.encode(None):
    out.mux(p)
mux_sound_to(1e9)
out.close()
pool.shutdown()
os.replace(tmp, OUT)
print("frames with any see-through pixel: %d %s" % (len(see_through), see_through[:10]))
print("wrote %s, %.1f MB, in %.0f s" % (OUT, os.path.getsize(OUT) / 1e6, time.time() - t0))

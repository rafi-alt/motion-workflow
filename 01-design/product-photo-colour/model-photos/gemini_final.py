"""Finish a Gemini-generated page photo: upscale to 3000x3750, light sharpen and grain, sRGB ICC, and keep the AI-disclosure
labels (Gemini's C2PA manifest copied verbatim + IPTC DigitalSourceType in XMP). Writes the full file and a 1440x1800 web copy.
usage: gemini_final.py <gemini.jpg> <out_full.jpg>   (web copy goes to <dir>/web/<name>)"""
import sys, os, io, struct, numpy as np, cv2
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]
W, H = 3000, 3750
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
ICC = Image.open(R + 'label-v3/bag-brand-pdp-nineties-taupe-1_satin.jpg').info.get('icc_profile')

XMP = ('<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>'
       '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">'
       '<rdf:Description rdf:about="" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" '
       'Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia"/>'
       '</rdf:RDF></x:xmpmeta><?xpacket end="w"?>').encode('utf-8')

def segments(b):
    """(marker, raw bytes incl. FFxx + length) for the header segments before the first SOS"""
    i, out = 2, []
    while i < len(b) and b[i] == 0xFF and b[i + 1] != 0xDA:
        n = struct.unpack('>H', b[i + 2:i + 4])[0]; out.append((b[i + 1], b[i:i + 2 + n])); i += 2 + n
    return out

def with_labels(jpg, app11):
    """insert the C2PA APP11 segments after the last APPn segment of a fresh JPEG"""
    segs = segments(jpg); pos = 2
    for m, raw in segs:
        if 0xE0 <= m <= 0xEF: pos += len(raw)
        else: break
    return jpg[:pos] + b''.join(app11) + jpg[pos:]

src_bytes = open(SRC, 'rb').read()
app11 = [raw for m, raw in segments(src_bytes) if m == 0xEB]
print('C2PA segments copied:', len(app11), sum(len(r) for r in app11), 'bytes')

g = np.asarray(Image.open(SRC).convert('RGB').resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
g = g + 0.35 * (g - cv2.GaussianBlur(g, (0, 0), 1.6))                       # gentle unsharp after the 3.25x upscale
rng = np.random.default_rng(11)
n = cv2.GaussianBlur(rng.standard_normal((H, W)).astype(np.float32), (0, 0), 0.6) * 0.009
y = g.mean(2); g = g + (n * 4 * y * (1 - y))[..., None]                       # grain in the midtones, none in white
img = Image.fromarray((np.clip(g, 0, 1) * 255 + .5).astype(np.uint8))

if '--label' in sys.argv:
    # the real BAG BRAND letters (logo_fix3.py, T_GEO entry named after --label) on Gemini's blank tab.
    # The letters come from a sharp close-up; the tab here is Gemini's 922 px upscaled 3.25x, so the change is
    # softened (sigma --soften, default 0.7) to sit in the same focus as the leather round it.
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import tempfile, logo_fix3
    name = sys.argv[sys.argv.index('--label') + 1]
    sig = float(sys.argv[sys.argv.index('--soften') + 1]) if '--soften' in sys.argv else 0.7
    tmp = tempfile.mkdtemp(dir=os.environ.get('TEMP'))
    img.save(tmp + '/in.png')
    base = np.asarray(img).astype(np.float32) / 255
    full = logo_fix3.run(tmp + '/in.png', tmp + '/out.jpg', name, OUT[:-4] + '_label-check.png')
    d = cv2.GaussianBlur((full - base).astype(np.float32), (0, 0), sig)
    img = Image.fromarray((np.clip(base + d, 0, 1) * 255 + .5).astype(np.uint8))

def save(im, path, q):
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=q, subsampling=0, icc_profile=ICC, xmp=XMP)
    open(path, 'wb').write(with_labels(buf.getvalue(), app11)); print('saved', path, im.size)
save(img, OUT, 95)
web = os.path.join(os.path.dirname(OUT), 'web', os.path.basename(OUT))
os.makedirs(os.path.dirname(web), exist_ok=True)
save(img.resize((1440, 1800), Image.LANCZOS), web, 90)

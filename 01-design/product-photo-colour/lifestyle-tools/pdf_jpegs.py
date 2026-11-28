# Extracts the images of a ReportLab-style PDF (ASCII85 + DCT or Flate streams) without any PDF library.
# usage: python -I pdf_jpegs.py <file.pdf> <out_dir>
import base64, os, re, sys, zlib
from PIL import Image
pdf, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
data = open(pdf, "rb").read()
n = 0
for m in re.finditer(rb"<<((?:(?!>>\s*stream).){0,800}?)>>\s*stream\r?\n", data, re.S):
    head = m.group(1)
    if b"/Image" not in head: continue
    start = m.end(); end = data.find(b"endstream", start); raw = data[start:end].strip()
    filters = re.findall(rb"/(ASCII85Decode|FlateDecode|DCTDecode)", head)
    for f in filters:
        if f == b"ASCII85Decode":
            raw = raw[2:] if raw.startswith(b"<~") else raw
            raw = base64.a85decode(re.sub(rb"\s", b"", raw.split(b"~>")[0]))
        elif f == b"FlateDecode": raw = zlib.decompress(raw)
    w = int(re.search(rb"/Width (\d+)", head).group(1)); h = int(re.search(rb"/Height (\d+)", head).group(1))
    n += 1; p = os.path.join(out, "pose-src-%02d.jpg" % n)
    if b"DCTDecode" in filters: open(p, "wb").write(raw)
    else:
        mode = "RGB" if b"DeviceRGB" in head else "L"
        Image.frombytes(mode, (w, h), raw).save(p, quality=95)
    print(p, w, h, [x.decode() for x in filters])
print(n, "image(s)")

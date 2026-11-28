# The bag packshots in refs\<CODE>\bag-*.jpg came from the shoot AVIFs, which are BT.2020 (nclx 9/1/9, no ICC) but were
# decoded as sRGB, so they read duller and more yellow than the bags (burgundy C23 h35 vs true C35 h29). This converts
# their primaries BT.2020 -> BT.709 in linear light (same matrix as model-photos-v28\scripts\bb_color.py) and keeps the
# originals in refs\_bt2020-misread\. Run once; it refuses to run twice.
import glob, os, shutil, sys
import numpy as np
from PIL import Image

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEEP = os.path.join(BASE, "refs", "_bt2020-misread")
M = np.array([[1.660491, -0.587641, -0.072850], [-0.124550, 1.132900, -0.008349], [-0.018151, -0.100579, 1.118730]])
if os.path.exists(KEEP):
    sys.exit("already converted (refs\_bt2020-misread exists)")
for f in sorted(glob.glob(os.path.join(BASE, "refs", "*", "bag-*.jpg"))):
    code = os.path.basename(os.path.dirname(f))
    os.makedirs(os.path.join(KEEP, code), exist_ok=True)
    shutil.copy2(f, os.path.join(KEEP, code, os.path.basename(f)))
    a = np.asarray(Image.open(f).convert("RGB")).astype(np.float64) / 255
    lin = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4) @ M.T
    lin = np.clip(lin, 0, 1)
    s = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)
    Image.fromarray((s * 255 + 0.5).astype(np.uint8)).save(f, quality=95, subsampling=0)
    print(code, os.path.basename(f))

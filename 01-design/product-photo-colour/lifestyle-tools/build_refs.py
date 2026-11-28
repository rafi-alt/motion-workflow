# Builds one reference folder per colourway: 3 real bag photos (studio front + 2 raw-shoot angles) and the
# approved v26 product-page model photo, all JPEG, long edge 1600 px. Also writes refs\true_colour.json, the colour
# targets for bagcolour.py / fixcolour.py.
#   python -I build_refs.py                  targets + images into refs\
#   python -I build_refs.py --targets-only   only refs\true_colour.json
#   python -I build_refs.py --out <dir>      images (and targets) into another folder, e.g. to compare first
#   python -I build_refs.py --model-only     only model.jpg (and targets); the bag images are left as they are
#
# True colour (26 Nov): the shoot AVIFs are BT.2020 primaries (nclx 9/1/9) with no ICC. Pillow's plain
# Image.open().convert("RGB") reads them as sRGB, so every coloured bag came out duller and more yellow/orange.
# Shoot photos now load through bb_color.load_real_srgb() (BT.2020 -> sRGB), the studio front comes from the true-colour
# packshots (bag-brand-studio-angles-shadows-v2), and the targets are medians of the real shoot, not of a packshot.
# (refs\ was first fixed in place by truecolour_refs.py at 05:35; this rebuilds the same from the sources, and the cream
# 90's front also loses the retouch drift the old packshot carried: ~3.5 L* lighter and ~3 C* duller than the shoot.)
import json, os, sys
import numpy as np, cv2
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bb_color import load_real_srgb, to_lab

ROOT = r"<project>"
SHOOT = ROOT + "/M & S/product photo"; STUDIO = ROOT + "/bag-brand-studio-angles-shadows-v2"
PDP = ROOT + "/bag-brand-model-photos-v28/final-v28"; REFS = ROOT + "/bag-brand-volume-i-lifestyle/refs"
# model.jpg = the true-colour product-page photo (v28, user OK 26 Nov; v26 carried the misread bag colours). The 90's
# taupe uses label-v3 (clean label) in the satin dress: the ribbed knit in final-v28 is retired.
MODEL_OVERRIDE = {"90T": ROOT + "/bag-brand-model-photos-v28/label-v3/bag-brand-pdp-nineties-taupe-1_satin.jpg"}
OUT = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else REFS
sets = {  # code: (studio folder, [raw shoot DSC], pdp name)
    "90T": ("nineties-cream",    ["02566", "02541"], "nineties-taupe"),
    "90K": ("nineties-black",    ["02497", "02488"], "nineties-black"),
    "MB":  ("line-b-black",    ["02248", "02262"], "line-b-black"),
    "MR":  ("line-b-burgundy", ["02166", "02132"], "line-b-burgundy"),
    "NO":  ("line-a-olive",       ["02736", "02744"], "line-a-olive"),
    "NT":  ("line-a-taupe",       ["02291", "02309"], "line-a-taupe"),
    "CB":  ("central-black",     ["02804", "02791"], "central-black"),
}
# white-background shoot photos per colourway, for the colour target (no hands, grey backdrops, close-ups, altered files)
TARGET_SHOTS = {
    "90T": ["02528", "02535", "02541", "02545", "02551", "02552", "02566", "02575"],
    "90K": ["02470", "02488", "02497", "02504", "02522"],
    "MB":  ["02241", "02248", "02258", "02262", "02271"],
    "MR":  ["02109", "02124", "02132", "02166"],
    "NO":  ["02708", "02719", "02732", "02736", "02740", "02744", "02766"],
    "NT":  ["02281", "02291", "02309", "03057", "03062"],
    "CB":  ["02790", "02791", "02795", "02804", "02849", "02854"],
}
files = {f.split(".")[0].replace("DSC", "").split("-")[0]: f for f in os.listdir(SHOOT)}


def obj_mask(Lab):
    L, C = Lab[..., 0], np.hypot(Lab[..., 1], Lab[..., 2])
    m = cv2.morphologyEx(((L < 88) | (C > 10)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8)
    return lb == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])


def target(code):
    """Median L*a*b* of the bag's leather in the real shoot (true colour), lightness p10-p85 so hardware highlights and
    deep shadow drop out. Line A taupe: smooth leather only (frames are sampled on it, not on the snakeskin)."""
    X = []
    for n in TARGET_SHOTS[code]:
        Lab = to_lab(load_real_srgb(os.path.join(SHOOT, files[n]))); m = obj_mask(Lab)
        if code == "NT":
            L = Lab[..., 0]; mu = cv2.blur(L, (9, 9)); sd = np.sqrt(np.maximum(cv2.blur(L * L, (9, 9)) - mu * mu, 0))
            m &= (sd < 2.0) & (L > 25) & (L < 80) & (np.hypot(Lab[..., 1], Lab[..., 2]) > 12)
        X.append(Lab[m])
    X = np.concatenate(X); lo, hi = np.percentile(X[:, 0], [10, 85]); c = (X[:, 0] > lo) & (X[:, 0] < hi)
    return [round(float(v), 2) for v in np.median(X[c], 0)]


def save(im, dst):
    im = im.convert("RGB"); im.thumbnail((1600, 1600), Image.LANCZOS); im.save(dst, quality=92); return im.size


os.makedirs(OUT, exist_ok=True)
tc = {code: target(code) for code in sets}
tc["_note"] = "L*a*b* (D65) medians of the real shoot, read BT.2020 -> sRGB. Written by tools/build_refs.py."
json.dump(tc, open(os.path.join(OUT, "true_colour.json"), "w"), indent=1)
for code in sets:
    print(code, "target L %.1f a %.1f b %.1f" % tuple(tc[code]))
if "--targets-only" in sys.argv:
    sys.exit()
for code, (studio, dsc, pdp) in sets.items():
    d = os.path.join(OUT, code); os.makedirs(d, exist_ok=True)
    if "--model-only" not in sys.argv:
        print(code, "bag-1-front", save(Image.open(f"{STUDIO}/{studio}/bag-brand-{studio}-1-front-0.jpg"), f"{d}/bag-1-front.jpg"))
        for i, n in enumerate(dsc, 2):
            rgb = (load_real_srgb(os.path.join(SHOOT, files[n])) * 255 + 0.5).clip(0, 255).astype(np.uint8)
            print(code, f"bag-{i}-DSC{n}", save(Image.fromarray(rgb), f"{d}/bag-{i}-angle.jpg"))
    src = MODEL_OVERRIDE.get(code, f"{PDP}/bag-brand-pdp-{pdp}-1.jpg")
    print(code, "model", save(Image.open(src), f"{d}/model.jpg") if os.path.exists(src) else "source missing, model.jpg not written")

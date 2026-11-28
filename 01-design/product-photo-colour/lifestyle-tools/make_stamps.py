# Lifts the real BAG BRAND stamp off each colourway's product photo, so logofix.py transplants the bag's own
# letters (brand rule: never retype or redraw the logo; no font is used anywhere).
#   python -I make_stamps.py      -> refs\stamps\<code>.png, <code>-core.png, stamps.json
# What the bags carry (zoomed in true colour, 26 Nov):
#   Line B, Line A, Central: one serif foil die, plain round O, width/cap ~11 (silver on MB, gold on the rest).
#   90's: raised metal letters on the tab (gunmetal on taupe, gold on black), with their own shading and cast shadow.
#   The supplied logo file is NOT what the bags carry (its O is the stone symbol, its tracking 13.1:1), so it isn't used.
# Each colourway uses its own photo, so metal and leather match (gold on burgundy stays gold on burgundy). NO has no
# readable stamp in the shoot: logofix uses NT's (same die, gold foil) and moves the leather to olive.
# <code>.png   the photo's true-colour pixels (BT.2020 read fixed, truergb.py); alpha = soft matte of letters + their
#              shadow: colour distance (CIE76 dE) from the leather behind them (letters filled in from around them),
#              on blobs centred in the letter rows.
# <code>-core.png  how much each pixel is letter (metal) rather than leather, so logofix moves only the leather's hue.
# stamps.json  letter extent (scaling uses the width only: no distortion), cap, leather and letter Lab anchors.
import json, os, sys
import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from truergb import load_real_srgb

M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
WP = np.array([0.95047, 1.0, 1.08883])


def to_lab(rgb01):
    c = np.where(rgb01 <= 0.04045, rgb01 / 12.92, ((rgb01 + 0.055) / 1.055) ** 2.4)
    xyz = c @ M.T / WP
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


PHOTOS = r"<project>"
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "refs", "stamps")
SRC = {   # code: (photo, box between the stitch lines with leather round the text, letter rows y0-y1 in photo px)
    "MB":  ("DSC02241.avif", (524, 1353, 636, 1376), (1359, 1371)),
    "MR":  ("DSC02172.avif", (541, 1354, 656, 1376), (1359, 1371)),
    "NT":  ("DSC02281.avif", (502, 1410, 652, 1440), (1417, 1434)),
    "CB":  ("DSC02804.avif", (650, 1590, 747, 1610), (1595, 1606)),
    "90K": ("DSC02470.avif", (448, 1331, 655, 1366), (1336, 1362)),
    "90T": ("DSC02552.avif", (490, 1287, 671, 1312), (1290, 1310)),
}


def blobs(mask):
    """4-connected components: list of (ys, xs) arrays."""
    seen = np.zeros(mask.shape, bool); out = []
    H, W = mask.shape
    for y0, x0 in zip(*np.nonzero(mask)):
        if seen[y0, x0]:
            continue
        st = [(y0, x0)]; seen[y0, x0] = True; ys = []; xs = []
        while st:
            y, x = st.pop(); ys.append(y); xs.append(x)
            for yy, xx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= yy < H and 0 <= xx < W and mask[yy, xx] and not seen[yy, xx]:
                    seen[yy, xx] = True; st.append((yy, xx))
        out.append((np.array(ys), np.array(xs)))
    return out


def grow(mask, k=3):
    return np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(k))) > 0


def lift(photo, box, rows_y):
    rgb = load_real_srgb(os.path.join(PHOTOS, photo))[box[1]:box[3], box[0]:box[2]].astype(np.float64)
    lab = to_lab(rgb)
    med = np.median(lab.reshape(-1, 3), axis=0)
    d0 = np.linalg.norm(lab - med, axis=-1)
    mad = np.median(np.abs(d0 - np.median(d0))) * 1.4826 + 0.5
    seed = grow(d0 > np.median(d0) + 2.5 * mad)
    bg = lab.copy(); bg[seed] = med
    for _ in range(400):    # leather behind the letters: fill them from their surroundings
        p = np.pad(bg, ((1, 1), (1, 1), (0, 0)), mode="edge")
        bg[seed] = ((p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4)[seed]
    d = np.linalg.norm(lab - bg, axis=-1)
    r0, r1 = rows_y[0] - box[1], rows_y[1] - box[1]
    thr = max(8.0, np.median(d) + 3 * mad)
    core = np.zeros(d.shape, bool)
    for ys, xs in blobs(d > thr):    # letter blobs: centred in the letter rows, not grain specks
        if len(ys) >= 3 and r0 <= (ys.min() + ys.max()) / 2 <= r1:
            core[ys, xs] = True
    # Letter cells: each letter's columns (1 px either side) across the letter rows. The whole cell comes across, so
    # faint parts the matte can't see (the 90K T stem, dark metal on black) arrive exactly as the photo shows them;
    # the leather between letters stays the frame's own.
    cols = grow(core[r0:r1 + 1].any(0)[None, :], 3)[0]
    cell = np.zeros(d.shape, bool); cell[r0:r1 + 1, cols] = True
    alpha = np.asarray(Image.fromarray((cell * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))).astype(np.float64) / 255
    zone = grow(grow(cell))
    letter = np.clip((d - thr * 0.6) / (thr * 0.8), 0, 1) * cell
    return rgb, lab, alpha, letter, core, zone


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    meta = {}
    for code, (photo, box, rows_y) in SRC.items():
        rgb, lab, alpha, letter, core, zone = lift(photo, box, rows_y)
        leather = ~grow(zone, 5)
        ys, xs = np.nonzero(core)
        r0, r1 = rows_y[0] - box[1], rows_y[1] - box[1]
        y0, y1, x0, x1 = max(0, r0 - 2), min(alpha.shape[0], r1 + 3), max(0, xs.min() - 3), min(alpha.shape[1], xs.max() + 4)
        prof = core[:, xs.min():xs.max() + 1].sum(1)
        cap = int((prof >= 0.3 * prof.max()).sum())
        rgba = np.dstack([np.clip(rgb * 255 + 0.5, 0, 255), alpha * 255]).astype(np.uint8)[y0:y1, x0:x1]
        Image.fromarray(rgba, "RGBA").save(os.path.join(OUT, code + ".png"))
        Image.fromarray((letter[y0:y1, x0:x1] * 255).astype(np.uint8)).save(os.path.join(OUT, code + "-core.png"))
        L_leather = lab[leather].mean(0); L_letter = lab[core].mean(0)
        meta[code] = {"file": code + ".png", "photo": photo, "crop": [box[0] + int(x0), box[1] + int(y0), box[0] + int(x1), box[1] + int(y1)],
                      "letters_x": [int(xs.min() - x0), int(xs.max() - x0)], "letters_w": int(xs.max() - xs.min() + 1), "cap": cap,
                      "leather_lab": [round(float(v), 2) for v in L_leather], "leather_std": [round(float(v), 2) for v in lab[leather].std(0)],
                      "letter_lab": [round(float(v), 2) for v in L_letter]}
        print(code, meta[code])
    meta["NO"] = dict(meta["NT"], note="no readable stamp on the olive bags in the shoot: NT's die, leather moved to olive")
    json.dump(meta, open(os.path.join(OUT, "stamps.json"), "w"), indent=1)

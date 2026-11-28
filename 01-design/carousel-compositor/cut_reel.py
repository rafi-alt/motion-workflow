"""Cut the kite reel out of its photograph (assets/raw/reel_a.jpg, Nano Banana, prompt REEL_ALONE in
build/gemini_gen.py) for slide 05, where it lies at the foot of the kite's line (build/thread_through.py).

The plum sheet has less green than blue; wood, bamboo and cotton have more. So the reel is keyed by
"greener than blue" (and by plain lightness for the string); its shadow is too dark to pass and is left
behind (the slide casts a new one).

Run:  python build/cut_reel.py [name]     ->  build/kites/reel.png (RGBA) and reel.json: the middle of the
      drum and the two handle tips, in the cut-out's pixels
"""
import json, os, sys

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LUMA = np.array([0.299, 0.587, 0.114], np.float32)


def main(name="reel_a"):
    a = np.asarray(Image.open(os.path.join(ROOT, "assets", "raw", name + ".jpg")).convert("RGB"), np.float32) / 255
    lum = a @ LUMA
    mx = np.maximum(a.max(2), 1e-3)
    warm = (a[..., 1] - a[..., 2]) / mx                        # wood and bamboo: greener than they are blue (plum is not)
    pale = lum > 0.62                                          # the cotton string
    thing = ((warm > 0.045) & (lum > 0.12)) | pale
    m = Image.fromarray((thing * 255).astype(np.uint8), "L")
    m = m.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(9))        # close the gaps between slats and turns
    m = m.filter(ImageFilter.MinFilter(3))
    lab = np.asarray(m) > 127
    # keep the one big object: drop specks of paper grain
    from compose import components
    k = 4
    lbl, n = components(lab[::k, ::k])
    if n > 1:
        sizes = [(lbl == i).sum() for i in range(1, n + 1)]
        keep = 1 + int(np.argmax(sizes))
        big = np.asarray(Image.fromarray(((lbl == keep) * 255).astype(np.uint8), "L").resize((lab.shape[1], lab.shape[0]), Image.NEAREST)) > 127
        big = np.asarray(Image.fromarray((big * 255).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(9))) > 127
        lab &= big
    blur = lambda v, s: np.asarray(Image.fromarray((np.clip(v, 0, 1) * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(s)), np.float32) / 255
    m = lab.astype(np.float32)
    alpha = np.clip((blur(m, 1.4) - 0.30) / 0.40, 0, 1)
    # near the outline, anything dark (shadow caught by the closing) takes the colour of the reel beside it
    rim = blur(m, 3.0) < 0.97
    good = (((warm > 0.045) & (lum > 0.16)) | pale) & lab | (~rim & lab)
    good = good.astype(np.float32)
    den = blur(good, 2.0)
    out = np.dstack([blur(a[..., i] * good, 2.0) for i in range(3)]) / np.maximum(den, 1e-3)[..., None]
    keep = np.where(den > 0.06, good, 1.0)[..., None]
    rgb = a * keep + out * (1 - keep)

    ys, xs = np.nonzero(alpha > 0.02)
    x0, y0 = max(xs.min() - 4, 0), max(ys.min() - 4, 0)
    x1, y1 = min(xs.max() + 5, a.shape[1]), min(ys.max() + 5, a.shape[0])
    # the drum is where the string is; the handles are the two ends of the reel along its long axis
    sy, sx = np.nonzero(pale & lab)
    drum = (float(sx.mean()), float(sy.mean()))
    pts = np.stack([xs, ys], 1).astype(np.float32)
    c = pts.mean(0)
    u, s, vt = np.linalg.svd((pts - c)[::23], full_matrices=False)
    axis = vt[0] if vt[0][1] > 0 else -vt[0]                  # pointing down the frame
    along = (pts - c) @ axis
    tip_a, tip_b = c + axis * along.min(), c + axis * along.max()
    rgba = np.dstack([rgb, alpha])[y0:y1, x0:x1]
    dest = os.path.join(ROOT, "build", "kites", "reel.png")
    Image.fromarray(np.clip(rgba * 255 + 0.5, 0, 255).astype(np.uint8), "RGBA").save(dest)
    info = {"drum": [drum[0] - float(x0), drum[1] - float(y0)], "top": [float(tip_a[0] - x0), float(tip_a[1] - y0)],
            "bottom": [float(tip_b[0] - x0), float(tip_b[1] - y0)], "size": [int(x1 - x0), int(y1 - y0)]}
    json.dump(info, open(dest.replace(".png", ".json"), "w"))
    print("wrote", dest, info)


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    main(*sys.argv[1:])

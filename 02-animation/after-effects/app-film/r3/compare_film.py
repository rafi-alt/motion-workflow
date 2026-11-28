"""Does the verse comp land on the approved frames? Compares rendered frames from film_strip.ps1 with each frame.png, whole frame.
python -X utf8 compare_film.py TAG FRAME=SCENE [FRAME=SCENE ...]   prints the mean difference and writes r3_film/<scene>_cmp.jpg: approved left, render right, difference x8 below."""
import os, sys
import numpy as np
from PIL import Image
tag = sys.argv[1]
for job in sys.argv[2:]:
    frame, scene = job.split("=")
    a = np.asarray(Image.open(os.path.join(r"<scratch>", scene, "frame.png")).convert("RGB"), np.float32)
    b = np.asarray(Image.open(os.path.join(r"<scratch>", tag, "f_%05d.tif" % int(frame))).convert("RGB"), np.float32)
    d = np.abs(a - b)
    g = d.mean(axis=2)
    print("%s frame %s: mean diff %.2f, p99 %.1f, over 8 levels %.2f%%; top 480 rows %.2f, below %.2f" % (scene, frame, g.mean(), np.percentile(g, 99), (g > 8).mean() * 100, g[:480].mean(), g[480:].mean()))
    top = np.hstack([a, b])
    low = np.hstack([np.clip(d * 8, 0, 255), np.zeros_like(d)])
    im = Image.fromarray(np.vstack([top, low]).astype(np.uint8))
    im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
    p = os.path.join(r"<scratch>", scene + "_cmp.jpg")
    im.save(p, quality=88)
    print(p)

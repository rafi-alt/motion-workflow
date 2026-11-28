"""Does a scene land on its approved frame? Compares a rendered frame with frame.png below the top block (the shared verse, rail and card text aren't in the scene's own comp).
python -X utf8 compare_scene.py SCENE FILM_FRAME [Y0]   prints the mean difference and writes r3_test/<scene>_cmp.jpg: approved above, render below, difference x8 at the foot."""
import os, sys
import numpy as np
from PIL import Image
scene, frame = sys.argv[1], int(sys.argv[2])
y0 = int(sys.argv[3]) if len(sys.argv) > 3 else {"r10": 0, "r03": 940, "r08": 430}.get(scene, 730)
a = np.asarray(Image.open(os.path.join(r"<scratch>", scene, "frame.png")).convert("RGB"), np.float32)[y0:]
b = np.asarray(Image.open(os.path.join(r"<scratch>", scene, "f_%05d.tif" % frame)).convert("RGB"), np.float32)[y0:]
d = np.abs(a - b)
g = d.mean(axis=2)
print("%s frame %d from y %d: mean diff %.2f, p99 %.1f, over 8 levels %.2f%% (at rest the comps sit about 0.5 to 1 level from the frames)" % (scene, frame, y0, g.mean(), np.percentile(g, 99), (g > 8).mean() * 100))
stack = np.vstack([a, b, np.clip(d * 8, 0, 255)]).astype(np.uint8)
im = Image.fromarray(stack)
im = im.resize((1024, im.height // 2), Image.LANCZOS)
p = os.path.join(r"<scratch>", scene + "_cmp.jpg")
im.save(p, quality=88)
print(p)

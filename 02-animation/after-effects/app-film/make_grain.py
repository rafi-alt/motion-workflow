"""Static film grain for the night scene: mid-grey noise, used in Overlay mode."""
import numpy as np, fitz

rng = np.random.default_rng(7)
h, w = 1536, 2048
a = rng.normal(0, 1, (h, w))
b = rng.normal(0, 1, (h // 2, w // 2)).repeat(2, 0).repeat(2, 1)
g = np.clip(128 + (0.65 * a + 0.75 * b) * 34, 0, 255).astype(np.uint8)
fitz.Pixmap(fitz.csGRAY, w, h, g.tobytes(), False).save(r"<project>")
print("grain ok", g.mean(), g.std())

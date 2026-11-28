# Reads preview v6 (no audio is played) and measures, per frame: how much changed
# from the previous frame (motion energy), where on screen the change sits (x
# centroid, -1 left .. +1 right, for panning), mean brightness and how much of the
# frame is gold. Writes motion_profile.json and a readable table.
import av, json, sys
import numpy as np

SRC = r"<project>"
OUT = r"<scratch>"

c = av.open(SRC)
vs = c.streams.video[0]
prev = None
rows = []
for i, fr in enumerate(c.decode(vs)):
    rgb = fr.to_ndarray(format="rgb24", width=256, height=192).astype(np.float32) / 255.0
    y = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    gold = ((r > 0.35) & (r > g * 1.08) & (g > b * 1.4)).mean()
    if prev is None:
        mad, cx = 0.0, 0.0
    else:
        d = np.abs(y - prev)
        mad = float(d.mean())
        col = d.sum(axis=0)
        xs = np.linspace(-1, 1, d.shape[1])
        cx = float((col * xs).sum() / max(col.sum(), 1e-9))
    rows.append(dict(f=i, mad=round(mad * 1000, 3), cx=round(cx, 3), luma=round(float(y.mean()) * 1000, 2), gold=round(float(gold) * 1000, 2)))
    prev = y
c.close()
json.dump(rows, open(OUT + ".json", "w"), indent=0)
with open(OUT + ".txt", "w") as fh:
    for rw in rows:
        bar = "#" * min(60, int(rw["mad"] / 2))
        fh.write(f"{rw['f']:5d} {rw['f']/30:6.2f}s mad{rw['mad']:7.2f} cx{rw['cx']:+.2f} luma{rw['luma']:7.1f} gold{rw['gold']:6.1f} {bar}\n")
print(len(rows), "frames")

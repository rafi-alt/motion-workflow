"""Per-word fit of the vector verse to the approved hold (frame 248), then writes arabic_data.jsx for After Effects.
At 100 % layer scale each verse word in After Effects is exactly its size on the plate."""
import json
from pathlib import Path
import fitz, numpy as np

ROOT = Path(r"<project>")
src = json.load(open(ROOT / "text/shaped.json", encoding="utf-8"))
items, page = src["items"], {e["id"]: e for e in src["pages"]["right"]}
WORDS = ["1:2:1", "1:2:2", "1:2:3", "1:2:4", "1:2:m"]
gl = json.load(open("fit.json", encoding="utf-8"))
pix = fitz.Pixmap(str(ROOT / "renders/final_intro_hover/frames/Moonapp_intro_0248.png"))
if pix.n != 3:
    pix = fitz.Pixmap(fitz.csRGB, pix)
rgb = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.h, pix.w, 3)
L = rgb.mean(axis=2) / 255.0
Lt = np.median(L[L > 0.5])
T = np.clip(L / Lt, 0, 1)


def draw(w, s, cx, cy, st):
    b = items[w]["bbox"]
    mx, my = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    x0, y0, x1, y1 = int(cx - s * (b[2] - b[0]) / 2 - 26), int(cy - s * (b[3] - b[1]) / 2 - 26), int(cx + s * (b[2] - b[0]) / 2 + 26), int(cy + s * (b[3] - b[1]) / 2 + 26)
    doc = fitz.open()
    pg = doc.new_page(width=2048, height=1536)
    sh = pg.new_shape()
    for c in items[w]["contours"]:
        for seg in c:
            sh.draw_bezier(*[fitz.Point(cx + s * (p[0] - mx), cy - s * (p[1] - my)) for p in seg])
    sh.finish(color=(0, 0, 0) if st > 0 else None, fill=(0, 0, 0), width=max(st, 0.01), lineJoin=1, lineCap=1, closePath=True)
    sh.commit()
    p = pg.get_pixmap(dpi=72, alpha=False, clip=fitz.Rect(x0, y0, x1, y1), colorspace=fitz.csGRAY)
    return 1 - np.frombuffer(p.samples, dtype=np.uint8).reshape(p.h, p.w) / 255.0, (x0, y0)


def err(w, s, cx, cy, st):
    v, (x0, y0) = draw(w, s, cx, cy, st)
    t = T[y0:y0 + v.shape[0], x0:x0 + v.shape[1]]
    return float(((v - t) ** 2).mean())


res = {}
for w in WORDS:
    s, cx, cy, st = gl["scale"], gl["word_centres"][w]["cx"], gl["word_centres"][w]["cy"], gl["stroke"]
    best = err(w, s, cx, cy, st)
    steps = [2e-4, 2.0, 2.0, 1.0]
    for it in range(60):
        moved = False
        for k in range(4):
            for sign in (1, -1):
                tr = [s, cx, cy, st]
                tr[k] += sign * steps[k]
                if tr[3] < 0:
                    continue
                e = err(w, *tr)
                if e < best:
                    best, (s, cx, cy, st) = e, tr
                    moved = True
                    break
        if not moved:
            steps = [v * 0.5 for v in steps]
            if steps[1] < 0.05:
                break
    v, (x0, y0) = draw(w, s, cx, cy, st)
    t = T[y0:y0 + v.shape[0], x0:x0 + v.shape[1]]
    d = np.abs(v - t)
    res[w] = {"s": s, "cx": cx, "cy": cy, "stroke": st, "mse": best, "mean_abs": float(d.mean()), "over25pct": int((d > 0.25).sum()), "ink": int((t > 0.5).sum())}
    print(w, "s=%.5f c=(%.2f, %.2f) stroke=%.2f mse=%.5f mean|d|=%.4f over25%%=%d/%d" % (s, cx, cy, st, best, d.mean(), (d > 0.25).sum(), (t > 0.5).sum()))
Path("fit_words.json").write_text(json.dumps(res, indent=1), encoding="utf-8")


def contours(cs, s, mx, my):
    out = []
    for c in cs:
        v, i, o = [], [], []
        n = len(c)
        for k, seg in enumerate(c):
            p0, p1 = seg[0], seg[1]
            prev = c[k - 1]
            v.append([round(s * (p0[0] - mx), 2), round(-s * (p0[1] - my), 2)])
            o.append([round(s * (p1[0] - p0[0]), 2), round(-s * (p1[1] - p0[1]), 2)])
            i.append([round(s * (prev[2][0] - prev[3][0]), 2), round(-s * (prev[2][1] - prev[3][1]), 2)])
        out.append({"v": v, "i": i, "o": o})
    return out


data = {"verse": {}, "root": {}}
for w in WORDS:
    b = items[w]["bbox"]
    r = res[w]
    data["verse"][w] = {"cx": round(r["cx"], 2), "cy": round(r["cy"], 2), "stroke": round(r["stroke"], 2), "w": round(r["s"] * (b[2] - b[0]), 1), "h": round(r["s"] * (b[3] - b[1]), 1),
                        "c": contours(items[w]["contours"], r["s"], (b[0] + b[2]) / 2, (b[1] + b[3]) / 2)}
# Root letters, split into single letters. 100 % = 0.1 px per font unit. Left-to-right on screen.
for key in ["chip:1", "chip:3", "chip:4", "chip:2a", "chip:2b"]:
    cs = items[key]["contours"]
    boxes = []
    for c in cs:
        xs = [p[0] for seg in c for p in seg]
        ys = [p[1] for seg in c for p in seg]
        boxes.append([min(xs), min(ys), max(xs), max(ys)])
    if key in ("chip:2a", "chip:2b"):
        groups = [list(range(len(cs)))]
    else:
        groups = []
        for idx in sorted(range(len(cs)), key=lambda k: boxes[k][0]):
            for g in groups:
                if min(boxes[j][2] for j in g) > boxes[idx][0] - 60 or max(boxes[j][2] for j in g) > boxes[idx][0] - 60:
                    g.append(idx)
                    break
            else:
                groups.append([idx])
    letters = []
    for g in groups:
        x0, y0, x1, y1 = min(boxes[j][0] for j in g), min(boxes[j][1] for j in g), max(boxes[j][2] for j in g), max(boxes[j][3] for j in g)
        letters.append({"w": round(0.1 * (x1 - x0), 1), "h": round(0.1 * (y1 - y0), 1), "c": contours([cs[j] for j in g], 0.1, (x0 + x1) / 2, (y0 + y1) / 2)})
    data["root"][key] = letters
    print(key, repr(items[key]["text"]), "letters", len(letters), [(l["w"], l["h"]) for l in letters])
Path("arabic_data.jsx").write_text("// Generated by fit_words.py from text/shaped.json (official KFGQPC outlines). Do not edit by hand.\nvar ARABIC = " + json.dumps(data, separators=(",", ":")) + ";\n", encoding="utf-8")
print("arabic_data.jsx", Path("arabic_data.jsx").stat().st_size, "bytes")

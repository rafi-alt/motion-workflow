# Finals and contact sheets from tools\selects.json.
#   python -I finish.py [--selects tools/selects-v2.json] [--out finals-v4] [--zooms qc/logos-v4] [--compare finals-v2]
#   --out/--zooms default to finals and qc/logos; --compare adds that folder's master as a middle row in each zoom.
# selects.json: [{"id": "90T-01", "src": "generated/90T/90T-01_v1.jpg", "role": "set|lifestyle", "use": "web|social|both",
#                 "y": 0.5, "logo": [xL, yL, xR, yR, h] or [x0, y0, x1, y1], "note": "..."}]
#   y = where the 4:5 crop sits in the 3:4 frame (0 top, 1 bottom)
#   logo = where Gemini drew the BAG BRAND text, in src pixels (see logofix.py); the master gets the bag's real stamp
#          there, lifted off that colourway's product photo (refs\stamps\; "stamp"/"ink" override per select).
#          A zoom of each goes to <zooms>\<id>.jpg.
# Per select it writes, under finals\<colourway>\:
#   bag-brand-vol1-<id>.jpg         4:5 master, 1792 x 2240: the 896 x 1120 Gemini crop upscaled 2x (Lanczos + light unsharp)
#   bag-brand-vol1-<id>-1080.jpg    1080 x 1350 for Instagram feed and the web grid
# and finals\contact-<colourway>.jpg plus finals\contact-all.jpg, labelled by shot ID, crop and use.
import json, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from logofix import fix_logo, zoom_sheet, META
META_NOTE = lambda c: "%s %s" % (c, META[c]["photo"].split(".")[0])

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(HERE)
arg = lambda k, dft: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else dft
OUT = os.path.join(BASE, arg("--out", "finals"))
ZOOMS = os.path.join(BASE, arg("--zooms", os.path.join("qc", "logos")))
COMPARE = arg("--compare", None)
NAMES = {"90T": "nineties-taupe", "90K": "nineties-black", "MB": "line-b-black", "MR": "line-b-burgundy",
         "NO": "line-a-olive", "NT": "line-a-taupe", "CB": "central-black"}
ORDER = list(NAMES)
INK = {"90T": "dark"}   # drawn letters darker than the leather on the 90's taupe tab; light everywhere else
# Stamp per colourway: its own photo, except Central, whose stamp is 6 px tall and blurred in the shoot (the S reads as I):
# it is the same foil die as Line B, so it takes the sharp gold MR stamp, leather moved to black.
# Line A olive has no readable stamp in the shoot; NT's (same die) is worn in its photo and loses half of BRAND on the
# darker olive (26 Nov, qc\logos-v5), so olive also takes the sharp gold MR stamp, leather moved to olive.
STAMP = {"CB": "MR", "NO": "MR"}
sel = json.load(open(os.path.join(BASE, arg("--selects", os.path.join("tools", "selects.json"))), encoding="utf-8"))
font = ImageFont.truetype("arial.ttf", 22)
small = ImageFont.truetype("arial.ttf", 18)


def crop45(im, y):
    w, h = im.size
    if abs(w / h - 0.8) < 0.005:
        return im, 0, 0
    ch = round(w * 5 / 4)
    if ch > h:   # wider than 4:5: trim the sides instead
        cw = round(h * 4 / 5); x = (w - cw) // 2
        return im.crop((x, 0, x + cw, h)), x, 0
    top = round((h - ch) * y)
    return im.crop((0, top, w, top + ch)), 0, top


made = {}
for s in sel:
    code = s["id"].split("-")[0]
    d = os.path.join(OUT, NAMES[code]); os.makedirs(d, exist_ok=True)
    im, ox, oy = crop45(Image.open(os.path.join(BASE, s["src"])).convert("RGB"), s.get("y", 0.5))
    master = im.resize((1792, 2240), Image.LANCZOS)
    if s.get("logo"):
        k = 1792 / im.width
        sp = s["logo"]
        sp = [(sp[0] - ox) * k, (sp[1] - oy) * k, (sp[2] - ox) * k, (sp[3] - oy) * k] + ([sp[4] * k] if len(sp) == 5 else [])
        before = master
        master = fix_logo(master, sp, s.get("stamp", STAMP.get(code, code)), s.get("ink", INK.get(code, "light")), soft=k / 2,
                          log=lambda m: print(s["id"] + m))
        os.makedirs(ZOOMS, exist_ok=True)
        rows, labels = [before], ["as drawn by Gemini"]
        old = os.path.join(BASE, COMPARE, NAMES[code], "bag-brand-vol1-%s.jpg" % s["id"]) if COMPARE else None
        if old and os.path.exists(old):
            rows.append(Image.open(old).convert("RGB")); labels.append("current final (%s): typeset stamp" % COMPARE)
        rows.append(master); labels.append("new: the bag's real stamp (%s)" % META_NOTE(s.get("stamp", STAMP.get(code, code))))
        zoom_sheet(rows, sp, os.path.join(ZOOMS, s["id"] + ".jpg"), labels)
    if im.width < 1792:
        master = master.filter(ImageFilter.UnsharpMask(radius=1.4, percent=55, threshold=2))
    base = os.path.join(d, "bag-brand-vol1-%s" % s["id"])
    master.save(base + ".jpg", quality=95, subsampling=0, dpi=(300, 300))
    master.resize((1080, 1350), Image.LANCZOS).save(base + "-1080.jpg", quality=92, subsampling=0)
    made.setdefault(code, []).append((s, master))
    print("%-7s %-9s %-6s native %dx%d -> %s" % (s["id"], s.get("role", ""), s.get("use", ""), im.width, im.height, base + ".jpg"))


def sheet(items, title, path, cols=5):
    TW, TH, PAD, LAB, HEAD = 360, 450, 16, 56, 70
    rows = (len(items) + cols - 1) // cols
    img = Image.new("RGB", (cols * (TW + PAD) + PAD, HEAD + rows * (TH + LAB + PAD) + PAD), (240, 237, 232))
    dr = ImageDraw.Draw(img)
    dr.text((PAD, 22), title, fill=(25, 22, 20), font=font)
    for i, (s, m) in enumerate(items):
        x, y = PAD + (i % cols) * (TW + PAD), HEAD + (i // cols) * (TH + LAB + PAD)
        img.paste(m.resize((TW, TH), Image.LANCZOS), (x, y))
        dr.text((x, y + TH + 6), "%s  %s" % (s["id"], s.get("role", "")), fill=(25, 22, 20), font=small)
        dr.text((x, y + TH + 30), "4:5 crop  ·  %s" % {"web": "web", "social": "social", "both": "web + social"}.get(s.get("use"), ""),
                fill=(110, 104, 98), font=small)
    img.save(path, quality=88)
    print("sheet", path, img.size)


allitems = []
for code in ORDER:
    if code in made:
        items = sorted(made[code], key=lambda t: t[0]["id"])
        sheet(items, "Bag Brand Volume I  ·  %s  ·  %d selects" % (NAMES[code].replace("-", " "), len(items)),
              os.path.join(OUT, "contact-%s.jpg" % NAMES[code]))
        allitems += items
sheet(allitems, "Bag Brand Volume I  ·  %d selects" % len(allitems), os.path.join(OUT, "contact-all.jpg"), cols=7)

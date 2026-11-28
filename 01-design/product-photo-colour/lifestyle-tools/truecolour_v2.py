# Volume I lifestyle, true-colour pass v2 (26 Nov). Writes new files only; finals\, qc\*.jpg and selects.json stay as they are.
#   python -I truecolour_v2.py                                   finals\    -> finals-v2\
#   python -I truecolour_v2.py --in <finals folder> --out <new folder>   any finals folder made from the same selects
#   (finals-v4 is the logo session's merged set, built from selects-v2.json: never write over it)
# Needs numpy, opencv-python-headless and pillow (<scratch> has them).
#
# Every coloured select is re-measured against the bag's TRUE colour (refs\true_colour.json: the real shoot read
# BT.2020 -> sRGB, from build_refs.py) and re-corrected from the untouched generated frame:
#   mask  = the bag mask of the previous correction, recovered from (previous - original) / its shift (this keeps the
#           traced outlines that stop the mask leaking onto walls, knits and coats), joined with straps, handles and
#           cords traced here (EXTRA) and holes inside the bag, both keyed to the leather's own colour.
#   colour = hue turned and chroma scaled so the leather lands 0.85 of the way to the true a*b* (a lit scene keeps a little
#           of its own light), plus 0.35 of the L* gap, as fixcolour does. Proportional, so shadows stay shadows.
# Outputs
#   qc\v2\<id>-cc.jpg (+ -mask.jpg)   corrected source frame (finish.py can rebuild from these via tools\selects-v2.json)
#   <out>\<colourway>\...             input finals + the colour delta on the bag only, so the logo stamps carry over
#                                     unchanged; black colourways and untouched selects copied byte for byte
#   <out>\contact-*.jpg, <out>\measure.json
import json, os, shutil, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fixcolour import to_lab, to_rgb

HERE = os.path.dirname(os.path.abspath(__file__)); BASE = os.path.dirname(HERE)
arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
IN = os.path.join(BASE, arg("--in", "finals")); OUT = os.path.join(BASE, arg("--out", "finals-v2"))
QC = os.path.join(BASE, "qc", "v2")
NAMES = {"90T": "nineties-taupe", "90K": "nineties-black", "MB": "line-b-black", "MR": "line-b-burgundy",
         "NO": "line-a-olive", "NT": "line-a-taupe", "CB": "central-black"}
TRUE = json.load(open(os.path.join(BASE, "refs", "true_colour.json")))
SEL = json.load(open(os.path.join(HERE, "selects.json"), encoding="utf-8"))
K_AB, K_L = 0.85, 0.35
# id: (untouched frame, previous correction to recover the bag mask from, sample boxes on plain leather, frame px)
FRAMES = {
    "90T-01": ("generated/90T/90T-01_v1.jpg", "qc/_old-target/90T-01_v1-cc.jpg", [(300, 800, 400, 880), (560, 800, 690, 880)]),
    "90T-02": ("generated/90T/90T-02_v1.jpg", "qc/90T-02_v1-cc.jpg", [(460, 780, 720, 880)]),
    "90T-04": ("generated/90T/90T-04_v1.jpg", "qc/90T-04_v1-cc.jpg", [(300, 790, 420, 860), (470, 790, 600, 860)]),
    "90T-05": ("generated/90T/90T-05_v1.jpg", "qc/90T-05_v1-cc.jpg", [(270, 880, 370, 940), (460, 880, 580, 940)]),
    "90T-06": ("generated/90T/90T-06_v1.jpg", "qc/90T-06_v1-cc.jpg", [(290, 990, 420, 1050), (520, 990, 640, 1050)]),
    "MR-01":  ("tests/MR-01_v1_4x5.png", "qc/MR-01_hf-cc.jpg", [(780, 1530, 1180, 1650)]),
    "MR-02":  ("generated/MR/MR-02_v1.jpg", "qc/MR-02_v1-cc.jpg", [(420, 830, 650, 950)]),   # body outline in EXTRA
    "NO-01":  ("tests/NO-01_v1_4x5.png", "qc/_old-target/NO-01_hf-cc.jpg", [(1040, 1220, 1500, 1440), (1020, 1560, 1560, 1660)]),
}
# straps, handles and cords the previous masks missed: ("line", width, [x, y, ...]) or ("poly", [x, y, ...]), frame px
EXTRA = {
    "90T-01": [("line", 12, [358, 561, 391, 450, 420, 361, 449, 308, 462, 300]),
               ("line", 12, [520, 305, 531, 312, 562, 383, 589, 450, 613, 517, 627, 561])],
    "90T-02": [("line", 24, [411, 477, 430, 411, 458, 337, 481, 267, 509, 206, 547, 180, 584, 192, 612, 243, 640, 304,
                              668, 374, 691, 439, 708, 486]),
               ("line", 18, [690, 580, 718, 605])],
    "90T-04": [("line", 12, [360, 599, 379, 550, 398, 493, 413, 448, 428, 406]),
               ("line", 11, [527, 520, 542, 569, 557, 610, 561, 622])],
    "90T-05": [("line", 10, [310, 713, 327, 665, 345, 610, 360, 566, 371, 540, 377, 537]),
               ("line", 10, [452, 555, 470, 603, 488, 647, 507, 691, 514, 705]),
               ("line", 10, [512, 752, 521, 788])],
    "90T-06": [("line", 11, [352, 778, 372, 724, 389, 675, 405, 626, 411, 607]),
               ("line", 11, [500, 599, 520, 655, 541, 708, 557, 753, 565, 782]),
               ("line", 12, [563, 829, 576, 854])],
    "NO-01": [("line", 24, [1100, 915, 1060, 800, 1052, 700, 1080, 630, 1140, 590, 1230, 575, 1330, 575, 1420, 600,
                            1460, 650, 1490, 730, 1500, 820, 1490, 915]),
              ("line", 22, [1120, 915, 1100, 820, 1095, 720, 1120, 650, 1440, 660, 1460, 750, 1460, 850, 1455, 915]),
              ("line", 14, [1080, 1000, 1000, 1060, 960, 1130, 950, 1160, 940, 1253, 937, 1387, 940, 1520]),
              ("line", 14, [1480, 1000, 1560, 1060, 1595, 1120, 1603, 1150, 1627, 1253, 1640, 1387, 1650, 1493]),
              ("poly", [915, 1515, 990, 1515, 990, 1610, 915, 1610]),
              ("poly", [1610, 1495, 1695, 1495, 1695, 1600, 1610, 1600])],
    # the shaded left end and the tabs were outside the earlier mask and stayed chocolate brown
    "MR-02": [("poly", [130, 718, 300, 712, 500, 705, 755, 695, 790, 800, 790, 880, 760, 915, 600, 950, 400, 975, 250, 980,
                        170, 960, 120, 900, 115, 800])],
}


def load(p): return np.asarray(Image.open(os.path.join(BASE, p)).convert("RGB")).astype(np.float64)
def blur(a, r): return cv2.GaussianBlur(a.astype(np.float32), (0, 0), r)
def lch(v): return float(np.hypot(v[1], v[2])), float(np.degrees(np.arctan2(v[2], v[1])))
def dab(v, t): return float(np.hypot(v[1] - t[1], v[2] - t[2]))


def recovered_mask(orig, prev):
    """fixcolour applies lab + w * shift with one constant shift, so (prev - orig) = w * shift. Estimate the shift from
    the strongest changes, project every pixel's change on it, keep the connected bag and soften JPEG noise."""
    d = prev - orig; mag = np.linalg.norm(d, axis=-1)
    s = np.median(d[mag > 0.6 * np.percentile(mag, 99.5)], 0)
    w = np.clip(blur(np.clip((d @ s) / (s @ s), 0, 1.2), 1.0), 0, 1)
    region = cv2.dilate((w > 0.45).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    return np.clip(blur(w * region, 1.0), 0, 1), s


def fill_holes(m):
    ff = (1 - m).astype(np.uint8); mask = np.zeros((m.shape[0] + 2, m.shape[1] + 2), np.uint8)
    cv2.floodFill(ff, mask, (0, 0), 2)
    return np.maximum(m, (ff == 1).astype(np.uint8))


def key(O, ref, dab_full, dl_full):
    """1 near the reference leather colour, fading to 0 (in a*b* over 4 units, in L* over 8)."""
    return np.clip((dab_full + 4 - np.hypot(O[..., 1] - ref[1], O[..., 2] - ref[2])) / 4, 0, 1) * \
        np.clip((dl_full + 8 - np.abs(O[..., 0] - ref[0])) / 8, 0, 1)


def bag_mask(sid, O, wr, m):
    """Recovered mask, plus the bag outline with its holes filled (keyed to the body leather), plus each traced strap,
    handle or panel keyed to its OWN median colour (a strap in shade is darker and cooler than the lit body)."""
    body = fill_holes(cv2.dilate((wr > 0.3).astype(np.uint8), np.ones((7, 7), np.uint8))) > 0
    w = np.maximum(wr, key(O, m, 6, 30) * body)
    C = np.hypot(O[..., 1], O[..., 2])
    for e in EXTRA.get(sid, []):
        o = Image.new("L", (O.shape[1], O.shape[0]), 0); dr = ImageDraw.Draw(o)
        if e[0] == "line":
            p = e[2]; dr.line(list(zip(p[0::2], p[1::2])), fill=255, width=int(e[1]), joint="curve")
        else:
            p = e[1]; dr.polygon(list(zip(p[0::2], p[1::2])), fill=255)
        r = np.asarray(o) > 0
        ref = np.median(O[r & (C > 4)], 0)          # leaves metal clips and rings out of the reference
        w = np.maximum(w, key(O, ref, 8, 28) * r)
    return np.clip(blur(w, 0.8), 0, 1)


def to_lch(lab): return lab[..., 0], np.hypot(lab[..., 1], lab[..., 2]), np.arctan2(lab[..., 2], lab[..., 1])


def recolour(lab, w, m, t):
    """Move the leather toward the true colour: hue turned and chroma scaled so the median lands K_AB of the way to the
    target in a*b*, plus K_L of the L* gap added. Proportional, so shadows stay shadows and near-neutral metal or
    stamped letters are barely touched (an additive a*b* shift would tint them)."""
    goal = m[1:] + K_AB * (np.array(t[1:]) - m[1:])
    cs = np.hypot(*goal) / np.hypot(m[1], m[2]); dh = np.arctan2(goal[1], goal[0]) - np.arctan2(m[2], m[1])
    L, C, h = to_lch(lab)
    out = np.stack([L + K_L * (t[0] - m[0]), C * cs * np.cos(h + dh), C * cs * np.sin(h + dh)], -1)
    return lab * (1 - w[..., None]) + out * w[..., None], float(cs), float(np.degrees(dh))


def crop45(w, h, y):
    """finish.py's 4:5 crop, as (x0, y0, x1, y1)."""
    if abs(w / h - 0.8) < 0.005: return 0, 0, w, h
    ch = round(w * 5 / 4)
    if ch > h:
        cw = round(h * 4 / 5); x = (w - cw) // 2; return x, 0, x + cw, h
    top = round((h - ch) * y); return 0, top, w, top + ch


def boxmed(lab, boxes, w=None):
    px = []
    for x0, y0, x1, y1 in boxes:
        b = lab[y0:y1, x0:x1].reshape(-1, 3)
        if w is not None: b = b[w[y0:y1, x0:x1].ravel() > 0.5]
        px.append(b)
    return np.median(np.concatenate(px), 0)


def sheet(items, title, path, cols=5):   # the same layout as finish.py's contact sheets
    font = ImageFont.truetype("arial.ttf", 22); small = ImageFont.truetype("arial.ttf", 18)
    TW, TH, PAD, LAB, HEAD = 360, 450, 16, 56, 70
    rows = (len(items) + cols - 1) // cols
    img = Image.new("RGB", (cols * (TW + PAD) + PAD, HEAD + rows * (TH + LAB + PAD) + PAD), (240, 237, 232))
    dr = ImageDraw.Draw(img); dr.text((PAD, 22), title, fill=(25, 22, 20), font=font)
    for i, (s, m) in enumerate(items):
        x, y = PAD + (i % cols) * (TW + PAD), HEAD + (i // cols) * (TH + LAB + PAD)
        img.paste(m.resize((TW, TH), Image.LANCZOS), (x, y))
        dr.text((x, y + TH + 6), "%s  %s" % (s["id"], s.get("role", "")), fill=(25, 22, 20), font=small)
        dr.text((x, y + TH + 30), "4:5 crop  ·  %s" % {"web": "web", "social": "social", "both": "web + social"}.get(s.get("use"), ""),
                fill=(110, 104, 98), font=small)
    img.save(path, quality=88)


if __name__ == "__main__":
    os.makedirs(QC, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    report, sel2, made = {}, [], {}
    for s in SEL:
        sid = s["id"]; code = sid.split("-")[0]; name = NAMES[code]
        fdir = os.path.join(OUT, name); os.makedirs(fdir, exist_ok=True)
        fin = os.path.join(IN, name, "bag-brand-vol1-%s.jpg" % sid)
        s2 = dict(s)
        if sid not in FRAMES:   # black bags: unchanged
            for suf in ("", "-1080"):
                shutil.copy2(os.path.join(IN, name, "bag-brand-vol1-%s%s.jpg" % (sid, suf)), fdir)
            sel2.append(s2); made.setdefault(code, []).append((s, Image.open(fin).convert("RGB"))); continue
        orig_p, prev_p, boxes = FRAMES[sid]
        t = np.array(TRUE[code])
        O = to_lab(load(orig_p)); P = to_lab(load(prev_p))
        wr, s_prev = recovered_mask(O, P)
        in_final = s["src"] == prev_p          # the input final already carries the previous shift on wr
        m = boxmed(O, boxes, wr)
        w = bag_mask(sid, O, wr, m)
        # corrected source frame
        lab_new, cs, dh = recolour(O, w, m, t)
        new = to_rgb(lab_new)
        Image.fromarray(new).save(os.path.join(QC, "%s-cc.jpg" % sid), quality=95, subsampling=0)
        pv = Image.fromarray(np.concatenate([new, (np.repeat(w[..., None], 3, -1) * 255).astype(np.uint8)], 1))
        pv.thumbnail((1400, 1000)); pv.save(os.path.join(QC, "%s-cc-mask.jpg" % sid), quality=80)
        s2["src"] = "qc/v2/%s-cc.jpg" % sid
        # final: input master with the previous shift taken off, then the same recolour, on the masks mapped into the 4:5
        # crop, and only where the final still looks like leather (so the stamped metal letters stay as stamped)
        H, W = O.shape[:2]; x0, y0, x1, y1 = crop45(W, H, s.get("y", 0.5))
        F = to_lab(np.asarray(Image.open(fin).convert("RGB")).astype(np.float64)); FH, FW = F.shape[:2]; k = FW / (x1 - x0)
        fmap = lambda a: np.clip(cv2.resize(a[y0:y1, x0:x1].astype(np.float32), (FW, FH), interpolation=cv2.INTER_LINEAR), 0, 1)
        wf, wrf = fmap(w), fmap(wr)
        fb = [(round((a - x0) * k), round((b - y0) * k), round((c - x0) * k), round((d - y0) * k)) for a, b, c, d in boxes]
        mf = boxmed(F, fb, wf)
        F0 = F - (wrf[..., None] * s_prev if in_final else 0)        # the final as it would be without the old shift
        R, _, _ = recolour(F0, wf, m, t)
        # the real logo stamp was put on after the colour step: inside its box keep whatever is not leather as it is
        g = np.ones(wf.shape, np.float32)
        lg = s.get("logo")
        if lg:
            if len(lg) == 5:
                hh = lg[4]; bx0, by0, bx1, by1 = min(lg[0], lg[2]) - 2 * hh, min(lg[1], lg[3]) - 1.5 * hh, max(lg[0], lg[2]) + 2 * hh, max(lg[1], lg[3]) + 1.5 * hh
            else:
                hh = (lg[3] - lg[1]) / 2; bx0, by0, bx1, by1 = lg[0] - hh, lg[1] - hh, lg[2] + hh, lg[3] + hh
            X0, Y0, X1, Y1 = [int(round(v)) for v in ((bx0 - x0) * k, (by0 - y0) * k, (bx1 - x0) * k, (by1 - y0) * k)]
            X0, Y0 = max(X0, 0), max(Y0, 0)
            g[Y0:Y1, X0:X1] = np.clip(1 - (np.hypot(F[Y0:Y1, X0:X1, 1] - mf[1], F[Y0:Y1, X0:X1, 2] - mf[2]) - 8) / 4, 0, 1)
        rgb2 = to_rgb(F * (1 - g[..., None]) + R * g[..., None])
        master = Image.fromarray(rgb2)
        master.save(os.path.join(fdir, "bag-brand-vol1-%s.jpg" % sid), quality=95, subsampling=0, dpi=(300, 300))
        master.resize((1080, 1350), Image.LANCZOS).save(os.path.join(fdir, "bag-brand-vol1-%s-1080.jpg" % sid), quality=92, subsampling=0)
        made.setdefault(code, []).append((s, master)); sel2.append(s2)
        a_new = boxmed(to_lab(rgb2.astype(np.float64)), fb, wf)
        ys, xs = np.where(wf > 0.5); bx = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]
        report[sid] = dict(target=t.tolist(), original=m.tolist(), final_in=mf.tolist(), final_out=a_new.tolist(), bag_box_final=bx,
                           chroma_scale=cs, hue_turn_deg=dh, l_add=float(K_L * (t[0] - m[0])),
                           prev_shift=(s_prev if in_final else np.zeros(3)).tolist(),
                           mask_from=prev_p, mask_pct_of_frame=round(float(w.mean() * 100), 2))
        f = lambda v: "L%5.1f C%5.1f h%5.1f  ab %4.1f dL %+5.1f" % (v[0], *lch(v), dab(v, t), v[0] - t[0])
        print("%-7s true L%5.1f C%5.1f h%5.1f | original %s | in %s | out %s" % (sid, t[0], *lch(t), f(m), f(mf), f(a_new)))
    if os.path.basename(OUT) == "finals-v2":
        json.dump(sel2, open(os.path.join(HERE, "selects-v2.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    json.dump(report, open(os.path.join(OUT, "measure.json"), "w"), indent=1)
    tag = os.path.basename(OUT)
    allitems = []
    for code in NAMES:
        if code in made:
            items = sorted(made[code], key=lambda x: x[0]["id"])
            sheet(items, "Bag Brand Volume I  ·  %s  ·  %d selects  ·  true colour (%s)" % (NAMES[code].replace("-", " "), len(items), tag),
                  os.path.join(OUT, "contact-%s.jpg" % NAMES[code]))
            allitems += items
    sheet(allitems, "Bag Brand Volume I  ·  %d selects  ·  true colour (%s)" % (len(allitems), tag), os.path.join(OUT, "contact-all.jpg"), cols=7)
    print("done:", OUT)

"""Pilot setup: per-shot framing, per-setup paint-out patch, ring centre and grade. No playback.
Reads review/pilot/edl_saizuddin.json. Writes review/pilot/setup/{setup.json, patch_<clip>.npz} and
review/pilot/check_*.jpg (contact sheet with ring-centre check circles, paint-out zooms).
"""
import json, math, os, sys
import cv2, numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pilot_lib import (EDL_PATH, PILOT, YUNET, OW, OH, read_frames, read_shot, load_track, framing, warp_matrix, to_output,
                       render_plate, make_lut, PaintOut)
from ring_fill import ring_centre
from fill_fixtures import fill_fixtures

SETUP = os.path.join(PILOT, "setup")
os.makedirs(SETUP, exist_ok=True)
edl = json.load(open(EDL_PATH, encoding="utf-8"))
W, H = 2688, 1512

# switch plate and AC controller per setup (source px), read off gridded 3x zooms (pilot); other videos carry
# theirs in the EDL ("fixtures", located by find_fixtures.py and checked by eye), plus any burned-in watermark box
FIXTURES = edl.get("fixtures") or {
    "Nov02_0645_1425": [(780, 486, 956, 580), (1030, 400, 1096, 572)],
    "Nov02_0662_1512": [(790, 482, 962, 573), (1038, 393, 1102, 567)],
    "Nov02_0647_1429": [(823, 528, 984, 612), (1057, 445, 1118, 608)],  # post-zoom reference frame
}
PADS = [(14, 14, 14, 14), (18, 14, 14, 30)]  # plate; AC (its soft shadow falls below it)
GRADE_CURVE = ([0.0, 0.03, 0.25, 0.50, 0.75, 0.90, 1.0], [0.02, 0.035, 0.262, 0.53, 0.775, 0.905, 0.95])  # skin to ~55%
det = cv2.FaceDetectorYN.create(YUNET, "", (1344, 756), 0.7, 0.3, 5000)


CLIPS = list(dict.fromkeys(s["clip"] for s in edl["shots"]))
FIXTURES = {cid: FIXTURES.get(cid, []) for cid in CLIPS}
RC_OVERRIDE = edl.get("ring_centre", {})  # setups without a ring wall: a fixed centre (e.g. a wall circle)
GRADE_OVERRIDE = edl.get("grade", {})  # per-setup overrides of the measured grade (a room lit differently)
TRACKS = {cid: load_track(cid) for cid in FIXTURES}


def pads_for(boxes):
    return [PADS[i] if i < len(PADS) else (14, 14, 14, 14) for i in range(len(boxes))]


def faces_in(frames, track=None, frame0=0, step=1):
    """Face per frame at half size; with a zoom track, mapped into reference coordinates."""
    out = []
    for i, fr in enumerate(frames):
        _, f = det.detect(fr)
        if f is None or not len(f):
            continue
        f = max(f, key=lambda r: r[2] * r[3]).copy()
        if track is not None:  # half-size px -> full px -> reference px -> half-size px
            A = track.A(frame0 + i * step)
            for j in (0, 4, 6):
                f[j] = ((2 * f[j] + 0.5) * A[0, 0] + A[0, 2] - 0.5) / 2
            for j in (1, 5, 7):
                f[j] = ((2 * f[j] + 0.5) * A[1, 1] + A[1, 2] - 0.5) / 2
            f[2] *= A[0, 0]; f[3] *= A[1, 1]
        x, y, w, h = f[:4]
        out.append(((x + w / 2) / 1344, (f[5] + f[7]) / 2 / 756, h / 756, x / 1344, y / 756, w / 1344))
    return np.array(out)


def skin_hue(img_bgr, fbox):
    """Mean colour of the central 40% of the face box -> (luma, hue deg in Cb/Cr), BT.709."""
    x, y, w, h = fbox
    r = img_bgr[int(y + 0.3 * h):int(y + 0.7 * h), int(x + 0.3 * w):int(x + 0.7 * w)].reshape(-1, 3).mean(0) / 255
    b, g, rr = r
    yy = 0.2126 * rr + 0.7152 * g + 0.0722 * b
    cb, cr = (b - yy) / 1.8556, (rr - yy) / 1.5748
    return round(yy * 255, 1), round(math.degrees(math.atan2(cr, cb)) % 360, 1)


# 1. framing per shot, from that shot's own frames (every 30th frame = 0.5 s)
for s in edl["shots"]:
    a = faces_in(read_frames(s["clip"], s["src_in_frame"], s["frames"], scale=(1344, 756), step=30),
                 TRACKS[s["clip"]], s["src_in_frame"], 30)
    s["face"] = dict(cx=float(np.median(a[:, 0])), eye=float(np.median(a[:, 1])), fh=float(np.median(a[:, 2])),
                     cx_spread=round(float(np.ptp(a[:, 0])), 4), n=len(a),
                     box=[float(np.median(a[:, k])) for k in (3, 4, 5, 2)])  # x, y, w, h fractions
    s["crop"] = framing(s["face"], s["size"], edl.get("framing", {}).get(s["clip"], {}).get(s["size"]))
    print(f"{s['id']:5s} {s['size']} face cx {s['face']['cx']:.3f} eye {s['face']['eye']:.3f} fh {s['face']['fh']:.3f} "
          f"(spread {s['face']['cx_spread']:.3f}, n {len(a)}) -> crop {s['crop']}  face {100 * s['face']['fh'] * H / s['crop'][3]:.1f}% of frame",
          flush=True)

# 2. per setup: median frame, fixture drift, ring centre, patch, grade
setups = {}
for cid, boxes in FIXTURES.items():
    sh = [s for s in edl["shots"] if s["clip"] == cid]
    f0 = min(s["src_in_frame"] for s in sh)
    f1 = max(s["src_in_frame"] + s["frames"] for s in sh)
    step = max(1, (f1 - f0) // 24)
    samples = [fr.copy() for fr in read_frames(cid, f0, f1 - f0, step=step)]
    if TRACKS[cid] is not None:  # into reference coordinates
        samples = [cv2.warpAffine(fr, TRACKS[cid].A(f0 + i * step), (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
                   for i, fr in enumerate(samples)]
    med = np.median(np.stack(samples), axis=0).astype(np.uint8)

    # does the camera drift? match the fixture neighbourhood of each sample against the median
    PB = pads_for(boxes)
    if not boxes:
        boxes_n = [(int(0.3 * W), int(0.1 * H), int(0.4 * W), int(0.3 * H))]  # any wall area, for the drift check
    else:
        boxes_n = boxes
    bx0 = min(b[0] for b in boxes_n) - 60; by0 = min(b[1] for b in boxes_n) - 60
    bx1 = max(b[2] for b in boxes_n) + 60; by1 = max(b[3] for b in boxes_n) + 60
    tmpl = cv2.cvtColor(med[by0 + 20:by1 - 20, bx0 + 20:bx1 - 20], cv2.COLOR_BGR2GRAY)
    shifts = []
    for fr in samples:
        res = cv2.matchTemplate(cv2.cvtColor(fr[by0:by1, bx0:bx1], cv2.COLOR_BGR2GRAY), tmpl, cv2.TM_CCOEFF_NORMED)
        _, _, _, loc = cv2.minMaxLoc(res)
        shifts.append((loc[0] - 20, loc[1] - 20))
    drift = int(np.abs(np.array(shifts)).max())

    # person and table, excluded from ring fitting and wall stats
    cx = np.median([s["face"]["cx"] for s in sh]) * W
    eye = np.median([s["face"]["eye"] for s in sh]) * H
    fh = np.median([s["face"]["fh"] for s in sh]) * H
    person = (int(cx - 1.8 * fh), int(eye - 0.7 * fh), int(cx + 1.8 * fh), H)
    table = (0, int(0.80 * H), W, H)
    pads = [(a - l, b - t, c + r, d + bt) for (a, b, c, d), (l, t, r, bt) in zip(boxes, PB)]
    if cid in RC_OVERRIDE:
        centre, nfit = tuple(RC_OVERRIDE[cid]), 0
    else:
        centre, nfit, _ = ring_centre(med, exclude=[person, table] + [(a - 40, b - 40, c + 40, d + 40) for a, b, c, d in boxes])

    local, x0, y0, x1, y1, grain_sd = [], 0, 0, 0, 0, np.zeros(3)
    patch_file = os.path.join(SETUP, f"patch_{cid}.npz")
    if boxes:
        clean, mask, local = fill_fixtures(med, boxes, centre, PB)
        x0 = min(p[0] for p in pads) - 24; y0 = min(p[1] for p in pads) - 24
        x1 = max(p[2] for p in pads) + 24; y1 = max(p[3] for p in pads) + 24
        m = mask[y0:y1, x0:x1]
        alpha = cv2.GaussianBlur(cv2.dilate(m, np.ones((9, 9), np.uint8)).astype(np.float32) / 255, (0, 0), 4)
        zone = (cv2.dilate(m, np.ones((41, 41), np.uint8)) > 0) & ~(cv2.dilate(m, np.ones((17, 17), np.uint8)) > 0)
        medr = med[y0:y1, x0:x1].astype(np.float32)
        ref = medr[zone].mean(axis=0)
        hp = lambda im: im - cv2.GaussianBlur(im, (0, 0), 1.5)
        sd_f = np.mean([hp(fr[y0:y1, x0:x1].astype(np.float32))[zone].std(axis=0) for fr in samples], axis=0)
        sd_m = hp(medr)[zone].std(axis=0)
        grain_sd = np.sqrt(np.maximum(sd_f ** 2 - sd_m ** 2, 0))
        np.savez_compressed(patch_file, box=np.array([x0, y0, x1, y1]),
                            patch=clean[y0:y1, x0:x1], alpha=alpha.astype(np.float16), zone=zone, ref=ref,
                            grain_sd=grain_sd)
    elif os.path.exists(patch_file):
        os.remove(patch_file)

    # grade: neutralise the wall, wall white to 90%, soft mid lift (the approved style-frame grade)
    f = med.astype(np.float32) / 255
    b_, g_, r_ = f[..., 0], f[..., 1], f[..., 2]
    y = 0.2126 * r_ + 0.7152 * g_ + 0.0722 * b_
    sat = (f.max(2) - f.min(2)) / np.maximum(f.max(2), 1e-3)
    valid = np.ones((H, W), bool)
    for a, b, c, d in [person, table] + pads:
        valid[max(b, 0):d, max(a, 0):c] = False
    wall = valid & (y > np.percentile(y[valid], 80)) & (sat < 0.12)
    wb = [float(g_[wall].mean() / b_[wall].mean()), 1.0, float(g_[wall].mean() / r_[wall].mean())]
    fw = f * np.array(wb, np.float32)
    level = min(0.90 / float((0.2126 * fw[..., 2] + 0.7152 * fw[..., 1] + 0.0722 * fw[..., 0])[wall].mean()), 1.04)
    level = GRADE_OVERRIDE.get(cid, {}).get("level", level)
    setups[cid] = dict(ring_centre=[round(centre[0], 1), round(centre[1], 1)], ring_arcs=nfit, drift_px=drift,
                       fill_centres=[[round(c[0]), round(c[1]), n] for c, n in local],
                       fixtures=boxes, patch_box=[x0, y0, x1, y1], grain_sd=[round(float(v), 2) for v in grain_sd],
                       wb=[round(v, 4) for v in wb], level=round(level, 4),
                       curve_x=GRADE_CURVE[0], curve_y=GRADE_CURVE[1], wall_px=int(wall.sum()))
    print(cid, json.dumps(setups[cid]), flush=True)
    cv2.imwrite(os.path.join(SETUP, f"median_{cid}.jpg"), med, [cv2.IMWRITE_JPEG_QUALITY, 92])

# 3. stills per shot: first frame at 1.00x and last at 1.04x, processed, with ring-centre check circles
json.dump(dict(setups=setups, shots=edl["shots"]), open(os.path.join(SETUP, "setup.json"), "w"), indent=1)
po = {cid: PaintOut(SETUP, cid) for cid in setups}
luts = {cid: make_lut(p) for cid, p in setups.items()}
tiles, zooms, report = [], [], []
for s in edl["shots"]:
    cid, crop = s["clip"], s["crop"]
    for which, fr_i, z in (("first", 0, 1.0), ("last", s["frames"] - 1, 1.04)):
        raw = next(read_shot(cid, s["src_in_frame"] + fr_i, 1, crop, TRACKS[cid])).copy()
        before = render_plate(raw.copy(), crop, z, np.arange(256, dtype=np.uint8).reshape(256, 1, 1).repeat(3, 2))
        out = render_plate(po[cid].apply(raw, crop), crop, z, luts[cid])
        if which == "first":
            fb = s["face"]["box"]
            fx, fy = to_output((fb[0] * W, fb[1] * H), crop, z)
            fx2, fy2 = to_output(((fb[0] + fb[2]) * W, (fb[1] + fb[3]) * H), crop, z)
            report.append((s["id"], skin_hue(before, (fx, fy, fx2 - fx, fy2 - fy)), skin_hue(out, (fx, fy, fx2 - fx, fy2 - fy))))
            cv2.imwrite(os.path.join(SETUP, f"still_{s['id']}.png"), out)
        chk = out.copy()
        rc = to_output(setups[cid]["ring_centre"], crop, z)
        for r in range(200, 2400, 100):
            cv2.circle(chk, (int(rc[0]), int(rc[1])), int(r * z * OW / crop[2]), (0, 0, 255), 1, cv2.LINE_AA)
        t = cv2.resize(chk, (640, 360), interpolation=cv2.INTER_AREA)
        cv2.putText(t, f"{s['id']} {s['size']} {which} z{z:.2f}", (10, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 4)
        cv2.putText(t, f"{s['id']} {s['size']} {which} z{z:.2f}", (10, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2)
        tiles.append(t)
for cid in setups:
    if not FIXTURES[cid]:
        continue
    s = next(s for s in edl["shots"] if s["clip"] == cid)
    x0, y0, x1, y1 = setups[cid]["patch_box"]
    raw = next(read_shot(cid, s["src_in_frame"] + 30, 1, (0, 0, W, H), TRACKS[cid])).copy()
    after = po[cid].apply(raw.copy(), (0, 0, W, H))
    ya, yb, xa, xb = max(y0 - 40, 0), min(y1 + 40, H), max(x0 - 40, 0), min(x1 + 40, W)
    z = np.hstack([raw[ya:yb, xa:xb], after[ya:yb, xa:xb]])
    zooms.append(cv2.resize(z, None, fx=2 if z.shape[1] < 1400 else 1, fy=2 if z.shape[1] < 1400 else 1, interpolation=cv2.INTER_NEAREST))
rows = [np.hstack(tiles[i:i + 4] + [np.zeros_like(tiles[0])] * (4 - len(tiles[i:i + 4]))) for i in range(0, len(tiles), 4)]
cv2.imwrite(os.path.join(PILOT, "check_framing_rings.jpg"), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 88])
zw = max([z.shape[1] for z in zooms] + [1])
if zooms:
  cv2.imwrite(os.path.join(PILOT, "check_paintout.jpg"),
            np.vstack([cv2.copyMakeBorder(z, 0, 8, 0, zw - z.shape[1], cv2.BORDER_CONSTANT, value=(40, 40, 40)) for z in zooms]))
for sid, b, a in report:
    print(f"skin {sid:5s} before luma {b[0]} hue {b[1]}  after luma {a[0]} hue {a[1]}")

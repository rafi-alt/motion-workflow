"""Measure framing per clip: face centre, face size, eye-line roll, camera roll.

Samples 9 frames per clip (10%..90%), runs YuNet face detection, and estimates
camera roll from long near-vertical/near-horizontal background lines.
Writes review/framing.json. Coordinates are fractions of the 2688x1512 source.
"""
import json, math, os, statistics as st
import cv2, numpy as np

PROJ = r"<project>"
MODEL = r"<scratch>"
clips = json.load(open(os.path.join(PROJ, "review", "clips.json"), encoding="utf-8"))

DW, DH = 1344, 756  # detection size (half of source)
det = cv2.FaceDetectorYN.create(MODEL, "", (DW, DH), 0.7, 0.3, 5000)


def cam_roll(gray):
    """Median deviation of long straight lines from true vertical/horizontal, in degrees."""
    edges = cv2.Canny(gray, 60, 160)
    lines = cv2.HoughLinesP(edges, 1, np.pi / 720, threshold=120, minLineLength=gray.shape[0] // 6, maxLineGap=6)
    devs = []
    if lines is None:
        return None, 0
    for x1, y1, x2, y2 in np.asarray(lines).reshape(-1, 4):
        a = math.degrees(math.atan2(y2 - y1, x2 - x1))
        for ref in (0, 90, -90, 180, -180):
            d = a - ref
            if abs(d) < 4:
                devs.append(d if ref in (0, 180, -180) else -d)
    return (round(st.median(devs), 2) if devs else None), len(devs)


out = []
for c in clips:
    path = os.path.join(PROJ, "footage", c["day"], c["file"])
    cap = cv2.VideoCapture(path)
    dur = c["dur_s"]
    faces, rolls, croll = [], [], []
    for i in range(9):
        cap.set(cv2.CAP_PROP_POS_MSEC, 1000 * dur * (0.1 + 0.1 * i))
        ok, fr = cap.read()
        if not ok:
            continue
        H, W = fr.shape[:2]
        small = cv2.resize(fr, (DW, DH))
        _, f = det.detect(small)
        if f is not None and len(f):
            f = max(f, key=lambda r: r[2] * r[3])  # largest face = speaker
            x, y, w, h = f[:4]
            rex, rey, lex, ley = f[4:8]  # right eye, left eye (image coords)
            faces.append(((x + w / 2) / DW, (y + h / 2) / DH, h / DH, ((rey + ley) / 2) / DH))
            rolls.append(math.degrees(math.atan2(ley - rey, lex - rex)))
        r, n = cam_roll(cv2.cvtColor(small, cv2.COLOR_BGR2GRAY))
        if r is not None:
            croll.append(r)
    cap.release()
    row = {"id": c["id"], "dur_s": dur, "n_face": len(faces)}
    if faces:
        row.update({
            "face_cx": round(st.median(f[0] for f in faces), 3),
            "face_cy": round(st.median(f[1] for f in faces), 3),
            "face_h": round(st.median(f[2] for f in faces), 3),
            "eye_y": round(st.median(f[3] for f in faces), 3),
            "face_cx_spread": round(max(f[0] for f in faces) - min(f[0] for f in faces), 3),
            "eye_roll_deg": round(st.median(rolls), 2),
        })
    row["cam_roll_deg"] = round(st.median(croll), 2) if croll else None
    out.append(row)
    print(json.dumps(row, default=float), flush=True)

json.dump(out, open(os.path.join(PROJ, "review", "framing.json"), "w"), indent=1, default=float)

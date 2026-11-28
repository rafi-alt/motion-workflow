"""Framing test: one frame per speaker, before (crop box drawn) and after (reframed to 16:9).

Standard (fractions of the 1920x1080 output):
  FACE_T  target face height        EYE_E  target eye line from top     centre x = 0.5
Crop fraction c = face_h / FACE_T, clamped to [C_MIN, 1.0] (1.0 = full 2688 frame;
0.714 = 1:1 pixels; below that is upscaling). Crops are clamped inside the frame.
Usage: python reframe_preview.py [FACE_T] [EYE_E] [C_MIN]
"""
import json, os, sys
import cv2, numpy as np

FACE_T = float(sys.argv[1]) if len(sys.argv) > 1 else 0.26
EYE_E = float(sys.argv[2]) if len(sys.argv) > 2 else 0.33
C_MIN = float(sys.argv[3]) if len(sys.argv) > 3 else 0.60
PROJ = r"<project>"
REV = os.path.join(PROJ, "review")
clips = {c["id"]: c for c in json.load(open(os.path.join(REV, "clips.json"), encoding="utf-8"))}
fr = {r["id"]: r for r in json.load(open(os.path.join(REV, "framing.json")))}

PICK = ["Nov02_0645_1425", "Nov02_0650_1433", "Nov02_0652_1439", "Nov02_0653_1444",
        "Nov02_0659_1502", "Nov02_0664_1522", "Nov02_0667_1525", "Nov03_0646_1426",
        "Nov03_0651_1436", "Nov03_0653_1444", "Nov03_0655_1452", "Nov03_0657_1502",
        "Nov04_0669_1359", "Nov02_0643_1415"]


def plan(r):
    # Centring and eye line win over exact face size: shrink the crop until the face can be
    # centred and the eyes put on EYE_E, even if the head ends up a little larger than FACE_T.
    c_center = 2 * min(r["face_cx"], 1 - r["face_cx"])
    c_eye = min(r["eye_y"] / EYE_E, (1 - r["eye_y"]) / (1 - EYE_E))
    c = max(C_MIN, min(1.0, r["face_h"] / FACE_T, c_center, c_eye))
    x0 = min(max(r["face_cx"] - 0.5 * c, 0.0), 1.0 - c)
    y0 = min(max(r["eye_y"] - EYE_E * c, 0.0), 1.0 - c)
    return c, x0, y0, {
        "crop": round(c, 3), "upscale": round(max(1.0, 0.714 / c), 2),
        "face_h_out": round(r["face_h"] / c, 3), "eye_out": round((r["eye_y"] - y0) / c, 3),
        "cx_out": round((r["face_cx"] - x0) / c, 3)}


TW, TH = 480, 270
before, after, rows = [], [], []
for cid in PICK:
    c_, r = clips[cid], fr[cid]
    cap = cv2.VideoCapture(os.path.join(PROJ, "footage", c_["day"], c_["file"]))
    cap.set(cv2.CAP_PROP_POS_MSEC, 1000 * c_["dur_s"] * 0.4)
    ok, img = cap.read(); cap.release()
    H, W = img.shape[:2]
    c, x0, y0, info = plan(r)
    X0, Y0, CW, CH = int(x0 * W), int(y0 * H), int(c * W), int(c * H)
    b = img.copy()
    cv2.rectangle(b, (X0, Y0), (X0 + CW - 1, Y0 + CH - 1), (0, 220, 255), 8)
    cv2.line(b, (0, int(r["eye_y"] * H)), (W, int(r["eye_y"] * H)), (60, 60, 255), 3)
    a = cv2.resize(img[Y0:Y0 + CH, X0:X0 + CW], (1920, 1080), interpolation=cv2.INTER_LANCZOS4)
    for g in (1 / 3, 2 / 3):  # thirds guides + centre line on the after frame
        cv2.line(a, (0, int(g * 1080)), (1920, int(g * 1080)), (255, 255, 255), 2)
    cv2.line(a, (960, 0), (960, 1080), (255, 255, 255), 2)
    cv2.line(a, (0, int(EYE_E * 1080)), (1920, int(EYE_E * 1080)), (60, 60, 255), 3)
    for im, lst in ((b, before), (a, after)):
        t = cv2.resize(im, (TW, TH), interpolation=cv2.INTER_AREA)
        lab = cid[:5] + " " + cid[6:10]
        cv2.putText(t, lab, (8, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 0, 0), 4, cv2.LINE_AA)
        cv2.putText(t, lab, (8, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1, cv2.LINE_AA)
        lst.append(t)
    rows.append({"id": cid, **info})
    print(json.dumps(rows[-1]))


def grid(tiles, cols=4):
    blank = np.zeros((TH, TW, 3), np.uint8)
    while len(tiles) % cols:
        tiles.append(blank)
    return np.vstack([np.hstack(tiles[i:i + cols]) for i in range(0, len(tiles), cols)])


tag = f"T{FACE_T:.2f}_E{EYE_E:.2f}"
cv2.imwrite(os.path.join(REV, f"framing_before.jpg"), grid(before), [cv2.IMWRITE_JPEG_QUALITY, 85])
cv2.imwrite(os.path.join(REV, f"framing_after_{tag}.jpg"), grid(after), [cv2.IMWRITE_JPEG_QUALITY, 85])
print("wrote", tag)

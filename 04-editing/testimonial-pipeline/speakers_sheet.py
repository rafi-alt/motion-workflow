"""Contact sheet: one reframed still per speaker (locked framing), numbered and named.
Writes review/speakers.jpg. Usage: python -I speakers_sheet.py
"""
import json, os
import cv2, numpy as np

PROJ = r"<project>"
REV = os.path.join(PROJ, "review")
clips = {c["id"]: c for c in json.load(open(os.path.join(REV, "clips.json"), encoding="utf-8"))}
fr = {r["id"]: r for r in json.load(open(os.path.join(REV, "framing.json")))}
FACE_T, EYE_E, C_MIN = 0.26, 0.33, 0.60

SPEAKERS = [
    ("Nov02_0645_1425", "1 Saizuddin - Branch Mgr, Saizuddin Agency"),
    ("Nov02_0650_1433", "2 Farhad - Branch Mgr, 26 yrs"),
    ("Nov02_0652_1439", "3 Zahurul Islam - Unit Mgr"),
    ("Nov02_0653_1444", "4 Rajib Chowdhury - Unit Mgr"),
    ("Nov02_0657_1500", "5 Humayun Kabir - Associate"),
    ("Nov03_0646_1426", "6 Anwarul Islam Kiron - Branch Mgr"),
    ("Nov03_0651_1436", "7 Murad Dhali - Branch Mgr"),
    ("Nov03_0653_1444", "8 Yasin Uddin - Fin. Associate"),
    ("Nov03_0654_1448", "9 Speaker - Unit Mgr"),
    ("Nov03_0657_1502", "10 Leaflet manager (name?)"),
    ("Nov04_0669_1359", "11 Woman agent (name?)"),
]


def plan(r):
    c = max(C_MIN, min(1.0, r["face_h"] / FACE_T, 2 * min(r["face_cx"], 1 - r["face_cx"]),
                       min(r["eye_y"] / EYE_E, (1 - r["eye_y"]) / (1 - EYE_E))))
    return c, min(max(r["face_cx"] - 0.5 * c, 0.0), 1.0 - c), min(max(r["eye_y"] - EYE_E * c, 0.0), 1.0 - c)


TW, TH = 640, 360
tiles = []
for cid, label in SPEAKERS:
    c_, r = clips[cid], fr[cid]
    cap = cv2.VideoCapture(os.path.join(PROJ, "footage", c_["day"], c_["file"]))
    cap.set(cv2.CAP_PROP_POS_MSEC, 1000 * c_["dur_s"] * 0.4)
    ok, img = cap.read(); cap.release()
    H, W = img.shape[:2]
    c, x0, y0 = plan(r)
    X0, Y0, CW, CH = int(x0 * W), int(y0 * H), int(c * W), int(c * H)
    t = cv2.resize(img[Y0:Y0 + CH, X0:X0 + CW], (TW, TH), interpolation=cv2.INTER_AREA)
    cv2.rectangle(t, (0, TH - 44), (TW, TH), (51, 51, 51), -1)
    cv2.putText(t, label, (14, TH - 14), cv2.FONT_HERSHEY_SIMPLEX, 0.72, (255, 255, 255), 2, cv2.LINE_AA)
    tiles.append(t)
while len(tiles) % 4:
    tiles.append(np.full((TH, TW, 3), 242, np.uint8))
sheet = np.vstack([np.hstack(tiles[i:i + 4]) for i in range(0, len(tiles), 4)])
cv2.imwrite(os.path.join(REV, "speakers.jpg"), sheet, [cv2.IMWRITE_JPEG_QUALITY, 88])
print("wrote speakers.jpg", sheet.shape)

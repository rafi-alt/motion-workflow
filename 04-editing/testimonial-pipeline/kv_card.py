"""The KV card for a review copy (01 first; 09 since 12 Nov), rendered frame by frame so each element can move on its own.
The card is the 16:9 still (review/kv/kv_16x9_still.png), split into its parts: logo, title, five benefits and the man
with the card. Each part is the poster's own crop, so the end state equals the still.

Timeline, in card frames (60000/1001 fps); card frame 24 is the end-card frame of the edl (END0):
  0-23   the whole card slides up from below over the close's last 24 frames, which keep playing (no freeze frame)
  24-     the parts come in one after another (ease-out):
           logo    24 (rise 24 px, fade 18 frames)
           title   30 (rise 40 px, fade 24)
           man     34 (slides in 160 px from the right, 28 frames), then a 1.2% drift over the hold
           A-E     50, 55, 60, 65, 70 (rise 28 px, fade 18 each): the five benefits, left to right, row by row
  ..233  hold (the still)
  234-   the logo outro starts over the card (client note, 12 Nov: the KV does not leave; the outro animates in over
         it). The outro is transparent at its frame 0 and opaque from its frame 66, so the card runs 70 frames into it.

Writes renders/<video>_card.mp4 (picture only, bt709, CRF 10) and renders/<video>_card.json (the timings kv_review
uses). Usage: MHSP_VIDEO=NN python -I kv_card.py   (default 01)
"""
import json, os, subprocess, sys
import cv2
import numpy as np

sys.stdout.reconfigure(encoding="utf-8")
PROJ = r"<project>"
REV = os.path.join(PROJ, "review")
R = os.path.join(PROJ, "renders")
FFBIN = r"<scratch>"
FF = os.path.join(FFBIN, "ffmpeg.exe")
FPS = 60000 / 1001
W, H = 1920, 1080
VID = os.environ.get("MHSP_VIDEO", "01")
EDL_PATH = (os.path.join(REV, "pilot", "edl_saizuddin.json") if VID == "01"
            else os.path.join(REV, "videos", VID, "edl.json"))
edl = json.load(open(EDL_PATH, encoding="utf-8"))
VIDEO_IN = os.path.join(R, f'{edl["video"]}_video.mp4')
HI = os.path.join(REV, "kv", "kv_hi.png")            # the poster at 3.92 px per unit, made by kv_card_prep
OUT = os.path.join(R, f'{edl["video"]}_card.mp4')

END0 = next(e["start"] for e in edl["events"] if e["type"] == "end")
ENTER = 24
CARD_IN = END0 - ENTER                         # the card starts entering 24 frames before the close ends
OUTRO_AT = 234                                 # card frame where the logo outro starts over the card
COVER = 70                                     # the outro is opaque from its frame 66
N = OUTRO_AT + COVER                           # 304 frames


def ease_out(p):
    p = min(max(p, 0.0), 1.0)
    return 1 - (1 - p) ** 3


def ease_out_quart(p):
    p = min(max(p, 0.0), 1.0)
    return 1 - (1 - p) ** 4


# ---- the parts, cut from the poster's high-resolution render (688 units wide -> s px per unit)
hi = cv2.cvtColor(cv2.imread(HI), cv2.COLOR_BGR2RGB)   # the crops are RGB like the frames
s = hi.shape[1] / 688.0


def crop(x0, y0, x1, y1):
    return hi[int(y0 * s):int(y1 * s), int(x0 * s):int(x1 * s)]


P = {"logo": crop(170, 136, 518, 208), "title": crop(78, 298, 610, 552),
     "A": crop(84, 630, 175, 803), "B": crop(237, 630, 405, 803), "C": crop(448, 630, 626, 803),
     "D": crop(200, 848, 330, 996), "E": crop(387, 848, 537, 996), "man": crop(38, 1092, 655, 1637)}
L, GAP, K = 96, 64, 0.30


def rs(img, w=None, h=None, k=None):
    if k:
        w, h = round(img.shape[1] * k), round(img.shape[0] * k)
    return cv2.resize(img, (int(w), int(h)), interpolation=cv2.INTER_AREA).astype(np.float32)


# element layout, identical to the still
parts = []   # (name, image, x, y, order key, motion)
logo = rs(P["logo"], w=290, h=60)
parts.append(dict(name="logo", img=logo, x=L, y=96, start=24, dur=18, dy=24, dx=0))
title = rs(P["title"], w=600, h=286)
parts.append(dict(name="title", img=title, x=L, y=190, start=30, dur=24, dy=40, dx=0))
x = L
row1 = []
for key in "ABC":
    im = rs(P[key], k=K)
    row1.append((key, im))
for i, (key, im) in enumerate(row1):
    parts.append(dict(name=key, img=im, x=x, y=760 - im.shape[0], start=50 + 5 * i, dur=18, dy=28, dx=0))
    x += im.shape[1] + GAP
x = L
for i, key in enumerate("DE"):
    im = rs(P[key], k=K)
    parts.append(dict(name=key, img=im, x=x, y=1000 - im.shape[0], start=50 + 5 * (3 + i), dur=18, dy=28, dx=0))
    x += im.shape[1] + GAP
man_src = P["man"]
mh = 720
mw = round(man_src.shape[1] * mh / man_src.shape[0])
man = rs(man_src, w=mw, h=mh)
parts.append(dict(name="man", img=man, x=W - 96 - mw, y=H - 60 - mh, start=34, dur=28, dy=0, dx=160))


def layer_at(p, k):
    """One part at card frame k: returns the part's full-frame layer (white ground) with its motion applied."""
    if k < p["start"]:
        a, dx, dy = 0.0, p["dx"], p["dy"]
    else:
        e = ease_out_quart((k - p["start"]) / p["dur"]) if p["name"] == "man" else ease_out((k - p["start"]) / p["dur"])
        a, dx, dy = e, p["dx"] * (1 - e), p["dy"] * (1 - e)
    if p["name"] == "man" and k > p["start"] + p["dur"]:
        drift = 1 + 0.012 * min(1.0, (k - p["start"] - p["dur"]) / 180.0)
    else:
        drift = 1.0
    img = p["img"]
    h, w = img.shape[:2]
    M = np.float32([[drift, 0, p["x"] + dx + (1 - drift) * w / 2], [0, drift, p["y"] + dy + (1 - drift) * h / 2]])
    warped = cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT,
                            borderValue=(255, 255, 255))
    return 255 - a * (255 - warped)


def card_frame(k):
    """The whole card at local frame k, as a full frame on white, parts composed by 'min' (ink wins over white)."""
    canvas = np.full((H, W, 3), 255, np.float32)
    for p in parts:
        canvas = np.minimum(canvas, layer_at(p, k))
    return canvas


def slide_y(i):
    """Card's vertical offset at card frame i: enters from below, then stays (it never leaves)."""
    if i < ENTER:
        return H * pow(1 - i / ENTER, 4)
    return 0.0


# the close's last ENTER frames, live: the card slides over them while he is still moving
r = subprocess.run([FF, "-v", "error", "-ss", f"{(CARD_IN - 0.25) / FPS:.6f}", "-i", VIDEO_IN,
                    "-frames:v", str(ENTER), "-vf", "scale=in_color_matrix=bt709:in_range=tv,format=rgb24",
                    "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True)
live = np.frombuffer(r.stdout, np.uint8).reshape(-1, H, W, 3)
assert len(live) == ENTER, len(live)
motion = [float(np.abs(live[j + 1].astype(np.int16) - live[j]).mean()) for j in range(ENTER - 1)]
print(f"live frames under the entering card: {len(live)}, mean change per frame {np.mean(motion):.2f} "
      f"(min {min(motion):.2f}; 0 would be a freeze)")

enc = subprocess.Popen([FF, "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                        "-r", "60000/1001", "-i", "-",
                        "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
                        "-c:v", "libx264", "-preset", "slow", "-crf", "10", "-profile:v", "high",
                        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
                        "-an", OUT], stdin=subprocess.PIPE)
for i in range(N):
    yo = int(round(slide_y(i)))
    if yo <= 0:
        frame = card_frame(i)
    else:
        frame = live[i].astype(np.float32)
        if yo < H:
            frame[yo:] = card_frame(i)[:H - yo]
    enc.stdin.write(np.clip(frame, 0, 255).astype(np.uint8).tobytes())
enc.stdin.close()
enc.wait()
json.dump(dict(video=edl["video"], card_in=CARD_IN, end0=END0, outro_at=OUTRO_AT, frames=N),
          open(os.path.join(R, f'{edl["video"]}_card.json'), "w"), indent=1)
print("card frames:", N, "from frame", CARD_IN, "->", OUT)

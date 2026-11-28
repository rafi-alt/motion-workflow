"""Render every graphic part of the pilot as a transparent 1920x1080 Edge screenshot, then crop each to its
alpha bounding box. Parts are split (panel / eyebrow / number / unit ...) so the compositor can stagger them.
Layouts come from the approved style frames (review/style/frames.css); hidden siblings keep the layout exact.
Output: review/pilot/gfx/<part>.png plus gfx/layers.json {part: {x, y, w, h}}.
Usage: python -I pilot_gfx.py
"""
import html
import json
import os
import shutil
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import graph_parts as GP
from pilot_lib import REV, PILOT, EDL_PATH, VID

sys.stdout.reconfigure(encoding="utf-8")
GFX = os.path.join(PILOT, "gfx")
HTMLD = os.path.join(GFX, "html")
RAW = os.path.join(GFX, "raw")
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
PROFILES = r"<scratch>"

edl = json.load(open(EDL_PATH, encoding="utf-8"))
URL = lambda p: "file:///" + p.replace(os.sep, "/").replace(" ", "%20")

HEAD = """<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="%(css1)s">
<link rel="stylesheet" href="%(css2)s">
<style>
html, body, .frame { background: transparent !important; }
.hid { visibility: hidden; }
.nobg { background: none !important; box-shadow: none !important; }
.noshadow { box-shadow: none !important; }
</style></head><body><div class="frame">%(body)s</div></body></html>"""


def t(s):
    return html.escape(s).replace("\n", "<br>")


def big(s):
    return t(s).replace("–", '<span class="dash">–</span>')


def vis(on, name):
    return "" if on == name else " hid"


parts = {}

# opener text (ring itself is drawn by the compositor)
op = edl["opener"]
for p in ("series", "who", "role"):
    parts[f"opener_{p}"] = (
        '<div class="ring nobg"><div class="opener">'
        f'<div class="series{vis(p, "series")}">{t(op["series"])}</div>'
        f'<div class="who{vis(p, "who")}">{t(op["who"])}</div>'
        f'<div class="role{vis(p, "role")}">{t(op["role"])}</div></div></div>')

# chapter titles
rings = [e for e in edl["events"] if e["type"] == "ring"]
for k, r in enumerate(rings, 1):
    for p in ("bn", "en"):
        parts[f"ch{k}_{p}"] = (
            '<div class="ring nobg"><div class="chapter">'
            f'<span class="bn{vis(p, "bn")}">{t(r["title_bn"])}</span>'
            f'<small class="{vis(p, "en").strip()}">{t(r["title_en"])}</small></div></div>')

# name supers: one set of layers per super, named by its id ("super", and "super2"... in the film); none while a speaker's name
# isn't known
for su in edl["supers"]:
    pid = su["id"]
    parts[f"{pid}_panel"] = (
        '<div class="super noshadow"><div class="leaf"></div><div class="txt hid">'
        f'<div class="name">{t(su["name"])}</div><div class="role">{t(su["role"])}</div></div></div>')
    for p in ("name", "role"):
        parts[f"{pid}_{p}"] = (
            '<div class="super nobg"><div class="leaf hid"></div><div class="txt">'
            f'<div class="name{vis(p, "name")}">{t(su["name"])}</div>'
            f'<div class="role{vis(p, "role")}">{t(su["role"])}</div></div></div>')

# key-line cards (graph cards carry a chart, and the dot chart a key line, under the unit)
for c in edl["cards"]:
    chart, cargs = c.get("chart"), c.get("chart_args", {})
    fn = (lambda show, _k=chart, _a=cargs: GP.CHARTS[_k](show, **_a)) if chart else None
    chart_keys = GP.keys(chart, cargs) if chart else []
    key_txt = c.get("key")  # one line under the chart, e.g. "প্রতিটি বিন্দু = ১ জন"

    # a four-digit range ("55–63") does not fit the card's 412 px at 168 px; set it at 136 px
    big_style = ' style="font-size:136px"' if sum(ch.isdigit() for ch in c["big"]) >= 4 else ""

    def body(text_on=(), chart_on=(), key_on=False):
        h = "".join(f'<div class="{cls}{"" if cls in text_on else " hid"}"{big_style if cls == "big" else ""}>{val}</div>'
                    for cls, val in (("eyebrow", t(c["eyebrow"])), ("big", big(c["big"])), ("unit", t(c["unit"]))))
        if fn:
            h += f'<div class="chart">{fn(set(chart_on))}</div>'
        if key_txt:
            h += f'<div class="key{"" if key_on else " hid"}">{t(key_txt)}</div>'
        return h

    parts[f'{c["id"]}_panel'] = f'<div class="card noshadow"><div class="leaf"></div><div class="body">{body()}</div></div>'
    for p in ("eyebrow", "big", "unit"):
        parts[f'{c["id"]}_{p}'] = f'<div class="card nobg"><div class="leaf hid"></div><div class="body">{body((p,))}</div></div>'
    for k in chart_keys:
        parts[f'{c["id"]}_{k}'] = f'<div class="card nobg"><div class="leaf hid"></div><div class="body">{body((), (k,))}</div></div>'
    if key_txt:
        parts[f'{c["id"]}_key'] = f'<div class="card nobg"><div class="leaf hid"></div><div class="body">{body((), (), True)}</div></div>'

# end card (the white ground is drawn by the compositor)
ec = edl["end_card"]
series = t(ec["series"]).replace("Manager Impressions", "<b>Manager Impressions</b>", 1)
end_parts = {
    "leaf": '<div class="leaf-big"></div>',
    "logo": '<img class="logo-img" src="file:///D:/client%20work%20folder/insurer/Plan%20Manager%20Impressions/review/brand/Insurer_primary_RGB_darkblue.png" alt="Insurer">',  # official logo, review/brand/SOURCE.txt
    "bn": f'<div class="title"><div class="bn">{t(ec["bn"])}</div><div class="en hid">{t(ec["en"])}</div></div>',
    "en": f'<div class="title"><div class="bn hid">{t(ec["bn"])}</div><div class="en">{t(ec["en"])}</div></div>',
    "series": f'<div class="series">{series}</div>',
}
for p, b in end_parts.items():
    parts[f"end_{p}"] = f'<div class="end nobg">{b}</div>'

# captions
for k, c in enumerate(edl["captions"], 1):
    parts[f"cap{k:02d}"] = f'<div class="caption">{t(c["text"])}</div>'

os.makedirs(HTMLD, exist_ok=True)
os.makedirs(RAW, exist_ok=True)
for name, body in parts.items():
    with open(os.path.join(HTMLD, name + ".html"), "w", encoding="utf-8") as f:
        f.write(HEAD % dict(body=body, css1=URL(os.path.join(REV, "style", "frames.css")),
                            css2=URL(os.path.join(REV, "style", "graphs.css"))))


def shoot(job):
    # Since Edge 157.0.4341.46 (11 Nov) msedge.exe hands the job to a background process and returns at once; the
    # screenshot lands 5-15 s later. So: wait for the file and for its size to settle, and give every attempt its own
    # profile, because the background process may still hold a reused one when the next shot starts
    k, name = job
    out = os.path.join(RAW, name + ".png")
    url = "file:///" + os.path.join(HTMLD, name + ".html").replace("\\", "/").replace(" ", "%20")
    for attempt in range(3):
        prof = os.path.join(PROFILES, f"v{VID}_p{k}", f"{name}_{attempt}")  # per video, worker and shot
        cmd = [EDGE, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
               "--window-size=1920,1080", f"--user-data-dir={prof}", "--default-background-color=00000000",
               f"--screenshot={out}", url]
        if os.path.exists(out):
            os.remove(out)
        try:
            subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
        except subprocess.TimeoutExpired:
            continue
        last, t_end = -1, time.time() + 45
        while time.time() < t_end:
            size = os.path.getsize(out) if os.path.exists(out) else 0
            if size > 0 and size == last:
                return name
            last = size
            time.sleep(0.3)
    raise RuntimeError(f"Edge did not write {out} (3 attempts, 45 s each)")


names = list(parts)
NP = 6
for k in range(NP):  # this video's profiles from the last run (a background Edge may still hold a few files)
    shutil.rmtree(os.path.join(PROFILES, f"v{VID}_p{k}"), ignore_errors=True)
with ThreadPoolExecutor(NP) as ex:
    # each worker k reuses its own profile, so no two Edge instances share one
    batches = [[(k, n) for n in names[k::NP]] for k in range(NP)]
    list(ex.map(lambda b: [shoot(j) for j in b], batches))

layers = {}
for name in names:
    im = cv2.imread(os.path.join(RAW, name + ".png"), cv2.IMREAD_UNCHANGED)
    assert im is not None and im.shape == (1080, 1920, 4), name
    ys, xs = np.nonzero(im[..., 3] > 0)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    cv2.imwrite(os.path.join(GFX, name + ".png"), im[y0:y1, x0:x1])
    layers[name] = {"x": int(x0), "y": int(y0), "w": int(x1 - x0), "h": int(y1 - y0)}
json.dump(layers, open(os.path.join(GFX, "layers.json"), "w"), indent=1)
for n, v in layers.items():
    print(f"{n:16s} {v['x']:5d} {v['y']:5d} {v['w']:5d} {v['h']:5d}")
shutil.rmtree(RAW, ignore_errors=True)
time.sleep(3)  # let the background Edge processes finish shutting down, then drop this run's per-shot profiles
for k in range(NP):
    shutil.rmtree(os.path.join(PROFILES, f"v{VID}_p{k}"), ignore_errors=True)

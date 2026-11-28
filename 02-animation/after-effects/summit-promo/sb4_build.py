"""v4 style frames for the Summit film: card backs (brand circuit traces, one terminal per unit),
proper graphs, posts on a date axis, partner placements. Writes html/fNN.html + frames.json. 1920x1080, film grid."""
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).parent
OUT = HERE / "html"; OUT.mkdir(exist_ok=True)
CROP = HERE / "crops"; CROP.mkdir(exist_ok=True)
PRJ = "<project>"
FT = PRJ + "(Footage)/"
PH = FT + "Client assets 22 Nov/_AE photos 2560/"
GR = FT + "Client assets 22 Nov/_graphics/"
POSTS = FT + "External posts captures/"
V3 = "<scratch>"
U = lambda p: "file:///" + str(p).replace("\\", "/").replace(" ", "%20")

W, H, M, GUT, RAD = 1920, 1080, 64, 16, 20
CW, RH = (W - 2 * M - 11 * GUT) / 12, (H - 2 * M - 5 * GUT) / 6
ACC, INKD, SURF, BG = "#F25A1E", "#0E0C0E", "#1A181E", "#0C0B0E"

FD = "file:///~/AppData/Local/Microsoft/Windows/Fonts/"
FONTS = "".join(f"@font-face{{font-family:'{fam}';font-weight:{wt};src:url('{FD}{f}')}}" for fam, wt, f in [
    ("Clash Display", 500, "ClashDisplay-Medium.otf"), ("Clash Display", 600, "ClashDisplay-Semibold.otf"),
    ("Switzer", 400, "Switzer-Regular.otf"), ("Switzer", 500, "Switzer-Medium.otf"), ("Switzer", 600, "Switzer-Semibold.otf")])
CSS = FONTS + f"""
:root{{--bg:{BG};--surface:{SURF};--line:#302D36;--ink:#fff;--muted:#AAA6B2;--accent:{ACC};--accent-ink:{INKD}}}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{width:1920px;height:1080px;overflow:hidden;background:var(--bg);color:var(--ink);font-family:'Switzer',sans-serif;font-weight:500;position:relative}}
.t{{position:absolute;border-radius:20px;overflow:hidden;background:var(--surface)}}
.t>img.fill,.bg img{{width:100%;height:100%;object-fit:cover;display:block}}
.bg{{position:absolute;inset:0}}
.acc{{background:var(--accent);color:var(--accent-ink)}}
.glass{{background:rgba(22,20,26,.52);backdrop-filter:blur(28px) saturate(1.2);border:1px solid rgba(255,255,255,.12)}}
.num{{font-family:'Clash Display';font-weight:600;letter-spacing:-.015em;line-height:.9}}
.h2{{font-family:'Clash Display';font-weight:500;font-size:54px;letter-spacing:-.005em;line-height:1.05}}
.lab{{font-size:36px;line-height:1.15}}.labS{{font-size:28px;line-height:1.2}}.small{{font-size:24px;font-weight:400;line-height:1.3}}
.muted{{color:var(--muted)}}
svg{{position:absolute;left:0;top:0}}
"""


def g(c, r, cs, rs):
    return M + c * (CW + GUT), M + r * (RH + GUT), cs * CW + (cs - 1) * GUT, rs * RH + (rs - 1) * GUT


def box(x, y, w, h, inner="", cls="", style=""):
    return f'<div class="t {cls}" style="left:{x:.1f}px;top:{y:.1f}px;width:{w:.1f}px;height:{h:.1f}px;{style}">{inner}</div>'


# ---- card backs: the brand's 45-degree circuit traces; in counted mode one terminal per unit ----------------
def traces(w, h, n, clear, seed, mode="star", sp=15, counted=True):
    """Parallel buses enter from the card's edges, bend 45 degrees together and end in staggered terminals.
    clear: rects (x, y, w, h) kept free (the number and label). Returns (svg, terminals placed)."""
    rng = np.random.default_rng(seed)
    S = 2                                                       # occupancy grid at half resolution
    occ = Image.new("L", (int(w / S) + 1, int(h / S) + 1), 0)
    od = ImageDraw.Draw(occ)
    for (x, y, cw, ch) in clear:
        od.rectangle([x / S, y / S, (x + cw) / S, (y + ch) / S], fill=255)
    line = {"star": "rgba(14,12,14,.30)", "plain": "rgba(255,255,255,.11)", "glass": "rgba(255,255,255,.16)"}[mode]
    dot = {"star": INKD, "plain": ACC, "glass": ACC}[mode]
    ring = {"star": ACC, "plain": SURF, "glass": "#2a2630"}[mode]
    paths, dots, placed, tries = [], [], 0, 0
    ptsl = []
    edges = [("top", (0, 1)), ("right", (-1, 0)), ("left", (1, 0)), ("bottom", (0, -1))]
    while placed < n and tries < 6000:
        tries += 1
        k = int(min(n - placed, rng.integers(2, 7))) if counted else int(rng.integers(2, 6))
        name, d = edges[int(rng.choice(4, p=[.36, .30, .22, .12]))]
        d = np.array(d, float); perp = np.array([-d[1], d[0]])
        span = w if name in ("top", "bottom") else h
        s0 = rng.uniform(40, span - 40 - k * sp)
        P0 = {"top": (s0, -4), "bottom": (s0, h + 4), "left": (-4, s0), "right": (w + 4, s0)}[name]
        P0 = np.array(P0, float)
        depth = h if name in ("top", "bottom") else w
        a = rng.uniform(.06, .30) * depth
        sgn = rng.choice([-1, 1]); u2 = (d + sgn * perp) / math.sqrt(2)
        b = rng.uniform(.05, .22) * depth
        c0 = rng.uniform(.04, .20) * depth; stag = rng.uniform(10, 26) * rng.choice([-1, 1])
        n1 = np.array([-d[1], d[0]]); n2 = np.array([-u2[1], u2[0]])
        m1 = (n1 + n2) / (1 + n1 @ n2)
        P1 = P0 + d * a; P2 = P1 + u2 * b
        cand = Image.new("L", occ.size, 0); cd = ImageDraw.Draw(cand)
        segs, ends, ok = [], [], True
        for i in range(k):
            o = (i - (k - 1) / 2) * sp
            q0, q1, q2 = P0 + o * n1, P1 + o * m1, P2 + o * n2 + 0 * d
            q2 = P2 + o * (n2 + n1) / (1 + n1 @ n2)                 # mitred second bend back to d
            ci = c0 + (i if stag > 0 else (k - 1 - i)) * abs(stag)
            q3 = q2 + d * ci
            if not (22 <= q3[0] <= w - 22 and 22 <= q3[1] <= h - 22):
                ok = False; break
            pts = [q0, q1, q2, q3]
            segs.append(pts); ends.append(q3)
            cd.line([(p[0] / S, p[1] / S) for p in pts], fill=255, width=int(sp * 0.9 / S) + 1)
            cd.ellipse([(q3[0] - 12) / S, (q3[1] - 12) / S, (q3[0] + 12) / S, (q3[1] + 12) / S], fill=255)
        if not ok:
            continue
        if (np.asarray(cand) & np.asarray(occ)).any():
            continue
        occ.paste(255, mask=cand)
        for pts in segs:
            ptsl.append([[round(float(q[0]), 1), round(float(q[1]), 1)] for q in pts])
            paths.append("M" + " L".join(f"{p[0]:.1f},{p[1]:.1f}" for p in pts))
        for e in ends:
            dots.append(e)
        placed += k
    svg = f'<svg width="{w:.0f}" height="{h:.0f}" viewBox="0 0 {w:.0f} {h:.0f}">'
    svg += "".join(f'<path d="{p}" fill="none" stroke="{line}" stroke-width="2" stroke-linejoin="round"/>' for p in paths)
    svg += "".join(f'<circle cx="{e[0]:.1f}" cy="{e[1]:.1f}" r="5.5" fill="{dot}" stroke="{ring}" stroke-width="2.5"/>' for e in dots)
    global LAST_GEO
    LAST_GEO = {"kind": "traces", "paths": ptsl, "path_dot": list(range(len(ptsl))), "dots": [[round(float(e[0]), 1), round(float(e[1]), 1)] for e in dots], "r": 5.5}
    return svg + "</svg>", placed


def pads(w, h, n, clr, mode, cols_want=None, stagger=False):
    """n pads in a block above the text (one per unit), top row escaping to the top edge with one shared 45-degree jog,
    right column escaping to the right edge. Same line and dot styling as traces()."""
    line = {"star": "rgba(14,12,14,.30)", "plain": "rgba(255,255,255,.11)", "glass": "rgba(255,255,255,.16)"}[mode]
    dot = {"star": INKD, "plain": ACC, "glass": ACC}[mode]
    ring = {"star": ACC, "plain": SURF, "glass": "#2a2630"}[mode]
    rx0, ry0, rx1, ry1 = 30, 30, w - 30, clr[1] - 14
    rw, rh = rx1 - rx0, ry1 - ry0
    best = None
    for p in range(30, 11, -1):
        for cols in ([cols_want] if cols_want else range(1, int(rw // p) + 2)):
            rows = math.ceil(n / cols)
            if (cols - 1) * p <= rw - 70 and (rows - 1) * p <= rh - 34:
                sc_ = abs(math.log((cols / rows) / (rw / max(rh, 1))))
                if best is None or sc_ < best[3]:
                    best = (p, cols, rows, sc_)
        if best:
            break
    if best is None and cols_want:                              # the asked-for block does not fit: choose one
        return pads(w, h, n, clr, mode, None, stagger)
    p, cols, rows, _ = best
    bw, bh = (cols - 1) * p, (rows - 1) * p
    bx1 = rx1 - 26; bx0 = bx1 - bw; by0 = ry0 + max(40, (rh - bh) * 0.5)
    P = []
    for r in range(rows):
        cnt = cols if r < rows - 1 else n - cols * (rows - 1)
        for c_ in range(cols - cnt, cols):                        # a short last row sits to the right
            P.append((bx0 + c_ * p - (p / 2 if stagger and r % 2 else 0), by0 + r * p, r, c_))
    jog = min(70.0, bx0 - rx0 - 6)
    s = f'<svg width="{w:.0f}" height="{h:.0f}">'
    gp, gpd = [], []
    for di, (px, py, r, c_) in enumerate(P):
        if r == 0:
            y1 = py - 16; y2 = y1 - jog; gp.append([[px - jog, -4], [px - jog, y2], [px, y1], [px, py]]); gpd.append(di)
        elif c_ == cols - 1:
            x1 = px + 12; j2 = min(18.0, w - x1 - 10); gp.append([[w + 4, py + j2], [x1 + j2, py + j2], [x1, py], [px, py]]); gpd.append(di)
    global LAST_GEO
    LAST_GEO = {"kind": "pads", "paths": [[[round(float(a), 1), round(float(b), 1)] for a, b in q] for q in gp], "path_dot": gpd, "dots": [[round(float(a[0]), 1), round(float(a[1]), 1)] for a in P], "r": 5}
    for (px, py, r, c_) in P:
        if r == 0:                                                # up, jog left, up off the card
            y1 = py - 16; y2 = y1 - jog
            s += f'<path d="M{px:.1f},{py:.1f} L{px:.1f},{y1:.1f} L{px - jog:.1f},{y2:.1f} L{px - jog:.1f},-4" fill="none" stroke="{line}" stroke-width="2"/>'
        elif c_ == cols - 1:                                      # right, jog down, right off the card
            x1 = px + 12; j2 = min(18.0, w - x1 - 10)
            s += f'<path d="M{px:.1f},{py:.1f} L{x1:.1f},{py:.1f} L{x1 + j2:.1f},{py + j2:.1f} L{w + 4},{py + j2:.1f}" fill="none" stroke="{line}" stroke-width="2"/>'
    for (px, py, r, c_) in P:
        s += f'<circle cx="{px:.1f}" cy="{py:.1f}" r="5" fill="{dot}" stroke="{ring}" stroke-width="2.5"/>'
    return s + "</svg>", len(P)


def card(x, y, w, h, num, label, n=None, mode="star", seed=1, numpx=104, labpx=28, pad=32, sub="", counted=True, cols=None, stagger=False, key=None):
    """A stat card with a designed back. n = units the terminals count (None = decorative traces)."""
    lab_lines = label.count("<br>") + 1
    block = numpx * 0.92 + 12 + lab_lines * labpx * 1.2 + (30 if sub else 0)
    clear = [(0, h - pad - block - 28, min(w, max(len(num) * numpx * 0.62, 340) + pad + 40), block + pad + 28)]
    if n and n > 15:                       # many units: a chip-style pad array, one pad per unit
        svg, got = pads(w, h, n, clear[0], mode, cols, stagger)
    else:
        want = n if n else 22
        for s in range(seed, seed + 200):
            svg, got = traces(w, h, want, clear, s, mode, counted=bool(n))
            if not n or got == n:
                break
    if key:
        GEO[key] = dict(LAST_GEO, w=round(w, 2), h=round(h, 2), mode=mode, n=n, num=num, x=round(x, 2), y=round(y, 2))
    ink = INKD if mode == "star" else "#fff"
    labc = INKD if mode == "star" else "var(--muted)"
    inner = svg + (f'<div style="position:absolute;left:{pad}px;bottom:{pad}px">'
                   f'<div class="num" style="font-size:{numpx}px;color:{ink}">{num}</div>'
                   f'<div style="font-size:{labpx}px;line-height:1.2;margin-top:12px;color:{labc}">{label}</div>'
                   + (f'<div class="small" style="margin-top:6px;color:{labc};opacity:.85">{sub}</div>' if sub else "") + "</div>")
    cls = {"star": "acc", "plain": "", "glass": "glass"}[mode]
    return box(x, y, w, h, inner, cls), got


frames = []
GEO = {}
LAST_GEO = None


def add(fid, scene, note, body):
    frames.append({"id": fid, "scene": scene, "note": note})
    (OUT / f"{fid}.html").write_text(f"<!doctype html><html><head><meta charset='utf-8'><style>{CSS}</style></head><body>{body}</body></html>", encoding="utf-8")


def still(name):
    return f'<div class="bg"><img src="{U(V3 + name)}"></div>'


log = []

# ---- F1: scene 07, the 39 card with its back ------------------------------------------------------------
x, y, w, h = g(9, 0, 3, 4)
c39, got = card(x, y, w, h, "39", "Campus partners", n=39, seed=7, key="s07_39")
log.append(f"39 card terminals {got}")
add("v4_01", "07 · Card back: 39 campus partners", "The flat orange card gets a back in the brand's circuit language (45° traces, as on the KV and the brand guide). 39 traces end in 39 terminals, one per campus partner; they light one by one as the count runs from 0 to 39.",
    still("07_1_3.88.png") + c39)

# ---- F2: impact at a glance, the event: every card has a back -----------------------------------------------
ev = [("10,000+", "Event footfall", None, None, 0), ("60+", "Sponsors &amp; partners", 60, 20, 0), ("50+", "Exhibition stalls", 50, 10, 1), ("11", "Countries participated", 11, None, 0),
      ("39", "Campus partners", 39, 13, 1), ("7", "International keynotes", 7, None, 0), ("35+", "National speakers", 35, 7, 0), ("11", "Panel discussions", 11, None, 0)]
body = f'<div style="position:absolute;left:{M}px;top:{M + 40}px" class="h2">Impact at a glance <span class="muted">· the event</span></div>'
for k, (num, lab, n, pc, stg) in enumerate(ev):
    x, y, w, h = g((k % 4) * 3, 1 + (k // 4) * 2, 3, 2)
    cc, got = card(x, y, w, h, num, lab, n=n, mode="star" if k == 0 else "plain", seed=20 + k * 7, numpx=76, cols=pc, stagger=bool(stg), key=f"s14_g{k}")
    body += cc; log.append(f"glance {num} {lab}: {got}")
x, y, w, h = g(0, 5, 12, 1)
body += box(x, y, w, 110, f'<div class="small muted" style="position:absolute;left:32px;top:38px">3 days of workshops  ·  4 workshop topics  ·  7 instructors  ·  20 fellows  ·  100+ workshop participants</div>')
add("v4_02", "14 · Impact at a glance (the event): the card system", "Each count card shows its number as terminals: 60 for sponsors, 50 stalls, 11 countries, 39, 7, 35, 11. 10,000+ is too many to draw, so its back is the brand traces only. Dark cards light their terminals orange; the lead card is orange with dark terminals.",
    body)


# ---- F3: countries as a radar centred on Dhaka (true bearing and great-circle distance) ---------------------
def gc(lat1, lon1, lat2, lon2):
    p1, p2, dl = math.radians(lat1), math.radians(lat2), math.radians(lon2 - lon1)
    d = 2 * 6371 * math.asin(math.sqrt(math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2))
    br = math.degrees(math.atan2(math.sin(dl) * math.cos(p2), math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl)))
    return d, br % 360


DHAKA = (23.81, 90.41)
CAP = [("abroad", 27.47, 89.64), ("Nepal", 27.72, 85.32), ("Thailand", 13.76, 100.50), ("Sri Lanka", 6.93, 79.86),
       ("Malaysia", 3.14, 101.69), ("Singapore", 1.35, 103.82), ("Australia", -35.28, 149.13), ("Germany", 52.52, 13.40), ("United Kingdom", 51.51, -0.13)]
x, y, w, h = g(0, 0, 8, 6)
cx, cy, R = w * 0.50, h * 0.57, h * 0.38
dmax = 10000.0
rr = lambda d: R * math.sqrt(d / dmax)
svg = f'<svg width="{w:.0f}" height="{h:.0f}">'
for d in (1000, 5000, 10000):
    svg += f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{rr(d):.1f}" fill="none" stroke="rgba(255,255,255,.10)" stroke-width="1"/>'
    svg += f'<text x="{cx + rr(d) + 6:.1f}" y="{cy - 8:.1f}" fill="#AAA6B2" font-family="Switzer" font-size="19">{d:,} km</text>'
for a in range(0, 360, 45):
    ex, ey = cx + R * math.sin(math.radians(a)), cy - R * math.cos(math.radians(a))
    svg += f'<line x1="{cx:.1f}" y1="{cy:.1f}" x2="{ex:.1f}" y2="{ey:.1f}" stroke="rgba(255,255,255,.05)" stroke-width="1"/>'
pts = []
for nm, la, lo in CAP:
    d, br = gc(*DHAKA, la, lo)
    px, py = cx + rr(d) * math.sin(math.radians(br)), cy - rr(d) * math.cos(math.radians(br))
    pts.append((nm, d, br, px, py))
    svg += f'<line x1="{cx:.1f}" y1="{cy:.1f}" x2="{px:.1f}" y2="{py:.1f}" stroke="rgba(242,90,30,.55)" stroke-width="2"/>'
for nm, d, br, px, py in pts:
    svg += f'<circle cx="{px:.1f}" cy="{py:.1f}" r="7" fill="{ACC}" stroke="{SURF}" stroke-width="3"/>'
svg += f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="11" fill="#fff" stroke="{SURF}" stroke-width="3"/>'
svg += "</svg>"
labs = ""
for nm, d, br, px, py in pts:
    right = br < 180 if nm not in ("Germany", "Malaysia", "abroad") else (nm != "Malaysia")
    lx = px + 16 if right else px - 16
    tx = "translate(0,-50%)" if right else "translate(-100%,-50%)"
    dy = {"abroad": -14, "Nepal": 8, "Thailand": 0, "Malaysia": 4, "Singapore": 4, "Germany": 16, "United Kingdom": -16}.get(nm, 0)
    labs += f'<div style="position:absolute;left:{lx:.0f}px;top:{py + dy:.0f}px;transform:{tx};white-space:nowrap;font-size:24px">{nm} <span class="muted" style="font-size:20px">{d:,.0f} km</span></div>'
labs += f'<div style="position:absolute;left:{cx + 18:.0f}px;top:{cy + 6:.0f}px;font-size:26px;font-weight:600">Dhaka <span class="muted" style="font-weight:500;font-size:20px">host</span></div>'
head = '<div style="position:absolute;left:40px;top:36px"><div class="h2">Countries participated</div><div class="small muted" style="margin-top:8px">Participating countries include · distance from Dhaka</div></div>'
radar = box(x, y, w, h, svg + labs + head, "", "background:#141217")
log.append("radar " + ", ".join(f"{p[0]} {p[1]:.0f}km {p[2]:.0f}deg" for p in pts))
x2, y2, w2, h2 = g(8, 0, 4, 3)
c11, got = card(x2, y2, w2, h2, "11", "Countries participated", n=11, seed=40, key="s05_11")
x3, y3, w3, h3 = g(8, 3, 4, 3)
ph = box(x3, y3, w3, h3, f'<img class="fill" src="{U(V3 + "05_1_3.12.png")}" style="object-position:92% 85%;transform:scale(3.05);transform-origin:88% 82%">')
add("v4_03", "05 · Countries participated: a radar from Dhaka", "Replaces the flag list on a stock map. Each country sits at its true bearing and great-circle distance from Dhaka (capital to capital; rings at 1,000, 5,000 and 10,000 km, square-root scale). Lines draw out from Dhaka one by one. The 11 card back has 11 terminals.",
    radar + c11 + ph)

# ---- F4: estimated media reach by channel, a real bar chart on frosted glass over footage ----------------------
x, y, w, h = g(0, 0, 8, 6)
rows = [("Online", 37.3), ("TV", 6.25), ("Print", 1.85)]
L0, L1, top0 = 170, w - 150, 250
sc = lambda v: (L1 - L0) * v / 40.0
svg = f'<svg width="{w:.0f}" height="{h:.0f}">'
for t in range(0, 41, 10):
    gx = L0 + sc(t)
    svg += f'<line x1="{gx:.1f}" y1="{top0 - 40}" x2="{gx:.1f}" y2="{top0 + 3 * 150 - 50}" stroke="rgba(255,255,255,{.22 if t == 0 else .08})" stroke-width="1"/>'
    svg += f'<text x="{gx:.1f}" y="{top0 + 3 * 150 - 14}" fill="#AAA6B2" font-family="Switzer" font-size="22" text-anchor="middle">{t if t else 0}{"M" if t else ""}</text>'
for i, (nm, v) in enumerate(rows):
    by = top0 + i * 150
    bw = sc(v)
    svg += f'<path d="M{L0},{by} h{bw - 4:.1f} a4,4 0 0 1 4,4 v28 a4,4 0 0 1 -4,4 h-{bw - 4:.1f} z" fill="{ACC}"/>'
    svg += f'<text x="{L0 - 24}" y="{by + 26}" fill="#fff" font-family="Switzer" font-weight="500" font-size="30" text-anchor="end">{nm}</text>'
    svg += f'<text x="{L0 + bw + 16:.1f}" y="{by + 27}" fill="#fff" font-family="Clash Display" font-weight="600" font-size="34">{v:g}M</text>'
svg += "</svg>"
head = '<div style="position:absolute;left:44px;top:40px"><div class="h2">Estimated media reach</div><div class="small muted" style="margin-top:8px">By channel, from 412 coverage instances</div></div>'
foot = '<div class="small muted" style="position:absolute;left:44px;bottom:36px;font-size:20px;max-width:900px">Audience estimates adjusted down 10% for overlap across platforms. Digital extensions of TV coverage are not included.</div>'
chart = box(x, y, w, h, svg + head + foot, "glass")
x2, y2, w2, h2 = g(8, 0, 4, 3)
c45, _ = card(x2, y2, w2, h2, "45.4M+", "Estimated media reach", n=None, seed=60, numpx=104, key="s17_45")
x3, y3, w3, h3 = g(8, 3, 4, 3)
clip = box(x3, y3, w3, h3, f'<img class="fill" src="{U(CROP / "bvnews_26s.jpg")}" style="object-position:50% 50%">')
bgv = f'<div class="bg"><img src="{U(CROP / "bvnews_18s.jpg")}" style="filter:blur(18px) brightness(.55);transform:scale(1.1)"></div>'
add("v4_04", "17 · Estimated media reach: a real chart", "Replaces the single 45.4M+ number. One series, one colour, values at the bar tips, 10M gridlines, the client's own footnote. Frosted glass over the hall footage (client note 16). Bars grow left to right in reading order, 0.4 s apart.",
    bgv + chart + c45 + clip)

# ---- F5: billboards: daily movement as a range on a scale, 25 locations as 25 marks; the 7-day figure dropped --------
x, y, w, h = g(9, 0, 3, 6)
svg = f'<svg width="{w:.0f}" height="{h:.0f}">'
ax0, ax1, ay = 36, w - 36, 330
s2 = lambda v: ax0 + (ax1 - ax0) * v / 10.0
for t in (0, 5, 10):
    svg += f'<line x1="{s2(t):.1f}" y1="{ay - 70}" x2="{s2(t):.1f}" y2="{ay + 22}" stroke="rgba(255,255,255,.10)" stroke-width="1"/>'
    svg += f'<text x="{s2(t):.1f}" y="{ay + 52}" fill="#AAA6B2" font-family="Switzer" font-size="20" text-anchor="middle">{t if t == 0 else f"{t}M"}</text>'
svg += f'<rect x="{ax0}" y="{ay - 6}" width="{ax1 - ax0}" height="12" rx="6" fill="rgba(255,255,255,.08)"/>'
svg += f'<rect x="{s2(5.615):.1f}" y="{ay - 14}" width="{s2(8.385) - s2(5.615):.1f}" height="28" rx="4" fill="{ACC}"/>'
for k in range(25):                                            # 25 locations
    cx_, cy_ = 36 + (k % 5) * ((w - 72) / 4), 560 + (k // 5) * 62
    svg += f'<rect x="{cx_ - 16:.1f}" y="{cy_ - 11}" width="32" height="22" rx="3" fill="none" stroke="{ACC}" stroke-width="2"/>'
svg += "</svg>"
inner = svg + ('<div style="position:absolute;left:36px;top:36px"><div class="num" style="font-size:76px">5.6–8.4M</div>'
               '<div class="labS muted" style="margin-top:12px">Daily movement<br>across 25 locations</div></div>'
               '<div class="small muted" style="position:absolute;left:36px;top:470px">25 LED billboard locations</div>')
bb = box(x, y, w, h, inner, "glass")
add("v4_05", "18 · Billboards: the daily range on a scale", "The two cards become one: the 5.6–8.4M daily range drawn on a 0–10M scale, and 25 screen marks, one per location, lighting as the CCTV feeds play. \"×7 days\" and the 39.3–58.7M card are gone (client note 19; v3 still had them).",
    still("18_1_3.92.png") + f'<div style="position:absolute;left:{x - 8:.0f}px;top:0;width:{W - x + 8:.0f}px;height:1080px;background:{BG}"></div>' + bb)

# ---- F6: byte-size media: the real posts on a date axis ------------------------------------------------------
posts = [("24 June 2026", ["01", "02", "05"], ["The Front Page", "Vault", "The Headlines"]),
         ("25 June 2026", ["04", "06", "07", "08"], ["Cablgram", "Infogram", "Dhaka Chronicles", "Sozoo Today"])]
for grp in posts:
    for pid in grp[1]:
        im = Image.open(POSTS + f"{pid}_ig.png").convert("RGB")
        hh = im.height; ww = int(round(hh * 0.8))
        im.crop((0, 0, ww, hh)).save(CROP / f"post_{pid}.jpg", quality=92)
pw, ph_, ay = 270, 338, 540
body = (f'<div style="position:absolute;left:{M}px;top:{ay - 92}px;width:520px"><div class="h2">Byte-size media</div>'
        '<div class="small muted" style="margin-top:12px">Posts by 7 news pages.<br>Each posted on Facebook and Instagram.</div></div>')
body += f'<div style="position:absolute;left:620px;right:{M}px;top:{ay}px;height:2px;background:rgba(255,255,255,.18)"></div>'
slots = {0: [(640, "up"), (926, "up"), (783, "down")], 1: [(1282, "up"), (1568, "up"), (1282, "down"), (1568, "down")]}
for gi, (date, ids, names) in enumerate(posts):
    x0 = slots[gi][0][0]
    body += f'<div style="position:absolute;left:{x0}px;top:{ay - 13}px;width:3px;height:28px;background:{ACC}"></div>'
    body += f'<div style="position:absolute;left:{x0 + 14}px;top:{ay - 19}px;background:{BG};padding:0 12px;font-size:26px">{date}</div>'
    for (px, side), pid, nm in zip(slots[gi], ids, names):
        py = ay - 52 - ph_ if side == "up" else ay + 52
        body += box(px, py, pw, ph_, f'<img class="fill" src="{U(CROP / f"post_{pid}.jpg")}">', "", "border-radius:8px")
        ny = py - 36 if side == "up" else py + ph_ + 10
        body += f'<div style="position:absolute;left:{px}px;top:{ny}px;font-size:22px">{nm}</div>'
add("v4_06", "23 · Byte-size media: the posts on a date axis", "No statistics (client note 21): the real posts, placed on the day each page published them (24 and 25 June, from the post-links sheet). Posts slide in along the axis in date order. Nutshell Today's posts are deleted, so 7 of the 8 pages show.",
    body)

# ---- F7: partners on show: where BRAC Bank and Axentec appeared -------------------------------------------------
gate = Image.open(PH + "SK_06929.jpg").convert("RGB")
gw, gh = gate.size
crop = gate.crop((int(gw * 0.355), int(gh * 0.33), int(gw * 0.705), int(gh * 0.7)))
crop.save(CROP / "gate_push.jpg", quality=93)
x, y, w, h = g(0, 0, 8, 6)
gate_t = box(x, y, w, h, f'<img class="fill" src="{U(CROP / "gate_push.jpg")}">')


def tag(px, py, pw, ph, text, lx, ly):
    s = f'<div style="position:absolute;left:{px}px;top:{py}px;width:{pw}px;height:{ph}px;border:2px solid {ACC};border-radius:6px"></div>'
    return s + f'<div style="position:absolute;left:{lx}px;top:{ly}px;background:{ACC};color:{INKD};font-size:22px;font-weight:600;padding:6px 12px;border-radius:4px;white-space:nowrap">{text}</div>'


x2, w2 = g(8, 0, 4, 6)[0], g(8, 0, 4, 6)[2]
h2 = w2 * 1.25; y2 = M + (H - 2 * M - h2) / 2
post = box(x2, y2, w2, h2, f'<img class="fill" src="{U(CROP / "post_01.jpg")}">')
tags = tag(858, 622, 150, 170, "Entry gate", 1022, 688) + tag(1606, 618, 166, 204, "KV in a news post", 1392, 700)
add("v4_07", "New · Partners on show", "A new beat for sponsors: where BRAC Bank and Axentec actually appeared. Tags mark real placements only: the entry gate (Powered by BRAC BANK, in association with axentec) and the KV inside The Front Page's post. In AE the tags track the footage.",
    gate_t + post + tags)

(OUT / "geo.json").write_text(json.dumps(GEO), encoding="utf-8")
(OUT / "frames.json").write_text(json.dumps(frames, indent=1), encoding="utf-8")
print("\n".join(log))

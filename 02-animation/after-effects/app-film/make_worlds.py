"""The scene art for the restyle: one lit world per card, in the brand's colours. Each card's picture shows what its word means.
Each world is drawn in linear light and saved as plates for After Effects: an opaque field, then layers with alpha that can move apart when the film is animated.
Nothing here redraws the mascot, the wordmark or any Quranic text. The moon rising on Together is the supplied mascot art, scaled uniformly and cropped by the frame.
usage: make_worlds.py [w1 w2 w3 w4 hi to en ph]"""
import sys
import numpy as np
from worlds_core import *

BRAND = r"<project>"
NAVY = "#011941"
# Arabic boxes on the cards (x0, y0, x1, y1), so no dust lands near a letter. Keep in step with restyle_design.jsx.
STRIP_BOX = (540, 24, 1510, 186)
ROOT_BOX = (1560, 24, 1940, 186)


def specks(n, seed, clear=(), keep=225, peak=0.5, tint="#DCE6FF", name="dust"):
    a = dust(n, seed, clear, keep, peak, "#FFFFFF")[..., 0]
    return save_light(a * 1.5, tint, "#FFFFFF", name, seed=seed)


def w1():
    """al-ḥamdu: praise that comes with love and gratitude. Two small lights, each ringing outward, and where their ripples cross the air turns to lace. Two sources, one praise."""
    A, B = (490.0, 1322.0), (1530.0, 1176.0)  # not level and not the same size, so the two can't read as a pair of eyes
    f = ground([(0, NAVY), (0.56, "#021D49"), (0.84, "#14173F"), (1, "#26152F")],
               [(1024, 520, 960, 460, "#0B2A63", 0.24)], seed=11, clouds=0.1, vign=0)
    fv = save_rgb(f, "w1_field")
    ra, rb = np.hypot(X - A[0], Y - A[1]), np.hypot(X - B[0], Y - B[1])
    tha, thb = np.arctan2(Y - A[1], X - A[0]), np.arctan2(Y - B[1], X - B[0])
    # the ripples are drawn by hand, nearly but not quite round; close to the source they are true circles, or they turn polygonal
    ra2 = ra + (1.5 * np.sin(5 * tha + 1.1) + 0.8 * np.sin(13 * tha + ra / 190)) * np.clip(ra / 700, 0.04, 1)
    rb2 = rb + (1.5 * np.sin(4 * thb + 2.3) + 0.8 * np.sin(11 * thb + rb / 170)) * np.clip(rb / 700, 0.04, 1)
    ca, cb = rings_cov(ra2, 34.0, 1.9), rings_cov(rb2, 34.0, 1.9)
    ea = np.exp(-(ra / 340) ** 1.5) * 1.15 + 0.34 * (1 - smooth(480, 1060, ra))
    eb = np.exp(-(rb / 270) ** 1.5) * 1.15 + 0.3 * (1 - smooth(400, 900, rb))
    # they die away before the word by distance, not along a horizontal line, and thin out behind the sentence
    keep = smooth(0, 280, box_dist([(560, 190, 1490, 660)])) * (1 - 0.68 * np.exp(-((Y - 900) / 175) ** 4))
    glowa, glowb = gauss(ca * ea, 4.5) * 0.45, gauss(cb * eb, 4.5) * 0.45
    pa = save_light((ca * ea + glowa) * keep, "#E0402F", "#FFC4B4", "w1_ripples_love", seed=12, knee=(0.45, 1.0))
    pb = save_light((cb * eb + glowb) * keep, "#E8820E", "#FFDFA0", "w1_ripples_gratitude", seed=13, knee=(0.45, 1.0))
    mid = np.exp(-((X - 1010) / 420) ** 2 - ((Y - 1249) / 300) ** 2)
    lace = save_light(ca * cb * mid * keep * 3.2, "#FFD08A", "#FFF8EA", "w1_lace", seed=14)
    pool = save_light(np.exp(-((X - 1010) / 340) ** 2 - ((Y - 1249) / 240) ** 2) * 0.16, "#C96A2A", "#FFC98A", "w1_meeting", seed=15)

    def source(p):
        d2 = (X - p[0]) ** 2 + (Y - p[1]) ** 2
        return np.exp(-d2 / (2 * 6.5 ** 2)) * 26 + np.exp(-d2 / (2 * 22 ** 2)) * 2.0 + np.exp(-d2 / (2 * 80 ** 2)) * 0.9 + np.exp(-d2 / (2 * 300 ** 2)) * 0.30
    la = save_light(source(A), "#C8281E", "#FFF4EE", "w1_love", seed=16, knee=(0.8, 1.0))  # stays its colour until nearly opaque, or a pale ring goes grey over the navy
    lb = save_light(source(B), "#D86A08", "#FFF8E6", "w1_gratitude", seed=17, knee=(0.8, 1.0))
    d = specks(120, 21, (STRIP_BOX, ROOT_BOX, (560, 190, 1490, 660)), peak=0.3, name="w1_dust")
    stack("w1", fv, [d, pool, pa, pb, lace, la, lb])


def w2():
    """lillāhi: all that praise belongs to Him. Every strand gathers and leans towards the Name, then stops short of it. Nothing radiates from the Name."""
    f = ground([(0, NAVY), (0.6, "#021E49"), (1, "#042450")], [(1666, 540, 700, 600, "#0B2A63", 0.5), (1400, 1330, 1000, 300, "#0E2F62", 0.22)], seed=23, clouds=0.1, vign=0)
    fv = save_rgb(f, "w2_field")
    r = np.random.default_rng(5)
    N, S = 150, 5200
    t = np.linspace(0, 1, S)
    p = bezier((2170, 1216), (1640, 1120), (1110, 1392), (668, 1254), t)
    tan = np.gradient(p, axis=0)
    nor = np.stack([-tan[:, 1], tan[:, 0]], 1) / (np.linalg.norm(tan, axis=1, keepdims=True) + 1e-9)
    width = 2.0 + 306 * (1 - t) ** 1.28
    buf = np.zeros((H, W), np.float32)
    ds = np.linalg.norm(tan, axis=1)
    for i in range(N):
        u = (i + r.random() * 0.8) / N * 2 - 1
        ph1, ph2 = r.random() * 6.3, r.random() * 6.3
        wob = (np.sin(t * 7.3 + ph1) * 6 + np.sin(t * 17 + ph2) * 2.4) * (1 - t) ** 0.9
        q = p + nor * (u * width + wob)[:, None]
        ramp = (0.46 + 0.36 * smooth(0.0, 0.8, t)) * (0.24 + 0.76 * (width / 308) ** 0.36)
        endfade = 1 - smooth(0.90, 1.0, t)
        startfade = smooth(0.0, 0.04, t)
        b = (0.45 + 1.0 * r.random() ** 2.4) * ramp * endfade * startfade * ds
        splat(q, b.astype(np.float32), buf)
    # a soft clearing where li- stands on the stream, and one where its label does: no strand runs through a letter
    clearing = 1 - 0.94 * np.exp(-(((X - 1666) / 244) ** 4 + ((Y - 1206) / 206) ** 4))
    buf = buf * clearing
    fine = gauss(buf, 0.65)
    glow = gauss(buf, 6) * 0.7 + gauss(buf, 30) * 0.3
    st = save_light(fine * 3.0 + glow * 0.75, "#E58E26", "#FFEBC8", "w2_strands", knee=(0.6, 1.0))
    d = specks(100, 31, (STRIP_BOX, (1340, 190, 1940, 980), (1400, 990, 1950, 1430), (170, 1060, 700, 1460)), peak=0.26, name="w2_dust")
    stack("w2", fv, [d, st])


def w3():
    """rabbi: the One who owns, nurtures and sustains. The rings of the tree from the film's own opening, huge, heart to bark, reading left to right."""
    C = (352.0, 1116.0)
    R1, R2, R3 = 608.0, 1087.0, 1561.0  # so each zone meets the ruler (y 1320) right over its verb in the sentence; keep in step with restyle_design.jsx
    f = ground([(0, "#02222C"), (0.55, "#032B33"), (1, "#042F36")], [(C[0], C[1], 1000, 760, "#0A4A4C", 0.34), (1640, 500, 660, 600, "#074A50", 0.4)], seed=37, clouds=0.12, vign=0)
    fv = save_rgb(f, "w3_field")
    r = np.random.default_rng(9)
    gaps = np.clip(r.gamma(5.5, 3.9, 170), 8.5, 50.0)  # year by year: rings vary in width, with a few lean years
    for k in r.integers(0, 170, 14):
        gaps[k] *= 0.45
    radii = np.cumsum(gaps) + 14
    dx, dy = X - C[0], Y - C[1]
    th = np.arctan2(dy, dx)
    rr = np.hypot(dx, dy)
    wob = np.zeros_like(rr)
    for k, a in [(2, 11.0), (3, 8.0), (5, 5.0), (7, 3.0), (11, 2.0), (17, 1.2), (29, 0.7)]:
        wob += a * np.sin(k * th + r.random() * 6.3 + rr / (260 + r.random() * 420))
    q = np.maximum(rr + wob * np.clip(rr / 500, 0.0, 1.7), 0)
    i = np.clip(np.searchsorted(radii, q), 1, len(radii) - 1)
    r0, r1 = radii[i - 1], radii[i]
    u = np.clip((q - r0) / (r1 - r0), 0, 1)
    late = u ** 6  # a ring is soft early wood running into a sharp edge
    edge = np.clip(1.15 - np.abs(q - r1) * 0.9, 0, 1)
    radial = 0.88 + 0.2 * (np.sin(th * 900 + 3 * np.sin(th * 47)) * 0.5 + 0.5)
    # three zones of one life: the glowing heart, the copper of the growing years, the quieter bark-side wood
    env = np.where(q < R1, 2.5, np.where(q < R2, 1.35, 0.78)) * np.exp(-(q / 1800) ** 2)
    env = gauss(env, 5)
    # cut clean along the ruler like a drawn section, dying away before the Arabic by distance and thinning out behind "Lord"
    keep = smooth(170, 360, Y) * (1 - smooth(1318, 1322, Y)) * smooth(0, 420, box_dist([(1340, 190, 2100, 800)])) * (1 - smooth(1570, 1860, q))
    keep = keep * (1 - 0.72 * np.exp(-((X - 1650) / 430) ** 4 - ((Y - 1040) / 170) ** 4))
    crack = np.zeros_like(rr)
    for a0 in (-2.75, -1.92, -0.42, 0.78, 2.2):  # checks: a few dry radial cracks in the heartwood
        d_ = np.abs(np.angle(np.exp(1j * (th - a0 + 0.016 * np.sin(rr / 37))))) * rr
        w_ = np.clip(2.8 - rr / 200, 0, 2.8)
        crack = np.maximum(crack, np.clip(w_ - d_, 0, 1) * (1 - smooth(180, 560, rr)))
    ring_i = (late * 0.5 + edge * 1.15) * radial * env * (1 - crack * 0.92) * keep
    ring_i = ring_i + gauss(ring_i, 5) * 0.34
    rv = save_light(ring_i, "#C4641E", "#FFDDA6", "w3_rings", knee=(0.42, 1.0))
    b_i = np.zeros_like(rr)
    for Rb in (R1, R2, R3):  # the edge of each zone is drawn a little brighter, one year wide
        kk = np.argmin(np.abs(radii - Rb))
        b_i += np.clip(1.5 - np.abs(q - radii[kk]) * 0.9, 0, 1) * keep * 0.42
    bv = save_light(b_i + gauss(b_i, 3) * 0.3, "#E8C9A4", "#FFF3E2", "w3_zones")
    heart = np.exp(-(rr / 250) ** 2) * 0.7 + np.exp(-(rr / 620) ** 2) * 0.2
    hv = save_light(heart * (1 - smooth(1318, 1322, Y)), "#8A4A16", "#FFB868", "w3_heart", knee=(0.3, 1.0))
    d = specks(50, 41, (STRIP_BOX, ROOT_BOX, (1250, 170, 1990, 1120)), peak=0.22, tint="#E6F2E6", name="w3_dust")
    stack("w3", fv, [d, hv, rv, bv])


def planet(cx, cy, Rr, kind, L=(-0.10, -0.80, -0.58), tilt=-0.35, seed=1, rim="#9ED9FF", rim_amp=0.7, grain=0.42):
    """A lit sphere, shaded with grain at the terminator in the brand's flat-vector language, lit from above and behind, so each world is a bright crescent: the film's moon, in another colour. Returns colour, alpha and the lit limb for the halo."""
    dx, dy = (X - cx) / Rr, (Y - cy) / Rr
    d2 = dx * dx + dy * dy
    inside = d2 < 1.0
    nz = np.sqrt(np.clip(1 - d2, 0, 1))
    c, s = np.cos(tilt), np.sin(tilt)
    nx, ny = c * dx + s * dy, -s * dx + c * dy
    lat = np.arcsin(np.clip(ny, -1, 1))
    lon = np.arctan2(nx, nz + 1e-5)
    L = np.array(L, np.float32) / np.linalg.norm(L)
    lam = dx * L[0] + dy * L[1] + nz * L[2]
    rnd = np.random.default_rng(seed + 900).random((H, W), dtype=np.float32) - 0.5
    shade = smooth(-0.02, 0.5, lam + rnd * grain * (1 - smooth(0.0, 0.4, np.abs(lam - 0.1))))
    tw, th = 2048, 1024
    n1 = fbm(330, seed, 6, tw, th)
    n2 = fbm(90, seed + 5, 5, tw, th)
    iu = np.clip(((lon + np.pi / 2) / np.pi) * (tw - 1), 0, tw - 1).astype(np.int32)
    iv = np.clip(((lat + np.pi / 2) / np.pi) * (th - 1), 0, th - 1).astype(np.int32)
    a, b = n1[iv, iu], n2[iv, iu]
    if kind == "sea":   # teal water and flat green land
        land = smooth(0.505, 0.522, a + (b - 0.5) * 0.14)
        alb = lin("#0F7F98")[None, None] * (1 - land[..., None]) + lin("#688F46")[None, None] * land[..., None]
        cloud = smooth(0.58, 0.7, fbm(150, seed + 9, 5, tw, th)[iv, iu]) * 0.45
        alb = alb * (1 - cloud[..., None]) + lin("#E9F4F4")[None, None] * cloud[..., None]
    elif kind == "dust":  # rust
        alb = lin("#A8481A")[None, None] * (1 - a[..., None]) + lin("#E08A52")[None, None] * a[..., None]
        alb = alb * (0.86 + 0.34 * b[..., None])
    elif kind == "bands":  # slow bands of tan and blush
        v = lat * 4.6 + (a - 0.5) * 1.0 + (b - 0.5) * 0.2
        w = 0.5 + 0.5 * np.sin(v * 3.1)
        alb = lin("#C89364")[None, None] * (1 - w[..., None]) + lin("#FFA4A4")[None, None] * w[..., None]
        alb = alb * (0.82 + 0.26 * (0.5 + 0.5 * np.sin(v * 9.3 + 1))[..., None])
    elif kind == "ice":   # sky
        alb = lin("#80D5EC")[None, None] * (1 - a[..., None]) + lin("#EAFBFF")[None, None] * a[..., None]
    else:                 # night teal, with long slow cloud
        v = np.clip(0.5 + (fbm(160, seed + 3, 5, tw, th)[iv, iu] - 0.5) * 1.8 + 0.2 * np.sin(lat * 18 + a * 5), 0, 1)
        alb = lin("#0B6F7C")[None, None] * (1 - v[..., None]) + lin("#2BC4D2")[None, None] * v[..., None]
    dark = lin("#02163C") + alb * 0.012
    col = dark * (1 - shade[..., None]) + alb * (shade[..., None] * 1.05)
    limb = (1 - nz) ** 3.0 * smooth(0.0, 0.5, lam)
    col = col + limb[..., None] * lin(rim) * rim_amp
    alpha = np.clip(Rr - np.hypot(X - cx, Y - cy) + 0.5, 0, 1)
    lit = (inside * smooth(0.02, 0.5, lam) * (1 - nz) ** 1.1).astype(np.float32)
    return col, alpha, lit


def w4():
    """al-ʿālamīn: every realm of creation, each a sign of its Maker. Worlds on their orbits round a great planet rising at the foot of the frame, the first full colour in the film. No sun: the light comes from above, out of frame."""
    Ct = (1024.0, 2056.0)
    f = ground([(0, NAVY), (0.7, "#011E48"), (1, "#03285A")], [(1024, 1400, 1400, 220, "#0E5A8C", 0.1), (1024, 450, 900, 400, "#0B2A63", 0.38)], seed=47, clouds=0.14, vign=0)
    fv = save_rgb(f, "w4_field")
    P = [(Ct[0], Ct[1], 856.0, "night", 4), (1968.0, 1264.0, 250.0, "sea", 8), (66.0, 1088.0, 196.0, "dust", 12), (1566.0, 1186.0, 52.0, "ice", 16), (428.0, 1226.0, 78.0, "bands", 21)]
    rc = np.hypot(X - Ct[0], Y - Ct[1])
    thc = np.arctan2(Y - Ct[1], X - Ct[0])
    lines = np.zeros((H, W), np.float32)
    for rr_, amp in ((1022, 0.42), (1230, 0.3), (1364, 0.24), (1520, 0.14)):
        lines += np.clip(1.35 - np.abs(rc - rr_), 0, 1) * amp
    # a ruler on the first orbit: fine ticks, a longer one every fifth
    deg = np.degrees(thc) + 360
    m = np.abs(np.mod(deg + 0.75, 1.5) - 0.75) * np.pi / 180 * rc
    tick = np.clip(1.0 - m, 0, 1) * ((rc > 1022) & (rc < 1034))
    m5 = np.abs(np.mod(deg + 3.75, 7.5) - 3.75) * np.pi / 180 * rc
    tick5 = np.clip(1.1 - m5, 0, 1) * ((rc > 1022) & (rc < 1050))
    lines += np.maximum(tick * 0.3, tick5 * 0.5)
    fade = smooth(830, 1150, Y) * smooth(0, 150, box_dist([(380, 190, 1668, 1120)]))
    orb = save_light(lines * fade, "#9FC4FF", "#E6F1FF", "w4_orbits")
    overs, halo_all = [], np.zeros((H, W), np.float32)
    names = ["w4_a_near", "w4_b_sea", "w4_c_dust", "w4_d_ice", "w4_e_bands"]
    rims = ["#6FE6FF", "#8FE3FF", "#FFA36E", "#D8F6FF", "#FFC6B0"]
    halos = []
    for (cx, cy, Rr, kind, seed), nm, rm in zip(P, names, rims):
        col, al, lit = planet(cx, cy, Rr, kind, seed=seed, rim=rm, rim_amp=1.15)
        overs.append(save_rgba(col, al, nm, seed=seed))
        h = gauss(lit, max(Rr * 0.03, 3)) * 0.7 + gauss(lit, max(Rr * 0.12, 9)) * 0.8 + gauss(lit, max(Rr * 0.4, 20)) * 0.42
        halos.append(save_light(h, rm, "#FFFFFF", nm + "_halo", seed=seed + 1, knee=(0.5, 1.0)))
    d = specks(300, 51, (STRIP_BOX, ROOT_BOX, (500, 190, 1548, 680)), peak=0.42, name="w4_dust")
    stack("w4", fv, [d, orb] + halos + overs)


def hi():
    """The highlight: the first sliver of the moon at the foot of the frame, far from the verse. It fills through the film."""
    f = ground([(0, NAVY), (0.72, "#011E48"), (1, "#042757")], [(1024, 760, 1000, 420, "#0B2A63", 0.3)], seed=61, clouds=0.1, vign=0)
    fv = save_rgb(f, "hi_field")
    C, R = (1024.0, 3268.0), 1900.0
    rr = np.hypot(X - C[0], Y - C[1])
    d = R - rr
    rim = np.exp(-(d / 2.6) ** 2) * 3.4
    inner = np.where(d > 0, np.exp(-d / 26) * 1.6 + np.exp(-d / 110) * 0.3, 0)
    outer = np.where(d < 0, np.exp(d / 22) * 0.5 + np.exp(d / 110) * 0.17 + np.exp(d / 380) * 0.05, 0)
    limb = save_light((rim + inner + outer).astype(np.float32), "#4F86D6", "#FFF2D2", "hi_limb", knee=(0.14, 0.85))
    stack("hi", fv, [limb])


def supplied_mascot():
    """The supplied SVG, drawn by a browser at 4060 px with its own gradients (MuPDF turns them black). See <scratch>"""
    return np.asarray(Image.open(r"<scratch>").convert("RGBA")).copy()


TOP_OF_MOON = 1330


def to():
    """Together: the moon has risen. It is Moonapp's own head, the supplied art, scaled uniformly and cropped by the frame, so the end card can answer it."""
    f = ground([(0, NAVY), (0.5, "#021E49"), (1, "#0C2450")], [(1024, 450, 1000, 400, "#0B2A63", 0.42)], seed=71, clouds=0.1, vign=0)
    fv = save_rgb(f, "to_field")
    a = supplied_mascot()
    Image.fromarray(a, "RGBA").save(os.path.join(OUT, "to_moon.png"))
    al = a[..., 3] > 128
    ys = np.where(al.any(1))[0]
    top = ys[0]
    rows = {}
    for off in (60, 200, 400):
        xs = np.where(al[top + off])[0]
        rows[off] = (int(xs[0]), int(xs[-1]))
    cxr = (rows[400][0] + rows[400][1]) / 2
    print("mascot raster", a.shape, "top row", top, "chords", rows, "centre x", cxr)
    # where the raster sits so the crown is at TOP_OF_MOON and centred on the frame; restyle_design.jsx uses these
    ox, oy = 1024 - cxr, TOP_OF_MOON - top
    print("layer centre", ox + a.shape[1] / 2, oy + a.shape[0] / 2)
    ml = np.zeros((H, W), np.float32)
    y0, y1 = max(0, int(oy)), H
    x0, x1 = max(0, int(ox)), min(W, int(ox) + a.shape[1])
    ml[y0:y1, x0:x1] = a[y0 - int(oy):y1 - int(oy), x0 - int(ox):x1 - int(ox), 3] / 255.0
    glow = gauss(ml, 16) * 0.75 + gauss(ml, 60) * 0.5 + gauss(ml, 170) * 0.36 + gauss(ml, 380) * 0.2
    gv = save_light(glow, "#4F86D6", "#FFDFA0", "to_glow", knee=(0.2, 0.85))  # moonlight lifts a night sky to a paler blue; only right beside the moon does it turn warm
    dv = specks(90, 73, ((110, 120, 1940, 520),), keep=240, peak=0.3, name="to_dust")
    moon = enc(np.zeros((H, W, 3), np.float32))
    mcol = np.zeros((H, W, 3), np.float32)
    mcol[y0:y1, x0:x1] = a[y0 - int(oy):y1 - int(oy), x0 - int(ox):x1 - int(ox), :3] / 255.0
    stack("to", fv, [dv, gv, (mcol, ml)])


def pine(d, x, base, h, col, s=2):
    """A stylised pine from the brand's scenes: three stacked tiers."""
    w = h * 0.42
    for k, (t0, t1, wide) in enumerate(((0.0, 0.46, 1.0), (0.26, 0.72, 0.78), (0.52, 1.0, 0.54))):
        y0, y1 = base - h * t0, base - h * t1
        d.polygon([((x - w * wide / 2) * s, y0 * s), ((x + w * wide / 2) * s, y0 * s), (x * s, y1 * s)], fill=col)
    d.rectangle([(x - h * 0.03) * s, (base - 2) * s, (x + h * 0.03) * s, (base + h * 0.06) * s], fill=col)


def hill(d, pts, col, s=2):
    d.polygon([(px * s, py * s) for (px, py) in pts] + [(W * s + 10, H * s + 10), (-10, H * s + 10)], fill=col)


def curve(x0, x1, y, amp, ph, n=240, freq=1.0):
    xs = np.linspace(x0, x1, n)
    return [(float(a), float(y + amp * np.sin((a / 2048) * 6.283 * freq + ph) + amp * 0.28 * np.sin((a / 2048) * 6.283 * 2.7 * freq + ph * 2.1))) for a in xs]


HILLTOP = 846
MOONAPP_END = (1024, 524, 46)  # x, y, scale %: its feet just into the hilltop


def en():
    """The end card: the app's own world at night, hills and pines in flat vector with a little grain. The colours are read from the app's night screen."""
    from PIL import ImageDraw
    f = ground([(0, "#071A3A"), (0.62, "#08254E"), (1, "#0A2B57")], [(1024, 490, 860, 620, "#0F3A7A", 0.55)], seed=81, clouds=0.1, vign=0)
    fv = save_rgb(f, "en_field")
    s = 2
    im = Image.new("RGBA", (W * s, H * s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    hx = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    hill(d, curve(-20, W + 20, 900, 60, 0.6, freq=0.9), hx("#104367"), s)
    hill(d, curve(-20, W + 20, 990, 50, 2.6, freq=1.1), hx("#0C2C56"), s)
    for (x, b, h) in ((70, 1010, 270), (168, 1040, 180), (262, 1002, 230), (1800, 980, 260), (1902, 1012, 320), (1996, 990, 210), (1700, 1020, 160)):
        pine(d, x, b, h, hx("#081C36"), s)
    hill(d, curve(-20, W + 20, 1080, 34, 4.2, freq=1.3), hx("#0A2448"), s)
    xs = np.linspace(-20, W + 20, 400)
    top = [(float(a), float(HILLTOP + 330 * ((a - 1024) / 1120) ** 2)) for a in xs]  # the hill Moonapp sits on
    hill(d, top, hx("#061D37"), s)
    arr = np.asarray(im.resize((W, H), Image.LANCZOS), dtype=np.float32) / 255
    col, al = arr[..., :3], arr[..., 3]
    rnd = np.random.default_rng(83).random((H, W), dtype=np.float32) - 0.5
    col = np.clip(col * (1 + 0.10 * rnd[..., None]), 0, 1)
    Image.fromarray((np.dstack([col, al]) * 255 + 0.5).astype(np.uint8), "RGBA").save(os.path.join(OUT, "en_hills.png"))
    rim = np.exp(-((Y - (HILLTOP + 330 * ((X - 1024) / 1120) ** 2)) / 3.2) ** 2) * np.exp(-((X - 1024) / 380) ** 2) * 1.2
    # the halo hugs Moonapp's own outline: the supplied art at its size and place on the card, keep in step with restyle_design.jsx
    art = Image.open(os.path.join(BRAND, "moonapp-reading.png")).convert("RGBA")
    lw, lh = int(art.width * MOONAPP_END[2] / 100), int(art.height * MOONAPP_END[2] / 100)
    ml = np.zeros((H, W), np.float32)
    ax, ay = int(MOONAPP_END[0] - lw / 2), int(MOONAPP_END[1] - lh / 2)
    ml[ay:ay + lh, ax:ax + lw] = np.asarray(art.resize((lw, lh), Image.LANCZOS), dtype=np.float32)[..., 3] / 255
    halo = gauss(ml, 10) * 0.5 + gauss(ml, 36) * 0.42 + gauss(ml, 110) * 0.34 + gauss(ml, 300) * 0.26
    hv = save_light(halo, "#4F86D6", "#FFE3A8", "en_halo", knee=(0.2, 0.8))
    rv = save_light(rim, "#C98A3A", "#FFE9BE", "en_rim")
    dv = specks(300, 87, peak=0.5, name="en_stars")
    stack("en", fv, [dv, hv, (col, al), rv])


def ph():
    """Four small moons for the corner of the word cards: the light fills as the verse is understood. These are plain moons, not the mascot."""
    S_ = 256
    yy, xx = np.meshgrid(np.arange(S_, dtype=np.float32), np.arange(S_, dtype=np.float32), indexing="ij")
    c, R_ = (S_ - 1) / 2, S_ * 0.36
    dx, dy = (xx - c) / R_, (yy - c) / R_
    d2 = dx * dx + dy * dy
    nz = np.sqrt(np.clip(1 - d2, 0, 1))
    alpha = np.clip((1 - np.sqrt(d2)) * R_ + 0.5, 0, 1)
    for n, phase in ((1, 0.20), (2, 0.42), (3, 0.68), (4, 0.92)):
        a = np.pi * (1 - phase)  # the light comes from the right, the way the verse is read
        L = np.array((np.sin(a), 0.0, np.cos(a)), np.float32)
        lam = dx * L[0] + nz * L[2]
        lit = smooth(-0.04, 0.04, lam)
        rnd = np.random.default_rng(n).random((S_, S_), dtype=np.float32) - 0.5
        day = lin("#F7C56E")[None, None] * (1 - nz[..., None]) + lin("#FDE9B4")[None, None] * nz[..., None]
        col = lin("#17305F")[None, None] * (1 - lit[..., None]) + day * lit[..., None]
        v = np.clip(enc(col * (1 + 0.05 * rnd[..., None])), 0, 1)
        rgba = np.dstack([v, alpha])
        Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), "RGBA").save(os.path.join(OUT, "phase_%d.png" % n))


TARGETS = {"w1": w1, "w2": w2, "w3": w3, "w4": w4, "hi": hi, "to": to, "en": en, "ph": ph}
if __name__ == "__main__":
    for k in (sys.argv[1:] or list(TARGETS)):
        TARGETS[k]()
        print("made", k, flush=True)

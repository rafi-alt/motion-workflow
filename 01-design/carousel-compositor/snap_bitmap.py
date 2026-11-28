"""Make a bitmap picture from Gemini exact: find its true pixel grid, and set every pixel to the nearest BRAND colour.

The user (25 Nov): "tell gemini to apply the bitmap effect that matches with my color pallet". Gemini draws the
bitmap, but an image model only comes near a hex code, and it hands the picture back as a JPEG (blurred pixel
edges, colours a few steps off). This reads the bitmap back off the JPEG, one colour per pixel, and writes it out
again in the exact brand colours:

    out/spool/<name>-gemini.png     Gemini's picture as it came
    out/spool/<name>-1x.png         the bitmap itself, one image pixel per bitmap pixel
    out/spool/<name>.png            the same, enlarged with hard edges, on Plum Noir
    out/spool/<name>-cutout.png     the same with the Plum Noir pixels see-through (to lay on the plum sheet)

Run:  python build/snap_bitmap.py <picture in assets/raw> <name> [colours to allow, default: plum persimmon cloud jade wasabi]
"""
import os, sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRAND = {"wasabi": "#E9F056", "persimmon": "#FF5C34", "jade": "#AEB8A0", "plum": "#351E28",
         "coolblue": "#D7EFFF", "cloud": "#F8F9F3", "ink": "#170D12"}
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def comb(g, pitch, phase):
    """How much of the change between neighbours lies on the lines of a grid (1: no more than by chance)."""
    pos = np.round(phase + np.arange(int(len(g) / pitch) + 2) * pitch - 0.5).astype(int)
    pos = pos[(pos >= 0) & (pos < len(g))]
    return g[pos].mean() / g.mean() if len(pos) > 3 else 0.0


def grid(a):
    """The bitmap's own grid in the enlarged picture: the size of one bitmap pixel (px; they are square) and
    where the first grid line falls on each axis. An enlarged bitmap changes colour only on its grid lines.
    A grid twice as coarse scores as well (its lines are some of the true ones) and one twice as fine far
    worse (every other line lies inside a pixel), so the right one is the FINEST of the good ones."""
    edges = [np.abs(np.diff(a.mean(2), axis=axis)).sum(1 - axis) for axis in (1, 0)]      # across, then down
    pitches = np.arange(3.0, 26.0, 0.01)
    score = np.zeros(len(pitches))
    for g in edges:                                       # one pitch must serve both axes
        score += [max(comb(g, p, ph) for ph in np.arange(0, p, 0.5)) for p in pitches]
    good = pitches[score >= 0.80 * score.max()]
    near = (pitches > good.min() * 0.97) & (pitches < good.min() * 1.03)
    pitch = float(pitches[near][score[near].argmax()])
    fine = np.arange(pitch - 0.012, pitch + 0.012, 0.001)                                   # to a thousandth: it adds up over 240 pixels
    pitch = float(fine[np.argmax([sum(max(comb(g, p, ph) for ph in np.arange(0, p, 0.25)) for g in edges) for p in fine])])
    phase = [float(max(np.arange(0, pitch, 0.1), key=lambda ph: comb(g, pitch, ph))) for g in edges]
    return pitch, phase[0], phase[1]


# The pairs of brand colours a tone may be mixed of: the wood and its shade, the string and its two shades, the
# bamboo and its shade. A bitmap has no in-between colours; it dithers.
PAIRS = [("plum", "persimmon"), ("plum", "jade"), ("jade", "cloud"), ("plum", "wasabi"), ("plum", "cloud")]
BAYER = np.array([[0.125, 0.625], [0.875, 0.375]], np.float32)           # the order in which a 2 x 2 block's pixels switch on


def tidy(idx, allow):
    """Wasabi is the bamboo's colour only. A small Wasabi mark lying inside the wood is a highlight the image
    model added on its own (a dashed line along a handle, a glint on a rim): back to the wood's colour.
    Returns how many pixels changed."""
    if "wasabi" not in allow or "persimmon" not in allow:
        return 0
    was, wood = allow.index("wasabi"), allow.index("persimmon")
    ny, nx = idx.shape
    seen = np.zeros(idx.shape, bool)
    changed = 0
    for j, i in zip(*np.nonzero(idx == was)):
        if seen[j, i]:
            continue
        part, stack = [], [(j, i)]
        seen[j, i] = True
        while stack:
            y, x = stack.pop()
            part.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):   # a dashed line steps diagonally
                v, u = y + dy, x + dx
                if 0 <= v < ny and 0 <= u < nx and idx[v, u] == was and not seen[v, u]:
                    seen[v, u] = True
                    stack.append((v, u))
        inside = set(part)
        ring = {(y + dy, x + dx) for y, x in part for dy in (-1, 0, 1) for dx in (-1, 0, 1)} - inside
        ring = [(y, x) for y, x in ring if 0 <= y < ny and 0 <= x < nx]
        around = [allow[idx[y, x]] for y, x in ring]
        in_wood = np.mean([c == "persimmon" for c in around]) >= 0.8 if around else False
        speck = len(part) <= 4 and all(c in ("persimmon", "plum") for c in around) and "persimmon" in around
        if (len(part) <= 30 and in_wood) or speck:
            for y, x in part:
                idx[y, x] = wood
            changed += len(part)
    return changed


def snap(src, name, allow):
    im = Image.open(src).convert("RGB")
    a = np.asarray(im, np.float32)
    pitch, fx, fy = grid(a)
    px = py = pitch
    # comb() looks for the change between image pixels i and i + 1 at index i, so a line it reports at `phase`
    # runs at phase + 0.5. The first column / row starts on the last grid line at or before the picture's edge
    # (the edge may cut it); a sliver of less than a third of a pixel is left out.
    first = [(f + 0.5) % pitch for f in (fx, fy)]
    x_first, y_first = [f - pitch if f > 0.35 * pitch else f for f in first]
    nx = int(np.floor((a.shape[1] - x_first) / pitch + 0.35))
    ny = int(np.floor((a.shape[0] - y_first) / pitch + 0.35))
    pal = np.array([rgb(BRAND[c]) for c in allow], np.float32)
    cells = np.zeros((ny, nx, 3), np.float32)
    for j in range(ny):
        y0 = int(np.clip(round(y_first + (j + 0.28) * py), 0, a.shape[0] - 1))
        y1 = int(np.clip(round(y_first + (j + 0.72) * py), y0 + 1, a.shape[0]))
        for i in range(nx):
            x0 = int(np.clip(round(x_first + (i + 0.28) * px), 0, a.shape[1] - 1))
            x1 = int(np.clip(round(x_first + (i + 0.72) * px), x0 + 1, a.shape[1]))
            cells[j, i] = np.median(a[y0:y1, x0:x1].reshape(-1, 3), 0)   # the middle of the pixel: away from the blurred edges
    d = np.sqrt(((cells[:, :, None] - pal) ** 2).sum(-1))
    near, off = d.argmin(-1), d.min(-1)
    # What Gemini actually painted for each brand colour (always a little off): tones are measured between THOSE,
    # so a Persimmon that came out a shade dark is still read as plain Persimmon.
    seen = pal.copy()
    for n in range(len(allow)):
        m = (near == n) & (off < 48)
        if m.sum() > 20:
            seen[n] = np.median(cells[m], 0)
    # Every pixel: the two brand colours its tone lies between, and how far along. A tone that is neither becomes
    # a dither of the two (2 x 2 ordered): 1, 2 or 3 pixels in 4. A tone within a fifth of either stays plain.
    best = np.full((ny, nx), 1e9, np.float32)
    lo, hi, t = near.copy(), near.copy(), np.zeros((ny, nx), np.float32)
    for p, q in PAIRS:
        if p not in allow or q not in allow:
            continue
        P, Q = seen[allow.index(p)], seen[allow.index(q)]
        tt = np.clip(((cells - P) @ (Q - P)) / float((Q - P) @ (Q - P)), 0, 1)
        dd = np.sqrt(((cells - (P + tt[..., None] * (Q - P))) ** 2).sum(-1))
        better = dd < best
        best[better], t[better] = dd[better], tt[better]
        lo[better], hi[better] = allow.index(p), allow.index(q)
    mid = (t > 0.2) & (t < 0.8)                                                  # a tone that is neither of its two colours
    idx = np.where(t >= 0.5, hi, lo).astype(np.uint8)                            # by default: the nearer of the two
    # An AREA of in-between tone becomes a dither. (A stroke one pixel wide, like wood grain, would come out
    # dotted: it keeps the nearer colour, above, and stays a stroke.) The image model shades such areas with
    # its extra tone, often chequered with a brand colour, so the tone is read over 3 x 3 pixels and the whole
    # area, the brand-coloured pixels in it too, is laid out again in the ordered 2 x 2 pattern.
    box = lambda v, r: sum(np.roll(np.roll(np.pad(v.astype(np.float32), r), dy, 0), dx, 1)
                           for dy in range(-r, r + 1) for dx in range(-r, r + 1))[r:-r, r:-r]
    yy, xx = np.mgrid[:ny, :nx]
    mixed = 0
    for p, q in PAIRS:
        if p not in allow or q not in allow:
            continue
        pi, qi = allow.index(p), allow.index(q)
        mine = mid & (lo == pi) & (hi == qi)
        area = mine & (box(mine, 2) >= 8)                                        # 8 of the 25 around it: an area, not a stroke
        if not area.any():
            continue
        P, Q = seen[pi], seen[qi]
        tone = np.clip(((cells - P) @ (Q - P)) / float((Q - P) @ (Q - P)), 0, 1)
        own = mine | ((near == pi) & (off < 48)) | ((near == qi) & (off < 48))   # pixels made of this pair's colours
        zone = (box(area, 1) > 0) & own
        level = box(tone * own, 1) / np.maximum(box(own, 1), 1)
        idx[zone] = np.where(level > BAYER[yy % 2, xx % 2], qi, pi)[zone]
        mixed += int(zone.sum())
    cleaned = tidy(idx, allow)
    dest = os.path.join(ROOT, "out", "spool")
    os.makedirs(dest, exist_ok=True)
    im.save(os.path.join(dest, name + "-gemini.png"))
    exact = pal[idx].astype(np.uint8)
    Image.fromarray(exact, "RGB").save(os.path.join(dest, name + "-1x.png"))
    k = max(1, round(1920 / nx))
    big = np.repeat(np.repeat(exact, k, 0), k, 1)
    Image.fromarray(big, "RGB").save(os.path.join(dest, name + ".png"))
    if "plum" in allow:
        alpha = np.repeat(np.repeat((idx != allow.index("plum")).astype(np.uint8) * 255, k, 0), k, 1)
        Image.fromarray(np.dstack([big, alpha]), "RGBA").save(os.path.join(dest, name + "-cutout.png"))
    print("%s: a %d x %d bitmap (one pixel = %.3f px in Gemini's picture; grid starts at x %.2f, y %.2f), enlarged x%d to %d x %d" %
          (name, nx, ny, pitch, x_first, y_first, k, nx * k, ny * k))
    for n, c in enumerate(allow):
        m = idx == n
        if m.any():
            print("  %-9s %s  %5.1f%% of the bitmap   Gemini painted it #%02X%02X%02X" %
                  (c, BRAND[c], 100 * m.mean(), *[int(round(v)) for v in seen[n]]))
    print("  %d pixels lie in areas of in-between tone, now dithers of two brand colours; %d Wasabi highlight pixels on the wood removed" % (mixed, cleaned))
    return idx


if __name__ == "__main__":
    src = sys.argv[1]
    if not os.path.isabs(src):
        src = os.path.join(ROOT, "assets", "raw", src)
    snap(src, sys.argv[2], sys.argv[3:] or ["plum", "persimmon", "cloud", "jade", "wasabi"])

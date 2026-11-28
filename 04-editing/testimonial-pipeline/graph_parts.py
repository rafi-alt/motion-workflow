"""Chart SVGs for the graph cards, shared by the style frames and the video layers.
Every chart is 412 px wide (the content width of a 500 px card). `show` = set of part keys to draw;
None draws everything. Hidden parts keep their space, so a part rendered alone sits exactly where it
sits in the full card. Each kind takes its figures as keyword args (card["chart_args"] in the EDL).

Kinds and parts:
  range   (lo, hi, vmax, vmin=0, ticks=None)  -> track, fill, lmin, llo, lhi   a span lo..hi on a vmin..vmax scale
  deposit (n=12, total="14.4", total_unit)     -> b1..bn, base, total          a build-up of n equal yearly deposits
  dots    (total, filled, cols=15)             -> dtrack, dfill                 one dot per person / policy
  steps   (values, labels, vmax, unit)         -> s1..sn, base                  a few bars that step up (e.g. 20/25/35%)
"""
W = 412
ACC, TRACK, BAR = "#0090DA", "var(--track)", "var(--bar)"


def _v(show, key):
    return "" if show is None or key in show else ' visibility="hidden"'


def top_round_bar(x, y, w, h, r=4):
    """Bar with a 4 px rounded data end (top), square at the baseline."""
    r = min(r, h, w / 2)
    return (f'<path d="M{x:.2f},{y + h:.2f} V{y + r:.2f} Q{x:.2f},{y:.2f} {x + r:.2f},{y:.2f} '
            f'H{x + w - r:.2f} Q{x + w:.2f},{y:.2f} {x + w:.2f},{y + r:.2f} V{y + h:.2f} Z"')


def _show_min(lo, vmin, vmax):
    """Label the scale start only when the span starts clear of it (60 px); the track's end already says it."""
    return lo != vmin and W * (lo - vmin) / (vmax - vmin) >= 60


def chart_range(show=None, lo=7, hi=25, vmax=25, vmin=0):
    """Track vmin..vmax with the lo..hi span filled; labels vmin (muted tick), lo and hi (figures)."""
    x = lambda v: W * (v - vmin) / (vmax - vmin)
    xl, xh = x(lo), x(hi)
    hi_anchor = "end" if hi == vmax else "middle"
    lo_anchor = "start" if lo == vmin else "middle"
    if xh - xl < 70 and lo_anchor == "middle":  # a narrow span (70-80 on 0-100): centred figures touch, so set
        lo_anchor = "end"  # the low one before the span; the high one stays centred, clear of the scale-end label
    lmin = "" if not _show_min(lo, vmin, vmax) else f'<text class="tick" x="0" y="44"{_v(show, "lmin")}>{vmin}</text>'
    # when the span stops short of the scale's end, label the end too, so the fill reads as a share of it
    lmax = "" if hi == vmax else f'<text class="tick" x="{W}" y="44" text-anchor="end"{_v(show, "lmax")}>{vmax}</text>'
    return f'''<svg width="{W}" height="64" viewBox="0 0 {W} 64">
<rect x="0" y="0" width="{W}" height="8" rx="4" fill="{TRACK}"{_v(show, "track")}/>
<rect x="{xl:.1f}" y="0" width="{xh - xl:.1f}" height="8" rx="4" fill="{ACC}"{_v(show, "fill")}/>
{lmin}
{lmax}
<text class="num" x="{xl:.1f}" y="44" text-anchor="{lo_anchor}"{_v(show, "llo")}>{lo}</text>
<text class="num" x="{xh:.1f}" y="44" text-anchor="{hi_anchor}"{_v(show, "lhi")}>{hi}</text>
</svg>'''


def chart_deposit(show=None, n=12, total="14.4", total_unit="লাখ", axis_unit="বছর"):
    H, base = 150, 196
    pitch = W / n
    bw = pitch - 4
    out = [f'<svg width="{W}" height="236" viewBox="0 0 {W} 236">']
    for i in range(1, n + 1):
        h = H * i / n
        x = (i - 1) * pitch + 2
        out.append(top_round_bar(x, base - h, bw, h) + f' fill="{ACC if i == n else BAR}"{_v(show, f"b{i}")}/>')
    xl = (n - 1) * pitch + 2 + bw / 2
    vb = _v(show, "base")
    out.append(f'<line x1="0" y1="{base + 0.5}" x2="{W}" y2="{base + 0.5}" stroke="var(--rule)" stroke-width="1"{vb}/>')
    out.append(f'<text x="{W - 2:.1f}" y="{base - H - 14}" text-anchor="end"{_v(show, "total")}>'
               f'<tspan class="num">{total}</tspan><tspan class="bn" dx="6">{total_unit}</tspan></text>')
    out.append(f'<text class="tick" x="{2 + bw / 2:.1f}" y="{base + 32}" text-anchor="middle"{vb}>1</text>')
    out.append(f'<text class="tick" x="{xl:.1f}" y="{base + 32}" text-anchor="middle"{vb}>{n}</text>')
    out.append(f'<text class="bn" x="{W / 2:.1f}" y="{base + 32}" text-anchor="middle" style="fill:var(--muted)"{vb}>{axis_unit}</text>')
    out.append('</svg>')
    return "\n".join(out)


DOT_R = 9


def dot_centres(total=90, cols=15):
    pitch = W / cols
    return [((k % cols) * pitch + pitch / 2, (k // cols) * pitch + pitch / 2) for k in range(total)]


def chart_dots(show=None, total=90, filled=70, cols=15):
    rows = -(-total // cols)
    pitch = W / cols
    r = min(DOT_R, pitch * 0.33)
    out = [f'<svg width="{W}" height="{rows * pitch:.0f}" viewBox="0 0 {W} {rows * pitch:.0f}">']
    layered = show is not None
    for k, (cx, cy) in enumerate(dot_centres(total, cols)):
        if layered:  # video: every dot has a track dot under it; the filled ones fade in on top
            out.append(f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r}" fill="{TRACK}"{_v(show, "dtrack")}/>')
            if k < filled:
                out.append(f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r}" fill="{ACC}"{_v(show, "dfill")}/>')
        else:
            out.append(f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r}" fill="{ACC if k < filled else TRACK}"/>')
    out.append('</svg>')
    return "\n".join(out)


def chart_steps(show=None, values=(20, 25, 35), labels=("১ম", "২য়", "৩য়"), vmax=None, unit="%"):
    """A few bars stepping up, each labelled with its value above and its name below; the last is the accent."""
    n = len(values)
    vmax = vmax or max(values)
    H, base, gap = 150, 196, 28
    bw = (W - gap * (n - 1)) / n
    out = [f'<svg width="{W}" height="236" viewBox="0 0 {W} 236">']
    for i, v in enumerate(values, 1):
        h = H * v / vmax
        x = (i - 1) * (bw + gap)
        key = f"s{i}"
        out.append(top_round_bar(x, base - h, bw, h) + f' fill="{ACC if i == n else BAR}"{_v(show, key)}/>')
        out.append(f'<text class="num" x="{x + bw / 2:.1f}" y="{base - h - 12:.1f}" text-anchor="middle"{_v(show, key)}>'
                   f'{v}{unit}</text>')
        out.append(f'<text class="bn" x="{x + bw / 2:.1f}" y="{base + 32}" text-anchor="middle" style="fill:var(--muted)"'
                   f'{_v(show, "base")}>{labels[i - 1]}</text>')
    out.append(f'<line x1="0" y1="{base + 0.5}" x2="{W}" y2="{base + 0.5}" stroke="var(--rule)" stroke-width="1"{_v(show, "base")}/>')
    out.append('</svg>')
    return "\n".join(out)


def keys(kind, args):
    if kind == "range":
        return (["track", "fill", "llo", "lhi"] + (["lmin"] if _show_min(args.get("lo", 7), args.get("vmin", 0), args.get("vmax", 25)) else [])
                + ([] if args.get("hi", 25) == args.get("vmax", 25) else ["lmax"]))
    if kind == "deposit":
        return [f"b{i}" for i in range(1, args.get("n", 12) + 1)] + ["base", "total"]
    if kind == "dots":
        return ["dtrack", "dfill"]
    if kind == "steps":
        return [f"s{i}" for i in range(1, len(args.get("values", (20, 25, 35))) + 1)] + ["base"]
    raise KeyError(kind)


CHARTS = {"range": chart_range, "deposit": chart_deposit, "dots": chart_dots, "steps": chart_steps}

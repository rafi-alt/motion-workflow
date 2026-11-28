"""Shared layout for the Project Kite carousel. All numbers are in slide units
(1080 x 1350, a 4:5 Instagram frame); the compositor renders at S times that.

Paper pixels are 40 units (27 columns x 33 rows of dots). The layout itself hangs on the
golden sections of the frame:
  verticals   V1 = 412.5, V2 = 667.5    (0.382 / 0.618 of the width)
  horizontals H1 = 515.7, H2 = 834.3    (0.382 / 0.618 of the height)
"""
import math
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 1080, 1350
S = 2
PHI = (1 + 5 ** 0.5) / 2
COLS, ROWS = 27, 33
CELL = W / COLS                  # 40
Y0 = (H - ROWS * CELL) / 2       # 15: the 33 rows are centred top to bottom


def gx(col):
    return col * CELL


def gy(row):
    return Y0 + row * CELL


V1, V2 = W / PHI ** 2, W / PHI   # golden verticals
H1, H2 = H / PHI ** 2, H / PHI   # golden horizontals

# brand colours
PLUM = (53, 30, 40)       # --bg      Plum Noir  #351E28   the sky
WASABI = (233, 240, 86)   # --accent  Wasabi     #E9F056   the kite
CLOUD = (248, 249, 243)   # --ink     Cloud      #F8F9F3   the string
JADE = (174, 184, 160)    # --muted   Jade       #AEB8A0   the kite's sticks
INK = (23, 13, 18)        # shadows   Ink        #170D12

MARGIN = 1.5 * CELL                         # 60 on every side
MEASURE = V2 - MARGIN                       # the text column: margin to the golden vertical (607.5 units)
HEAD = 102 * MEASURE / 626                  # headline size at which "You should've" fills the measure (99.0)
LEAD = 0.96 * HEAD                          # headline leading (95)
TEXT_BIT = MEASURE / 91                     # bitmap-type pixel: "nine seconds ago." fills the same measure
BIT_INLINE = HEAD * 0.104                   # bitmap pixel for a word set inside a headline: 5 rows = its x-height
CAPTION = HEAD / PHI ** 2                   # caption two golden steps below the headline (37.8)
BOTTOM = H - MARGIN                         # the bottom baseline every slide shares (1290)
_HEADLINE = {"x": MARGIN, "size": HEAD, "weight": 500, "tracking": -0.035}
_LOGO = {"x": MARGIN, "y": MARGIN, "w": 4 * CELL}
_ICON = {"right": W - MARGIN, "pitch": TEXT_BIT, "baseline": BOTTOM}      # the swipe mark, bottom right, every slide

# ---- slide 01, paper-pixel versions v1-v3 (kept for the record) -----------------------
S01 = {
    "logo": _LOGO,
    "headline": dict(_HEADLINE, lines=["You should’ve", "seen me"], baseline=[H1 - 103 - LEAD, H1 - 103]),
    "bits": {"text": "nine seconds ago.", "x": MARGIN, "baseline": H1},
    "caption": {"text": "Rewind", "x": MARGIN, "baseline": BOTTOM, "size": CAPTION, "weight": 500},
}

# ---- slide 01: the wreck under a spotlight. Type at the bottom: three lines on one leading,
# one column (margin to the 0.618 vertical), the last on the bottom margin. Cap-top at 1031,
# the frame's lowest golden step (1 - 1/phi^3).
S01_PHOTO = {
    "logo": _LOGO,
    "headline": dict(_HEADLINE, lines=["You should’ve", "seen me"], baseline=[BOTTOM - 2 * LEAD, BOTTOM - LEAD]),
    "bits": {"text": "nine seconds ago.", "x": MARGIN, "pitch": TEXT_BIT, "baseline": BOTTOM},
    "icon": _ICON,
}

# ---- slide 02: two fields. Pale blue paper is the sky, torn over the burgundy ground. The
# headline is the ground's landscape: "Eight of us" runs margin to margin (206 units, twice the
# cover's headline) with its cap-top on the 0.618 line. Eight kites of eight designs wander the sky.
HEAD_XL = HEAD * (W - 2 * MARGIN) / 461
LEAD_XL = 0.92 * HEAD_XL
_XL = [H2 + 0.70 * HEAD_XL, H2 + 0.70 * HEAD_XL + LEAD_XL]
S02 = {
    "logo": _LOGO,
    "headline": dict(_HEADLINE, size=HEAD_XL, tracking=-0.04, lines=["Eight of us", "went {slot}"], baseline=_XL),
    "slot": {"text": "up", "cols": 11, "pitch": HEAD_XL * 0.104, "rows": 0},
    "captions": [("One gust, no plan", BOTTOM)],
    "icon": _ICON,
}

# ---- slide 03: the same big headline as slide 02, at the top this time, under a strip of the
# sky that is empty now. "down" is not set on the line: its four letters fall away from the end
# of "came", each lower and more turned than the last, onto the heap. Of the caption only
# "Blamed: the wind" stays (the user's call), set large under the headline in the same face,
# "Blamed:" muted and "the wind" at full strength.
SKY_STRIP = 178.0                              # the strip of sky kept at the top of slide 03
_TOP = SKY_STRIP + 84                          # the headline's cap-top: 84 under the torn edge (262)
_B3 = [_TOP + 0.70 * HEAD_XL, _TOP + 0.70 * HEAD_XL + LEAD_XL]
_SAY = HEAD_XL / PHI ** 2                      # the one line under the headline: two golden steps below it (78.7)
S03 = {
    "logo": _LOGO,
    "headline": dict(_HEADLINE, size=HEAD_XL, tracking=-0.04, lines=["All eight", "came"], baseline=_B3),
    # each letter of the falling word: how far right and down of the first it sits, and its turn (deg)
    "falling": {"text": "down", "pitch": HEAD_XL * 0.104, "gap": 46.0,
                "steps": [(0, 0, 0), (118, 112, 14), (212, 250, 32), (262, 396, 58)]},
    "captions": [("Blamed: <b>the wind</b>", _B3[1] + 100 + 0.72 * _SAY)],     # cap-top 100 under "came"
    "caption_size": _SAY, "caption_face": "Funnel Display", "caption_tracking": -0.03,
    "icon": _ICON,
}

# ---- slide 04: the turn. The string crosses three narrow sheets of paper that change colour
# (Cloud, Jade, Persimmon) and is picked up on a wide Plum one (build/compose_pinch.py).
# "Today" alone fills the measure, across all four sheets; it goes to the mask's blue channel and
# the compositor inks it plum on the light sheets and cloud on the plum one. The rest of the
# sentence is small, one thought per line, on the plum sheet under the
# hand. "up" is the paper-pixel word again, as on slides 02 and 03. No caption.
X4 = 560.0                                     # the sentence's left edge: one grid cell inside the plum sheet (520 + 40)
W_TODAY_300 = 791.8                            # ink width of "Today" at 300 px, measured from the rendered mask
X_TODAY_300 = 6.1                              # how far that ink starts right of the word's box, at 300 px
BIG = 300 * (W - 2 * MARGIN) / W_TODAY_300     # "Today" from margin to margin
SAY4 = HEAD_XL / PHI ** 2                      # the sentence: the size of slide 03's one line (78.7)
LEAD4 = 0.98 * SAY4
_B4 = H1                                       # baseline of "Today": the 0.382 line
_S4 = BOTTOM                                   # baseline of the sentence's last line: the slide's bottom line
S04 = {
    "logo": _LOGO,
    "big": {"text": "Today", "x": MARGIN - X_TODAY_300 * BIG / 300, "size": BIG, "tracking": -0.05, "baseline": _B4},
    "headline": dict(_HEADLINE, x=X4, size=SAY4, tracking=-0.03, lines=["someone", "picked {slot}", "my string"],
                     baseline=[_S4 - 2 * LEAD4, _S4 - LEAD4, _S4]),
    "slot": {"text": "up", "cols": 11, "pitch": SAY4 * 0.104, "rows": 0},
    "icon": _ICON,
}

# ---- slide 05: one kite, high, on one taut line (build/compose_rise.py). The sky sheet fills the
# slide down to a strip of ground, slide 03's strip of sky mirrored. The sentence is one line of
# type standing on the kite's line and climbing with it: "An hour later" at 78.7 (the small size of
# slides 03 and 04), "still" at 78.7 x 1.618, "up" in paper pixels. The caption is a gust under the string that blows into the kite (blue channel).
GROUND5 = 178.0                                # the strip of ground kept at the bottom
LINE5 = ((-30.0, 1225.0), (880.0, 360.0))      # the kite's line: from the holder, off the slide on the ground, to the kite
TURN5 = math.degrees(math.atan2(LINE5[0][1] - LINE5[1][1], LINE5[1][0] - LINE5[0][0]))    # 42 deg up to the right
GAP5 = 32.0                                    # the words stand this far above the line
START5 = 121.4                                 # x where the first letter stands
PUNCH5 = HEAD_XL / PHI                         # 127.4
_t5 = (START5 - LINE5[0][0]) / (LINE5[1][0] - LINE5[0][0])
_on5 = (START5, LINE5[0][1] + (LINE5[1][1] - LINE5[0][1]) * _t5)                          # that point on the line
_r5 = math.radians(TURN5)
ORIGIN5 = (_on5[0] - GAP5 * math.sin(_r5), _on5[1] - GAP5 * math.cos(_r5))                # ... and GAP5 above it
# The caption is the wind: a gust that comes in low under the string and sweeps up into the kite's
# tail, so the sentence reads as the thing that keeps the kite up. "path" is the gust's centre line
# (a cubic Bezier: start, two handles, end); it leaves at 36 deg, shallower than the string, and
# arrives at 60 deg, aimed at the foot of the kite. The sentence ends at the end of the path.
# Depth: every letter is a little larger than the one before ("sizes": first and last) and the far
# end is paler ("far": its ink strength). The wave grows with the letters ("amp", "wave", in ems).
# No shadow: it is air, not an object.
WAVE5 = {"text": "Wind lighter than yesterday", "sizes": (34.0, 68.0), "far": 0.70,
         "path": ((215.0, 1105.0), (409.0, 964.0), (712.0, 782.0), (822.0, 592.0)),
         "amp": 0.26, "wave": 5.4, "tracking": 0.04}


def _wave5():
    """The path the caption is set on (trimmed so the sentence fills it) and its letters as SVG spans."""
    from PIL import ImageFont
    font = ImageFont.truetype(os.path.join(ROOT, "assets", "fonts", "FunnelSans.ttf"), 100)
    try:
        font.set_variation_by_axes([500])
    except Exception:
        pass
    text, (s0, s1) = WAVE5["text"], WAVE5["sizes"]
    n = len(text)
    sizes = [s0 * (s1 / s0) ** (i / (n - 1)) for i in range(n)]
    spans, starts, x = [], [], 0.0
    for i, (ch, sz) in enumerate(zip(text, sizes)):
        v = round(255 * (WAVE5["far"] + (1 - WAVE5["far"]) * i / (n - 1)))
        spans.append(f'<tspan font-size="{sz:.2f}" fill="rgb(0,0,{v})" style="letter-spacing:{WAVE5["tracking"]}em">{ch}</tspan>')
        starts.append(x)
        x += (font.getlength(ch) / 100 + WAVE5["tracking"]) * sz
    total = x

    def size_at(dist):                         # the letter size at a distance along the sentence
        a = 0
        while a < n - 2 and starts[a + 1] <= dist:
            a += 1
        f = (dist - starts[a]) / max(starts[a + 1] - starts[a], 1e-6)
        return sizes[a] + (sizes[a + 1] - sizes[a]) * min(max(f, 0.0), 1.0)

    p0, c1, c2, p3 = WAVE5["path"]
    fine = []
    for k in range(801):
        t = k / 800
        fine.append(tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d
                          for a, b, c, d in zip(p0, c1, c2, p3)))
    cum = [0.0]
    for a, b in zip(fine, fine[1:]):
        cum.append(cum[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    slack = 14.0
    begin = max(cum[-1] - total - slack, 0.0)  # the gust is trimmed to the sentence, which ends at its end
    rows, k, arc = [], 0, begin
    while True:
        arc = min(arc, cum[-1])
        while k < len(cum) - 2 and cum[k + 1] < arc:
            k += 1
        f = (arc - cum[k]) / max(cum[k + 1] - cum[k], 1e-9)
        px, py = (fine[k][q] + (fine[k + 1][q] - fine[k][q]) * f for q in (0, 1))
        tx, ty = fine[k + 1][0] - fine[k][0], fine[k + 1][1] - fine[k][1]
        tl = math.hypot(tx, ty)
        rows.append((px, py, -ty / tl, tx / tl, size_at(arc - begin - slack)))        # point, the side beneath, size
        if arc >= cum[-1]:
            break
        arc += 4.0
    phase, phases = 0.0, []
    for row in rows:
        phases.append(phase)
        phase += 2 * math.pi * 4.0 / (WAVE5["wave"] * row[4])                         # the wave lengthens as the letters grow
    pts = []
    for (px, py, nx, ny, sz), ph in zip(rows, phases):
        off = WAVE5["amp"] * sz * math.sin(ph - phases[-1])                           # the wave is at rest where it meets the kite
        pts.append((px + off * nx, py + off * ny))
    return "M" + " L".join(f"{a:.1f} {b:.1f}" for a, b in pts), "".join(spans)


_d5, _spans5 = _wave5()
S05_GUST = {                                   # the gust caption, approved first, replaced 27 Nov (out/_s05_gust)
    "logo": _LOGO,
    "headline": dict(_HEADLINE, x=ORIGIN5[0], size=PUNCH5, tracking=-0.03, turn=-TURN5,
                     lines=['<span class="lead">An hour later</span> still {slot}'], baseline=[ORIGIN5[1]]),
    "lead_size": PUNCH5 / PHI,
    "slot": {"text": "up", "cols": 11, "pitch": PUNCH5 * 0.104, "rows": 0},
    # the caption is written beneath the string, on a baseline that waves as if the wind had it too
    # set from the end of its path back, so the last letter arrives at the kite
    "wave": {"d": _d5, "size": WAVE5["sizes"][0], "html": _spans5, "anchor": "end", "offset": "100%"},
    "icon": _ICON,
}

# The caption since 27 Nov. The user circled the sentence and the gust under the string ("We need to fix
# this") and gave the new copy, "same wind as yesterday", set flat at the bottom right, beside the spool.
# It is slide 06's proof line one slide early: the same size (48.6) and the same break, so "as yesterday"
# closes both slides. Right-aligned on the right margin, the edge the swipe mark below it shares; its last
# baseline one margin (60) above the torn edge of the sky. "right" is set per line so the INK, not the
# box, ends on the margin (offsets measured from the rendered mask, at size 100).
NOTE5 = HEAD_XL / PHI ** 3                     # 48.6, slide 06's note size
R_SAME_100, R_YEST_100 = 0.0, -2.06            # how far each line's ink ends short of its box, at size 100 (the y's tail overshoots)
_N5 = H - GROUND5 - MARGIN                     # last baseline: 1112
S05_CAPTION = {                                # sent 27 Nov, replaced the same day by S05 below (out/_s05_caption)
    "logo": _LOGO,
    "headline": S05_GUST["headline"],
    "lead_size": S05_GUST["lead_size"],
    "slot": S05_GUST["slot"],
    "notes": [
        {"html": "Same wind", "right": W - MARGIN + R_SAME_100 * NOTE5 / 100, "b": _N5 - 1.1 * NOTE5, "size": NOTE5},
        {"html": "as yesterday", "right": W - MARGIN + R_YEST_100 * NOTE5 / 100, "b": _N5, "size": NOTE5},
    ],
    "icon": _ICON,
}

# ---- slide 05, the hero kite (27 Nov). The user: "make the kite dominant and premium kite and make the
# typograpy as bit smaller than the main subject", with a mock of the type flat: the sentence on the left,
# "same wind as yesterday" on the right, lower. So the photograph's small kite and its line go
# (build/compose_rise.py) and a new kite flies here ("genrate a diff kite in gemini dont re use it": not
# slide 06's): build/cut_kite_premium.py, Wasabi tissue with a plum border. Large in the top right, its right
# corner on the right margin, its nose 92 from the top, turned 8 degrees so it leans away from the spool and
# the line crosses its tissue on the way to the sticks, as on slide 06. Its line comes off the spool's drum
# (build/thread_through.py) and runs up between the two blocks of type.
# The type takes slide 06's two sizes and roles: the claim at 78.7, its proof at 48.6.
KITE5 = {"cut": "kite_premium",
         "scale": 0.676,                       # picture px to units: its body is 475 wide, 1.6 times the old kite
         "joint": (797.7, 206.4),              # where its sticks cross, which the line is tied to
         "turn": -8.0,                         # degrees, clockwise
         "drop": 100.0}                        # how far from the kite its shadow lands, along the sun (units)
FOOT5 = (538.5, 1108.0)                        # the line's end, 16 into the twine on the spool's drum: it comes out from under its top edge
SAY5 = HEAD_XL / PHI ** 2                      # 78.7
_H5 = 600.0                                    # baseline of "An hour later"
_C5 = 915.0                                    # baseline of "Same wind"
S05 = {
    "logo": _LOGO,
    "headline": dict(_HEADLINE, size=SAY5, tracking=-0.03, lines=["An hour later", "still {slot}"],
                     baseline=[_H5, _H5 + 0.98 * SAY5]),
    "slot": {"text": "up", "cols": 11, "pitch": SAY5 * 0.104, "rows": 0},
    "notes": [
        {"html": "Same wind", "right": W - MARGIN + R_SAME_100 * NOTE5 / 100, "b": _C5, "size": NOTE5},
        {"html": "as yesterday", "right": W - MARGIN + R_YEST_100 * NOTE5 / 100, "b": _C5 + 1.1 * NOTE5, "size": NOTE5},
    ],
    "icon": _ICON,
    "hero": KITE5,
}

# ---- slide 06, fourth concept (build/compose_held.py). Rejected before it: the same kite twice;
# then a hand tearing through the page with orange behind it ("i dont like the concept of the hand
# tearing from the paper and why its orange behind... use a beautiful kite here. the kite should be
# bigger than the hand and feel like flying higher"). Now the kite is the hero: seen from above and
# close, large and high over the plum ground, its line tied where spine and bow cross and running
# down to a small hand far below. The type sits on the ground as on the cover: "I didn't change"
# small beside the kite, "Someone held on" large at the bottom with "on" in wasabi paper pixels.
SAY6 = HEAD_XL / PHI ** 2                      # 78.7, the small size of slides 03 to 05
BIG6 = HEAD_XL / PHI                           # 127.4
# Where things are in the photograph used (high_fix), in units: the hand fills the lower left corner,
# so the headline stands to its right; the kite's left corner is at (377, 440) and its line leaves
# it at (490, 497), so the upper left holds a column 60..362 wide.
# Three sizes, each the one above divided by 1.618, and each line of copy on its own step:
#   127.4  "Someone held on"            the point of the slide, bottom right, "on" in wasabi pixels
#    78.7  "I didn't change"            the kite's claim, top left
#    48.6  "Weight same as yesterday"   its proof, straight under the claim, label muted as on slide 03
# (The caption was first put inside the kite's shadow, turned 27 degrees: "doesnt look properly
# executed"; then printed on the ground half in shadow: "place somewhere noticeable w proper visual
# hierarchy". So captions on this set sit in the type column, at full strength.)
NOTE6 = SAY6 / PHI                             # 48.6
_C6 = 248.0 + 0.98 * SAY6                      # baseline of "change" (325): the caption then clears the kite's corner by 42
S06 = {
    "logo": _LOGO,
    "headline": dict(_HEADLINE, x=470.0, size=BIG6, tracking=-0.04, lines=["Someone", "held {slot}"],
                     baseline=[BOTTOM - 0.96 * BIG6, BOTTOM]),
    "slot": {"text": "on", "cols": 11, "pitch": BIG6 * 0.104, "rows": 0},
    "notes": [
        {"html": "I didn&rsquo;t", "x": MARGIN, "b": 248.0, "size": SAY6},
        {"html": "change", "x": MARGIN, "b": _C6, "size": SAY6},
        {"html": '<span style="color:rgb(184,0,0)">Weight</span> same', "x": MARGIN, "b": _C6 + 89.0, "size": NOTE6},
        {"html": "as yesterday", "x": MARGIN, "b": _C6 + 89.0 + 1.1 * NOTE6, "size": NOTE6},
    ],
    "icon": _ICON,
}

# ---- slide 07, FIRST VERSION (build/compose_end_v1.py, out/slide-07-v1.png), kept for the record.
# The photograph (end_sky): the sky sheet torn over
# the plum ground at about y 560, as on slide 02; first-person hands on a kite reel wound with
# string, forearms coming up from the bottom corners; the string running up to the kite, small and
# high at the upper right. The copy reads down the slide on slide 06's three sizes:
#   127.4  "Look at the string"       the headline, on the sky, plum ink
#    78.7  "Your kite is fine"        under it, level with the kite
#    48.6  "We build the system behind your content"    on the ground, between the two forearms
#    78.7  "We hold the string"       the last line, between the hands that hold it, "string" in
#                                     wasabi paper pixels
# No swipe mark: nothing follows.
X7 = 322.0                                     # left edge of the lines between the forearms (inner edges near 290 and 817)
S07_V1 = {
    "logo": _LOGO,
    "headline": dict(_HEADLINE, x=X7, size=SAY6, tracking=-0.03, lines=["We hold", "the {slot}"],
                     baseline=[BOTTOM - 0.98 * SAY6, BOTTOM]),
    "slot": {"text": "string", "cols": 33, "pitch": SAY6 * 0.104, "rows": 0},
    "notes": [
        {"html": "Look at", "x": MARGIN, "b": 265.0, "size": BIG6, "tracking": -0.04},
        {"html": "the string", "x": MARGIN, "b": 265.0 + 0.93 * BIG6, "size": BIG6, "tracking": -0.04},
        {"html": "Your kite is fine", "x": MARGIN, "b": 265.0 + 0.93 * BIG6 + 95.0, "size": SAY6},
        {"html": "We build the system", "x": X7, "b": 1075.0, "size": NOTE6},
        {"html": "behind your content", "x": X7, "b": 1075.0 + 1.1 * NOTE6, "size": NOTE6},
    ],
}

# ---- slide 07, the reveal, FOURTH version (build/compose_end.py). What the user said about the ones before:
#   1 (hands on a reel, photographed; S07_V1): "needs to be far better than every other ... the thing
#     that gonna reveal our brand ... excellent typography, proper visual hierarchy".
#   2 (all plum, the name at full width, type in four places; build/_s07_v2): "I don't like the Text
#     placements of the Slide. But I like how you tied with the project kite. Keeping that in mind Change
#     the whole composition and use different type of colors you did previously to make it pop."
#   3 (colour sheets, the name still at full width, the kite small; build/_s07_v3): "The actual kite
#     should be looking bigger than the logo."
# So: the kite is the hero again, at about slide 06's size and in its posture, and the name is the small
# thing that holds its line, where slide 06 had the hand. Kept: the line ends in the K's crotch (it only
# clears the P of PROJECT if it leans 8 to 17 degrees, so the name stands almost under the kite's
# sticks), and the sheets of the brand's colours.
#   plum        the ground: kite, line, the name and its explanation
#   CARD7       a Cool Blue sheet torn into the top left corner: "Look at the string / Your kite is fine"
#   FOOT7       the Persimmon sheet under the ground, bared along the bottom: "We hold the string"
# All the copy hangs from the left margin and reads down it: headline, line, explanation, last line.
#   108.2  "We hold the string"      margin to margin, "string" in white paper pixels
#   108.2  "Look at / the string"    the same size: the two lines about the string rhyme
#    67.7  "Your kite is fine"       as wide as "the string" above it (455)
#    48.6  "We build the / system behind / your content"   slide 06's note size, beside the name: its top
#                                    level with the top of "ite", its last line on the K's foot line
# No corner logo and no swipe mark.
CAP7, XH7 = 0.704, 0.52                        # height of the tallest letters, and of the small ones, over the size
# Measured from the rendered mask (Funnel Display 500): ink width and left bearing at size 100.
W_TAG_100, X_TAG_100 = 887.5, 3.24             # "We hold the" and the pixel word, from the W's ink to the last pixel (tracking -0.03)
W_STR_100, X_STR_100 = 420.5, 1.35             # "the string" (tracking -0.04)
X_LOOK_100 = 7.58                              # "Look at": the L's left bearing
W_KITE_100, X_KITE_100 = 671.8, 1.44           # "Your kite is fine"
X_NOTE_100 = 3.5                               # the explanation's lines: W, s and y start about this far in

TAG7 = 100 * (W - 2 * MARGIN) / W_TAG_100      # the last line, margin to margin: 108.2
HEAD7 = TAG7                                   # the headline: the same size
SAY7 = W_STR_100 * HEAD7 / W_KITE_100          # "Your kite is fine", as wide as "the string": 67.7
FOOT7 = BOTTOM - CAP7 * TAG7 - 62.0            # where the ground sheet ends over the footer sheet (1151.8)
CARD7 = {"right": 560.0, "bottom": 390.0}      # the headline's sheet: from the top left corner to here

# the kite: where its sticks cross, its size against the cut-out (1.16 would be slide 06's), its turn
KITE7 = {"joint": (691.8, 242.7), "scale": 1.08, "turn": 0.0}
JOINT7 = KITE7["joint"]
# the name: small, its K's foot 48 above the footer's edge, placed so that a line dropped from the kite's
# sticks through the middle of the gap between the K's shoulder and the P lands in the K's crotch
LOGO7 = {"w": 440.0}
K7 = LOGO7["w"] / 2358.0                       # the logo's scale on this slide (0.187); its drawing is 2358 x 1220
LOGO7["y"] = FOOT7 - 48.0 - 1219 * K7          # 876.3
# The line leaves the crotch (456, 722) between the K's shoulder (491, 211) and the top left corner of the P
# (651.9, 24.1): leans of 0.069 and 0.281. It takes the lean that passes both at the same distance.
LEAN7 = (35 + 195.9) / (511 + 697.9)                    # the line climbs 1 and leans 0.191 right (10.8 deg)
_notch_y = LOGO7["y"] + 722 * K7
LOGO7["x"] = JOINT7[0] - (_notch_y - JOINT7[1]) * LEAN7 - 456 * K7     # 433


def on_logo(x, y):
    """A point of the logo's drawing, in slide units."""
    return (LOGO7["x"] + x * K7, LOGO7["y"] + y * K7)


NOTCH7 = on_logo(456, 722)                     # the K's crotch, where the line is held
_B1 = MARGIN + CAP7 * HEAD7                    # the headline's top on the top margin
_B2 = _B1 + 0.95 * HEAD7
_B3 = _B2 + 36.0 + CAP7 * SAY7                 # 36 under the headline
_N3 = on_logo(0, 1219)[1]                      # the explanation: last baseline on the K's foot line ...
_N1 = on_logo(0, 281)[1] + CAP7 * NOTE6        # ... first line's top level with the top of "ite"
S07_V4 = {
    "logo": LOGO7,
    "headline": dict(_HEADLINE, x=MARGIN - X_TAG_100 * TAG7 / 100, size=TAG7, tracking=-0.03, lines=["We hold the {slot}"],
                     baseline=[BOTTOM]),
    "slot": {"text": "string", "cols": 33, "pitch": TAG7 * 0.104, "rows": 0},
    "notes": [
        {"html": "Look at", "x": MARGIN - X_LOOK_100 * HEAD7 / 100, "b": _B1, "size": HEAD7, "tracking": -0.04},
        {"html": "the string", "x": MARGIN - X_STR_100 * HEAD7 / 100, "b": _B2, "size": HEAD7, "tracking": -0.04},
        {"html": "Your kite is fine", "x": MARGIN - X_KITE_100 * SAY7 / 100, "b": _B3, "size": SAY7},
        {"html": "We build the", "x": MARGIN - X_NOTE_100 * NOTE6 / 100, "b": _N1, "size": NOTE6},
        {"html": "system behind", "x": MARGIN - X_NOTE_100 * NOTE6 / 100, "b": (_N1 + _N3) / 2, "size": NOTE6},
        {"html": "your content", "x": MARGIN - X_NOTE_100 * NOTE6 / 100, "b": _N3, "size": NOTE6},
    ],
}

# ---- slide 07, FIFTH version, from scratch (27 Nov 2026; build/compose_close.py). The fourth version is
# kept whole in build/_s07_v4 (its layout.py, compose_end.py and type mask); the names below replace its
# KITE7, LOGO7, NOTCH7 and JOINT7, so compose_end.py only runs from that snapshot now.
# The user: "redesign the last slide from scratch", then "Just dive in". Kept from what they liked: the
# line tied into the K's crotch, the kite bigger than the name, the brand's other colours, and (slide 05)
# "make the kite dominant ... the typography a bit smaller than the main subject".
# Idea: "Look at the string. Your kite is fine." Slide 06's kite, in 06's posture (it did not change), so
# big that its right corner runs off the slide; its line runs from where its sticks cross straight down,
# across the torn horizon, into the K: one long line the eye slides down from the kite to the name.
# (Tried first and dropped: the kite near the camera and out of focus. Cropped and soft it read as a
# yellow blur, not a kite.)
#   sky      Cool Blue sheet torn over the plum ground on the golden line (as on 02, 03, 05)
#   127.4    "Look at / the string"     top left, plum ink on the sky
#    48.6    "Your kite is fine"        under it
#    48.6    "We build the system / behind your content"    on the ground, cloud ink
#    78.7    "We hold / the string"     the last lines, on the bottom baseline, "string" in persimmon paper pixels
#   the name, wasabi paper, at the bottom right on the same baseline, holding the line in its K
HORIZON7 = H / PHI                             # 834.4
HEAD7, SAY7, NOTE7 = BIG6, SAY6, NOTE6         # 127.4, 78.7, 48.6: golden steps
LOGO7 = {"w": 460.0}
K7 = LOGO7["w"] / 2358.0
LOGO7["x"] = W - MARGIN - 2358 * K7            # its e ends on the right margin
LOGO7["y"] = BOTTOM - 1219 * K7                # its K's foot on the bottom baseline, level with "the string"
NOTCH7 = on_logo(456, 722)                     # the K's crotch, where the line is held
# The kite: where its sticks cross, its size against the cut-out (1.16 would be slide 06's), its turn, and
# how far above the paper it flies (its shadow lands that far along the sun). Its nose sits just right of
# "the string" and clear of it; its right corner runs off the slide.
KITE7 = {"joint": (795.0, 211.0), "scale": 1.35, "turn": 0.0, "height": 230.0, "soft": 10.0, "dark": 0.55}
JOINT7 = KITE7["joint"]
# the line's lean from the K up to the sticks: it must stay between the K's shoulder (0.069) and the P of
# PROJECT (0.281); with the name on the right margin it is 0.143 (8.2 deg)
LEAN7 = (JOINT7[0] - NOTCH7[0]) / (NOTCH7[1] - JOINT7[1])
STRING7 = (3.0, 3.4)                           # the line's width at the K and at the kite (units)
_T1 = MARGIN + CAP7 * HEAD7                    # "Look at": cap-top on the top margin
_T2 = _T1 + 0.95 * HEAD7
_T3 = _T2 + 0.22 * HEAD7 + 26.0 + CAP7 * NOTE7  # "Your kite is fine": 26 under the g's tail
_E2 = BOTTOM - 0.98 * SAY7                     # "We hold"
_G2 = _E2 - CAP7 * SAY7 - 40.0                 # "behind your content": 40 above the cap-top of "We hold"
_G1 = _G2 - 1.2 * NOTE7
S07_V5A = {                                    # as first sent (out/slide-07-v5a.png, mask in build/_s07_v5a)
    "logo": LOGO7,
    "headline": dict(_HEADLINE, x=MARGIN - X_NOTE_100 * SAY7 / 100, size=SAY7, tracking=-0.03,
                     lines=["We hold", "the {slot}"], baseline=[_E2, BOTTOM]),
    "slot": {"text": "string", "cols": 33, "pitch": SAY7 * 0.104, "rows": 0},
    "notes": [
        {"html": "Look at", "x": MARGIN - X_LOOK_100 * HEAD7 / 100, "b": _T1, "size": HEAD7, "tracking": -0.04},
        {"html": "the string", "x": MARGIN - X_STR_100 * HEAD7 / 100, "b": _T2, "size": HEAD7, "tracking": -0.04},
        {"html": "Your kite is fine", "x": MARGIN - X_KITE_100 * NOTE7 / 100, "b": _T3, "size": NOTE7},
        {"html": "We build the system", "x": MARGIN - X_NOTE_100 * NOTE7 / 100, "b": _G1, "size": NOTE7},
        {"html": "behind your content", "x": MARGIN - X_NOTE_100 * NOTE7 / 100, "b": _G2, "size": NOTE7},
    ],
}
# The user on that: "we need to change the copywriting or else it's too cluttered". Slide 06 already says
# "I didn't change" and "Someone held on", so "Your kite is fine" and "Look at the string" only said it
# again. Cut to the payoff and what the name does: the sky is the kite's alone, and all the words stand
# on the ground with the name, read after the line has brought the eye down to it.
S07_V5B = {                                    # build/compose_close.py, mask build/type_s07_v5b.png
    "logo": LOGO7,
    "headline": S07_V5A["headline"],
    "slot": S07_V5A["slot"],
    "notes": S07_V5A["notes"][3:],
}

# ---- slide 07, SIXTH version (27 Nov 2026; build/compose_light.py). The user: "With the new copywriting
# design me a new slide for the slide 7 use gemini to generate assets if you want".
# Idea: hold your content up to the light and the system behind it shows. A kite against the sun: its
# tissue glows and its bamboo frame shows through as dark lines. Its line runs down into the K.
# One axis: the only centred slide of the set, an end card. Top to bottom on the middle of the slide:
#    78.7  "We hold the string"                        cap-top on the top margin, "string" in persimmon pixels
#    48.6  "We build the system / behind your content"  under it
#    the kite, centred: Gemini's backlit kite (build/cut_kite_light.py)
#    the name, plum, centred, its K's foot on the bottom baseline, holding the line
# The paper is lit from behind, brightest behind the kite: everything opaque (type, name, line, sticks)
# is a dark shape against it, everything thin (tissue, paper) glows.
_P1 = MARGIN + CAP7 * SAY7                     # "We hold the string": cap-top on the top margin (115.4)
_D1 = _P1 + 0.22 * SAY7 + 30.0 + CAP7 * NOTE7  # the explanation: 30 under the payoff's descenders
_D2 = _D1 + 1.2 * NOTE7
# The kite (build/kites/kite_light.json, in the cut-out's px): its nose 132.5 above the crossing of its
# sticks, the end of its ribbon 603.5 below, and the crossing on its middle. It is as big as the space
# allows: the nose 40 under the explanation's descenders, the ribbon's end 40 above the top of the name.
_NOSE_UP, _TAIL_DOWN = 132.5, 603.5
STRING7L = (3.2, 2.6)                          # the line's width at the K (near) and at the kite (far), units


def light_card(logo_w, logo_dx=0.0, head_dx=0.0, note_dx=(0.0, 0.0)):
    """The card against the light: the name (logo_w wide, centred, moved logo_dx), the kite as big as the
    space between the words and the name allows, its sticks' crossing on the middle of the slide. The
    lines can be moved off the middle (head_dx, note_dx) so a strip's edge falls in a word space.
    Returns the name's box, the K's crotch, the kite (scale, turn, halo), the crossing, and the slide."""
    logo = {"w": logo_w}
    k = logo_w / 2358.0
    logo["x"] = (W - logo_w) / 2 + logo_dx
    logo["y"] = BOTTOM - 1219 * k
    notch = (logo["x"] + 456 * k, logo["y"] + 722 * k)
    top, low = _D2 + 0.22 * NOTE7 + 40.0, logo["y"] - 40.0
    kite = {"scale": (low - top) / (_NOSE_UP + _TAIL_DOWN), "turn": 4.0, "halo": 16.0}   # turned 4 deg: its tab clears the line
    joint = (W / 2, top + _NOSE_UP * kite["scale"])
    slide = {
        "logo": logo,
        "headline": dict(_HEADLINE, cx=W / 2 + head_dx, size=SAY7, tracking=-0.03, lines=["We hold the {slot}"], baseline=[_P1]),
        "slot": {"text": "string", "cols": 33, "pitch": SAY7 * 0.104, "rows": 0},
        "notes": [
            {"html": "We build the system", "cx": W / 2 + note_dx[0], "x": 0, "b": _D1, "size": NOTE7},
            {"html": "behind your content", "cx": W / 2 + note_dx[1], "x": 0, "b": _D2, "size": NOTE7},
        ],
    }
    return logo, notch, kite, joint, slide


# the sixth version: the name 430 wide, everything on the middle. The kite ~0.98; its crossing (540, 436);
# the K's crotch (408.2, 1199.4); the line leans 0.17 (between the K's shoulder, 0.069, and the P, 0.281)
LOGO7L, NOTCH7L, KITE7L, JOINT7L, S07 = light_card(430.0)
LEAN7L = (JOINT7L[0] - NOTCH7L[0]) / (NOTCH7L[1] - JOINT7L[1])

# ---- slide 07, SEVENTH version (27 Nov 2026; build/compose_strips.py): the sixth on slide 04's strips.
# The user, with slide 04 beside it: "I like the vision but it's too simple ;-;. Can you use smth like
# this color variations but better". The card stays as it was (type, kite, name, line: S07 above); behind
# it, tissue strips of the brand's colours, lit from behind by the same sun, so each glows brighter near
# the kite, and each lies a little over the next, the overlap a darker seam like the tape on the kite.
# Light to dark, left to right, as on slide 04. Words and the name are plum on the light strips and cloud
# on the plum one, split where it begins ("To|day" on slide 04), so the split must fall in a space on
# every line. The plum strip begins at 607, and the lines are moved so the nouns stand on it:
#    "We hold the | string"       word space 603 | 620.6, the line moved 2 left: 601 | 618.6
#    "We build the | system"      word space 591.5 | 603.5, moved 10.5 right: 602 | 614
#    "behind your | content"      word space 581.5 | 593, moved 20 right: 601.5 | 613
#    PROJECT kit | e              the name 380 wide (was 430: the kite grows 3.5 %), moved 15.5 left: its
#                                 t | e space 604.5 | 611.5 and PROJECT ends at 597
# (First render, 27 Nov: the name 430 wide on the middle, so the edge cut its t in half.)
# The light strips' edges lean a little, laid by hand as on slide 04 (0.6, -0.5, 0.4 deg there); the plum
# one stands straight, because the words split on it.
LOGO7S, NOTCH7S, KITE7S, JOINT7S, S07S = light_card(380.0, logo_dx=-15.5, head_dx=-2.0, note_dx=(10.5, 20.0))
STRIPS7 = [("cool", 0.0, 0.0), ("cloud", 128.0, 0.5), ("jade", 282.0, -0.4), ("persimmon", 446.0, 0.3),
           ("plum", 607.0, 0.0)]               # colour, left edge at the slide's middle height, lean (deg)
SEAM7 = 3.0                                    # how far each strip runs on under the next one (units)
PIXELS7 = "wasabi"

# ---- slide 07, direction B (27 Nov 2026; build/compose_dirs.py b). The user on the seventh version: "Dont
# just copy what you did previously man". A patang so close it fills the slide, against the sun: its
# tissue panels are the brand's colours, its frame shows dark through them (the system behind the
# content). Its spine divides the ground in two, as slide 04's strips did, but the edge is a real thing.
#    sky, top left      "We hold / the string"   78.7, plum, "string" in persimmon pixels (as "up" on 05)
#    left panel         "We build the system / behind your content"   48.6, plum on persimmon, bottom left
#    right panel        the name, plum on wasabi, bottom right, both on the bottom line; its K holds the line
_B1 = MARGIN + CAP7 * SAY7
LOGO7B = {"w": 360.0}
K7B = LOGO7B["w"] / 2358.0
LOGO7B["x"] = W - MARGIN - 2358 * K7B
LOGO7B["y"] = BOTTOM - 1219 * K7B
NOTCH7B = (LOGO7B["x"] + 456 * K7B, LOGO7B["y"] + 722 * K7B)
S07_B = {
    "logo": LOGO7B,
    "headline": dict(_HEADLINE, x=MARGIN - X_NOTE_100 * SAY7 / 100, size=SAY7, tracking=-0.03,
                     lines=["We hold", "the {slot}"], baseline=[_B1, _B1 + 0.98 * SAY7]),
    "slot": {"text": "string", "cols": 33, "pitch": SAY7 * 0.104, "rows": 0},
    "notes": [
        {"html": "We build the system", "x": MARGIN - X_NOTE_100 * NOTE7 / 100, "b": BOTTOM - 1.2 * NOTE7, "size": NOTE7},
        {"html": "behind your content", "x": MARGIN - X_NOTE_100 * NOTE7 / 100, "b": BOTTOM, "size": NOTE7},
    ],
}

# ---- slide 07, direction A (27 Nov 2026; build/compose_dirs.py a). The eight kites of slide 02 ("Eight of
# us went up", lost, no two the same way) and 03 ("All eight came down") are up again, every one on a taut
# line, all eight lines tied into one knot and one string that runs into the K.
#    sky, top left      "We hold / the string"   78.7, plum, "string" in persimmon pixels
#    ground (plum), on the bottom line: the name in wasabi (left), "We build the system / behind your
#    content" in cloud (right, ending on the right margin)
GROUND7A = 1040.0                              # where the sky sheet is torn off (the name's top is 1094)
LOGO7A = {"w": 380.0}
K7A = LOGO7A["w"] / 2358.0
LOGO7A["x"] = MARGIN
LOGO7A["y"] = BOTTOM - 1219 * K7A
NOTCH7A = (LOGO7A["x"] + 456 * K7A, LOGO7A["y"] + 722 * K7A)
KNOT7A = (NOTCH7A[0] + 0.12 * (NOTCH7A[1] - 1005.0), 1005.0)   # above the tear; the one string leans 0.12
_DX7A = W - MARGIN - 444.0                     # the explanation's left edge: its longer line ends on the margin
S07_A = {
    "logo": LOGO7A,
    "headline": S07_B["headline"],
    "slot": S07_B["slot"],
    "notes": [
        {"html": "We build the system", "x": _DX7A, "b": BOTTOM - 1.2 * NOTE7, "size": NOTE7},
        {"html": "behind your content", "x": _DX7A, "b": BOTTOM, "size": NOTE7},
    ],
}

SLIDES = {"type_s07_a": S07_A, "type_s07_b": S07_B, "type_s01": S01, "type_s01_photo": S01_PHOTO, "type_s02": S02, "type_s03": S03, "type_s04": S04,
          "type_s05": S05, "type_s06": S06, "type_s07": S07, "type_s07_v1": S07_V1, "type_s07_v4": S07_V4,
          "type_s07_v5a": S07_V5A, "type_s07_v5b": S07_V5B, "type_s07_v7": S07S}


def centre(d):
    """A line set about a centre ("cx") instead of from a left edge: the page measures it and moves it."""
    return f' data-cx="{d["cx"]:.2f}"' if "cx" in d else ""


def type_html(slide):
    """HTML for the type mask: black page, type in the red channel (captions at 72 %), the
    logo in the green channel, a headline line marked "lift" in the blue channel so the compositor
    can raise it off the page. Chromium shapes and kerns it. A
    "{slot}" in a headline line is an empty box the width of the bitmap word; the page reports
    where it landed so the compositor can set the paper-pixel word there."""
    svg = open(os.path.join(ROOT, "assets", "kite-logo.svg"), encoding="utf-8").read()
    lg, hl, slot = slide["logo"], slide["headline"], slide.get("slot")
    box = f'<span class="slot" style="width:{slot["cols"] * slot["pitch"]:.2f}px"></span>' if slot else ""
    lines = "".join(
        f'<div class="hl t{" lift" if i == hl.get("lift") else ""}" data-b="{b:.2f}" data-turn="{hl.get("turn", 0)}"'
        f'{centre(hl)}><i></i>{t.replace("{slot}", box)}</div>'
        for i, (t, b) in enumerate(zip(hl["lines"], hl["baseline"]))
    )
    caps = "".join(
        f'<div class="cap muted t" data-b="{b:.2f}"><i></i>{t}</div>' for t, b in slide.get("captions", [])
    )
    big = slide.get("big")                   # one word far larger than the headline, in the blue channel
    if big:
        lines += (f'<div class="t big" data-b="{big["baseline"]:.2f}" style="left:{big["x"]:.2f}px;'
                  f'font-size:{big["size"]:.2f}px;letter-spacing:{big["tracking"]}em"><i></i>{big["text"]}</div>')
    wave = slide.get("wave")                 # a caption set along a path (slide 05); its spans choose the channel
    if wave:
        caps += (f'<svg width="{W}" height="{H}" style="position:absolute;left:0;top:0;overflow:visible">'
                 f'<path id="wv" d="{wave["d"]}" fill="none"/>'
                 f'<text xml:space="preserve" text-anchor="{wave.get("anchor", "start")}" font-family="Funnel Sans" font-weight="500" font-size="{wave["size"]:.2f}" fill="#f00" '
                 f'style="letter-spacing:{wave.get('tracking', -0.005)}em;font-kerning:normal"><textPath href="#wv" startOffset="{wave.get("offset", "0%")}">{wave["html"]}</textPath></text></svg>')
    for nt in slide.get("notes", []):         # free lines: own place, size, face and turn (slide 06)
        side = f'right:{W - nt["right"]:.2f}px;left:auto' if "right" in nt else f'left:{nt["x"]:.2f}px'
        caps += (f'<div class="t" data-b="{nt["b"]:.2f}" data-turn="{nt.get("turn", 0)}"{centre(nt)} style="{side};'
                 f'font-family:{nt.get("face", "Funnel Display")};font-weight:500;font-size:{nt["size"]:.2f}px;'
                 f'letter-spacing:{nt.get("tracking", -0.03)}em;color:{nt.get("color", "#f00")}"><i></i>{nt["html"]}</div>')
    cp = slide.get("caption")                # the old "Rewind" label with its arrow (slide 01, v1-v6)
    if cp:
        k = cp["size"] / 30
        caps += (f'<div class="cap t" data-b="{cp["baseline"]:.2f}"><i></i>{cp["text"]}'
                 f'<svg style="display:inline-block;margin-left:{14 * k:.1f}px" width="{58 * k:.1f}" height="{18 * k:.1f}" '
                 f'viewBox="0 0 58 18" fill="none" stroke="#f00" stroke-width="2.1" stroke-linecap="round" '
                 f'stroke-linejoin="round"><path d="M1 9h55M48 2l8 7-8 7"/></svg></div>')
    return f"""<!doctype html><meta charset="utf-8">
<style>
@font-face {{ font-family: "Funnel Display"; src: url("../assets/fonts/FunnelDisplay.ttf"); font-weight: 300 800; }}
@font-face {{ font-family: "Funnel Sans"; src: url("../assets/fonts/FunnelSans.ttf"); font-weight: 300 800; }}
html, body {{ margin: 0; background: #000; }}
body {{ width: {W}px; height: {H}px; position: relative; overflow: hidden; }}
.logo {{ position: absolute; left: {lg['x']:.2f}px; top: {lg['y']:.2f}px; width: {lg['w']:.2f}px; color: #0f0; }}
.logo svg {{ display: block; width: 100%; height: auto; }}
/* every line carries a zero-size probe <i>; the script moves the line so the probe
   (which sits on the text baseline) lands on the baseline the layout asks for */
.t {{ position: absolute; top: 0; white-space: nowrap; color: #f00; line-height: 1;
  font-kerning: normal; font-feature-settings: "kern", "liga"; }}
.t i {{ display: inline-block; width: 0; height: 0; }}
.slot {{ display: inline-block; height: 1px; }}
.hl {{ left: {hl['x']:.2f}px; font-family: "Funnel Display"; font-weight: {hl['weight']}; font-size: {hl['size']:.2f}px; letter-spacing: {hl['tracking']}em; }}
.cap {{ left: {MARGIN:.2f}px; font-family: "{slide.get('caption_face', 'Funnel Sans')}"; font-weight: 500; font-size: {slide.get('caption_size', CAPTION):.2f}px; letter-spacing: {slide.get('caption_tracking', -0.005)}em; }}
.muted {{ color: rgb(184, 0, 0); }}
.lift {{ color: #00f; }}
.lead {{ font-size: {slide.get('lead_size', hl['size']):.2f}px; letter-spacing: -0.02em; }}
.big {{ font-family: "Funnel Display"; font-weight: {hl['weight']}; color: #00f; }}
.cap b {{ color: #f00; font-weight: 500; }}
</style>
<body>
<div class="logo">{svg}</div>
{lines}
{caps}
<script>
document.fonts.ready.then(() => {{
  const boxes = [], slots = [];
  for (const el of document.querySelectorAll(".t")) {{
    const probe = el.querySelector("i").getBoundingClientRect().bottom;
    el.style.top = (parseFloat(el.dataset.b) - probe) + "px";
    if (el.dataset.cx) el.style.left = (parseFloat(el.dataset.cx) - el.getBoundingClientRect().width / 2) + "px";
    const r = el.getBoundingClientRect();
    boxes.push([Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]);
    const s = el.querySelector(".slot");
    if (s) slots.push([s.getBoundingClientRect().left, parseFloat(el.dataset.b)]);
    const turn = parseFloat(el.dataset.turn || "0");       // boxes and slots are reported before the turn
    if (turn) {{
      el.style.transformOrigin = "0px " + (parseFloat(el.dataset.b) - r.top) + "px";
      el.style.transform = "rotate(" + turn + "deg)";
    }}
  }}
  document.title = "ready " + JSON.stringify({{boxes, slots}});
}});
</script>
</body>"""


if __name__ == "__main__":
    for name, slide in SLIDES.items():
        out = os.path.join(ROOT, "build", name + ".html")
        open(out, "w", encoding="utf-8").write(type_html(slide))
        print(out)

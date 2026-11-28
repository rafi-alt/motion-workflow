"""Shape the Arabic for the film and write text/shaped.json.

Blender cannot shape Arabic, so every later task draws what this script writes: the cubic
outlines of each word, header and chip, exactly as HarfBuzz and the KFGQPC Hafs font place them
(joining forms, ligatures, mark attachment), plus where each item sits on the two book pages.

Run (bundled Python, packages on PYTHONPATH):
    python scripts/shape_text.py

Output: text/shaped.json. All numbers are in font units (2048 per em), y up.

    items[id]    local coordinates: x from 0 at the left end of the item to `advance` at the right
                 end, y = 0 on the baseline. Each contour is a closed list of cubic segments
                 [p0, c1, c2, p3]; the segments of a contour chain (p3 of one is p0 of the next).
    pages[side]  one {"id", "x", "y"} per placed item, in reading order. Page coordinates: the
                 origin is the top-left corner of the page, x runs to the right, y is up, so y is
                 negative below the top. (x, y) is where the item's local origin goes.
    page_size_em [width, depth] of the page text area: 18 em wide, deep enough for the fuller
                 of the two pages (lines x line pitch).

Numbers are rounded to 3 decimals and whole numbers are written without ".0". The file is
written with LF line endings and a fixed key order, so a second run gives identical bytes.

Verse text is never typed here: it comes from text/verses.json. The only Arabic written in this
file is the two surah headers and the root-letter chips.
"""
import json
import sys
from functools import lru_cache
from pathlib import Path

import uharfbuzz as hb
from fontTools.misc.bezierTools import calcCubicBounds
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
FONT_PATH = ROOT / "fonts" / "KFGQPC Hafs V30.ttf"
VERSES_PATH = ROOT / "text" / "verses.json"
OUTPUT = ROOT / "text" / "shaped.json"

PAGE_WIDTH_EM = 18.0  # right page and left page
LINE_PITCH_EM = 2.0
# Distance from the top of a line box down to its baseline. Across all items the ink reaches
# 1.14 em above the baseline and 0.48 em below it (1.62 em in all), so with a 2 em line box a
# baseline 1.35 em down puts the ink in the middle of the box, clear of the line above and below.
BASELINE_EM = 1.35

# The only hand-written Arabic: surah headers and root-letter chips (brief, plus ruling R3).
# Chip 2 is two items; the "+" between them is drawn later as Latin text.
FIXED_TEXT = {
    "hdr:1": "سورة الفاتحة",
    "hdr:2": "سورة البقرة",
    "chip:1": "ح م د",
    "chip:2a": "\u0644\u0650",
    "chip:2b": "\u0671\u0644\u0644\u0651\u064e\u0647",
    "chip:3": "ر ب ب",
    "chip:4": "ع ل م",
}

END_OF_AYAH = "\u06dd"
ARABIC_INDIC_ZERO = 0x0660
SPACE = " "
NO_BREAK_SPACE = "\u00a0"  # the official text puts one before the end-of-ayah sign
CENTRED_PREFIXES = ("hdr:", "basmala:")


# --------------------------------------------------------------------------------------------
# Shaping
# --------------------------------------------------------------------------------------------


@lru_cache(maxsize=None)
def _hb_font(font_path):
    face = hb.Face(hb.Blob.from_file_path(str(font_path)))
    font = hb.Font(face)
    font.scale = (face.upem, face.upem)  # positions come back in font units
    return font


@lru_cache(maxsize=None)
def load_font(font_path=FONT_PATH):
    return TTFont(str(font_path))


def _upem():
    return load_font()["head"].unitsPerEm


def shape(text, font_path):
    """Shape `text` with HarfBuzz; the font's default features, Arabic, right to left.

    Returns one dict per glyph in visual order, left to right on screen (HarfBuzz reverses
    right-to-left runs): gid, cluster, x_advance, x_offset, y_offset, all in font units.
    """
    buf = hb.Buffer()
    buf.add_str(text)
    buf.direction = "rtl"
    buf.script = "Arab"
    buf.language = "ar"
    hb.shape(_hb_font(Path(font_path)), buf)
    return [
        {
            "gid": info.codepoint,
            "cluster": info.cluster,
            "x_advance": pos.x_advance,
            "x_offset": pos.x_offset,
            "y_offset": pos.y_offset,
        }
        for info, pos in zip(buf.glyph_infos, buf.glyph_positions)
    ]


# --------------------------------------------------------------------------------------------
# Outlines
# --------------------------------------------------------------------------------------------


def _lerp(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


class _CubicPen(BasePen):
    """Collect a glyph as closed contours of cubic segments [p0, c1, c2, p3]."""

    def __init__(self, glyph_set):
        super().__init__(glyph_set)
        self.contours = []
        self._segments = None
        self._start = None

    def _moveTo(self, pt):
        self._segments = []
        self._start = pt

    def _lineTo(self, pt):
        p0 = self._getCurrentPoint()
        self._segments.append([p0, _lerp(p0, pt, 1 / 3), _lerp(p0, pt, 2 / 3), pt])

    def _curveToOne(self, pt1, pt2, pt3):
        self._segments.append([self._getCurrentPoint(), pt1, pt2, pt3])

    def _qCurveToOne(self, pt1, pt2):
        # quadratic q0, q1, q2 -> cubic c1 = q0 + 2/3 (q1 - q0), c2 = q2 + 2/3 (q1 - q2)
        q0 = self._getCurrentPoint()
        c1 = _lerp(q0, pt1, 2 / 3)
        c2 = _lerp(pt2, pt1, 2 / 3)
        self._segments.append([q0, c1, c2, pt2])

    def _closePath(self):
        if self._getCurrentPoint() != self._start:
            self._lineTo(self._start)  # contours must end where they began
        if self._segments:
            self.contours.append(self._segments)
        self._segments = None

    _endPath = _closePath


def _num(value):
    """Round to 3 decimals; whole numbers become ints so the file stays small."""
    rounded = round(float(value), 3)
    return int(rounded) if rounded == int(rounded) else rounded


def item_contours(font, glyphs):
    """Outlines of a shaped run as cubic contours in item-local font units.

    Each glyph is drawn at the running advance plus its own x_offset/y_offset.
    """
    glyph_set = font.getGlyphSet()
    names = font.getGlyphOrder()
    contours = []
    pen_x = 0
    for glyph in glyphs:
        pen = _CubicPen(glyph_set)
        glyph_set[names[glyph["gid"]]].draw(pen)
        dx = pen_x + glyph["x_offset"]
        dy = glyph["y_offset"]
        for contour in pen.contours:
            contours.append(
                [[[_num(x + dx), _num(y + dy)] for x, y in segment] for segment in contour]
            )
        pen_x += glyph["x_advance"]
    return contours


def _bbox(contours):
    """Tight bounds of the curves (not of their control points)."""
    boxes = [calcCubicBounds(*segment) for contour in contours for segment in contour]
    if not boxes:
        return [0, 0, 0, 0]
    return [
        _num(min(b[0] for b in boxes)),
        _num(min(b[1] for b in boxes)),
        _num(max(b[2] for b in boxes)),
        _num(max(b[3] for b in boxes)),
    ]


def build_item(text, font_path=FONT_PATH):
    """Shape `text` and return its item: text, advance, bbox, contours."""
    glyphs = shape(text, font_path)
    contours = item_contours(load_font(Path(font_path)), glyphs)
    return {
        "text": text,
        "advance": _num(sum(g["x_advance"] for g in glyphs)),
        "bbox": _bbox(contours),
        "contours": contours,
    }


# --------------------------------------------------------------------------------------------
# What gets shaped
# --------------------------------------------------------------------------------------------


def load_verses(path=VERSES_PATH):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def _verse_order(key):
    surah, verse = key.split(":")
    return int(surah), int(verse)


def word_id(key, k):
    """Verse 2 of the Fatihah is the verse that lifts off, so its words are plain numbers."""
    return f"{key}:{k}" if key == "1:2" else f"{key}:w{k}"


def marker_text(key):
    """End-of-ayah sign followed by the verse number in Arabic-Indic digits, made from the key."""
    verse = key.split(":")[1]
    return END_OF_AYAH + "".join(chr(ARABIC_INDIC_ZERO + int(digit)) for digit in verse)


def item_texts(verses):
    """{id: text} for everything that gets shaped, in the order it is written."""
    texts = {
        "hdr:1": FIXED_TEXT["hdr:1"],
        "hdr:2": FIXED_TEXT["hdr:2"],
        "basmala:2": verses["1:1"],
    }
    texts.update({k: v for k, v in FIXED_TEXT.items() if k.startswith("chip:")})
    for key in sorted(verses, key=_verse_order):
        for k, word in enumerate(verses[key].split(), 1):
            texts[word_id(key, k)] = word
        texts[f"{key}:m"] = marker_text(key)
    return texts


def build_items(verses, font_path=FONT_PATH):
    return {item_id: build_item(text, font_path) for item_id, text in item_texts(verses).items()}


@lru_cache(maxsize=None)
def _default_items():
    return build_items(load_verses())


def page_ids(verses):
    """Item ids on the right page (Al-Fatihah) and the left page (Al-Baqarah), in reading order."""
    ids = {"right": ["hdr:1"], "left": ["hdr:2", "basmala:2"]}
    for item_id in item_texts(verses):
        if item_id.startswith("1:"):
            ids["right"].append(item_id)
        elif item_id.startswith("2:"):
            ids["left"].append(item_id)
    return ids


# --------------------------------------------------------------------------------------------
# Page layout
# --------------------------------------------------------------------------------------------


def _blocks(ids):
    """Split page ids into centred lines and verses: [("centre", id), ("verse", [ids])]."""
    blocks = []
    current_key = None
    for item_id in ids:
        if item_id.startswith(CENTRED_PREFIXES):
            blocks.append(("centre", item_id))
            current_key = None
            continue
        key = item_id.rsplit(":", 1)[0]
        if key != current_key:
            blocks.append(("verse", []))
            current_key = key
        blocks[-1][1].append(item_id)
    return blocks


def _units(verse_ids):
    """Words are placed one at a time, but the last word and the marker never part."""
    marker = [verse_ids.pop()] if verse_ids[-1].endswith(":m") else []
    if any(item_id.endswith(":m") for item_id in verse_ids):
        raise ValueError(f"marker is not last in {verse_ids}")
    units = [[item_id] for item_id in verse_ids]
    if marker:
        if units:
            units[-1] += marker
        else:
            units.append(marker)
    return units


def layout_page(ids, width_em, pitch_em, items=None):
    """Place items on a page: right-to-left greedy fill, right aligned, one verse per line.

    Headers and the basmala are centred lines. Every verse starts a new line (ruling R2) and
    wraps only when it is longer than the line. A verse's marker follows its last word on the
    same line; if the last word and the marker do not fit together they wrap together.
    Words are a space apart (the marker, a no-break space). `items` maps id -> {"advance": ...}
    and defaults to the shaped verses. Returns [{"id", "x", "y"}] in the order of `ids`.
    """
    items = _default_items() if items is None else items
    upem = _upem()
    width = width_em * upem
    pitch = pitch_em * upem
    gap = shape(SPACE, FONT_PATH)[0]["x_advance"]
    marker_gap = shape(NO_BREAK_SPACE, FONT_PATH)[0]["x_advance"]

    placements = []
    line = 0

    def baseline():
        return _num(-(BASELINE_EM * upem + line * pitch))

    def place(item_id, x):
        placements.append({"id": item_id, "x": _num(x), "y": baseline()})

    for kind, block in _blocks(ids):
        if kind == "centre":
            advance = items[block]["advance"]
            if advance > width:
                raise ValueError(f"{block} is wider than the page")
            place(block, (width - advance) / 2)
            line += 1
            continue

        right = width  # right edge of the next item on the current line
        used = 0  # width taken on the current line
        for unit in _units(list(block)):
            # (id, gap before it): a unit is one word, or the last word plus its marker
            members = [(unit[0], 0)] + [(item_id, marker_gap) for item_id in unit[1:]]
            unit_width = sum(items[i]["advance"] + g for i, g in members)
            if unit_width > width:
                raise ValueError(f"{unit} is wider than the page")
            if used and used + gap + unit_width > width:
                line += 1  # wrap: the unit starts a fresh right-aligned line
                right, used = width, 0
            elif used:
                right -= gap
                used += gap
            for item_id, before in members:
                right -= before
                right -= items[item_id]["advance"]
                place(item_id, right)
            used += unit_width
        line += 1
    return placements


def _line_count(placements):
    return len({p["y"] for p in placements})


# --------------------------------------------------------------------------------------------
# Output
# --------------------------------------------------------------------------------------------


def _json(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def render(data):
    """Compact, stable JSON: one item and one placement per line, fixed key order."""
    parts = [f'{{"units_per_em":{_json(data["units_per_em"])},', '"items":{']
    parts.append(",\n".join(f"{_json(k)}:{_json(v)}" for k, v in data["items"].items()))
    parts.append("},")
    parts.append('"pages":{')
    sides = []
    for side in ("right", "left"):
        rows = ",\n".join(_json(p) for p in data["pages"][side])
        sides.append(f'{_json(side)}:[\n{rows}\n]')
    parts.append(",\n".join(sides))
    parts.append("},")
    parts.append(f'"page_size_em":{_json(data["page_size_em"])}}}')
    return "\n".join(parts) + "\n"


def build_data(verses=None):
    verses = load_verses() if verses is None else verses
    items = build_items(verses)
    ids = page_ids(verses)
    pages = {
        side: layout_page(ids[side], PAGE_WIDTH_EM, LINE_PITCH_EM, items)
        for side in ("right", "left")
    }
    depth = max(_line_count(p) for p in pages.values()) * LINE_PITCH_EM
    return {
        "units_per_em": _upem(),
        "items": items,
        "pages": pages,
        "page_size_em": [_num(PAGE_WIDTH_EM), _num(depth)],
    }


def main(output=None):
    path = Path(output) if output else OUTPUT
    data = build_data()
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as handle:
        handle.write(render(data))
    lines = {side: _line_count(rows) for side, rows in data["pages"].items()}
    print(
        f"wrote {len(data['items'])} items and {sum(lines.values())} lines "
        f"(right {lines['right']}, left {lines['left']}) to {path}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())

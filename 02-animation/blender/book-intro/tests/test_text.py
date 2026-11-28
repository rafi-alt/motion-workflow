"""Text checks.

Task 1: the 12 verses from the official source, and the font that must draw them.
Task 2: the shaped Arabic geometry in text/shaped.json (written by scripts/shape_text.py).
"""
import hashlib
import json
import sys
import unicodedata
from pathlib import Path

import pytest
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
VERSES_PATH = ROOT / "text" / "verses.json"
SOURCE_MD = ROOT / "text" / "SOURCE.md"
SHAPED_PATH = ROOT / "text" / "shaped.json"
SCRIPTS = ROOT / "scripts"
FONT_GLOB = "KFGQPC*.ttf"
RAW_TEXT_GLOB = "KFGQPC*.docx"

EXPECTED_KEYS = [f"1:{n}" for n in range(1, 8)] + [f"2:{n}" for n in range(1, 6)]


@pytest.fixture(scope="module")
def verses():
    return json.loads(VERSES_PATH.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def font_path():
    found = sorted((ROOT / "fonts").glob(FONT_GLOB))
    assert len(found) == 1, f"expected exactly one KFGQPC .ttf in fonts/, found {found}"
    return found[0]


def test_verses_complete(verses):
    assert len(verses) == 12
    assert sorted(verses) == sorted(EXPECTED_KEYS)
    assert sum(key.startswith("1:") for key in verses) == 7
    assert sum(key.startswith("2:") for key in verses) == 5
    assert all(isinstance(text, str) and text for text in verses.values())


def test_verse_1_2_has_four_words(verses):
    assert len(verses["1:2"].split()) == 4


def test_verses_have_no_verse_numbers(verses):
    for key, text in verses.items():
        assert text == text.strip(), f"{key} has leading/trailing whitespace"
        assert "\u06dd" not in text, f"{key} still has the end-of-ayah sign"
        digits = [c for c in text if unicodedata.category(c) == "Nd"]
        assert not digits, f"{key} still has digits {digits}"


def test_font_covers_all_codepoints(verses, font_path):
    cmap = TTFont(font_path).getBestCmap()
    missing = {}
    for key, text in verses.items():
        for char in text:
            if ord(char) not in cmap:
                missing.setdefault(f"U+{ord(char):04X}", []).append(key)
    assert not missing, f"code points not in the font's cmap: {missing}"


def test_source_md_records_hashes(font_path):
    raw_text = sorted((ROOT / "text").glob(RAW_TEXT_GLOB))
    assert len(raw_text) == 1, f"expected exactly one raw source file in text/, found {raw_text}"
    source_md = SOURCE_MD.read_text(encoding="utf-8")
    for path in (font_path, raw_text[0]):
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        assert digest in source_md, f"SHA-256 of {path.name} is not recorded in SOURCE.md"


# ----------------------------------------------------------------------------------------------
# Task 2: text/shaped.json, the only source of Arabic geometry for the later tasks.
# ----------------------------------------------------------------------------------------------

UPEM = 2048
PAGE_WIDTH_EM = 18.0
PITCH_EM = 2.0

# The only Arabic written by hand: headers and chips (brief, with ruling R3 splitting chip 2).
# Written here as code points so a slip in the script's own literals is caught.
EXPECTED_FIXED_TEXT = {
    "hdr:1": "\u0633\u0648\u0631\u0629 \u0627\u0644\u0641\u0627\u062a\u062d\u0629",
    "hdr:2": "\u0633\u0648\u0631\u0629 \u0627\u0644\u0628\u0642\u0631\u0629",
    "chip:1": "\u062d \u0645 \u062f",
    "chip:2a": "\u0644\u0650",
    "chip:2b": "\u0671\u0644\u0644\u0651\u064e\u0647",
    "chip:3": "\u0631 \u0628 \u0628",
    "chip:4": "\u0639 \u0644 \u0645",
}


@pytest.fixture(scope="module")
def st():
    sys.path.insert(0, str(SCRIPTS))
    import shape_text

    return shape_text


@pytest.fixture(scope="module")
def shaped():
    return json.loads(SHAPED_PATH.read_text(encoding="utf-8"))


def verse_key(item_id):
    """'1:3:w2' -> '1:3'; headers and basmala have no verse."""
    return None if item_id.startswith(("hdr:", "basmala:")) else item_id.rsplit(":", 1)[0]


def placed(shaped, side):
    return {p["id"]: p for p in shaped["pages"][side]}


def verse_ids(shaped, side):
    """Item ids of one page grouped by verse key, in page order."""
    groups = {}
    for p in shaped["pages"][side]:
        key = verse_key(p["id"])
        if key:
            groups.setdefault(key, []).append(p["id"])
    return groups


def expected_item_ids(verses):
    ids = ["hdr:1", "hdr:2", "basmala:2", "chip:1", "chip:2a", "chip:2b", "chip:3", "chip:4"]
    for key in sorted(verses, key=lambda k: tuple(int(n) for n in k.split(":"))):
        count = len(verses[key].split())
        if key == "1:2":
            ids += [f"{key}:{k}" for k in range(1, count + 1)]
        else:
            ids += [f"{key}:w{k}" for k in range(1, count + 1)]
        ids.append(f"{key}:m")
    return ids


def glyph_key(glyphs):
    return [(g["gid"], g["x_advance"], g["x_offset"], g["y_offset"]) for g in glyphs]


def test_no_notdef(shaped, st, font_path):
    for item_id, item in shaped["items"].items():
        glyphs = st.shape(item["text"], font_path)
        assert glyphs, f"{item_id} shaped to nothing"
        assert all(g["gid"] != 0 for g in glyphs), f"{item_id} contains .notdef"


def test_verse2_words_match_source(shaped, verses):
    words = verses["1:2"].split()
    assert len(words) == 4
    for k in range(1, 5):
        assert shaped["items"][f"1:2:{k}"]["text"] == words[k - 1]


def test_marks_are_positioned(shaped, st, font_path):
    for k in (2, 3, 4):
        glyphs = st.shape(shaped["items"][f"1:2:{k}"]["text"], font_path)
        assert any(g["x_offset"] or g["y_offset"] for g in glyphs), f"1:2:{k} has no attached marks"


def test_rtl_order_on_page(shaped):
    right = placed(shaped, "right")
    xs = [right[f"1:2:{k}"]["x"] for k in range(1, 5)]
    assert xs[0] > xs[1] > xs[2] > xs[3]
    assert len({right[f"1:2:{k}"]["y"] for k in range(1, 5)}) == 1, "verse 2 must sit on one line"


def test_lines_fit_page(shaped):
    width = shaped["page_size_em"][0] * shaped["units_per_em"]
    for side in ("right", "left"):
        for p in shaped["pages"][side]:
            advance = shaped["items"][p["id"]]["advance"]
            assert 0 <= p["x"], f"{side} {p['id']} starts left of the page"
            assert p["x"] + advance <= width, f"{side} {p['id']} runs past the page edge"


def test_contours_closed(shaped):
    for item_id, item in shaped["items"].items():
        assert item["contours"], f"{item_id} has no outline"
        for contour in item["contours"]:
            assert all(len(segment) == 4 for segment in contour)
            for a, b in zip(contour, contour[1:] + contour[:1]):
                assert abs(a[3][0] - b[0][0]) <= 0.01 and abs(a[3][1] - b[0][1]) <= 0.01, item_id
            first, last = contour[0][0], contour[-1][3]
            assert abs(first[0] - last[0]) <= 0.01 and abs(first[1] - last[1]) <= 0.01, item_id


def test_deterministic(st, tmp_path):
    first, second = tmp_path / "first.json", tmp_path / "second.json"
    st.main(first)
    st.main(second)
    assert first.read_bytes() == second.read_bytes()


# --- further checks on what the later tasks rely on ---------------------------------------------


def test_committed_file_is_current_and_lf(st, tmp_path):
    fresh = tmp_path / "fresh.json"
    st.main(fresh)
    committed = SHAPED_PATH.read_bytes()
    assert b"\r" not in committed
    assert committed == fresh.read_bytes(), "text/shaped.json is stale: run scripts/shape_text.py"


def test_floats_are_rounded():
    def check(token):
        assert len(token.partition(".")[2]) <= 3, f"float {token} is not rounded to 3 decimals"
        return float(token)

    json.loads(SHAPED_PATH.read_text(encoding="utf-8"), parse_float=check)


def test_item_ids_are_exactly_the_planned_ones(shaped, verses):
    ids = list(shaped["items"])
    assert ids == expected_item_ids(verses)
    assert len(set(ids)) == len(ids)
    assert shaped["units_per_em"] == UPEM


def test_fixed_headers_and_chips(shaped):
    for item_id, text in EXPECTED_FIXED_TEXT.items():
        assert shaped["items"][item_id]["text"] == text, item_id
    assert "chip:2" not in shaped["items"], "chip 2 is split into chip:2a and chip:2b (ruling R3)"


def test_chip_2b_ignores_shadda_fatha_order(st, font_path):
    """The spec stores fatha before shadda; the source text stores shadda first. Same shaping."""
    source_order = "\u0671\u0644\u0644\u0651\u064e\u0647"
    spec_order = "\u0671\u0644\u0644\u064e\u0651\u0647"
    assert glyph_key(st.shape(source_order, font_path)) == glyph_key(st.shape(spec_order, font_path))


def test_basmala_is_verse_1_1(shaped, verses):
    assert shaped["items"]["basmala:2"]["text"] == verses["1:1"]


def test_verse_markers_are_ornament_plus_digits(shaped, verses, st, font_path):
    for key in verses:
        verse = key.split(":")[1]
        digits = "".join(chr(0x0660 + int(d)) for d in verse)
        item = shaped["items"][f"{key}:m"]
        assert item["text"] == "\u06dd" + digits
        glyphs = st.shape(item["text"], font_path)
        assert all(g["gid"] != 0 for g in glyphs)
        assert len(glyphs) == 1, "the font should ligate the end-of-ayah sign with its digit"
        assert item["advance"] > 0 and item["contours"]


def test_items_match_fresh_shaping(shaped, st, font_path):
    for item_id, item in shaped["items"].items():
        glyphs = st.shape(item["text"], font_path)
        assert item == st.build_item(item["text"], font_path), item_id
        assert item["advance"] == sum(g["x_advance"] for g in glyphs), item_id
        xmin, ymin, xmax, ymax = item["bbox"]
        assert xmin < xmax and ymin < ymax, item_id


def test_word_by_word_shaping_matches_whole_verse(verses, st, font_path):
    """Joining and marks are right per word: shaping words apart gives the verse's own glyphs."""
    space = glyph_key(st.shape(" ", font_path))
    for key, text in verses.items():
        expected = glyph_key(st.shape(text, font_path))
        parts = []
        for index, word in enumerate(reversed(text.split())):  # glyph arrays run left to right
            if index:
                parts += space
            parts += glyph_key(st.shape(word, font_path))
        assert parts == expected, key


def test_pages_hold_the_right_items(shaped, verses):
    right = [p["id"] for p in shaped["pages"]["right"]]
    left = [p["id"] for p in shaped["pages"]["left"]]
    ids = expected_item_ids(verses)
    assert right == ["hdr:1"] + [i for i in ids if i.startswith("1:")]
    assert left == ["hdr:2", "basmala:2"] + [i for i in ids if i.startswith("2:")]
    assert shaped["page_size_em"][0] == PAGE_WIDTH_EM
    assert shaped["page_size_em"][1] >= PITCH_EM


def test_every_verse_starts_on_its_own_line(shaped):
    """Ruling R2: a verse never shares a line with another verse; its marker ends its last line."""
    for side in ("right", "left"):
        page = placed(shaped, side)
        lines_used = []
        for key, ids in verse_ids(shaped, side).items():
            lines = {page[i]["y"] for i in ids}
            assert not set(lines_used) & lines, f"{side} {key} shares a line with an earlier verse"
            lines_used += sorted(lines, reverse=True)
            first, marker = page[ids[0]], page[ids[-1]]
            assert ids[-1] == f"{key}:m"
            assert first["y"] == max(lines), f"{side} {key} first word is not on its top line"
            last_word = page[ids[-2]]
            assert marker["y"] == last_word["y"], f"{side} {key} marker left its last word"
            assert marker["x"] + shaped["items"][ids[-1]]["advance"] <= last_word["x"]


def test_lines_run_right_to_left_at_the_line_pitch(shaped):
    pitch = PITCH_EM * UPEM
    for side in ("right", "left"):
        page = shaped["pages"][side]
        ys = sorted({p["y"] for p in page}, reverse=True)
        assert all(abs((a - b) - pitch) < 0.01 for a, b in zip(ys, ys[1:])), f"{side}: uneven lines"
        by_line = {}
        for p in page:
            by_line.setdefault(p["y"], []).append(p)
        for y, row in by_line.items():
            # items are listed in reading order, so x must fall along each line
            assert [p["x"] for p in row] == sorted((p["x"] for p in row), reverse=True), (side, y)


def test_headers_and_basmala_are_centred(shaped):
    width = shaped["page_size_em"][0] * UPEM
    for side, item_id in (("right", "hdr:1"), ("left", "hdr:2"), ("left", "basmala:2")):
        p = placed(shaped, side)[item_id]
        centre = p["x"] + shaped["items"][item_id]["advance"] / 2
        assert abs(centre - width / 2) <= 0.5, item_id


def test_layout_wraps_a_long_verse(st):
    ids = [f"1:7:w{k}" for k in range(1, 10)] + ["1:7:m"]
    out = st.layout_page(ids, width_em=10.0, pitch_em=2.0)
    assert [p["id"] for p in out] == ids
    lines = sorted({p["y"] for p in out}, reverse=True)
    assert len(lines) >= 2
    assert all(p["x"] >= 0 for p in out)
    top = [p for p in out if p["y"] == lines[0]]
    assert top[0]["id"] == "1:7:w1"
    assert top[0]["x"] == max(p["x"] for p in top)
    assert out[-1]["y"] == out[-2]["y"], "marker must stay with its last word"


def test_layout_never_orphans_the_marker(st):
    """Three words fit one 9 em line, but not together with the marker: word 3 and marker wrap."""
    items = {
        "9:9:w1": {"advance": 5500},
        "9:9:w2": {"advance": 5500},
        "9:9:w3": {"advance": 5500},
        "9:9:m": {"advance": 1600},
    }
    out = {p["id"]: p for p in st.layout_page(list(items), width_em=9.0, pitch_em=2.0, items=items)}
    assert out["9:9:w1"]["y"] == out["9:9:w2"]["y"] > out["9:9:w3"]["y"] == out["9:9:m"]["y"]
    assert out["9:9:w3"]["x"] == 9.0 * UPEM - 5500, "wrapped line is right aligned"
    assert out["9:9:m"]["x"] + 1600 <= out["9:9:w3"]["x"]

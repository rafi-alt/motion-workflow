"""Extract the 12 verses used by the film from the official KFGQPC Hafs Word file.

The Word file is only parsed (zipfile + XML text), never opened by an application.
No Quranic text is written in this script: the verses are read from the source file.

Run (bundled Python):
    python scripts/extract_verses.py
"""
import json
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "text" / "KFGQPC Hafs V30.docx"
OUTPUT = ROOT / "text" / "verses.json"

WANTED = [(1, n) for n in range(1, 8)] + [(2, n) for n in range(1, 6)]

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
# A verse ends with: NBSP, U+06DD (end of ayah sign), then the verse number in Arabic-Indic digits.
VERSE_END = re.compile("\u00a0?\u06dd([\u0660-\u0669]+)")
ARABIC_INDIC = str.maketrans("\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669", "0123456789")

TOTAL_VERSES = 6236
TOTAL_SURAHS = 114
VERSES_IN_SURAH = {1: 7, 2: 286}


def paragraphs(docx_path):
    with zipfile.ZipFile(docx_path) as archive:
        root = ET.fromstring(archive.read("word/document.xml"))
    for para in root.iter(W + "p"):
        yield "".join(t.text or "" for t in para.iter(W + "t"))


def parse_all_verses(docx_path):
    """Return {(surah, verse): text} for the whole file.

    Paragraphs without a verse-end sign (surah titles, the unnumbered basmala line) are skipped.
    A new surah starts whenever the verse number returns to 1.
    """
    verses = {}
    surah = 0
    expected_next = 1
    for para in paragraphs(docx_path):
        matches = list(VERSE_END.finditer(para))
        if not matches:
            continue
        if para[matches[-1].end():].strip():
            raise ValueError("text after the last verse number in a paragraph")
        start = 0
        for match in matches:
            number = int(match.group(1).translate(ARABIC_INDIC))
            if number == 1:
                surah += 1
            elif number != expected_next:
                raise ValueError(f"surah {surah}: expected verse {expected_next}, found {number}")
            expected_next = number + 1
            verses[(surah, number)] = para[start:match.start()].strip()
            start = match.end()
    return verses


def main():
    verses = parse_all_verses(SOURCE)
    surahs = {s for s, _ in verses}
    if len(verses) != TOTAL_VERSES or len(surahs) != TOTAL_SURAHS:
        raise ValueError(f"source parsed to {len(verses)} verses in {len(surahs)} surahs")
    for surah, count in VERSES_IN_SURAH.items():
        found = sum(1 for s, _ in verses if s == surah)
        if found != count:
            raise ValueError(f"surah {surah}: {found} verses, expected {count}")
    selected = {f"{s}:{n}": verses[(s, n)] for s, n in WANTED}
    with OUTPUT.open("w", encoding="utf-8", newline="\n") as handle:  # LF on every platform
        handle.write(json.dumps(selected, ensure_ascii=False, indent=2) + "\n")
    print(f"wrote {len(selected)} verses to {OUTPUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

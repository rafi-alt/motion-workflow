"""Lays the design stills out as one contact sheet: AE/boards/contact_sheet.png."""
from pathlib import Path
import fitz

B = Path(r"<project>")
ROWS = [
    ("s01_tap", "S01 Tap 5.0 s"), ("s02_caption", "S02 Caption 8.6 s"), ("s03_highlight", "S03 Highlight 11 s"),
    ("s04_word1", "S04 Word 1, 14 s"), ("s05_word2", "S05 Word 2, 18.5 s"), ("s06_word3", "S06 Word 3, 23 s"),
    ("s07_word4", "S07 Word 4, 27.5 s"), ("s08_together", "S08 Together 32 s"), ("s09_home", "S09 Home 35 s"),
    ("s10_end", "S10 End 38 s"),
]
COLS, TW, GAP, LAB = 4, 640, 28, 44
TH = TW * 3 // 4
rows = (len(ROWS) + COLS - 1) // COLS
PW = COLS * TW + (COLS + 1) * GAP
PH = rows * (TH + LAB) + (rows + 1) * GAP
doc = fitz.open()
page = doc.new_page(width=PW, height=PH)
page.draw_rect(page.rect, color=None, fill=(.055, .07, .11))
for i, (name, label) in enumerate(ROWS):
    c, r = i % COLS, i // COLS
    x = GAP + c * (TW + GAP)
    y = GAP + r * (TH + LAB + GAP)
    page.insert_image(fitz.Rect(x, y, x + TW, y + TH), filename=str(B / (name + ".png")))
    page.insert_text((x + 2, y + TH + 30), label, fontsize=24, fontname="helv", color=(.9, .88, .82))
page.get_pixmap(matrix=fitz.Matrix(1, 1), alpha=False).save(str(B / "contact_sheet.png"))
print("sheet", PW, PH)

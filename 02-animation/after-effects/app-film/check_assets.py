"""Checks the fonts cover every character on the boards, and rasterises the supplied smile mascot SVG, unaltered, for After Effects."""
from pathlib import Path
import fitz
from fontTools.ttLib import TTFont

TEXTS = {
    "Nunito-Black": "al-\u1E25amdu lill\u0101hi rabbi al-\u02BF\u0101lam\u012Bn All praise is for Allah Lord of all the worlds Understand every word. +,",
    "Inter": "praise that comes with love and gratitude li- \u201Cfor, belongs to\u201D + All\u0101h all that praise belongs to Him the One who owns, nurtures and sustains every realm of creation, each a sign (\u02BFal\u0101ma) of its Maker root \u1E25-m-d r-b-b \u02BF-l-m Al-F\u0101ti\u1E25ah 1:2",
}
FONTS = {"Nunito-Black": Path(r"C:\Windows\Fonts\Nunito-Black.ttf")}
for f in Path(r"C:\Windows\Fonts").glob("Inter*24*Bold*"):
    FONTS.setdefault("Inter", f)
for name, text in TEXTS.items():
    p = FONTS.get(name)
    if not p:
        print(name, "font file not found"); continue
    cmap = TTFont(str(p), fontNumber=0).getBestCmap()
    missing = sorted({c for c in text if ord(c) not in cmap and c != " "})
    print(name, p.name, "missing:", [hex(ord(c)) for c in missing])

BR = Path(r"<project>")
OUT = Path(r"<project>")
doc = fitz.open(str(BR / "moonapp-smile-svg.svg"))
page = doc[0]
print("smile svg page", page.rect)
k = 2048 / max(page.rect.width, page.rect.height)
pix = page.get_pixmap(matrix=fitz.Matrix(k, k), alpha=True)
pix.save(str(OUT / "moonapp-smile.png"))
print("smile png", pix.width, pix.height, "alpha", pix.alpha)

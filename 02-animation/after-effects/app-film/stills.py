"""Turns the TIFF stills from stills.jsx into PNGs in AE/boards (flattened on black), optionally at reduced size for review."""
import sys
from pathlib import Path
import fitz

SRC = Path(r"<scratch>")
OUT = Path(r"<project>")
for f in sorted(SRC.glob("*.tif"), key=lambda p: p.stat().st_mtime):
    pix = fitz.Pixmap(str(f))
    if pix.alpha:
        pix = fitz.Pixmap(pix, 0)
    if pix.n != 3:
        pix = fitz.Pixmap(fitz.csRGB, pix)
    name = f.stem.rsplit("_", 1)[0]
    pix.save(str(OUT / (name + ".png")))
    print(name, pix.width, pix.height)
    f.unlink()

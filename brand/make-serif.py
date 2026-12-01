"""
Instrument Serif, as the site uses it: Latin, without hinting, and two characters changed.

  pip install fonttools brotli
  python brand/make-serif.py <instrument-serif-latin-400-normal.woff2> src/assets/fonts/instrument-serif-up.woff2

(The source is the one of the npm package @fontsource/instrument-serif.)

  1   the font's own stem and foot. Its flag, a short tick that the l has as well ("asd-ste100" read as "asd-stel00"),
      becomes a long diagonal one
  -   as long as a dash in the original, and names of skills are full of it: a third shorter, with less room around it

The font is under the SIL Open Font License (OFL.txt, beside the file), which allows this and has no reserved name.
"""
import sys

from fontTools import subset
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont

SOURCE, OUT = sys.argv[1:3]

# The outline of "one" (249 wide): foot and stem as they are, the flag new.
ONE = (
    "M20 0Q5 0 5 11Q5 22 18 23L57 27Q78 29 85.5 37Q93 45 93 66V596"
    "Q93 622 75 609L-34 531Q-46 523 -53 532Q-60 541 -50 551"
    "L112 719Q127 735 140 735"
    "Q157 735 157 713V66Q157 45 164.5 37Q172 29 193 27L226 23Q239 22 239 11Q239 0 224 0Z"
)
SHIFT, ADVANCE = 64, 318
HYPHEN = "M58 257Q48 257 48 267V285Q48 295 58 295H228Q238 295 238 285V267Q238 257 228 257Z"
HYPHEN_ADVANCE = 286

font = TTFont(SOURCE)
for name, path, shift, advance in [("one", ONE, SHIFT, ADVANCE), ("hyphen", HYPHEN, 0, HYPHEN_ADVANCE)]:
    pen = TTGlyphPen(font.getGlyphSet())
    parse_path(path, TransformPen(Cu2QuPen(pen, 1.0), (1, 0, 0, 1, shift, 0)))
    glyph = pen.glyph()
    font["glyf"][name] = glyph
    glyph.recalcBounds(font["glyf"])
    font["hmtx"][name] = (advance, glyph.xMin)

options = subset.Options()
options.hinting = False
options.layout_features = ["ccmp", "kern", "liga", "locl", "mark", "mkmk"]
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
options.notdef_outline = True
options.flavor = "woff2"
unicodes = [
    *range(0x20, 0x7F), *range(0xA0, 0x100), 0x131, 0x152, 0x153, 0x2BB, 0x2BC, 0x2C6, 0x2DA, 0x2DC,
    0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x2032, 0x2033, 0x2039, 0x203A,
    0x20AC, 0x2122, 0x2212,
]
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=unicodes)
subsetter.subset(font)

# A modified version: it says so in its name. Its licence goes along in it.
LICENCE = "This Font Software is licensed under the SIL Open Font License, Version 1.1. https://openfontlicense.org"
font["name"].setName(LICENCE, 13, 3, 1, 0x409)
for record in font["name"].names:
    if record.nameID in (1, 4):
        record.string = "Instrument Serif UP"
    elif record.nameID == 6:
        record.string = "InstrumentSerifUP-Regular"
    elif record.nameID == 3:
        record.string = "InstrumentSerifUP-Regular;2026"

font.flavor = "woff2"
font.save(OUT)
print("glyphs", len(font.getGlyphOrder()), "upm", font["head"].unitsPerEm)

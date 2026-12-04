"""
Instrument Serif Italic, for one word: the "Prompts" of the home page's title, and nothing else.

  pip install fonttools
  python brand/make-serif-italic.py <instrument-serif-latin-400-italic.woff> src/assets/fonts/instrument-serif-italic-prompts.woff

(The source is the one of the npm package @fontsource/instrument-serif, as for make-serif.py.)

Only the letters of that word are kept, so the file is a few KB (WOFF: zlib, which needs nothing more than fonttools); src/index.css says which ones (its unicode-range), so a
letter that isn't in it is never looked for here. Without hinting, like the upright one.

The font is under the SIL Open Font License (OFL.txt, beside the file), which allows this and has no reserved name.
"""
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

SOURCE, OUT = sys.argv[1:3]
WORD = "Prompts"

font = TTFont(SOURCE)
options = subset.Options()
options.hinting = False
options.layout_features = ["kern", "liga"]
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
options.notdef_outline = True
options.flavor = "woff"
subsetter = subset.Subsetter(options)
subsetter.populate(unicodes=sorted({ord(letter) for letter in WORD}))
subsetter.subset(font)
font.save(OUT)
print(OUT, "".join(sorted(set(WORD))))

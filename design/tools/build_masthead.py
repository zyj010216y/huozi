"""Draw the vertical masthead 活字報 as one SVG path set (outlines from the ExtraBold weight).

ExtraBold is used here only: it has 47 blank glyphs (车 西 见 门 风 马 长 页 ...), so it must never be shipped as a text font.
"""
import os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
f = TTFont(os.path.join(ROOT, "fonts-src/chill-jinshu-mincho-b2-soft/ChillJinshuMinchoB2SoftExtraBold.otf"))
gs, cm = f.getGlyphSet(), f.getBestCmap()
W, GAP, y, paths = 1000, 74, 0, []
for ch in "活字報":
    g = gs[cm[ord(ch)]]; b = BoundsPen(gs); g.draw(b); x0, y0, x1, y1 = b.bounds
    p = SVGPathPen(gs, ntos=lambda v: str(int(round(v))))
    g.draw(TransformPen(p, (1, 0, 0, -1, (W - (x1 - x0)) / 2 - x0, y + y1)))   # optical: stack by ink, not by em box
    paths.append(f'<path d="{p.getCommands()}"/>'); y += (y1 - y0) + GAP
h = int(y - GAP)
svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {h}" fill="currentColor" role="img" aria-label="活字报">' + "".join(paths) + "</svg>"
open(os.path.join(ROOT, "specimen/masthead.svg"), "w").write(svg); print("masthead", W, h, len(svg) // 1024, "KB")

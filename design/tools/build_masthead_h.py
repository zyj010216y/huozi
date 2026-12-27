"""横排报头和图标。字形同竖排报头。写进 ui/art.css 的 --masthead-h，图标写到 web/"""
import os, re
from urllib.parse import quote
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); R = os.path.dirname(D)
f = TTFont(D + "/fonts-src/chill-jinshu-mincho-b2-soft/ChillJinshuMinchoB2SoftExtraBold.otf"); gs, cm = f.getGlyphSet(), f.getBestCmap()
def glyph(ch, S, x, y, center=True):
    g = gs[cm[ord(ch)]]; b = BoundsPen(gs); g.draw(b); x0, y0, x1, y1 = b.bounds; k = S / max(x1 - x0, y1 - y0); p = SVGPathPen(gs, ntos=lambda v: str(int(round(v)))); g.draw(TransformPen(p, (k, 0, 0, -k, x + (S - (x1 - x0) * k) / 2 - x0 * k, y + (S - (y1 - y0) * k) / 2 + y1 * k))); return p.getCommands()
ps = [glyph(c, 960, i * 1060, 0) for i, c in enumerate("活字報")]; svg = f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 3080 960' fill='#000'>" + "".join(f"<path d='{p}'/>" for p in ps) + "</svg>"
u = 'url("data:image/svg+xml,' + quote(svg, safe=" =:/'(),.-") + '")'; css = open(R + "/ui/art.css", encoding="utf-8").read(); css = re.sub(r"--masthead-h:url\([^)]*\"\);?", "", css); css = css.replace("--masthead:url(", "--masthead-h:" + u + ";--masthead:url(", 1); open(R + "/ui/art.css", "w", encoding="utf-8").write(css)
icon = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#1B1814"/><rect x="62" y="62" width="900" height="900" fill="none" stroke="#EBE1CA" stroke-width="10"/><rect x="88" y="88" width="848" height="848" fill="none" stroke="#EBE1CA" stroke-width="4"/><path fill="#EBE1CA" d="{glyph("活", 640, 192, 192)}"/></svg>'''
open(R + "/web/icon.svg", "w").write(icon); print(len(svg) // 1024, "KB", len(icon) // 1024, "KB")

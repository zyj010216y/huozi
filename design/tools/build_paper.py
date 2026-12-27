"""Two tiny static textures, inlined into the page as CSS variables (no filter, no canvas, no request).

--grain    newsprint grain: warm brown, alpha only. No fibres: a repeating fibre gives the tile away.
--ink-mask uneven stamp ink, used as a mask on seals only.
usage: .venv/bin/python tools/build_paper.py specimen/index.html
"""
import base64, io, os, re, sys, numpy as np
from PIL import Image, ImageFilter
rng = np.random.default_rng(1932)

def smooth(n, r):  # tileable blurred noise, normalised
    g = rng.normal(0, 1, (n, n)); g = (g - g.min()) / (g.max() - g.min()) * 255
    big = Image.fromarray(np.tile(g, (3, 3)).astype("uint8")).filter(ImageFilter.GaussianBlur(r))
    a = np.asarray(big).astype(float)[n:2 * n, n:2 * n]; return (a - a.mean()) / a.std()

def indexed(level, rgb, alphas):  # one colour, few alpha steps -> smallest PNG
    im = Image.fromarray(level.astype("uint8"), "P"); im.putpalette(list(rgb) * len(alphas))
    b = io.BytesIO(); im.save(b, "PNG", optimize=True, bits=4, transparency=bytes(alphas)); return b.getvalue()

N = 200
g = np.clip(np.round(smooth(N, .55) * 1.25 + .3), 0, 3)   # one fine octave only: a second, larger one turns into fake parchment
grain = indexed(g, (92, 70, 38), [0, 5, 9, 14])
M = 120
f = smooth(M, .7) * .75 + smooth(M, 3.2) * .55
steps = [250, 236, 214, 184, 146, 100]
ink = indexed(np.clip(np.round((f - 1.05) * 3.4), 0, 5), (0, 0, 0), steps)
uri = lambda b: "url(data:image/png;base64," + base64.b64encode(b).decode() + ")"
p = sys.argv[1]; h = open(p, encoding="utf-8").read()
block = f"/*textures*/:root{{--grain:{uri(grain)};--ink-mask:{uri(ink)}}}/*end*/"
h = re.sub(r"/\*textures\*/.*?/\*end\*/", lambda m: block, h, flags=re.S) if "/*textures*/" in h else h.replace(":root{", block + "\n:root{", 1)
open(p, "w", encoding="utf-8").write(h); print("grain", len(grain), "B  ink", len(ink), "B")

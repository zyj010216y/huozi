"""Subset the source fonts to the characters actually used, rename them, write woff2.

usage: .venv/bin/python tools/build_fonts.py <out_dir> <text source> [<text source> ...]
Why rename: 'Jinshu', 'Source' and 'UnifrakturCook' are Reserved Font Names under the OFL,
so a subset (a Modified Version) must not carry them.
Three more jobs:
- Huozi Song keeps ；：？ centred in the em and slants ！ (Japanese habit). Mainland setting wants them at the left,
  beside ，。 and ！ upright, so ！ takes the font's own ss01 form and all four are moved here.
  Vertical alternates are separate glyphs and stay untouched.
- Zhuque lacks the IPA length mark (U+02D0) and the geta mark (U+3013). Both are plain geometry, so they are drawn here.
- The OFL asks every copy to carry its notice and licence, so the licence texts are copied next to the woff2 files.
"""
import sys, os, shutil
from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "fonts-src")
JOBS = [  # source file, family, style, output, text kind
    ("chill-jinshu-mincho-b2-soft/ChillJinshuMinchoB2SoftMedium.otf", "Huozi Song", "Medium", "HuoziSong-Medium", "cjk"),
    ("chill-jinshu-mincho-b2-soft/ChillJinshuMinchoB2SoftBold.otf", "Huozi Song", "Bold", "HuoziSong-Bold", "cjk"),
    ("zhuque-fangsong/ZhuqueFangsong-Regular.ttf", "Huozi Fang", "Regular", "HuoziFang-Regular", "cjk+ipa"),
    ("old-standard-tt/OldStandard-Regular.ttf", "Huozi Roman", "Regular", "HuoziRoman-Regular", "latin"),
    ("old-standard-tt/OldStandard-Italic.ttf", "Huozi Roman", "Italic", "HuoziRoman-Italic", "latin"),
    ("old-standard-tt/OldStandard-Bold.ttf", "Huozi Roman", "Bold", "HuoziRoman-Bold", "latin"),
    ("unifraktur-cook/UnifrakturCook-Bold.ttf", "Huozi Black", "Regular", "HuoziBlack-Regular", "latin"),
    ("courier-prime/CourierPrime-Regular.ttf", "Huozi Wire", "Regular", "HuoziWire-Regular", "latin"),
]
LATIN = "".join(map(chr, range(0x20, 0x7F))) + "‘’“”–—…·×•£§¶†éèêëàâçîïôöûüñæœ"
IPA = "ˈˌːəɪʊʌæɔɒɑθðʃʒŋɡɛɜɚɝɹʔ"
PUNCT = "，。、；：？！“”‘’（）《》〈〉【】「」『』—…·〓〇○●△▽◆×"

LEFT = {"；": 84, "：": 84, "？": 118, "！": 150}  # target left edge of the ink, in 1/1000 em

def upright_bang(font):
    g, gsub = font.getBestCmap()[0xFF01], font["GSUB"].table
    for rec in gsub.FeatureList.FeatureRecord:
        if rec.FeatureTag != "ss01": continue
        for i in rec.Feature.LookupListIndex:
            for st in gsub.LookupList.Lookup[i].SubTable:
                alt = getattr(getattr(st, "ExtSubTable", st), "mapping", {}).get(g)
                if alt:
                    for table in font["cmap"].tables:
                        if table.isUnicode() and 0xFF01 in table.cmap: table.cmap[0xFF01] = alt
                    return

def move_left(font):
    cmap, glyphs = font.getBestCmap(), font.getGlyphSet()
    strings = font["CFF "].cff.topDictIndex[0].CharStrings
    for ch, x in LEFT.items():
        g = cmap.get(ord(ch))
        if not g: continue
        b = BoundsPen(glyphs); glyphs[g].draw(b)
        private, width = strings[g].private, font["hmtx"][g][0]
        pen = T2CharStringPen(None if width == private.defaultWidthX else width - private.nominalWidthX, glyphs)
        glyphs[g].draw(TransformPen(pen, (1, 0, 0, 1, x - b.bounds[0], 0)))
        strings[g] = pen.getCharString(private=private)
        font["hmtx"][g] = (width, x)

DRAWN = {  # code point: (advance, contours) on a 1000 unit em, TrueType direction
    0x02D0: (250, [[(62, 415), (188, 415), (125, 292)], [(125, 123), (188, 0), (62, 0)]]),
    0x3013: (1000, [[(90, 710), (910, 710), (910, 500), (90, 500)], [(90, 250), (910, 250), (910, 40), (90, 40)]]),
}

def draw_missing(font):
    order, cmap = list(font.getGlyphOrder()), font.getBestCmap()
    for code, (width, contours) in DRAWN.items():
        if code in cmap: continue
        name, pen = f"huozi{code:04X}", TTGlyphPen(None)
        for c in contours:
            pen.moveTo(c[0]); [pen.lineTo(p) for p in c[1:]]; pen.closePath()
        order.append(name); font.setGlyphOrder(order)
        g = pen.glyph(); g.recalcBounds(None); font["glyf"][name] = g; font["hmtx"][name] = (width, contours[0][0][0])
        if "vmtx" in font: font["vmtx"][name] = (1000, 880 - contours[0][0][1])
        for table in font["cmap"].tables:
            if table.isUnicode(): table.cmap[code] = name

def used(paths):
    s = set()
    for p in paths:
        s |= set(open(p, encoding="utf-8").read())
    return {c for c in s if ord(c) >= 0x20}

def main(out, sources):
    os.makedirs(out, exist_ok=True)
    text = used(sources)
    cjk = {c for c in text if ord(c) > 0x2E7F or c in PUNCT} | set(PUNCT) | set("".join(map(chr, range(0x20, 0x7F))))
    for path, family, style, name, kind in JOBS:
        chars = set(LATIN) if kind == "latin" else set(cjk)
        if "ipa" in kind:
            chars |= set(IPA)
        o = subset.Options()
        o.flavor = "woff2"; o.hinting = False; o.desubroutinize = True; o.notdef_outline = True
        o.layout_features = ["*"] if kind == "latin" else ["vert", "vrt2", "halt", "palt", "kern", "liga", "locl", "ccmp", "mark"]
        font = subset.load_font(os.path.join(SRC, path), o)
        cmap = font.getBestCmap() | (DRAWN if "ipa" in kind else {})
        lost = sorted(c for c in chars if ord(c) not in cmap and ord(c) > 0x2E7F)
        if family == "Huozi Song":
            upright_bang(font); move_left(font)
        if "ipa" in kind:
            draw_missing(font)
        s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in chars]); s.subset(font)
        n = font["name"]
        keep = {0, 13, 14}
        n.names = [r for r in n.names if r.nameID in keep]
        ps = name.replace(" ", "")
        for i, v in {1: family, 2: style, 3: ps, 4: f"{family} {style}", 6: ps, 10: f"Subset of {os.path.basename(path)}, renamed as the OFL requires."}.items():
            n.setName(v, i, 3, 1, 0x409)
        if "CFF " in font:
            c = font["CFF "].cff; c.fontNames = [ps]; t = c.topDictIndex[0]; t.FullName = f"{family} {style}"; t.FamilyName = family
        dst = os.path.join(out, name + ".woff2"); subset.save_font(font, dst, o)
        print(f"{name:22s} {len(chars):5d} chars {os.path.getsize(dst)/1024:7.1f} KB", ("MISSING " + "".join(lost)) if lost else "")

    for folder in sorted({j[0].split("/")[0] for j in JOBS}):
        lic = next(f for f in os.listdir(os.path.join(SRC, folder)) if f in ("LICENSE.txt", "OFL.txt"))
        shutil.copyfile(os.path.join(SRC, folder, lic), os.path.join(out, f"LICENSE-{folder}.txt"))

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])

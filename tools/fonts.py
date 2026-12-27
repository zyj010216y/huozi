"""把字体切成小片：界面用到的字一片，其余按出现次数每 150 字一片，浏览器用到哪片才下哪片。
用法：design/.venv/bin/python tools/fonts.py   输出 web/fonts/*.woff2 和 web/fonts.css（许可文本一起放进去）"""
import sys, os, json, glob, shutil, collections
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, R + '/design/tools')
import build_fonts as B
from fontTools import subset
OUT = R + '/web/fonts'; shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
rd = lambda p: open(p, encoding='utf-8').read()
cjk = lambda s: {c for c in s if ord(c) > 0x2E7F or c in B.PUNCT}
ui = set(B.PUNCT); 
for p in glob.glob(R + '/ui/**/*.js*', recursive=True) + glob.glob(R + '/core/*.js') + [R + '/web/index.html']: ui |= cjk(rd(p))
D = R + '/content/data/'; cnt = collections.Counter(); 
for p, w in [(D + 'grammar.json', 6), (D + 'scenes.json', 5), (D + 'articles.json', 4), (D + 'index.json', 3), (D + 's.json', 2), (D + 'pairs.json', 6)] + [(p, 1) for p in glob.glob(D + 'e/*.json')]:
    for c in rd(p): 
        if ord(c) > 0x2E7F or c in B.PUNCT: cnt[c] += w
rest = [c for c, _ in cnt.most_common() if c not in ui]; N = 150; slices = [sorted(ui)] + [rest[i:i + N] for i in range(0, len(rest), N)]
print('界面字', len(ui), '内容字', len(rest), '片', len(slices))
def rng(cs):
    a = sorted(ord(c) for c in cs); out = []; s = p = a[0]
    for x in a[1:] + [None]:
        if x is not None and x == p + 1: p = x; continue
        out.append(f'U+{s:X}' if s == p else f'U+{s:X}-{p:X}'); s = p = x
    return ','.join(out)
css = []; tot = 0; lost = set()
def make(path, family, style, name, chars, latin, ipa=False):
    global tot
    o = subset.Options(); o.flavor = 'woff2'; o.hinting = False; o.desubroutinize = True; o.notdef_outline = True
    o.layout_features = ['*'] if latin else ['vert', 'vrt2', 'halt', 'palt', 'kern', 'liga', 'locl', 'ccmp', 'mark']
    f = subset.load_font(os.path.join(B.SRC, path), o); cm = f.getBestCmap()
    for c in chars:
        if ord(c) not in cm and ord(c) > 0x2E7F and ord(c) != 0x3013: lost.add(c)
    if family == 'Huozi Song': B.upright_bang(f); B.move_left(f)
    if ipa: B.draw_missing(f)
    s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in chars]); s.subset(f); n = f['name']; n.names = [r for r in n.names if r.nameID in {0, 13, 14}]
    for i, v in {1: family, 2: style, 3: name, 4: f'{family} {style}', 6: name, 10: f'Subset of {os.path.basename(path)}, renamed as the OFL requires.'}.items(): n.setName(v, i, 3, 1, 0x409)
    if 'CFF ' in f: c = f['CFF '].cff; c.fontNames = [name]; t = c.topDictIndex[0]; t.FullName = f'{family} {style}'; t.FamilyName = family
    dst = f'{OUT}/{name}.woff2'; subset.save_font(f, dst, o); tot += os.path.getsize(dst); return os.path.getsize(dst)
W = {'Medium': 500, 'Bold': 700, 'Regular': 400, 'Italic': 400}
face = lambda fam, name, w, it='', ur='', ex='': css.append(f'@font-face{{font-family:"{fam}";src:url(fonts/{name}.woff2) format("woff2");font-weight:{w};{"font-style:italic;" if it else ""}font-display:swap{";unicode-range:" + ur if ur else ""}{ex}}}')
first = 0
for path, fam, style, name, kind in B.JOBS:
    if kind == 'latin': make(path, fam, style, name, set(B.LATIN), True); face(fam, name, W[style], 'i' if style == 'Italic' else ''); continue
    for i, cs in enumerate(slices):
        extra = set(B.IPA) if ('ipa' in kind and i == 0) else set(); z = make(path, fam, style, f'{name}-{i}', set(cs) | extra, False, 'ipa' in kind); first += z if i == 0 else 0; face(fam, f'{name}-{i}', W[style], '', rng(set(cs) | extra))
ab = 'U+0025-0026,U+002B-0039,U+0041-005A,U+0061-007A'
face('Huozi Mix', 'HuoziRoman-Regular', '400 500', '', ab, ';size-adjust:106%'); face('Huozi Mix', 'HuoziRoman-Bold', 700, '', ab, ';size-adjust:106%')
open(R + '/web/fonts.css', 'w', encoding='utf-8').write('\n'.join(css) + '\n')
for folder in sorted({j[0].split('/')[0] for j in B.JOBS}):
    lic = next(f for f in os.listdir(os.path.join(B.SRC, folder)) if f in ('LICENSE.txt', 'OFL.txt')); shutil.copyfile(os.path.join(B.SRC, folder, lic), f'{OUT}/LICENSE-{folder}.txt')
print('总大小', round(tot / 1024), 'KB，首批中文', round(first / 1024), 'KB，字体里没有的字：', ''.join(sorted(lost)))

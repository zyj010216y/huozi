"""从词光词条里找“常用词 + 词缀”的派生词（use+ful、un+happy），只认有旁证的：词光词族、或 RootSlots、或 ECDICT 也这么拆。"""
import json,glob,re,os
from collections import Counter,defaultdict
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); RAW=ROOT+'/content/raw/'
E={}
for f in glob.glob(RAW+'word-atlas/public/atlas/entries/*.json'):
    d=json.load(open(f)); L=d if isinstance(d,list) else (d.get('entries') or list(d.values()))
    for x in L: E[x['w'].lower()]=x
# 本站补写的常用词也能当词干
for f in sorted(glob.glob(ROOT+'/content/src/basic-words-*.txt')):
    for l in open(f,encoding='utf-8'):
        c=l.rstrip('\n').split('|')
        if len(c)>8 and c[0] not in E: E[c[0]]={'w':c[0],'fam':[],'own':1}
bound=set()
for f in glob.glob(RAW+'specroots/public/data/roots/*.json'):
    for w in json.load(open(f))['words']: bound.add(w['id'].lower())
fam=defaultdict(set)
for w,x in E.items():
    for t in x.get('fam') or []:
        m=re.match(r"([A-Za-z-]+)",t)
        if m: fam[w].add(m.group(1).lower()); fam[m.group(1).lower()].add(w)
RS={}
for x in json.load(open(RAW+'rs-combos.json')): RS[x['w'].lower()]=[s['s'].lower() for s in x['segs']]
SUF=['fulness','lessness','ability','ibility','ization','ational','ically','iveness','ness','ful','less','ment','able','ible','ship','hood','ation','ition','ion','ity','ist','ism','ize','ise','ify','ous','ious','ive','ative','ance','ence','ancy','ency','ant','ent','ary','ery','ory','ure','age','dom','ward','wards','wise','ish','like','some','er','or','ee','eer','ess','al','ial','ic','ical','ly','y','en','th','ing','ed']
PRE=['counter','under','inter','super','trans','multi','over','fore','anti','semi','self','non','mis','dis','out','sub','pre','pro','mid','bio','tele','auto','micro','un','re','in','im','il','ir','en','em','be','co','up','down']
def stems(b):          # 去掉后缀后，还原可能的原形；返回(原形, 说明)
    yield b,''
    yield b+'e','去 e'
    if b.endswith('i'): yield b[:-1]+'y','y 变 i'
    if len(b)>2 and b[-1]==b[-2]: yield b[:-1],'双写'
    if b.endswith('at'): yield b+'e','去 e'
out={}; src=Counter()
for w in E:
    if ' ' in w or '-' in w or "'" in w or w in bound or len(w)<5: continue
    best=None
    for s in sorted(SUF,key=len,reverse=True):
        if w.endswith(s) and len(w)-len(s)>=2:
            b=w[:-len(s)]
            for st,note in stems(b):
                if st in E and st!=w and len(st)>=3:
                    ev=[]; 
                    if st in fam[w]: ev.append('词族')
                    if w in RS and any(seg==s for seg in RS[w][1:]) and (b in ''.join(RS[w])): ev.append('RootSlots')
                    if ev: best=dict(w=w,base=st,seg=[b,s],kind='suf',affix='-'+s,note=note,ev=ev); break
        if best: break
    if not best:
        for p in sorted(PRE,key=len,reverse=True):
            if w.startswith(p) and w[len(p):] in E and len(w)-len(p)>=3:
                b=w[len(p):]; ev=[]
                if b in fam[w]: ev.append('词族')
                if w in RS and RS[w][0]==p: ev.append('RootSlots')
                if ev: best=dict(w=w,base=b,seg=[p,b],kind='pre',affix=p+'-',note='',ev=ev); break
    if best: out[w]=best; src['+'.join(best['ev'])]+=1
json.dump(out,open(ROOT+'/content/drafts/free-stems.json','w'),ensure_ascii=False,indent=0)
print('派生词',len(out),src); print('词缀',Counter(x['affix'] for x in out.values()).most_common(60))
import random; random.seed(3); print(' | '.join(f"{x['w']}={'+'.join(x['seg'])}({x['base']}{','+x['note'] if x['note'] else ''})" for x in random.sample(list(out.values()),90)))

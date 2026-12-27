"""活字报 · 蒙特卡洛模拟。只用标准库。
用真词库（2183 个拆好字的词）发牌，用抽象玩家出牌。规则和道具都读 game_data.py。
用法：python3 sim.py            正式跑，写 results.json
      python3 sim.py calib      只调每段目标分，打印建议值
      python3 sim.py tools      每件道具单独体检，写 tools_check.json
      python3 sim.py extra      对照：省付印给钱，还是过线后多排对一条给钱
玩家怎么想、记得住多少、手多快，都是假设，写在 PLAYERS 和 know() 里。真人数据出来后要替换。
"""
import collections, json, math, multiprocessing as mp, os, pathlib, random, statistics as st, sys, time
import game_data as G

HERE = pathlib.Path(__file__).resolve().parent
LITE = HERE / "words-lite.json"
SRC = HERE.parents[1] / "content/build"
PAGES = [p["name"] for p in G.RUN["pages"]]
EXTRA = os.environ.get("HUOZI_EXTRA") == "1"  # 对照用：过线后接着排，每多排对一条标题 +2 铜元，省下的付印不给钱
NEG = {"p:un", "p:not", "p:dis", "p:mis", "p:non"}
POSK = {"n.": "n", "v.": "v", "adj.": "a", "adv.": "d"}

def make_lite():
    W = [x for x in json.loads((SRC / "words.json").read_text()) if x.get("g")]
    P = json.loads((SRC / "pieces.json").read_text()); out = []
    for x in sorted(W, key=lambda x: (x["c"], x["r"] or 99999)):
        pos = []
        for s in x["s"]:
            k = POSK.get(s["pos"])
            if k and k not in pos: pos.append(k)
        if not pos: continue
        g = [t for t, _ in x["g"]]
        chg = any((t[2:] != s) if t[0] == "w" else (t in P and P[t]["f"] != s) for t, s in x["g"])
        out.append([x["w"], g, "".join(pos), int(chg), int(bool(x["ant"]))])
    LITE.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))

class Word:
    __slots__ = ("i", "w", "g", "need", "parts", "n", "pos", "chg", "ant", "pre", "suf", "neg", "agent", "latin", "fam", "sufs")
    def __init__(s, i, r):
        s.i, (s.w, s.g, s.pos, s.chg, s.ant) = i, r
        s.need = collections.Counter(s.g); s.parts = min(4, len(s.g)); s.n = len(s.w)
        s.pre = any(t[0] == "p" for t in s.g); s.suf = any(t[0] == "s" for t in s.g); s.neg = any(t in NEG for t in s.g)
        s.agent = any(t in ("s:er", "s:ist") for t in s.g) and "n" in s.pos; s.latin = any(t[0] == "r" for t in s.g)
        s.fam = next((t for t in s.g if t[0] in "rw"), s.g[0]); s.sufs = [t for t in s.g if t[0] == "s"]

WORDS = []
POOL = {}
def load():
    if WORDS: return
    if not LITE.exists(): make_lite()
    WORDS.extend(Word(i, r) for i, r in enumerate(json.loads(LITE.read_text())))
    for r in G.RANKS:
        by = collections.defaultdict(list); ws = WORDS[: r["pool"]]
        for w in ws:
            for t in w.need:
                if t[0] in "rw": by[t].append(w)
        POOL[r["id"]] = (ws, by)

# ───────── 玩家假设 ─────────
# L：英语水平，和段位同一把尺（1–8）。craft：会不会拼、会不会挑道具，0–1。think：每手平均想几秒。
PLAYERS = {"弱": dict(L=2.0, craft=0.62, think=15.0), "中": dict(L=4.5, craft=0.72, think=12.5), "强": dict(L=7.0, craft=0.82, think=10.0)}
def know(L, r):  # 段位词池里认得的比例
    return 0.98 / (1 + math.exp(-1.3 * (L - r + 1.35)))

TOOL = {t["id"]: t for t in G.TOOLS}
SHOPPABLE = {k: [t for t in G.TOOLS if t["rarity"] == k] for k in ("普通", "精良", "稀有")}
GROW_GUESS = {"new_root": 1.7, "new_suffix": 0.9, "streak": 0, "fixed": 0.35, "learned": 0.30, "old": 0.35, "clean_round": 0.55, "patches": 1.2, "family": 0}

def hit(cond, c):
    for k, v in cond.items():
        if k == "pos":
            if not c["pos_ok"] or c["pos"] != v: return False
        elif k == "parts_min":
            if c["parts"] < v: return False
        elif k == "letters_min":
            if c["n"] < v: return False
        elif k == "letters_max":
            if c["n"] > v: return False
        elif k == "r_max":
            if c["R"] >= v: return False
        elif not c.get(k): return False
    return True

def score(c, tools, lv, run, coin=None):
    """c 是这一手的特征。返回得分。coin 传列表就顺便记铜元。"""
    f = G.FORMS[c["parts"] - 1]; lead = f["lead"] + lv[c["parts"]][0] + 2 * c["n"]; ink = f["ink"] + lv[c["parts"]][1]
    if c.get("repeat"): return f["lead"] + 2 * c["n"]
    R = c["R"]; lead += 24 if R < .7 else 16 if R < .8 else 8 if R < .9 else 0
    if c["new"]: lead += 16
    if c.get("lead_half"): lead *= .5
    if not c.get("no_slot_ink"):
        if c["pos_ok"]: ink += G.SCORING["pos_ok_ink"]
    if c["no_cue"]: ink += 2
    ink += (0, 2, 4)[min(2, c["chain_n"])] + c.get("boss_ink", 0); again = 0
    x = G.SCORING["fit_x"] if c["fit"] and not c.get("no_slot_ink") else 1.0
    for t in tools if c["pos_ok"] else ():  # 道具只对填进标题的词生效
        fx = t["fx"]
        if "trial" in fx:
            if c["trial"].get(fx["trial"]): x *= fx["x"]
            continue
        if "grow" in fx:
            g = fx["grow"]; k = g["key"]
            n = c["fam_n"] if k == "family" else run[k]
            if "cap" in g: n = min(n, g["cap"])
            lead += g.get("lead", 0) * n; ink += g.get("ink", 0) * n; x *= 1 + g.get("x", 0) * n
            continue
        if hit(fx["if"], c):
            lead += fx.get("lead", 0); ink += fx.get("ink", 0); x *= fx.get("x", 1); again += fx.get("again", 0)
            if coin is not None: coin[0] += fx.get("coin", 0); coin[1] += fx.get("next_swap", 0)
    ink = max(1, ink) * x * c.get("ink_half", 1)
    return round(lead * ink) * (1 + again)

SAMPLES = {}  # 每段的“典型一手”，拿来给道具估价

def matches(cond, w):
    return all({"pos": lambda: w.pos[0] == v, "neg": lambda: w.neg, "agent": lambda: w.agent, "parts_min": lambda: w.parts >= v, "letters_min": lambda: w.n >= v, "letters_max": lambda: w.n <= v,
                "latin": lambda: w.latin, "change": lambda: w.chg, "pre": lambda: w.pre, "suf": lambda: w.suf, "first_long": lambda: w.parts >= 3}.get(k, lambda: True)() for k, v in cond.items())
NARROW = {"c02", "c04", "c05", "c06", "c07", "c10", "c11", "c14", "c15", "c16", "u10", "u15", "r01", "r03"}

class Run:
    def __init__(s, rng, rank, L, craft, think, targets, slump=0.0, quota=1.0, start=None, collect=None):
        s.rng, s.rank, s.craft, s.think, s.T, s.quota, s.collect = rng, rank, max(.3, craft - slump), think, targets, quota, collect
        s.k = max(.05, know(L, rank) - slump * .6); s.ease = min(1, max(0, (L - rank) / 3))  # 水平高过段位，词记得更牢
        s.words, s.by = POOL[rank]
        s.mem = {}; s.used = collections.Counter(); s.sufc = collections.Counter(); s.famc = collections.Counter(); s.famset = collections.defaultdict(set)
        s.run = dict(new_root=0, new_suffix=0, streak=0, fixed=0, learned=0, old=0, clean_round=0, patches=0); s.pat = set()
        s.tools = []; s.ever = set(); s.lv = {i: [0, 0] for i in (1, 2, 3, 4)}; s.coin = G.RUN["start_coin"]; s.t = 6.0
        s.H = G.RUN["hand"]; s.plays = G.RUN["plays"]; s.swaps = G.RUN["swaps"]; s.shopn = 3; s.icap = 3; s.shield_page = False
        s.extra_play = s.extra_swap = s.shield = 0; s.loan = 1.0; s.news = 0; s.errs = 0; s.longest = 0; s.nplay = 0; s.fixq = 0; s.reviews = 0
        s.clean_page = True
        if start != "none": s.add(TOOL[start] if start else max(s.rng.sample(SHOPPABLE["普通"], 3), key=s.value))

    def add(s, t): s.tools.append(t); s.ever.add(t["id"])

    # 记忆：每个词一局抽一次，想不起来就是想不起来，除非被勘误教过
    def m(s, w, target=False):
        m = s.mem.get(w.i)
        if m is None:
            r = s.rng
            if target:
                new = s.news < 3 and r.random() < .16; kk = min(1, s.k + .12)
                if new: s.news += 1; R = .97; ok = r.random() < .92
                elif r.random() < kk: R = r.uniform(.68 + .2 * s.ease, .95 + .03 * s.ease); ok = r.random() < R
                else: R = .97; ok = r.random() < .30
            else: new = False; R = r.uniform(.86, .98); ok = r.random() < s.k * R
            m = s.mem[w.i] = [ok, R, new, r.random() < .30]
        return m

    def pick_target(s, hand, taken, pos=None, maxn=99, like=None):
        need = collections.Counter(hand)
        for k in range(110):
            w = s.words[s.rng.randrange(len(s.words))]
            if like and k < 60 and not matches(like, w): continue   # 对口发料
            if w.i in taken or s.used[w.i] or (pos and w.pos[0] not in pos) or w.n > maxn: continue
            add = [t for t, c in w.need.items() for _ in range(max(0, c - need[t]))]
            if len(hand) + len(add) <= s.hand_n: return w, add
        return None, []

    def fill(s, hand):
        while len(hand) < s.hand_n:
            k = collections.Counter(t[0] for t in hand); have = collections.Counter(hand); cnt = collections.Counter()
            if k["r"] + k["w"] >= 3:
                for t in have:
                    if t[0] in "rw":
                        for w in s.by.get(t, ()):
                            ms = [a for a, c in w.need.items() if have[a] < c]
                            if len(ms) == 1 and ms[0][0] in "ps" and k[ms[0][0]] < (3 if ms[0][0] == "p" else 4): cnt[ms[0]] += 1
            top = [(a, n) for a, n in cnt.most_common(8) if a not in have][:4]
            if top: hand.append(s.rng.choices([a for a, _ in top], [n for _, n in top])[0]); continue
            best = None; keys = list(s.by); aff = {t for t in have if t[0] in "ps"}
            for t in s.rng.sample(keys, 24):
                if t in have: continue
                n = sum(1 for w in s.by[t] if all(a in aff or a == t for a in w.need)) + s.rng.random()
                if best is None or n > best[0]: best = (n, t)
            hand.append(best[1])

    def formable(s, hand):
        have = collections.Counter(hand); out = {}
        for t in have:
            if t[0] in "rw":
                for w in s.by.get(t, ()):
                    if w.i not in out and all(have[a] >= c for a, c in w.need.items()): out[w.i] = w
        return list(out.values())

    def value(s, t):  # 玩家给道具估价：在典型的几手上，多了它平均多几分
        S = SAMPLES.get(s.rank)
        if not S: return s.rng.random()
        left = 2.5; run = dict(s.run)
        for k, g in GROW_GUESS.items(): run[k] = run.get(k, 0) + g * left
        run["streak"] = 4; cur = [x for x in s.tools if x is not t]; a = b = 0; cc = [0, 0]
        for c in S: a += score(c, cur, s.lv, run); b += score(c, cur + [t], s.lv, run, cc)
        gain = (b - a) / max(1, a) + .035 * cc[0] / len(S) * 3
        return gain * math.exp(s.rng.gauss(0, .15 + .7 * (1 - s.craft)))

    def shop(s, page, boss):
        s.t += s.rng.gauss(11, 2); w = G.ECONOMY["rarity_weight_by_page"][PAGES[page]]; rolls = 0
        if boss:
            e = s.rng.sample(G.EQUIPMENT, 2); e.sort(key=lambda e: -{"e03": 9, "e01": 6, "e02": 5, "e06": 3, "e04": 2, "e05": 1}[e["id"]]); e = e[0]
            if s.coin >= e["cost"] + (0 if e["id"] == "e03" else 2):
                s.coin -= e["cost"]; s.H += e.get("hand", 0); s.swaps += e.get("swap", 0); s.plays += e.get("play", 0); s.shopn += e.get("shop", 0)
                s.icap = e.get("interest", s.icap); s.shield_page = s.shield_page or bool(e.get("shield_page"))
        while True:
            offer = []
            for _ in range(s.shopn):
                r = s.rng.choices(G.ECONOMY["rarity_order"], w)[0]
                c = [t for t in SHOPPABLE[r] if t not in s.tools and t not in offer]
                if c: offer.append(s.rng.choice(c))
            bought = False
            for v, _, t in sorted(((s.value(t), t["id"], t) for t in offer), key=lambda z: (-z[0], z[1])):
                if "trial" in t["fx"] and sum("trial" in x["fx"] for x in s.tools) >= G.RUN["trial_tools_max"]: continue
                if len(s.tools) < G.RUN["tool_slots"]:
                    if s.coin >= t["cost"] and v > .04: s.coin -= t["cost"]; s.add(t); bought = True
                else:
                    worst = min(s.tools, key=s.value); sell = max(1, worst["cost"] // 2)
                    if s.coin + sell >= t["cost"] and v > 1.25 * s.value(worst) + .03: s.coin += sell - t["cost"]; s.tools.remove(worst); s.add(t); bought = True
            cost = G.ECONOMY["shop"]["reroll"] + rolls
            if not bought and rolls < 2 and s.coin >= cost + 6: s.coin -= cost; rolls += 1; s.t += 3; continue
            break
        x = s.rng.choice(G.CONSUMABLES); k = x.get("kind")
        if s.coin >= x["cost"]:
            if "form" in x:
                if x["form"] < 4 or s.craft > .8: s.coin -= x["cost"]; s.lv[x["form"]][0] += x["lead"]; s.lv[x["form"]][1] += x["ink"]
            elif k == "swap": s.coin -= x["cost"]; s.extra_swap += 1
            elif k == "shield": s.coin -= x["cost"]; s.shield += 1
            elif k == "play" and s.extra_play < 1: s.coin -= x["cost"]; s.extra_play += 1
            elif k == "fix" and s.errs: s.coin += 3; s.run["fixed"] += 1
            elif k == "loan" and s.coin < 5: s.coin += 7; s.loan = 1.15

    def play_round(s, page, piece, boss):
        rng = s.rng; T = s.T[page] * G.RUN["piece_rules"][piece]["x"] * s.quota * s.loan; s.loan = 1.0
        phone = piece == "电话稿"; filler = 1; b, lvl = boss or (None, 0); s.hand_n = s.H; plays, swaps = s.plays, s.swaps + s.extra_swap; s.extra_swap = 0; s.t += 4 + 2 * bool(boss) + (0 if phone else 3 * G.RUN["headlines"])  # 每条标题读 3 秒
        if b == "b01": s.hand_n -= (1, 2, 2)[lvl - 1]; swaps -= lvl == 3
        pos = {1: rng.choice("nv"), 2: "a", 3: "ad"}[lvl] if b == "b03" else None; maxn = (99, 10, 8)[lvl - 1] if b == "b02" else 99
        dark = {"b07": lvl, "b08": lvl}.get(b, 0); likes = [t["fx"]["if"] for t in s.tools if t["id"] in NARROW]; rng.shuffle(likes); likes = [] if pos else likes[:2]; hand = []; heads = []; taken = set()
        for j in range(4 if phone else G.RUN["headlines"]):
            w, add = s.pick_target(hand, taken, pos, maxn, likes[j] if j < len(likes) else None)
            if w: hand += add; taken.add(w.i); heads.append([w, w.pos[0], j < dark])
        s.fill(hand); total = 0; usedfam = collections.Counter(); fampos = collections.defaultdict(set); rsuf = set(); rpos = set(); after_err = False; okslots = 0; firstlong = False; clean = True; bi = 0; coin = [0, 0]; errT = 1.0; n = 0
        shield = s.shield_page and s.clean_page
        top_suf = s.sufc.most_common(1)[0][0] if s.sufc else None; top_fam = s.famc.most_common(1)[0][0] if s.famc else None
        quota_heads = G.RUN["min_calls"] if phone else G.RUN["min_headlines"]
        while plays > 0 and (total < T * errT or okslots < quota_heads or (EXTRA and heads)):
            over = EXTRA and total >= T * errT and okslots >= quota_heads
            # 1. 看得出哪些词
            opts = []; tg = {h[0].i: h for h in heads}
            cand = [h[0] for h in heads] if phone else s.formable(hand)
            for w in cand:
                if s.used[w.i] or w.n > maxn: continue
                h = tg.get(w.i); m = s.m(w, h is not None)
                if not m[0]: continue
                if h is None:
                    if rng.random() > (.0, .45, .35, .25)[w.parts - 1] + .42 * s.craft: continue
                elif h[2] and rng.random() < .15: continue
                slot = h or next((q for q in heads if q[1] in w.pos), None)
                if s.k < .5 and h is None and rng.random() < .3: slot = None
                nocue = bool(h and (h[2] or (m[1] > .84 and not m[2] and rng.random() < .25 + .55 * s.craft)))
                heard = bool(phone or (h and h[2] and b == "b08") or (h and any(t["id"] == "u05" for t in s.tools) and rng.random() < .55 * s.craft + .2))
                c = dict(parts=w.parts, n=w.n, R=m[1], new=m[2], pos_ok=slot is not None, pos=slot[1] if slot else w.pos[0], fit=h is not None, pre=w.pre, suf=w.suf, neg=w.neg, agent=w.agent and (slot and slot[1] == "n"),
                         change=w.chg, latin=w.latin, old14=m[3], no_cue=nocue, heard=heard, special=phone, chain_n=usedfam[w.fam], chain=usedfam[w.fam] > 0, fast=rng.random() < .22 + .35 * s.k * (1 if h else .5),
                         chain_newpos=usedfam[w.fam] > 0 and (slot[1] if slot else w.pos[0]) not in fampos[w.fam], new_suffix_round=n > 0 and w.suf and not (set(w.sufs) & rsuf),
                         third_pos=len(rpos | {slot[1]}) >= 3 and len(rpos) == 2 if slot else False, longest=w.n > s.longest and s.nplay > 0, all_three=slot is not None and okslots == 2, first_long=w.parts >= 3 and not firstlong, after_error=after_err,
                         clean_page=s.clean_page, fam_n=len(s.famset[w.fam]), chosen_root=False, boss_ink=bi,
                         trial=dict(spoken=rng.random() < .58 + .3 * s.k, stress=rng.random() < .5 + .35 * s.k, antonym=bool(w.ant) and rng.random() < .55 + .4 * s.k, colloc=rng.random() < .5 + .4 * s.k))
                if b == "b02" and lvl == 1 and w.n > 10: c["lead_half"] = 1
                if b == "b05":
                    if lvl == 3 and any(s.sufc[t] >= 2 for t in w.sufs): c["ink_half"] = .5
                    if lvl <= 2 and (top_suf in w.sufs or (lvl == 2 and w.fam == top_fam)): c["no_slot_ink"] = 1
                if slot is None and (filler < 1 or (b == "b03" and lvl == 3)): continue
                opts.append((score(c, s.tools, s.lv, s.run), rng.random(), w, h or slot, c))
            if over:
                opts = [o for o in opts if o[4]["pos_ok"]]
                if not opts: break
            left = quota_heads - okslots
            if left > 0 and plays <= left: opts = [o for o in opts if o[4]["pos_ok"]] or opts   # 再不填标题就要开天窗了
            ts = {id(o[3]): o[0] for o in opts if o[4]["fit"]}
            if plays > 1: opts = [(o[0] - (0 if o[4]["fit"] else .6 * s.craft * ts.get(id(o[3]), 0)), *o[1:], o[0]) for o in opts]
            else: opts = [(*o, o[0]) for o in opts]
            opts.sort(key=lambda o: -o[0]); s.t += max(4, rng.gauss(s.think, 3.5)) + 2.6
            need = (T * errT - total) / plays
            # 2. 换字
            if swaps > 0 and not phone and (not opts or (opts[0][5] < need * .85 and rng.random() < s.craft)):
                swaps -= 1; s.t += 3; keep = heads[0][0].g if heads else []; hv = collections.Counter(keep); nh = []
                for t in hand:
                    if hv[t] > 0: hv[t] -= 1; nh.append(t)
                hand = nh + rng.sample([t for t in hand if t not in nh], max(0, min(len(hand) - len(nh), s.hand_n - len(nh) - 4)))
                if len(heads) > 1:
                    q = collections.Counter(hand); hand += [t for t, c in heads[1][0].need.items() for _ in range(max(0, c - q[t]))][: s.hand_n - len(hand)]
                s.fill(hand); continue
            # 3. 没有词：硬猜，或求字（只有底分）
            if not opts:
                plays -= 1; n += 1; s.nplay += 1; s.errs += 1; clean = False; s.clean_page = False; s.run["streak"] = 0; after_err = True
                if heads: h = heads.pop(0); s.mem[h[0].i] = [True, .97, False, False]; total += (G.FORMS[h[0].parts - 1]["lead"] + 2 * h[0].n) * G.FORMS[h[0].parts - 1]["ink"]
                continue
            o = opts[0] if rng.random() < .55 + .45 * s.craft else rng.choice(opts[: 4]); _, _, w, slot, c, _ = o
            # 4. 排错
            if rng.random() < .04 + .10 * (1 - s.k):
                s.errs += 1; s.fixq += 1; clean = False; after_err = True; s.run["streak"] = 0; s.t += 4; s.clean_page = False
                if shield: shield = False; continue
                if s.shield: s.shield -= 1; continue
                if b == "b04":
                    plays -= 1; bi -= 2 * (lvl >= 2); errT += .15 * (lvl == 3)
                elif swaps > 0: swaps -= 1
                else: plays -= 1
                continue
            if b == "b06" and rng.random() < (.03, .08, .15)[lvl - 1] * (1.5 - s.craft): plays -= 1; continue
            if c["fit"] and rng.random() < .04 + .10 * (1 - s.k): c["fit"] = False
            elif not c["fit"] and c["pos_ok"] and rng.random() < .05 + .15 * (1 - s.k): c["pos_ok"] = False; c["all_three"] = False; c["third_pos"] = False
            # 5. 见报
            coin[0] += 2 * bool(over and c["pos_ok"]); pts = score(c, s.tools, s.lv, s.run, coin); total += pts; plays -= 1; n += 1; s.nplay += 1; s.reviews += c["R"] < .95 or c["new"]
            if s.collect is not None and rng.random() < .25: s.collect.append(c)
            r = s.run; r["streak"] += 1; r["learned"] += bool(c["new"]); r["old"] += bool(c["old14"])
            if after_err and s.fixq: s.fixq -= 1; r["fixed"] += 1; coin[0] += 2
            after_err = False; r["new_root"] += s.famc[w.fam] == 0; r["new_suffix"] += sum(s.sufc[t] == 0 for t in w.sufs)
            for t in w.sufs: s.sufc[t] += 1; rsuf.add(t)
            s.famc[w.fam] += 1; s.famset[w.fam].add(w.i); usedfam[w.fam] += 1; fampos[w.fam].add(c["pos"]); s.used[w.i] += 1; s.longest = max(s.longest, w.n); firstlong = firstlong or w.parts >= 3
            for a in (f"f{w.parts}", f"p{c['pos']}", *w.sufs): s.pat.add(a)
            r["patches"] = len(s.pat)
            if c["pos_ok"]: okslots += 1; rpos.add(c["pos"])
            if slot in heads: heads.remove(slot)
            elif not phone: filler -= 1
            if not phone:
                q = collections.Counter(w.g); nh = []
                for t in hand:
                    if q[t] > 0: q[t] -= 1
                    else: nh.append(t)
                hand = nh
                if heads:
                    q = collections.Counter(hand); hand += [t for t, cc in heads[0][0].need.items() for _ in range(max(0, cc - q[t]))][: s.hand_n - len(hand)]
                s.fill(hand)
        ok = total >= T * errT and okslots >= quota_heads
        if not ok and s.extra_play and not phone and opts:  # 加班条留到差一手时用
            s.extra_play -= 1; total += opts[0][5] * .8; okslots += opts[0][4]["pos_ok"]; ok = total >= T * errT and okslots >= quota_heads; s.t += 8
        s.coin += coin[0]; s.extra_swap += coin[1]
        if ok:
            s.coin += G.RUN["piece_rules"][piece]["coin"] + (0 if EXTRA else 2 * plays) + min(s.icap, s.coin // 5); r = s.run; r["clean_round"] += clean
            if phone and any(t["id"] == "u17" for t in s.tools): s.coin += 3
        s.t += 3.5; s.last = (total, T * errT, okslots >= quota_heads); return ok

    def go(s):
        order = G.RANKS[s.rank - 1]["bosses"]; low = [b for r in G.RANKS[: s.rank] for b in r["bosses"]]; last = s.rng.choice(order)
        rest = [b for b in low if b[0] != last[0]]; s.rng.shuffle(rest); first = rest[0]; second = next(b for b in rest if b[0] != first[0]); bosses = [first, second, last]
        for page in range(3):
            s.clean_page = True
            for piece in G.RUN["pages"][page]["pieces"]:
                if piece == "采访稿":  # 不判输
                    s.t += 42; s.coin += 6 if s.rng.random() < .35 + .5 * s.k else 0; s.coin += min(s.icap, s.coin // 5); s.shop(page, False); continue
                if not s.play_round(page, piece, bosses[page] if piece == "清样" else None): s.lost = (page, piece); return False
                if page == 2 and piece == "清样": return True
                s.shop(page, piece == "清样")

def warm(rank, targets, seed=11):  # 先收一批“典型一手”，给道具估价用
    load(); SAMPLES.pop(rank, None); rng = random.Random(seed * 100 + rank); pool = []; L = rank
    for _ in range(40): Run(rng, rank, L, .7, 12, [t * .7 for t in targets], collect=pool).go()
    return pool

def cell(a):
    rank, L, craft, think, targets, n, seed, start = a; typical = warm(rank, targets); rng = random.Random(seed)
    win = 0; T = []; lost = collections.Counter(); own = collections.defaultdict(lambda: [0, 0]); near = sky = 0; plays = []; rev = []; err = []
    for _ in range(n):
        SAMPLES[rank] = rng.sample(typical, 10); r = Run(rng, rank, L, craft, think, targets, start=start); w = r.go(); win += w; T.append((r.t, w)); plays.append(r.nplay); rev.append(r.reviews); err.append(r.errs)
        for t in r.ever: own[t][0] += 1; own[t][1] += w
        if not w: lost[r.lost[0]] += 1; near += r.last[0] >= .8 * r.last[1]; sky += not r.last[2]
    tw = [t for t, w in T if w] or [0]; tl = [t for t, w in T if not w] or [0]
    return dict(rank=rank, L=L, n=n, win=win / n, t_win=st.mean(tw) / 60, t_loss=st.mean(tl) / 60, t_all=st.mean([t for t, _ in T]) / 60, lost={PAGES[k]: v / max(1, n - win) for k, v in sorted(lost.items())}, near=near / max(1, n - win), sky=sky / max(1, n - win),
                plays=st.mean(plays), reviews=st.mean(rev), errs=st.mean(err), own={k: v for k, v in own.items()})

SHAPE = [1.0, 2.0, 3.6]  # 三版小样之间的倍数
def tools_check(pool, rank=5, n=420):
    """每件道具单独体检：开局白送它，和开局什么都不送比，胜率差多少。"""
    ids = ["none"] + [t["id"] for t in G.TOOLS if t["rarity"] != "传世"]
    res = pool.map(cell, [(rank, float(rank), craft_at(rank), 12.5, G.TARGETS[rank], n * (3 if i == "none" else 1), 31, i) for i in ids], chunksize=1)
    base = res[0]["win"]; return base, sorted([(TOOL[i]["rarity"], TOOL[i]["name"], TOOL[i]["cost"], round(100 * (x["win"] - base), 1)) for i, x in zip(ids[1:], res[1:])], key=lambda z: (z[0], -z[3]))
def craft_at(L): return .55 + .038 * L

def calib(pool, base, n=420):
    """每段试五档目标分，拟合一条线，反解出胜率 60% 对应的基数。"""
    ks = (.82, .91, 1.0, 1.10, 1.21); jobs = [(r, float(r), craft_at(r), 12.5, [base[r] * k * m for m in SHAPE], n, 1000 + r * 7 + i, None) for r in range(1, 9) for i, k in enumerate(ks)]
    res = pool.map(cell, jobs, chunksize=1); out = {}
    for r in range(1, 9):
        ys = [min(.98, max(.02, x["win"])) for x in res[(r - 1) * 5: r * 5]]; xs = [math.log(k) for k in ks]; ys = [math.log(y / (1 - y)) for y in ys]
        mx, my = st.mean(xs), st.mean(ys); b = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs)
        out[r] = base[r] * math.exp(mx + (math.log(.6 / .4) - my) / b)
    return out

def ladder(a):
    """爬段位：看分数规则会不会把人推到胜率六成的地方；看连输保护有没有用。"""
    name, L, W, lost, games, seed, guard, demote, W_L, slope, quota, win, losses = a; rng = random.Random(seed); rank = cert = {"弱": 1, "中": 3, "强": 5}[name]
    pts = 20; hist = []; streak = seq = worst = long4 = lossday = tot = 0; q = 1.0; recent = []; Q = G.LADDER["quota"]
    for g in range(games):
        if g % 6 == 0: lossday = 0; streak = 0      # 一天六局
        if guard and (streak >= 2 or lossday <= G.LADDER["daily_loss_cap"]): streak = 0; continue  # 试印局：不计分，也让人缓过来
        p = min(.98, max(.02, W[rank])); p = 1 / (1 + math.exp(-(math.log(p / (1 - p)) + slope * math.log(q))))   # 目标分乘 q 以后的胜率
        w = rng.random() < max(.05, p - min(3, streak) * W_L); hist.append((rank, w)); recent.append(w)
        if quota and len(recent) >= Q["window"] and len(recent) % Q["every"] == 0:
            v = sum(recent[-Q["window"]:]) / Q["window"]; q = min(Q["max"], max(Q["min"], q + Q["step"] * ((v > Q["up_if_win_rate_over"]) - (v < Q["down_if_under"]))))
        if w: pts += win; streak = seq = 0
        else:
            d = -rng.choices(losses, lost)[0] * (.5 if rank <= 2 else 1); lossday -= d; tot += d; streak += 1; seq += 1; worst = max(worst, seq); long4 += seq == 4
            if pts <= 0 and demote and rank > 1: rank -= 1; pts = G.LADDER["demote_to"]; recent = []; q = 1.0
            else: pts = max(0, pts - d)
        if pts >= 100:
            if rank < 8 and (rank < cert or L >= rank + .5): rank += 1; cert = max(cert, rank); pts = 20; recent = []; q = 1.0   # 考试考下一级，按真实水平放行
            else: pts = 100
    tail = hist[-150:]; return dict(rank=st.mean(r for r, _ in tail), win=sum(w for _, w in tail) / len(tail), worst=worst, long=100 * long4 / len(hist), loss=tot / len(hist), cert=cert, q=q)

def pace(p, win, losses, lost, n=3000):
    """胜率 p 的人，从 20 分攒到 100 分要几局；路上先降一次班的占几成。"""
    rng = random.Random(3); games = []; dem = 0
    for _ in range(n):
        pts, g = 20, 0
        while pts < 100:
            g += 1
            if rng.random() < p: pts += win
            elif pts <= 0: dem += 1; break
            else: pts = max(0, pts + rng.choices(losses, lost)[0])
        else: games.append(g)
    return {"局数中位": st.median(games), "先降班": round(dem / n, 2)}

def main():
    t0 = time.time(); load(); G.build(); pool = mp.Pool(min(8, mp.cpu_count() - 2))
    if "extra" in sys.argv:  # 对照：省付印给钱，还是多排对一条给钱
        jobs = [(r, float(r), craft_at(r), 12.5, G.TARGETS[r], 700, 9000 + r, None) for r in range(1, 9)]; out = {}
        for name, flag in (("省一次付印 +2", "0"), ("过线后多排对一条 +2", "1")):
            os.environ["HUOZI_EXTRA"] = flag
            with mp.get_context("spawn").Pool(min(8, mp.cpu_count() - 2)) as q: x = q.map(cell, jobs, chunksize=1)
            out[name] = {k: round(st.mean(c[k] for c in x), 3) for k in ("win", "t_win", "t_loss", "plays", "reviews")}; print(name, out[name])
        (HERE / "extra_check.json").write_text(json.dumps(out, ensure_ascii=False, indent=1)); print(round(time.time() - t0, 1), "秒"); return
    if "calib" in sys.argv:
        b = calib(pool, {r: G.TARGETS[r][0] for r in G.TARGETS}); print({r: round(v) for r, v in b.items()}); print({r: [round(v * k / 10) * 10 for k in SHAPE] for r, v in b.items()}, round(time.time() - t0, 1), "秒"); return
    if "tools" in sys.argv:
        for r in (5,):
            base, z = tools_check(pool, r); (HERE / "tools_check.json").write_text(json.dumps({"rank": r, "base": round(base, 3), "delta_pp": {a[1]: a[3] for a in z}}, ensure_ascii=False, indent=1)); print("段", r, "不送道具的胜率", round(base, 3))
            for k in ("普通", "精良", "稀有"): print(" ", k, [(a[1], a[2], a[3]) for a in z if a[0] == k])
        print(round(time.time() - t0, 1), "秒"); return
    N = 700; jobs = []
    for name, p in PLAYERS.items():
        for r in range(1, 9): jobs.append((r, p["L"], p["craft"], p["think"], G.TARGETS[r], N, 7000 + r, None))
    on = [(r, float(r), craft_at(r), 12.5, G.TARGETS[r], N, 9000 + r, None) for r in range(1, 9)]
    ks = (.90, .95, 1.05, 1.10); sens = [(5, 5.0, craft_at(5), 12.5, [t * k for t in G.TARGETS[5]], N, 9005, None) for k in ks]
    res = pool.map(cell, jobs + on + sens, chunksize=1); out = {"n_per_cell": N, "matrix": {}, "on_level": []}
    sv = {**{k: x["win"] for k, x in zip(ks, res[32:])}, 1.0: res[24 + 4]["win"]}; res = res[:32]; out["target_sensitivity_rank5"] = {f"{k:.2f}": round(sv[k], 3) for k in sorted(sv)}
    xs = [math.log(k) for k in sorted(sv)]; ys = [math.log(sv[k] / (1 - sv[k])) for k in sorted(sv)]; mx, my = st.mean(xs), st.mean(ys); slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs); out["logit_slope"] = round(slope, 1)
    for (name, p), i in zip(PLAYERS.items(), range(3)): out["matrix"][name] = {r + 1: round(res[i * 8 + r]["win"], 3) for r in range(8)}
    for x in res[24:]: out["on_level"].append({k: (round(v, 3) if isinstance(v, float) else v) for k, v in x.items() if k != "own"})
    # 道具：拿到它的局，胜率比平均高多少
    own = collections.defaultdict(lambda: [0, 0, 0.0])
    for x in res[24:]:
        for t, (a, w) in x["own"].items(): own[t][0] += a; own[t][1] += w; own[t][2] += a * x["win"]
    tot = sum(x["n"] for x in res[24:]); out["tools"] = sorted([{"id": t, "name": TOOL[t]["name"], "rarity": TOOL[t]["rarity"], "pick": round(a / tot, 3), "lift": round((w - e) / a, 3)} for t, (a, w, e) in own.items()], key=lambda z: -z["lift"])
    lost = [st.mean(x["lost"].get(p, 0) for x in res[24:]) for p in PAGES]; avg = -sum(a * b for a, b in zip(lost, G.LADDER["loss_by_page"].values())); out["zero_drift_win_rate"] = round(avg / (avg + G.LADDER["win"]), 3); out["avg_loss_points"] = round(avg, 1)
    mine = (G.LADDER["win"], list(G.LADDER["loss_by_page"].values())); lj = []
    modes = [("定稿：章不掉、班会降、有连输保护", True, True, False, *mine), ("定稿再加开机定额", True, True, True, *mine), ("去掉连输保护", False, True, False, *mine), ("班也不降", True, False, False, *mine), ("班也不降，赢 +14、输 −12/−9/−6", True, False, False, 14, [-12, -9, -6]), ("班会降，赢 +14、输 −12/−9/−6", True, True, False, 14, [-12, -9, -6])]
    for _, guard, demote, quota, win, losses in modes:
        for i, (name, p) in enumerate(PLAYERS.items()):
            lj += [(name, p["L"], {r + 1: res[i * 8 + r]["win"] for r in range(8)}, lost, 500, 50 + k, guard, demote, .06, slope, quota, win, losses) for k in range(160)]
    lr = pool.map(ladder, lj, chunksize=40); out["ladder"] = {}
    for gi, (mode, *_) in enumerate(modes):
        for i, name in enumerate(PLAYERS):
            z = lr[(gi * 3 + i) * 160:(gi * 3 + i + 1) * 160]; out["ladder"].setdefault(mode, {})[name] = {"当班级别": round(st.mean(x["rank"] for x in z), 1), "胜率": round(st.mean(x["win"] for x in z), 3), "最长连输": round(st.mean(x["worst"] for x in z), 1), "百局里连输四局": round(st.mean(x["long"] for x in z), 1), "每局平均扣分": round(st.mean(x["loss"] for x in z), 1), "定额": round(st.mean(x["q"] for x in z), 2)}
    out["pace"] = {k: {str(p): pace(p, w, l, lost) for p in (.55, .60, .65, .70, .75)} for k, w, l in (("定稿", *mine), ("赢 +14、输 −12/−9/−6", 14, [-12, -9, -6]))}
    out["seconds"] = round(time.time() - t0, 1); (HERE / "results.json").write_text(json.dumps(out, ensure_ascii=False, indent=1)); print(json.dumps({k: v for k, v in out.items() if k not in ("tools", "on_level")}, ensure_ascii=False, indent=1))
    for x in out["on_level"]: print(x["rank"], "胜率", x["win"], "赢局", round(x["t_win"], 1), "分 输局", round(x["t_loss"], 1), "分 平均", round(x["t_all"], 1), "手数", round(x["plays"], 1), "复习", round(x["reviews"], 1), "错", round(x["errs"], 1), "输在", {k[:3]: round(v, 2) for k, v in x["lost"].items()}, "差两成以内", round(x["near"], 2), "开天窗", round(x["sky"], 2))
    print("道具偏强", [(t["name"], t["pick"], t["lift"]) for t in out["tools"][:12]]); print("道具偏弱", [(t["name"], t["pick"], t["lift"]) for t in out["tools"][-14:]])

if __name__ == "__main__": main()

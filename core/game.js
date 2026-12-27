// 排字牌局引擎。纯逻辑：给状态和动作，改状态、吐出事件；界面只管演。
// 状态是一个普通对象，能直接存成 JSON，关掉页面回来接着打。
import { RULE, FORMS, TOOLS, CONS, EQUIP, BOSSES, RANKS, PAGES, ROUNDS } from './game-data.js';
import { rng } from './rng.js';

const TI = Object.fromEntries(TOOLS.map(t => [t.id, t]));
const CI = Object.fromEntries(CONS.map(t => [t.id, t]));
const EI = Object.fromEntries(EQUIP.map(t => [t.id, t]));
export const toolOf = id => TI[id], consOf = id => CI[id], equipOf = id => EI[id];
const lc = s => s.toLowerCase();
const count = (a, x) => a.reduce((n, y) => n + (y === x), 0);
const eq = (run, k) => run.eq.reduce((n, id) => n + (EI[id][k] || 0), 0);
const bump = (run, k, n = 1) => { run.cnt[k] = (run.cnt[k] || 0) + n; };
const peak = (run, k, v) => { run.cnt[k] = Math.max(run.cnt[k] || 0, v); };
/** 所有随机都从这里走：状态里记着种子，同一局重放结果一样 */
const withR = (run, f) => { const R = rng(0); R.set(run.rs); const out = f(R); run.rs = R.state(); return out; };

/** 这一轮签字的编辑。给了 run 和 lex，就把刁难写具体：要哪种词性、忌哪块字 */
export function boss(r, run, lex) {
  if (!r?.boss) return null; const { id, lv: l } = r.boss; let text = BOSSES[id].lv[l - 1];
  if (id === 'b03' && r.heads.length) text = `三条全要${{ n: '名词', v: '动词', a: '形容词' }[r.heads[0].p]}，词性错直接扣付印`;
  if (id === 'b05' && run && lex) { const s = l === 3 ? Object.keys(run.sufs).filter(k => run.sufs[k] >= 2) : [topOf(run.sufs, 2)].filter(Boolean); text += s.length ? `：${s.map(k => '-' + lex.tile(k).f).join('、')}` : '。这会儿还没有'; }
  return { ...BOSSES[id], id, l, text };
}
export const roundName = run => `${PAGES[ROUNDS[run.i].pg]} · ${ROUNDS[run.i].n}`;
export const targetOf = run => Math.round((RULE.targets[run.rank - 1][run.i] * (run.adj || 1) * (run.loan ? 1.15 : 1)) / 10) * 10;

/* ---------- 词的构造特征 ---------- */
const NEG = new Set(['p:not', 'p:un', 'p:mis', 'p:non']);
export function wordFacts(lex, g, w) {
  const ids = g.map(s => s[0]), chunk = ids.some(i => i[0] === 'h');
  const sufs = ids.filter(i => i[0] === 's'), roots = ids.filter(i => i[0] === 'r' || i[0] === 'w');
  return {
    chunk, n: g.length, parts: chunk ? Math.min(3, g.length) : Math.min(4, g.length), letters: w.replace(/[^a-z]/gi, '').length,
    pre: ids.some(i => i[0] === 'p'), suf: sufs.length > 0, neg: ids.some(i => NEG.has(i)) || (ids[0] === 'p:dis' && ids[1]?.[0] === 'w'),
    agent: ids.some(i => i === 's:er' || i === 's:ist' || i === 's:ee'), latin: ids.some(i => i[0] === 'r'),
    change: !chunk && g.some(([i, s]) => lc(s) !== lc(lex.tile(i).f)), roots, sufs,
  };
}
const SPOS = { n: 'n', v: 'v', a: 'a', d: 'd', na: 'n', an: 'a', x: 'n' };
const guessPos = (lex, g) => { const l = g[g.length - 1][0]; return l[0] === 's' ? SPOS[lex.pieces[l]?.pos] || 'n' : 'o'; };
const meets = (c = {}, F) => Object.entries(c).every(([k, v]) => (k === 'pos' ? F.pos === v : k === 'r_max' ? F.r_max < v : k.endsWith('_min') ? F[k] >= v : k.endsWith('_max') ? F[k] <= v : !!F[k] === !!v));

/* ---------- 开局 ---------- */
/**
 * @param pool   queue.js 选好的词 [{w, k:'new'|'due'|'soon'|'probe', r 还记得的把握, s 稳定度}]，按紧急程度排好
 * @param unlocked 能进店的道具编号  @param legend 开局带的传世道具  @param adj 目标分系数  @param practice 试印：不计段位分
 */
export function newRun({ seed, rank = 1, pool, unlocked, lex, day = 0, clock = 1, talk = null, legend = null, adj = 1, practice = 0, root = null, extra = 0 }) {
  const run = {
    v: 2, seed, rs: rng(seed).state(), rank, day, adj, clock, practice, i: 0, phase: 'pick', result: null, t: 0,
    coin: legend ? 0 : RULE.startCoin, tools: legend ? [legend] : [], cons: [], eq: [], forms: {}, unlocked, root,
    pool: pool.filter(e => e.k !== 'new'), news: pool.filter(e => e.k === 'new').slice(0, 4), backs: [], talk,
    used: {}, roots: {}, sufs: {}, pos: {}, fam: {}, wrong: [], log: [], cnt: {}, last: {}, uid: 1,
    gr: { new_root: 0, new_suffix: 0, streak: 0, fixed: 0, learned: 0, old: 0, clean_round: 0 },
    errors: 0, pageErr: 0, maxLen: 0, loan: 0, nextSwap: extra, best: { w: '', s: 0 }, sum: 0, made: 0, round: null, shop: null, pick: [],
  };
  run.boss = withR(run, R => { const own = RANKS[rank - 1].boss, last = R.pick(own); const seen = new Set([last[0]]); const rest = []; for (const b of R.shuffle([...own, ...(RANKS[rank - 2]?.boss || [])])) if (!seen.has(b[0])) { seen.add(b[0]); rest.push(b); } return [rest[0], rest[1], last]; });
  for (const k in FORMS) run.forms[k] = { lead: FORMS[k].lead, ink: FORMS[k].ink, lv: 1 };
  if (legend) startRound(run, lex); else run.pick = withR(run, R => R.shuffle(unlocked.filter(id => TI[id].r === 0)).slice(0, 3));
  return run;
}

/* ---------- 每轮要排的词 ---------- */
const partsOf = (lex, w) => lex.get(w)?.g.length || 9;
const rootsOf = (lex, w) => lex.get(w).g.filter(s => s[0][0] === 'r' || s[0][0] === 'w').map(s => s[0]);
const similar = (a, b) => a.slice(0, 3) === b.slice(0, 3) && a.slice(-3) === b.slice(-3);
/** 道具招词：带着专门道具，每轮至少来一个对口的词，一轮最多照顾两件 */
function likes(run, lex) {
  const out = []; for (const id of run.tools) { const c = TI[id].fx.if; if (!c) continue; const keys = ['pre', 'suf', 'neg', 'agent', 'change', 'latin', 'pos', 'letters_min', 'parts_min', 'r_max'].filter(k => k in c); if (!keys.length && !c.first_long) continue; const need = c.first_long ? { parts_min: 3 } : Object.fromEntries(keys.map(k => [k, c[k]])); out.push(e => { const o = lex.get(e.w), f = wordFacts(lex, o.g, o.w); return meets(need, { ...f, parts_min: f.parts, letters_min: f.letters, pos: o.p, r_max: e.r ?? 1 }); }); if (out.length === 2) break; }
  return out;
}
function pickWords(run, lex, r) {
  const out = [], cap = r.max - 2; let load = 0; const left = () => 2 - out.length; const L = r.boss?.id === 'b03' ? r.boss.lv : 0;
  // 挑词性的编辑：三条必须真是同一种。名词动词里挑手头词多的那种；都够就随便
  const many = p => run.pool.filter(e => lex.get(e.w)?.p === p).length; const same = L === 1 ? withR(run, R => { const n = many('n'), v = many('v'); return n > 3 && v > 3 ? R.pick(['n', 'v']) : n >= v ? 'n' : 'v'; }) : L ? 'a' : ''; const okPos = e => !same || lex.get(e.w)?.p === same; const max = r.boss?.id === 'b02' ? 14 : 99;
  const fits = e => { const o = lex.get(e.w); if (!o) return false; const n = o.g.length; if (load + n + 2 * left() > cap + 1 || o.w.length > max) return false; /* 后面每条至少留两块字的位置，不然会只剩一条标题 */ const rs = rootsOf(lex, e.w); return !out.some(x => lc(x.w) === lc(e.w) || similar(lc(x.w), lc(e.w)) || ((x.k === 'new' || e.k === 'new') && rootsOf(lex, x.w).some(z => rs.includes(z)))); };
  const take = (e, from) => { const k = from.indexOf(e); if (k >= 0) from.splice(k, 1); out.push(e); load += partsOf(lex, e.w); };
  if (r.kind !== 'phone') { for (const b of run.backs.filter(b => b.at <= run.i)) if (out.length < 2 && okPos(b) && fits(b)) take(b, run.backs); const at = RULE.newAt[run.i]; if (at && run.news.length && !same) { const e = run.news.find(fits); if (e) { take(e, run.news); run.backs.push({ ...e, k: 'back', at }); } } }
  for (const f of likes(run, lex)) { if (out.length >= 3) break; if (out.some(f)) continue; const e = run.pool.slice(0, 26).find(e => f(e) && okPos(e) && fits(e)); if (e) take(e, run.pool); }
  while (out.length < 3) { const e = run.pool.find(e => okPos(e) && fits(e)); if (!e) break; take(e, run.pool); }
  // 词不够用时（刚开张、词少）：从高频短词里补，不进复习记录
  if (out.length < 3) { const more = withR(run, R => R.shuffle(lex.words.filter(o => (!same || o.p === same) && o.c <= Math.max(0, Math.min(4, run.rank >> 1)) && o.r < 5000 && o.g.length <= 2 && !/[A-Z-]/.test(o.w) && o.w.length > 3)).slice(0, 60)); for (const o of more) { const e = { w: o.w, k: 'probe', r: 1, s: 0 }; if (out.length < 3 && !run.used[lc(o.w)] && fits(e)) take(e, []); } }
  return withR(run, R => R.shuffle(out));
}

/* ---------- 一轮开始 ---------- */
export function startRound(run, lex) {
  const def = ROUNDS[run.i], rk = RANKS[run.rank - 1]; const kind = def.k === 'talk' && !(run.talk?.length >= 3) ? 'set' : def.k;
  const b = def.k === 'boss' ? { id: run.boss[def.pg][0], lv: run.boss[def.pg][1] } : null; const lv = id => (b?.id === id ? b.lv : 0);
  const r = {
    kind, boss: b, target: targetOf(run), score: 0, plays: RULE.plays + eq(run, 'play'), swaps: RULE.swaps + eq(run, 'swap') + run.nextSwap - (lv('b01') === 3 ? 1 : 0) - (lv('b06') && !run.clock ? 1 : 0),
    max: RULE.hand + eq(run, 'hand') - [0, 1, 2, 2][lv('b01')], hand: [], heads: [], fill: null, roots: [], sufs: [], poss: [], n: 0, off: 0, err: 0, lastErr: 0, fits: 0, posn: 0, prev: '', fixInk: 0, long: 0, t0: 0,
  };
  r.swaps = Math.max(0, r.swaps); run.nextSwap = 0; run.round = r; run.phase = 'round'; run.shop = null; run.loan = 0; if (!def.k || (run.i && ROUNDS[run.i - 1].pg !== def.pg)) run.pageErr = 0;
  if (kind === 'talk') { r.talk = run.talk.slice(0, 3).map(t => ({ ...t, rate: null })); return; }
  const list = pickWords(run, lex, r); let listen = kind === 'phone' ? 3 : lv('b08'), hide = Math.max(3 - rk.cue, lv('b07')); if (run.tools.includes('l04')) hide = 3;
  r.heads = list.map(e => ({ w: lex.get(e.w).w, p: lex.get(e.w).p, k: e.k, r: e.r ?? 1, s: e.s || 0, sample: e.k === 'new' ? 1 : 0, cue: 1, listen: 0, peek: 0, hint: 0, tries: 0, done: 0 }));
  const order = withR(run, R => R.shuffle(r.heads.map((_, k) => k))).sort((x, y) => (r.heads[y].k === 'due') - (r.heads[x].k === 'due'));
  for (const k of order) { const h = r.heads[k]; if (h.sample || h.k === 'back') continue; if (listen > 0) { h.listen = 1; h.cue = 0; listen--; } else if (hide > 0) { h.cue = 0; hide--; } }
  deal(run, lex);
}

/* ---------- 发字 ---------- */
const KIND = { p: 0, r: 1, w: 1, h: 2, s: 3 };
const COMMON = ['p:re', 'p:con', 'p:de', 'p:ex', 'p:pre', 'p:in', 'p:un', 's:ion', 's:er', 's:able', 's:ly', 's:al', 's:ive', 's:ment', 's:ity', 's:ful', 's:ness', 's:ous', 's:ic', 's:ed', 's:ing'];
/** 先保证标题要的字都在手里，再凑一个能补白的词，剩下放干扰字 */
function deal(run, lex) {
  withR(run, R => {
    const r = run.round, put = id => r.hand.push({ u: run.uid++, id }); const pool = r.hand.map(h => h.id), need = [];
    for (const h of r.heads) if (!h.done) for (const [id] of lex.get(h.w).g) { const k = pool.indexOf(id); if (k >= 0) pool.splice(k, 1); else need.push(id); }
    for (const id of need) if (r.hand.length < r.max) put(id);
    if (!r.fill && r.hand.length < r.max) for (const id of hidden(run, lex, R, r.max - r.hand.length)) put(id);
    for (let g = 0; r.hand.length < r.max && g < 60; g++) { const id = decoy(run, lex, R); if (id && count(r.hand.map(h => h.id), id) < 2) put(id); }
    r.hand = R.shuffle(r.hand).sort((a, b) => KIND[a.id[0]] - KIND[b.id[0]]);
  });
}
/** 找一个藏在手里的词：再添几块就能拼成，而且不是标题要的 */
function hidden(run, lex, R, free) {
  const have = run.round.hand.map(h => h.id), avoid = new Set(run.round.heads.map(h => lc(h.w))); const cand = [];
  for (const o of lex.words) { if (o.h || o.r > 5000 || o.g.length < 2 || avoid.has(lc(o.w)) || run.used[lc(o.w)]) continue; const p = have.slice(); const miss = []; for (const [id] of o.g) { const k = p.indexOf(id); if (k >= 0) p.splice(k, 1); else miss.push(id); } if (!miss.length) return []; if (miss.length <= free && miss.length < o.g.length) cand.push(miss); }
  if (cand.length) return R.pick(cand); const easy = lex.words.filter(o => !o.h && o.r < 3000 && o.g.length === 2 && !run.used[lc(o.w)]); return free >= 2 ? R.pick(easy).g.map(s => s[0]) : [];
}
function decoy(run, lex, R) {
  const r = run.round, have = r.hand.map(h => h.id); const live = r.heads.filter(h => !h.done && !h.sample); const src = R.pick(live.length ? live : r.heads); if (!src) return R.pick(COMMON); const o = lex.get(src.w);
  if (o.h) { const near = lex.words[(o.i + 1 + R.int(9)) % lex.words.length]; return near.h ? R.pick(near.g)[0] : R.pick(COMMON); }
  const root = o.g.find(s => s[0][0] === 'r' || s[0][0] === 'w'); const wantPos = r.boss?.id === 'b03';
  if (root && R() < (wantPos ? 0.95 : 0.72)) { const fam = lex.family(root[0]).filter(x => x.w !== o.w && x.r < 9000 && (!wantPos || x.p !== o.p)).slice(0, 14); if (fam.length) { const g = R.pick(fam).g.filter(s => s[0] !== root[0] && !have.includes(s[0])); if (g.length) return R.pick(g)[0]; } }
  return R.pick(COMMON);
}
const idsOf = (run, us) => us.map(u => run.round.hand.find(h => h.u === u)?.id).filter(Boolean);
/** 把手里不再需要的字收走（换题、更正之后用） */
function trim(run, lex) { const r = run.round; const pool = r.heads.filter(h => !h.done).flatMap(h => lex.get(h.w).g.map(s => s[0])); const keep = [], rest = []; for (const t of r.hand) { const k = pool.indexOf(t.id); if (k >= 0) { pool.splice(k, 1); keep.push(t); } else rest.push(t); } r.hand = [...keep, ...rest.slice(0, Math.max(0, r.max - keep.length - pool.length))]; deal(run, lex); }

/* ---------- 付印 ---------- */
/** us：选中的字块编号；at：标题序号或 'f'（补白）；now：毫秒。返回一个事件给界面演 */
export function print(run, lex, us, at, now) {
  const r = run.round; if (run.phase !== 'round' || r.kind === 'talk' || r.plays < 1 || !us.length) return { type: 'no' };
  const ids = idsOf(run, us), open = r.heads.filter(h => !h.done); const c = lex.compose(ids, open.map(h => h.w)); const sec = r.t0 ? (now - r.t0) / 1000 : 0;
  let hi = c ? r.heads.findIndex(x => !x.done && lc(x.w) === lc(c.w)) : -1; const cur = typeof at === 'number' && r.heads[at] && !r.heads[at].done ? at : at === 'f' ? -1 : r.heads.findIndex(x => !x.done);
  if (!c) return miss(run, lex, ids, r.heads[cur] || null, now, 'none');
  const w = lc(c.w), times = run.used[w] || 0; if (times >= 2) return { type: 'refuse', w: c.w, why: '这个词本局登过两次了，换一个。' };
  let alt = 0; if (hi < 0 && r.heads[cur] && c.o && c.o.p === r.heads[cur].p && !r.heads[cur].sample && lex.kin(r.heads[cur].w, c.w)) { hi = cur; alt = 1; }
  if (hi < 0) {
    const h = r.heads[cur]; const got = c.o ? c.o.p : guessPos(lex, c.g);
    if (h) { const want = lex.get(h.w); const kin = c.g.some(s => 'rw'.includes(s[0][0]) && want.g.some(z => z[0] === s[0])); if (kin && got !== h.p) return miss(run, lex, ids, h, now, 'pos', { w: c.w, zh: c.o ? c.o.zh : c.zh, got, want: h.p }); }
    if (h && at !== 'f' && !r.off) { r.off = 1; return { type: 'refuse', off: 1, w: c.w, zh: c.o ? c.o.zh : c.zh, why: '是个真词，但这条标题要的不是它。这回不扣，再错就要扣了。' }; }
    if (r.fill) { if (at === 'f') return { type: 'refuse', w: c.w, why: '补白已经有词了。' }; return miss(run, lex, ids, h, now, 'off', { w: c.w, zh: c.o ? c.o.zh : c.zh }); }
    if (h) { h.tries++; }
  }
  return score(run, lex, us, c, hi, cur, sec, now, times, alt);
}
function score(run, lex, us, c, hi, cur, sec, now, times, alt = 0) {
  const r = run.round, h = hi >= 0 ? r.heads[hi] : null, w = lc(c.w), fit = !!h, f = wordFacts(lex, c.g, c.w), L = b => (r.boss?.id === b ? r.boss.lv : 0);
  const pos = c.o ? c.o.p : guessPos(lex, c.g); const core = f.roots, shown = fit && h.hint >= 2; const chainN = r.roots.filter(y => core.includes(y[0])).length, chain = chainN > 0; const rec = fit && !h.sample && !alt ? h.r : 1; const late = L('b06') && run.clock && sec > BOSSES.b06.clock[L('b06') - 1];
  const live = fit && !shown && !times;
  const F = {
    ...f, parts_min: f.parts, letters_min: f.letters, letters_max: f.letters, r_max: rec, pos_ok: fit, pos, fit, no_cue: fit && !h.cue && !h.peek && !h.hint && !h.sample, fast: !!run.clock && sec > 0 && sec <= 8 && fit && !h.sample, heard: fit && !!h.listen && !h.peek && !h.hint,
    chain, chain_newpos: chain && !r.roots.some(y => core.includes(y[0]) && y[1] === pos), new_suffix_round: r.n > 0 && f.sufs.some(x => !r.sufs.includes(x)), third_pos: !r.poss.includes(pos) && r.poss.length === 2, longest: run.maxLen > 0 && f.letters > run.maxLen,
    all_three: fit && r.fits === 2, first_long: f.parts >= 3 && !r.long, after_error: !!r.lastErr, clean_page: !run.pageErr, special: r.kind === 'phone', chosen_root: run.root && core.includes(run.root),
  };
  // 记分：先加后乘，一步一步记下来给界面演
  const st = []; let lead = 0, ink = 0, x = 1, coin = 0, again = 0; const fm = run.forms[f.parts];
  const add = (src, n, d) => { lead += d.lead || 0; ink += d.ink || 0; if (d.x) x *= d.x; coin += d.coin || 0; again += d.again || 0; st.push({ src, n, ...d, L: Math.round(lead), I: +(ink * x).toFixed(2) }); };
  add('form', f.chunk ? '散字' : FORMS[f.parts].n, { lead: fm.lead, ink: fm.ink }); add('len', `${f.letters} 个字母`, { lead: f.letters * RULE.letter });
  if (times) { ink = 1; st.push({ src: 'dup', n: '本局第二次登', L: lead, I: 1 }); }
  else {
    if (chain) add('chain', '同族连排', { ink: RULE.chainInk[Math.min(2, chainN)] }); for (const id of core) if (run.fam[id]) add('fam', '亲属表', { lead: run.fam[id] });
    if (live) {
      add('pos', '词性对', { ink: RULE.posInk }); if (h.sample) add('new', '新词', { lead: RULE.newLead }); if (!h.hint && !h.peek) { const q = RULE.recall.find(q => rec < q[0]); if (q) add('old', '旧字加铅', { lead: q[1] }); }
      if (F.heard) add('ear', '听出来的', { ink: RULE.noCueInk }); else if (F.no_cue) add('cue', '没看中文', { ink: RULE.noCueInk }); if (r.fixInk) add('fixed', '更正启事', { ink: r.fixInk });
      const mul = [['fit', '贴题', { x: RULE.fitX }]];
      for (const id of run.tools) {
        const t = TI[id], fx = t.fx; if (fx.trial) continue; if (fx.grow) { const d = grow(run, fx, core); if (d) (d.x ? mul.push([id, t.n, d]) : add(id, t.n, d)); continue; } if (!meets(fx.if, F)) continue;
        const plus = {}; for (const k of ['lead', 'ink', 'coin']) if (fx[k]) plus[k] = fx[k]; if (Object.keys(plus).length) add(id, t.n, plus); if (fx.x) mul.push([id, t.n, { x: fx.x }]); if (fx.again) mul.push([id, t.n, { again: fx.again }]); if (fx.next_swap) run.nextSwap = 1;
      }
      for (const m of mul) add(...m);
    }
  }
  const cut = (n, dl, di) => { lead *= dl; ink *= di; st.push({ src: 'boss', n, L: Math.round(lead), I: +(ink * x).toFixed(2) }); };
  if (L('b02') && f.letters > [0, 10, 9, 8][L('b02')]) cut('栏太窄', L('b02') === 3 ? 0.3 : 0.5, 1); if (L('b04') === 2) cut('洁癖', 1, Math.max(0.2, (ink - 2) / ink)); if (late) cut('超时', 1, 0.5);
  if (L('b05')) { const top = topOf(run.sufs, 2); const hit = L('b05') === 3 ? f.sufs.some(s => (run.sufs[s] || 0) >= 2) : top && f.sufs.includes(top); if (hit) cut('这块用腻了', 1, L('b05') === 1 ? 0.7 : 0.5); }
  const total = Math.round(lead * ink * x) * (1 + again);

  // 入账
  const ev = { type: 'print', w: c.w, zh: c.o ? c.o.zh : c.zh, known: !!c.o, g: c.g, via: c.via, hi, fit, fill: !fit, wanted: !fit && cur >= 0 ? cur : -1, pos, f, steps: st, total, coin, again, first: !times, late: !!late, sample: fit && !!h.sample, shown, review: null, fixed: 0, trial: null, end: null, alt: alt ? { w: h.w, zh: lex.get(h.w).zh } : null };
  r.score += total; run.sum += total; run.coin += coin; r.plays--; r.n++; run.used[w] = times + 1; run.made++; if (total > run.best.s) run.best = { w: c.w, s: total };
  if (fit) { h.done = 1; r.fits++; if (alt) h.alt = c.w; ev.review = alt ? { w: c.w, g: 3 } : grade(run, h, sec); } else r.fill = { w: c.w, zh: ev.zh };
  if (!times) {
    for (const id of core) { if (!run.roots[id] && id[0] === 'r') run.gr.new_root++; (run.roots[id] ||= []).push(w); r.roots.push([id, pos]); }
    for (const s of f.sufs) { if (!run.sufs[s]) run.gr.new_suffix++; run.sufs[s] = (run.sufs[s] || 0) + 1; r.sufs.push(s); } if (!r.poss.includes(pos)) r.poss.push(pos); run.pos[pos] = (run.pos[pos] || 0) + 1; run.last[f.parts] = 1;
    if (fit) { run.gr.streak++; if (h.s >= 14 && !h.sample) run.gr.old++; if (h.k === 'back' && !h.hint) { run.gr.learned++; bump(run, 'learned'); } }
    tally(run, r, F, f, pos);
  }
  if (run.wrong.includes(w)) { run.wrong = run.wrong.filter(y => y !== w); run.gr.fixed++; bump(run, 'fixed'); ev.fixed = 1; run.coin += 2; ev.coin += 2; }
  r.lastErr = 0; if (f.parts >= 3) r.long = 1; run.maxLen = Math.max(run.maxLen, f.letters);
  const tr = run.tools.map(id => TI[id]).find(t => t.fx.trial); if (tr && live && c.o && total > 0) ev.trial = { id: tr.id, kind: tr.fx.trial, x: tr.fx.x, base: total };
  r.hand = r.hand.filter(z => !us.includes(z.u)); if (r.plays > 0) deal(run, lex); r.t0 = now; run.log.push({ i: run.i, w: c.w, zh: ev.zh, ok: 1, fit, s: total, nw: ev.sample ? 1 : 0, back: h?.k === 'back' ? 1 : 0 });
  if (!ev.trial) ev.end = settle(run, lex); return ev;
}
const topOf = (o, min) => { const e = Object.entries(o).sort((a, b) => b[1] - a[1])[0]; return e && e[1] >= min ? e[0] : null; };
function grow(run, fx, core = []) {
  const g = fx.grow; let n = g === 'family' ? Math.max(0, ...core.map(x => (run.roots[x] || []).length)) : g === 'patches' ? Object.keys(run.sufs).length + Object.keys(run.pos).length + Object.keys(run.last).length : run.gr[g] || 0; if (fx.cap) n = Math.min(n, fx.cap); if (!n) return null;
  if (fx.x) return { x: +(1 + fx.x * n).toFixed(2) }; const d = {}; if (fx.lead) d.lead = fx.lead * n; if (fx.ink) d.ink = fx.ink * n; return d;
}
/** 会长大的道具现在长到多少，给界面显示 */
export const growNow = (run, id) => { const fx = TI[id].fx; if (!fx.grow || fx.grow === 'family') return ''; const d = grow(run, fx); return !d ? '' : d.x ? `×${d.x}` : [d.lead && `铅 +${d.lead}`, d.ink && `墨 +${d.ink}`].filter(Boolean).join(' '); };
/** 解锁道具用的计数 */
function tally(run, r, F, f, pos) {
  if (F.fit && 'vad'.includes(pos)) bump(run, pos); if (f.neg) bump(run, 'neg'); if (F.fit && f.change) bump(run, 'change'); if (F.chain) bump(run, 'chain'); if (F.chain_newpos) bump(run, 'twist'); if (f.parts >= 4) bump(run, 'parts4'); if (f.letters >= 12) bump(run, 'len12'); if (F.all_three) { bump(run, 'pos3'); if (r.kind === 'phone') bump(run, 'phone3'); }
  if (F.fit && F.r_max < 0.85) { bump(run, 'rescue'); run.t3 = (run.t3 || 0) + 1; peak(run, 'trio', run.t3); } if (F.fit && f.letters <= 7) { run.ts = (run.ts || 0) + 1; peak(run, 'short', run.ts); } if (F.no_cue) { run.tn = (run.tn || 0) + 1; peak(run, 'nocue', run.tn); }
}
/** 这次作答给记忆算法打几分：1 重来 2 困难 3 良好 4 轻松；0 是第一次见，不算考 */
function grade(run, h, sec) {
  if (h.sample) return { w: h.w, g: 0 }; if (h.hint >= 2) return { w: h.w, g: 1 }; if (h.hint || h.tries || (run.clock && sec > 45)) return { w: h.w, g: 2 }; return { w: h.w, g: !h.cue && !h.peek && sec > 0 && sec <= 8 && h.s > 7 ? 4 : 3 };
}

/* ---------- 排错 ---------- */
/** why：none 不是词 / pos 词性不对 / off 真词但不是这条要的，补白又满了 */
function miss(run, lex, ids, h, now, why, got = null) {
  const r = run.round, b4 = r.boss?.id === 'b04' ? r.boss.lv : 0; let cost = r.swaps > 0 ? 'swap' : 'play'; if (b4 || (r.boss?.id === 'b03' && why === 'pos')) cost = 'play'; if (eq(run, 'shield') && !run.pageErr) cost = 'free';
  if (cost === 'swap') r.swaps--; if (cost === 'play') r.plays--; if (b4 === 3) r.target = Math.round((r.target * 1.15) / 10) * 10;
  run.errors++; run.pageErr++; r.err++; r.lastErr = 1; run.gr.streak = 0; if (h) { h.tries++; if (!run.wrong.includes(lc(h.w))) run.wrong.push(lc(h.w)); }
  let turned = null; if (why === 'none' && ids.length > 1 && ids.length < 6) for (const p of perms(ids)) { const c = lex.compose(p); if (c?.o) { turned = { w: c.w, zh: c.o.zh, g: c.g }; break; } }
  const want = h ? lex.get(h.w).g.map(s => s[0]) : []; const ev = { type: 'miss', why, ids, spell: ids.map(id => lex.tile(id).f).join(''), cost, got, turned, near: why === 'none' && !turned ? lex.nearest(ids, 2).filter(o => !h || lc(o.w) !== lc(h.w)).map(o => ({ w: o.w, zh: o.zh })) : [], hi: h ? r.heads.indexOf(h) : -1, bad: h ? ids.filter(id => !want.includes(id)) : [], review: null, end: null };
  r.t0 = now; run.log.push({ i: run.i, w: got?.w || ev.spell, ok: 0 }); if (r.plays <= 0 && h && !h.sample) ev.review = { w: h.w, g: 1 }; ev.end = settle(run, lex); return ev;
}
function perms(a) { if (a.length < 2) return [a]; const out = []; a.forEach((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).forEach(p => out.push([x, ...p]))); return out; }

/* ---------- 过稿、收版、进店 ---------- */
export const filled = r => r.heads.filter(h => h.done).length;
export const enough = r => r.score >= r.target && filled(r) >= Math.min(RULE.minHeads, r.heads.length);
export const canWrap = run => run.phase === 'round' && run.round.kind !== 'talk' && enough(run.round);
export const wrapRound = (run, lex) => (canWrap(run) ? finish(run, lex) : null);
function settle(run, lex) {
  const r = run.round; const open = r.heads.some(h => !h.done) || !r.fill; if (enough(r) && (r.plays <= 0 || !open)) return finish(run, lex);
  if (r.plays <= 0) { run.phase = 'end'; run.result = 'lose'; return { pass: false, target: r.target, score: r.score, gap: r.score >= r.target ? 'sky' : 'score', late: r.heads.filter(h => !h.done && !h.sample).map(h => h.w) }; } return null;
}
function finish(run, lex) {
  const r = run.round, def = ROUNDS[run.i]; const cap = eq(run, 'interest') || RULE.interestCap; const interest = Math.min(cap, Math.floor(run.coin / RULE.interestPer)), spare = r.kind === 'talk' ? 0 : r.plays * RULE.spareCoin, press = run.tools.includes('u17') && (r.kind === 'phone' || r.kind === 'talk') ? 3 : 0;
  const base = def.coin, got = base + interest + spare + press; run.coin += got; if (!r.err) run.gr.clean_round++; if (r.kind === 'phone' || r.kind === 'talk') bump(run, 'special');
  const dark = r.heads.length === 3 && r.heads.every(h => h.done && !h.peek && !h.hint && !h.cue && !h.sample); if (dark) bump(run, 'dark');
  const out = { pass: true, score: r.score, target: r.target, base, interest, spare, press, got, beat: r.boss ? r.boss.id : null, clean: !r.err, dark, late: r.heads.filter(h => !h.done && !h.sample).map(h => h.w) };
  if (run.i === ROUNDS.length - 1) { run.phase = 'end'; run.result = 'win'; out.win = true; if (!run.errors) bump(run, 'clean'); } else { run.phase = 'shop'; run.i++; openShop(run, !!r.boss); } return out;
}
export function openShop(run, afterBoss) {
  withR(run, R => { run.shop = { tools: stock(run, R), cons: R.shuffle(CONS).slice(0, 2).map(c => c.id), eq: afterBoss ? R.shuffle(EQUIP.filter(e => !run.eq.includes(e.id))).slice(0, 2).map(e => e.id) : [], roll: 3 }; });
}
function stock(run, R) {
  const w = RULE.rarity[ROUNDS[run.i].pg], out = [], n = 3 + eq(run, 'shop'); for (let g = 0; out.length < n && g < 90; g++) { const x = R() * 100, rr = x < w[0] ? 0 : x < w[0] + w[1] ? 1 : 2; const c = run.unlocked.filter(id => TI[id].r === rr && !run.tools.includes(id) && !out.includes(id)); if (c.length) out.push(R.pick(c)); } return out;
}
export const sellPrice = id => Math.max(1, Math.floor(TI[id].c / 2));

/* ---------- 其余动作 ---------- */
export function act(run, lex, a, now = 0) {
  const r = run.round, S = run.shop, no = why => ({ ok: false, why }), ok = x => ({ ok: true, ...x }); const inRound = run.phase === 'round', inShop = run.phase === 'shop';
  const pay = c => (run.coin < c ? false : ((run.coin -= c), true));
  switch (a.t) {
    case 'pick': if (run.phase !== 'pick' || !run.pick.includes(a.id)) return no('现在不能挑'); run.tools.push(a.id); startRound(run, lex); run.round.t0 = now; return ok();
    case 'begin': if (!inRound) return no(''); r.t0 = now; return ok();
    case 'swap': if (!inRound || r.swaps < 1) return no('这一轮没有换字了'); if (!a.us.length || a.us.length > RULE.swapMax) return no(`一次最多换 ${RULE.swapMax} 块`); r.hand = r.hand.filter(h => !a.us.includes(h.u)); r.swaps--; deal(run, lex); return ok();
    case 'peek': { const h = r?.heads[a.i]; if (!inRound || !h || h.done || h.sample) return no(''); if (!h.cue && !h.peek) { h.peek = 1; return ok({ lv: 0 }); } if (h.hint >= 2) return no(''); h.hint++; return ok({ lv: h.hint, review: h.hint === 2 ? { w: h.w, g: 1 } : null }); }
    case 'mute': { const h = r?.heads[a.i]; if (!inRound || !run.tools.includes('u05') || !h || h.done || h.sample || h.listen || h.peek || h.hint) return no(''); h.listen = 1; h.cue = 0; return ok(); }
    case 'talk': { const q = r?.talk?.[a.i]; if (!q || q.rate !== null) return no(''); q.rate = a.rate; if (a.rate > 0) run.coin += a.rate; if (r.talk.some(t => t.rate === null)) return ok(); const good = r.talk.filter(t => t.rate > 0).length; if (good >= 2) bump(run, 'talk'); r.score = r.target; return ok({ end: finish(run, lex), good }); }
    case 'silent': if (r?.kind !== 'talk') return no(''); run.talk = null; startRound(run, lex); run.round.t0 = now; return ok();
    case 'trial': { const extra = a.ok ? Math.round(a.base * (a.x - 1)) : 0; if (extra) { r.score += extra; run.sum += extra; } r.t0 = now; return ok({ extra, end: settle(run, lex) }); }
    case 'use': return useCons(run, lex, a);
    case 'sell': if (!run.tools.includes(a.id)) return no(''); run.coin += sellPrice(a.id); run.tools = run.tools.filter(x => x !== a.id); return ok();
    case 'move': { const i = run.tools.indexOf(a.id); if (i < 0) return no(''); run.tools.splice(i, 1); run.tools.splice(a.to, 0, a.id); return ok(); }
    case 'buy': if (!inShop || !S.tools.includes(a.id)) return no(''); if (run.tools.length >= RULE.toolSlots) return no('道具架满了，先卖一件'); if (TI[a.id].fx.trial && run.tools.filter(x => TI[x].fx.trial).length >= 2) return no('加试的道具最多带两件'); if (!pay(TI[a.id].c)) return no('铜元不够'); run.tools.push(a.id); S.tools = S.tools.filter(x => x !== a.id); return ok();
    case 'cons': { const c = CI[a.id]; if (!inShop || !S.cons.includes(a.id)) return no(''); if (!c.form && run.cons.length >= RULE.consSlots) return no('抽屉满了，先用掉一张'); if (!pay(c.c)) return no('铜元不够'); if (c.form) { const f = run.forms[c.form]; f.lead += c.lead; f.ink += c.ink; f.lv++; } else run.cons.push(a.id); S.cons = S.cons.filter(x => x !== a.id); return ok(); }
    case 'equip': if (!inShop || !S.eq.includes(a.id)) return no(''); if (!pay(EI[a.id].c)) return no('铜元不够'); run.eq.push(a.id); S.eq = []; return ok();
    case 'roll': if (!inShop) return no(''); if (!pay(S.roll)) return no('铜元不够'); S.roll++; withR(run, R => { S.tools = stock(run, R); }); return ok();
    case 'leave': if (!inShop) return no(''); startRound(run, lex); run.round.t0 = now; return ok();
  } return no('没有这个动作');
}
function useCons(run, lex, a) {
  const c = CI[a.id], r = run.round, no = why => ({ ok: false, why }); if (!run.cons.includes(a.id)) return no(''); const inRound = run.phase === 'round' && r.kind !== 'talk';
  if (c.use !== 'loan' && !inRound) return no('排字的时候才能用'); const done = x => { run.cons.splice(run.cons.indexOf(a.id), 1); return { ok: true, use: c.use, ...x }; }; const h = r?.heads[a.i];
  switch (c.use) {
    case 'loan': run.coin += c.coin; run.loan = 1; if (inRound) return done({ note: '下一轮目标多一成半' }); return done({});
    case 'play': r.plays++; return done({}); case 'swap': r.swaps++; return done({});
    case 'cue': if (!h || h.done || h.cue || h.peek) return no('这条已经有中文了'); h.peek = 1; return done({});
    case 'check': { const ids = idsOf(run, a.us || []); if (!ids.length) return no('先把字排进手盘'); const x = lex.compose(ids, r.heads.map(h => h.w)); return done({ check: !x ? 0 : r.heads.some(z => !z.done && lc(z.w) === lc(x.w)) ? 2 : 1 }); }
    case 'change': { if (!h || h.done || h.sample) return no('选一条没排的标题'); const e = run.pool.find(e => partsOf(lex, e.w) <= 3 && !r.heads.some(x => lc(x.w) === lc(e.w))); if (!e) return no('没有别的稿子可换了'); run.pool.splice(run.pool.indexOf(e), 1); const o = lex.get(e.w); run.pool.push({ w: h.w, k: h.k, r: h.r, s: h.s }); r.heads[a.i] = { w: o.w, p: o.p, k: e.k, r: e.r ?? 1, s: e.s || 0, sample: 0, cue: h.cue || h.listen, listen: 0, peek: 0, hint: 0, tries: 0, done: 0 }; trim(run, lex); return done({}); }
    case 'fix': { const w = run.wrong.find(w => lex.get(w) && !r.heads.some(x => lc(x.w) === w)); if (!w) return no('眼下没有错词要改'); const k = r.heads.findIndex(x => !x.done && !x.sample); if (k < 0) return no('没有空标题了'); const o = lex.get(w); run.pool.unshift({ w: r.heads[k].w, k: r.heads[k].k, r: r.heads[k].r, s: r.heads[k].s }); r.heads[k] = { w: o.w, p: o.p, k: 'due', r: 0.8, s: 0, sample: 0, cue: 1, listen: 0, peek: 0, hint: 0, tries: 0, done: 0 }; r.fixInk = 3; run.coin += c.coin; trim(run, lex); return done({}); }
    case 'family': { const id = idsOf(run, a.us || []).find(x => 'rw'.includes(x[0])) || r.hand.map(h => h.id).find(x => x[0] === 'r') || r.hand.map(h => h.id).find(x => x[0] === 'w'); if (!id) return no('手里没有词根'); run.fam[id] = (run.fam[id] || 0) + c.lead; return done({ family: { id, list: lex.family(id).filter(o => o.r < 12000 && o.g.length > 1).slice(0, 3).map(o => ({ w: o.w, zh: o.zh })) } }); }
    case 'cast': { const have = r.hand.map(h => h.id); const got = withR(run, R => { const cand = lex.words.filter(o => !o.h && o.r < 7000 && o.g.length >= 2 && !run.used[lc(o.w)] && !r.heads.some(x => x.w === o.w)).map(o => o.g.map(s => s[0]).filter(id => !have.includes(id))).filter(m => m.length === 1); return [...new Set(R.shuffle(cand).slice(0, 6).map(m => m[0]))].slice(0, 2); }); if (!got.length) return no('手里的字配不出来，留着下次用'); for (const id of got) r.hand.push({ u: run.uid++, id }); return done({ n: got.length }); }
  } return no('');
}

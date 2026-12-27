// 用真引擎跑机器人，看每个段位的胜率。用法：node tools/sim/run.mjs [局数]
import fs from 'node:fs';
import { makeLexicon } from '../../core/lexicon.js';
import { newRun, print, act, toolOf, consOf, wrapRound, canWrap } from '../../core/game.js';
import { TOOLS } from '../../core/game-data.js';
import { rng } from '../../core/rng.js';
import { buildPool } from '../../core/queue.js';
import { newProfile } from '../../core/store.js';
const D = new URL('../../content/data/', import.meta.url).pathname;
export const lex = makeLexicon(JSON.parse(fs.readFileSync(D + 'index.json')), JSON.parse(fs.readFileSync(D + 'lex.json')), JSON.parse(fs.readFileSync(D + 'syn.json')));
const N = +process.argv[2] || 200;
/** p 想得起的把握；fix 错后改对；buy 会不会挑道具；find 找得到补白词 */
export const PLAYERS = { 弱: { p: 0.62, fix: 0.5, buy: 0.5, find: 0.5 }, 中: { p: 0.8, fix: 0.65, buy: 0.75, find: 0.75 }, 强: { p: 0.92, fix: 0.8, buy: 0.95, find: 0.95 } };
const BAND = [0, 1, 1, 2, 2, 3, 3, 4];
export const base = TOOLS.filter(t => !t.need).map(t => t.id), all = TOOLS.filter(t => t.r < 3).map(t => t.id);
/** 造一个学了一阵子的档案 */
export const profileFor = (rank, i) => profile(BAND[rank - 1], i);
function profile(band, seed) {
  const P = newProfile('x'); P.test = { band }; P.goal = { scenes: ['trade', 'work'] }; const R = rng(seed);
  const c = lex.words.filter(o => o.c <= band && o.r < 6000 && !/[A-Z-]/.test(o.w));
  for (const o of R.shuffle(c).slice(0, 260)) { const s = 2 + R() * 30; P.cards[o.w.toLowerCase()] = { s, d: 5, t: 100 - Math.round(s * (0.5 + R())), due: 90 + R.int(20), n: 3, x: 0 }; } return P;
}
const TALK = [{}, {}, {}];
/** watch(run)：每开一轮叫一次，统计用。o：day 哪天，pool 自带的词，hook(e) 每一手叫一次，wrap 过线就收版的可能，real 按真实记忆答题 */
export function play(P, rank, pl, seed, unlocked, adj = 1, watch = null, o = {}) { let seen = null; const day = o.day ?? 100;
  const R = rng(seed); const run = newRun({ seed, rank, pool: o.pool || buildPool(lex, P, day, R, { news: 3 }), unlocked, lex, day, talk: TALK, adj }); let t = 0, plays = 0;
  const step = () => { t += 4000 + R() * 9000; };
  for (let guard = 0; run.phase !== 'end' && guard < 500; guard++) {
    if (watch && run.phase === 'round' && run.round !== seen) { seen = run.round; watch(run); }
    if (run.phase === 'pick') { const good = run.pick.slice().sort((a, b) => toolOf(b).c - toolOf(a).c); act(run, lex, { t: 'pick', id: R() < pl.buy ? good[0] : R.pick(run.pick) }, t); continue; }
    if (run.phase === 'shop') { const S = run.shop; if (R() < pl.buy) { for (const id of S.tools.slice().sort((a, b) => toolOf(b).r - toolOf(a).r)) if (run.tools.length < 5) act(run, lex, { t: 'buy', id }); for (const id of S.cons.slice()) if (consOf(id).form) act(run, lex, { t: 'cons', id }); for (const id of S.eq.slice()) act(run, lex, { t: 'equip', id }); } act(run, lex, { t: 'leave' }, t); continue; }
    const r = run.round; if (r.kind === 'talk') { r.talk.forEach((q, i) => act(run, lex, { t: 'talk', i, rate: R() < pl.p ? 2 : 1 })); continue; }
    if (o.wrap && canWrap(run) && R() < o.wrap) { wrapRound(run, lex); continue; }
    const after = e => { plays++; o.hook?.(e); if (e.trial) act(run, lex, { t: 'trial', ok: R() < pl.p, base: e.trial.base, x: e.trial.x }, t); };
    const open = r.heads.map((h, i) => [h, i]).filter(([h]) => !h.done);
    if (!open.length || (open.length === 1 && open[0][0].tries >= 3)) {
      if (!r.fill && R() < pl.find) { let best = null; const H = r.hand; for (const a of H) for (const b of H) if (a.u !== b.u) { const c = lex.compose([a.id, b.id]); if (c?.o && !run.used[c.w.toLowerCase()] && !r.heads.some(h => !h.done && h.w === c.w) && (!best || c.w.length > best.n)) best = { n: c.w.length, us: [a.u, b.u] }; if (R() < pl.find * 0.3) for (const d of H) if (d.u !== a.u && d.u !== b.u) { const c3 = lex.compose([a.id, b.id, d.id]); if (c3?.o && !run.used[c3.w.toLowerCase()] && (!best || c3.w.length + 2 > best.n)) best = { n: c3.w.length + 2, us: [a.u, b.u, d.u] }; } } if (best) { step(); after(print(run, lex, best.us, 'f', t)); continue; } if (r.swaps > 0) { act(run, lex, { t: 'swap', us: r.hand.slice(0, 3).map(z => z.u) }); continue; } }
      if (canWrap(run)) { wrapRound(run, lex); continue; } step(); const e = print(run, lex, [r.hand[0].u], 'f', t); if (e.type === 'refuse' || e.type === 'no') { r.plays = 0; print(run, lex, [], 0, t); run.phase = 'end'; run.result = 'lose'; } else after(e); continue;
    }
    const [h, i] = open[0]; let p = h.sample ? 0.985 : (o.real ? Math.min(0.99, h.r) : pl.p) * (h.k === 'back' ? 0.95 : 1) * (h.cue ? 1 : h.listen ? 0.86 : 0.88); if (h.tries) p = pl.fix; if (h.hint >= 2) p = 0.99; else if (h.hint) p = Math.max(p, 0.8); step();
    const need = lex.get(h.w).g.map(s => s[0]), us = []; for (const id of need) { const x = r.hand.find(z => z.id === id && !us.includes(z.u)); if (x) us.push(x.u); }
    if (us.length < need.length) { console.log('缺字！', h.w, need, r.hand.map(x => x.id), r.max); process.exit(1); }
    if (R() < p) after(print(run, lex, us, i, t)); else if (!h.hint && R() < 0.5) act(run, lex, { t: 'peek', i }); else if (h.tries && h.hint < 2) act(run, lex, { t: 'peek', i }); else { const a = R.shuffle(r.hand).slice(0, 2).map(z => z.u); after(print(run, lex, a, i, t)); }
  }
  return { win: run.result === 'win', at: run.i, plays, run, t };
}
if (process.argv[1].endsWith('run.mjs')) {
  console.log('段位  弱/中/强 胜率（开局道具）  中等玩家全解锁  死在第几轮（中等）');
  for (let rank = 1; rank <= 8; rank++) {
    const row = []; const where = Array(8).fill(0); let n2 = 0, best = 0, dur = 0;
    for (const k in PLAYERS) { let w = 0; for (let i = 0; i < N; i++) { const o = play(profileFor(rank, i), rank, PLAYERS[k], i * 7 + rank, base); if (o.win) w++; else if (k === '中') where[o.at]++; if (k === '中') { n2 += o.plays; dur += o.t; best = Math.max(best, o.run.best.s); } } row.push(Math.round((w / N) * 100)); }
    let w2 = 0; for (let i = 0; i < N; i++) if (play(profileFor(rank, i), rank, PLAYERS['中'], i * 11 + rank, all).win) w2++;
    console.log(rank, ' ', row.join('/'), '  ', Math.round((w2 / N) * 100), '  ', where.join(' '), ' 手数', (n2 / N).toFixed(1), ' 用时', (dur / N / 60000).toFixed(1), '分  最高一手', best);
  }
}

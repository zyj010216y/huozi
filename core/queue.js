// 今天排什么词：到期的先来，再按计划放几个新词，不够就摸底或提前温一温。
import { recall } from './fsrs.js';
const lc = s => s.toLowerCase();
export const STOP = new Set(['god', 'gay', 'leninism', 'marxism', 'marxist', 'soviet', 'islam', 'sex', 'sexual', 'rape', 'suicide', 'nude', 'orgasm', 'homicide', 'genocide', 'abortion', 'corpse']);
/** 场景目的 → 主题序号（见词库 topics） */
export const GOAL_TOPICS = { daily: [0, 13, 15, 8], work: [1, 16], trade: [2, 1], travel: [3, 13, 14], study: [4, 6], media: [11, 9, 10], social: [15, 0, 17], tech: [5, 6] };
const look = w => { const l = lc(w); return l.slice(0, 3) + '|' + l.slice(-3); };
/** 适不适合教：看等级、词频、能不能拆、跟目的合不合 */
export function newScore(o, { band, topics, knownRoots }) {
  const gap = o.c - band; let s = gap < -1 ? 90 : gap === -1 ? 12 : gap === 0 ? 0 : gap === 1 ? 14 : 60; s += Math.log2(1 + o.r / 400) * 9; if (!o.h) { s -= 9; if (band >= 2) { if (o.g.some(x => x[0][0] === 'r')) s -= 5; if (knownRoots && o.g.some(x => knownRoots.has(x[0]))) s -= 6; } } if (topics?.has(o.t)) s -= 13; if (/[A-Z]/.test(o.w)) s += 40; if (o.w.includes('-')) s += 12; if (o.g.length > 4) s += 16; if (o.w.length <= 3) s += 14; return s;
}
export function pickNew(lex, P, n, { topics = null, rng, day, avoid = new Set() } = {}) {
  const band = P.test?.band ?? 1; const known = new Set(), roots = new Set(), R = new Set(), L = new Set(); for (const w in P.cards) { known.add(w); const o = lex.get(w); if (!o) continue; const young = P.cards[w].s < 14; if (young) L.add(look(o.w)); for (const s of o.g) if (s[0][0] === 'r' || s[0][0] === 'w') { if (young) R.add(s[0]); else roots.add(s[0]); } } const T = topics || new Set((P.goal?.scenes || []).flatMap(k => GOAL_TOPICS[k] || []));
  const c = []; for (const o of lex.words) { const w = lc(o.w); if (known.has(w) || avoid.has(w) || STOP.has(w) || P.seen[w] === 9) continue; const want = P.want?.[w]; if (!want && (o.c < band - 1 || o.c > band + 1)) continue; c.push([newScore(o, { band, topics: T, knownRoots: roots }) + rng() * 9 - (want ? 90 : 0), o]); } c.sort((a, b) => a[0] - b[0]);
  // 同根的、头尾长得一样的，一次只进一个；前一个还没入库（稳定度不到 14 天），下一个先等着，免得互相干扰
  const out = []; for (const [, o] of c) { const rs = o.g.filter(s => s[0][0] === 'r' || s[0][0] === 'w').map(s => s[0]); if (rs.some(r => R.has(r)) || L.has(look(o.w))) continue; rs.forEach(r => R.add(r)); L.add(look(o.w)); out.push(o.w); if (out.length >= n) break; } return out;
}
export function dueList(P, day) { const a = []; for (const w in P.cards) { const c = P.cards[w]; if (c.due <= day) a.push({ w, k: 'due', r: recall(day - c.t, c.s), s: c.s, l: c.t }); } return a.sort((x, y) => (x.r < 0.5) - (y.r < 0.5) || x.r - y.r); }
/** 今天还能进几个新词。到期的活积压太多（超出一半以上）就先停 */
export function newsLeft(P, day) { const n = P.plan?.news ?? 4; let today = 0; for (const w in P.cards) if (P.cards[w].b === day && P.cards[w].n >= 0) today++; const budget = (P.plan?.mins ?? 20) * 60 * 0.4; let due = 0; for (const w in P.cards) if (P.cards[w].due <= day) due++; return due * 9 > budget * 1.5 ? 0 : Math.max(0, n - today); }
/** 一局牌要用的词：27 个空，生词算两次；多备几个给道具挑 */
export function buildPool(lex, P, day, rng, { news = 4, topics = null, size = 36 } = {}) {
  const due = dueList(P, day).filter(e => lex.get(e.w)); const fresh = pickNew(lex, P, news, { rng, day, topics }).map(w => ({ w, k: 'new', r: 1, s: 0 })); const need = size - fresh.length * 2; const pool = due.slice(0, need); const inP = new Set([...pool, ...fresh].map(e => lc(e.w))); const band = P.test?.band ?? 1;
  if (pool.length < need) { const soon = []; for (const w in P.cards) { const c = P.cards[w]; if (inP.has(w) || c.t >= day || !lex.get(w)) continue; soon.push({ w, k: 'soon', r: recall(day - c.t, c.s), s: c.s }); } soon.sort((a, b) => a.r - b.r); const half = Math.ceil((need - pool.length) * (soon.length > 60 ? 0.6 : 0.3)); for (const e of soon.slice(0, half)) { pool.push(e); inP.add(e.w); } }
  if (pool.length < need) { const c = lex.words.filter(o => !P.cards[lc(o.w)] && !inP.has(lc(o.w)) && P.seen[lc(o.w)] !== 9 && !STOP.has(lc(o.w)) && o.w.length > 3 && !/[A-Z-]/.test(o.w) && o.g.length <= 4 && o.g.length > 1 && (band === 0 ? o.c === 0 : o.c === band - 1 || (o.c === band && o.r < 2500 && band < 2))).map(o => [newScore(o, { band: Math.max(0, band - 1), topics }) + (o.h ? 22 : 0) + rng() * 30, o]).sort((a, b) => a[0] - b[0]); for (const [, o] of c.slice(0, need - pool.length)) pool.push({ w: o.w, k: 'probe', r: 1, s: 0 }); }
  return [...fresh, ...pool];
}

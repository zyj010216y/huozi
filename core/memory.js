// 记忆入账。规矩：一个词一天只算一次正式回忆；第一次见不算考。
import { review, level } from './fsrs.js';
const lc = s => s.toLowerCase();
/** 新词刚见过：先挂一张最浅的卡，明天就会来。当天进了几个新词，记在 done[day].nw */
export function intro(P, w, day) { const k = lc(w); if (P.cards[k]) return P.cards[k]; const c = review(null, 2, day, P.set.retention); c.i = 1; c.b = day; if (P.want) delete P.want[k]; const D = (P.done[day] ||= {}); D.nw = (D.nw || 0) + 1; return (P.cards[k] = c); }
/** 正式回忆一次。返回 {c 新卡, b 旧卡, skip 今天已经记过} */
export function mark(P, w, g, day) {
  const k = lc(w), b = P.cards[k] || null; if (!g) return { c: intro(P, w, day), b, skip: true };
  if (b && b.t === day && !b.i) return { c: b, b, skip: true };
  const base = b && b.i && b.t === day ? null : b; const c = review(base, g, day, P.set.retention); c.b = b?.b ?? day; if (g > 1 && (b?.p ?? -1) !== day) c.k = (b?.k || 0) + 1; else c.k = b?.k || 0; c.p = day; return { c: (P.cards[k] = c), b };
}
/** 入库：稳定度满 14 天，而且在两个以上的日子想对过 */
export const stored = c => !!c && c.s >= 14 && (c.k || 0) >= 2;
export const cast = c => !!c && c.s >= 90;
export function counts(P) { const n = { all: 0, stored: 0, cast: 0, strong: 0, lv: [0, 0, 0, 0, 0] }; for (const w in P.cards) { const c = P.cards[w]; n.all++; if (stored(c)) n.stored++; if (cast(c)) n.cast++; if (c.s >= 30) n.strong++; n.lv[level(c)]++; } return n; }

// 出题：新词先猜、擦字（快速复习）、混淆项。
import { dueList } from './queue.js'; import { recall } from './fsrs.js';
const lc = s => s.toLowerCase(); const head = z => z.split(/[；;，,（(]/)[0];
const clash = (a, b) => { const x = head(a), y = head(b); return x === y || x.includes(y) || y.includes(x) || [...x].filter(c => y.includes(c)).length >= Math.min(x.length, y.length); };
/** 四个中文意思里挑一个。混淆项同词性、水平相近、意思不沾边 */
export function guess(lex, o, R) { const pool = []; for (let g = 0; pool.length < 3 && g < 400; g++) { const x = R.pick(lex.words); if (x.p !== o.p || Math.abs(x.c - o.c) > 1 || x.w === o.w || clash(x.zh, o.zh) || pool.some(p => clash(p.zh, x.zh))) continue; pool.push(x); } return R.shuffle([o, ...pool]).map(x => ({ w: x.w, zh: x.zh, ok: x === o })); }
/** 四个英文词里挑一个：先放长得像的 */
export function lookalikes(lex, o, R) {
  const w = lc(o.w); const near = lex.words.filter(x => x.w !== o.w && !/[A-Z-]/.test(x.w) && x.c <= o.c + 1 && Math.abs(x.w.length - w.length) <= 2 && !clash(x.zh, o.zh) && (x.w.slice(0, 2) === w.slice(0, 2) || x.w.slice(-4) === w.slice(-4))); const kin = o.g.flatMap(([id]) => (id[0] === 'r' ? lex.family(id) : [])).filter(x => x.w !== o.w && x.p !== o.p && x.r < 8000);
  const out = []; for (const x of [...R.shuffle(kin).slice(0, 1), ...R.shuffle(near)]) { if (out.length < 3 && !out.some(y => y.w === x.w)) out.push(x); } while (out.length < 3) { const x = R.pick(lex.words); if (x.p === o.p && x.w !== o.w && !out.includes(x)) out.push(x); } return R.shuffle([o, ...out]).map(x => ({ w: x.w, zh: x.zh, ok: x === o }));
}
/** 擦字队列。至少一半用声音出题；A 级先认后拼，B1 起以拼为主 */
export function rubQueue(P, lex, day, R, max = 20) {
  const band = P.test?.band ?? 1; let list = dueList(P, day).filter(e => lex.get(e.w)); let early = false;
  if (!list.length) { early = true; list = Object.keys(P.cards).filter(w => P.cards[w].t < day && lex.get(w)).map(w => ({ w, r: recall(day - P.cards[w].t, P.cards[w].s), s: P.cards[w].s })).sort((a, b) => a.r - b.r).slice(0, 12); }
  const modes = e => (band < 2 ? (e.s < 14 ? ['hear', 'mean'] : ['spell', 'hear', 'gap']) : e.s < 5 ? ['hear', 'gap'] : ['spell', 'hear', 'gap']); return { early, list: list.slice(0, max).map((e, i) => ({ w: e.w, r: e.r, k: modes(e)[i % modes(e).length] })) };
}
/** 拼字题的字块：答案的块加几块干扰 */
export function spellTiles(lex, o, R) { const ids = o.g.map(s => s[0]); const extra = []; const pool = o.h ? lex.words.filter(x => x.h && Math.abs(x.i - o.i) < 60 && x.i !== o.i).flatMap(x => x.g.map(s => s[0])) : lex.family(ids.find(i => i[0] === 'r' || i[0] === 'w') || ids[0]).filter(x => x.w !== o.w).flatMap(x => x.g.map(s => s[0])).concat(['p:re', 's:ion', 's:er', 's:able', 'p:un', 's:ly', 'p:con', 's:al']); for (const id of R.shuffle([...new Set(pool)])) { if (extra.length >= Math.max(3, 6 - ids.length)) break; if (!ids.includes(id)) extra.push(id); } return R.shuffle([...ids, ...extra]).map((id, u) => ({ u: u + 1, id })); }

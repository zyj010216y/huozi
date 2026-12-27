// 段位、解锁、收藏。规则全部明写，每一条都能在“本馆启事”里关掉。
import { RANKS, LADDER, TOOLS, ALBUMS, RULE } from './game-data.js';
import { counts } from './memory.js'; import { dayNo } from './fsrs.js';
const lc = s => s.toLowerCase(); const PEAK = new Set(['trio', 'short', 'nocue']);
/** 词根这一屉齐了没有：有四个词（不足四个就全部）的记忆撑过 21 天 */
export function drawer(P, lex, id) { const fam = lex.family(id); const need = Math.min(4, fam.length); let have = 0, met = 0; for (const o of fam) { const c = P.cards[lc(o.w)]; if (c) { met++; if (c.s >= 21) have++; } } return { need, have: Math.min(have, need), met, all: fam.length, done: fam.length > 0 && have >= need }; }
export const affixIds = lex => Object.keys(lex.pieces).filter(id => id[0] !== 'r' && lex.family(id).length >= 5);
export function progress(P, lex) {
  const G = P.game, roots = Object.keys(lex.pieces).filter(id => id[0] === 'r'), aff = affixIds(lex); const s1 = roots.filter(id => drawer(P, lex, id).done).length; const s2 = aff.filter(id => (G.aff?.[id] || []).length >= 5).length;
  const s4 = Object.keys(G.bosses || {}).length, s5 = Math.min(12, G.cnt?.dark || 0), s6 = Object.values(P.talk || {}).filter(t => t.hear && t.role).length, s7 = Object.values(G.wrong || {}).filter(d => d.length >= 3).length, s8 = Object.keys(P.paper || {}).length;
  const set = { s1: [s1, roots.length], s2: [s2, aff.length], s3: [0, TOOLS.length], s4: [s4, 8], s5: [s5, 12], s6: [s6, 36], s7: [s7, 30], s8: [s8 % 30 || (s8 ? 30 : 0), 30, s8] }; set.s3[0] = TOOLS.filter(t => open(P, t, set)).length; return set;
}
const value = (P, key, set) => { const c = P.game.cnt || {}; if (key.startsWith('set:')) { const s = set[key.slice(4)]; return s && s[0] >= s[1] ? 1 : 0; } if (key === 'fams' || key === 'roots10') return set.s1[0]; if (key === 'strong') return set.strong ??= counts(P).strong; if (key === 'gram') return Object.keys(P.gram || {}).length; if (key === 'sufs') return Object.keys(P.game.sufs || {}).length; if (key === 'talk') return c.talk || 0; return c[key] || 0; };
export const open = (P, t, set) => !P.set.collect || !t.need || value(P, t.need[0], set) >= t.need[1];
export const need = (P, t, set) => (t.need ? [Math.min(t.need[1], value(P, t.need[0], set)), t.need[1], t.need[2]] : null);
export const unlocked = (P, lex) => { const set = progress(P, lex); return TOOLS.filter(t => t.r < 3 && open(P, t, set)).map(t => t.id); };
export const legends = (P, lex) => { const set = progress(P, lex); return TOOLS.filter(t => t.r === 3 && open(P, t, set)).map(t => t.id); };
/** 每排对一个词：词缀铜牌、错字陈列柜 */
export function onPrint(P, ev, day) {
  if (!ev.fit || ev.shown) return; const G = P.game; G.aff ||= {}; G.wrong ||= {}; G.sufs ||= {}; const w = lc(ev.w);
  for (const [id] of ev.g) if (id[0] === 'p' || id[0] === 's') { const a = (G.aff[id] ||= []); if (a.length < 5 && !a.includes(w)) a.push(w); if (id[0] === 's') G.sufs[id] = 1; }
  if (G.wrong[w] && !ev.sample && !G.wrong[w].includes(day)) G.wrong[w].push(day);
}
export function onMiss(P, w) { if (!w) return; (P.game.wrong ||= {})[lc(w)] ||= []; }
/** 一局打完入账。返回 {d 分数变化, fresh 新解锁的道具, up 可以考了} */
export function onRunEnd(P, lex, run, day, now) {
  const G = P.game, before = new Set(TOOLS.filter(t => open(P, t, progress(P, lex))).map(t => t.id)); G.cnt ||= {}; G.bosses ||= {};
  for (const k in run.cnt) G.cnt[k] = PEAK.has(k) ? Math.max(G.cnt[k] || 0, run.cnt[k]) : (G.cnt[k] || 0) + run.cnt[k]; const win = run.result === 'win'; let d = 0, down = 0, back = 0; G.runs++;
  if (!run.practice) {
    const pg = run.i >= 5 ? 2 : run.i >= 2 ? 1 : 0; if (win) { d = P.set.rankLoss ? LADDER.win : LADDER.winEasy; G.wins++; G.lose = 0; } else { d = P.set.rankLoss ? LADDER.loss[pg] : 0; if (G.rank <= LADDER.rookieHalf) d = Math.round(d / 2); G.lose++; const lost = G.lost?.[0] === day ? G.lost[1] : 0; d = Math.max(d, LADDER.dayCap - lost); G.lost = [day, lost + d]; if (G.lose >= LADDER.coolHard && guard(P, now)) G.cool = now + LADDER.coolMin * 60000; }
    G.top = Math.max(G.top || 1, G.rank); if (d < 0 && G.pts === 0 && G.rank > 1) { G.rank--; G.pts = LADDER.back; down = 1; d = 0; } else { d = Math.max(-G.pts, Math.min(LADDER.exam - G.pts, d)); G.pts += d; } if (G.pts >= LADDER.exam && G.rank < G.top) { G.rank++; G.pts = LADDER.start; back = 1; } G.last = [...(G.last || []), win ? 1 : 0].slice(-20);
  } else if (win) G.lose = 0;
  if (run.best.s > (G.best || 0)) { G.best = run.best.s; G.bestw = run.best.w; }
  const set = progress(P, lex); const fresh = TOOLS.filter(t => !before.has(t.id) && open(P, t, set)).map(t => t.id); return { d, down, back, fresh, up: G.pts >= LADDER.exam && G.rank < 8, win };
}
/** 行情：近二十局赢太多就把目标抬一点，输太多就降一点。明着告诉玩家 */
export function quota(P) { if (!P.set.quota) return 1; const L = P.game.last || []; let q = 1; if (P.game.runs < 2) return 0.7; if (P.game.runs < 5) q = 0.85; if (L.length >= 6) { const r = L.reduce((a, b) => a + b, 0) / L.length; q *= r > 0.7 ? 1 + Math.min(0.15, (r - 0.7) * 0.6) : r < 0.5 ? 1 - Math.min(0.15, (0.5 - r) * 0.4) : 1; } return Math.round(q * 100) / 100; }
/** 连输之后先歇歇 */
/** 关掉“连输保护”要到第二天才生效：人最想关它的时候，正是上头的时候 */
const guard = (P, now) => P.set.cooldown || P.game.guardOff === dayNo(now);
export const cooling = (P, now) => (guard(P, now) && P.game.cool > now ? Math.ceil((P.game.cool - now) / 60000) : 0);
export const suggestPractice = P => !!P.set.cooldown && P.game.lose >= LADDER.coolAt;
/** 能不能去考：分够、真本事也够 */
export function examGate(P) { const need = P.game.rank * 25, n = Object.values(P.cards).filter(c => c.s >= 7).length; return { pts: P.game.pts, okPts: P.game.pts >= LADDER.exam, words: n, need, ok: P.game.pts >= LADDER.exam && n >= need && P.game.rank < 8, last: P.game.exam?.day }; }
export { RANKS, ALBUMS, LADDER, RULE };

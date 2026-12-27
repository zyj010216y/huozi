// 照产品真正的排活、选词、入账跑九十天，看实际学到几个，和计划页说的对不对得上。node tools/sim/ninety.mjs [水平 0-4] [收版的急性子 0-1]
import { lex, play, PLAYERS, base } from './run.mjs';
import { newProfile } from '../../core/store.js'; import { makePlan, today, MINS } from '../../core/plan.js'; import { buildPool, newsLeft, dueList, pickNew } from '../../core/queue.js'; import { rubQueue } from '../../core/quiz.js'; import { intro, mark } from '../../core/memory.js'; import { recall } from '../../core/fsrs.js'; import { rng } from '../../core/rng.js';
/** 跑一个人。news 自己定的每天新词数，不给就照计划 */
export function ninety({ band = 1, mins = 20, wrap = 0.5, news, days = 90, seed = 5 } = {}) {
  const R = rng(seed), P = newProfile('x'); P.test = { band }; const goals = ['speak', 'read', 'listen'], scenes = ['daily', 'trade', 'travel']; P.goal = { goals, scenes, mins }; P.plan = makePlan({ band, goals, scenes, mins, day: 1, news }); const fresh = new Set(), rank = Math.min(8, band * 2 + 1); let sec = 0, back = 0, off = 0, worst = 0;
  for (let day = 1; day <= days; day++) {
    const D = (P.done[day] = {}); let s = 0, guard = 0; const hook = e => { if (e.review) { const w = e.review.w; if (e.review.g) mark(P, w, e.review.g, day); else { intro(P, w, day); fresh.add(w.toLowerCase()); } } };
    for (let j; guard++ < 30 && (j = today(P, day).find(x => !x.done)); ) {
      if (j.k === 'run') { play(P, rank, PLAYERS['中'], seed * 1000 + day * 10 + guard, base, 1, null, { day, wrap, real: 1, hook, pool: buildPool(lex, P, day, R, { news: Math.min(4, newsLeft(P, day)) }) }); s += j.m * 60; }
      else if (j.k === 'rub') { const Q = rubQueue(P, lex, day, R, 20); if (!Q.early) for (const q of Q.list) { const ok = R() < q.r; mark(P, q.w, ok ? 3 : 1, day); s += ok ? 8 : 23; } }
      else if (j.k === 'new') { for (const w of pickNew(lex, P, Math.min(8, newsLeft(P, day)), { rng: R, day })) { intro(P, w, day); fresh.add(w.toLowerCase()); s += 45; } }
      else s += j.m * 60;
      D[j.k] = (D[j.k] || 0) + 1;
    }
    sec += s; const left = dueList(P, day).length; back = left; worst = Math.max(worst, left); if (!newsLeft(P, day)) off++;
  }
  const keep = [...fresh].reduce((n, w) => n + (P.cards[w] ? recall(days + 1 - P.cards[w].t, P.cards[w].s) : 0), 0); const cut = [...fresh].filter(w => !lex.get(w).h).length; return { cut: Math.round((cut / fresh.size) * 100), late: P.plan.look.late, said: P.plan.look.met, saidKeep: P.plan.look.keep, met: fresh.size, keep: Math.round(keep), min: Math.round(sec / days / 60), back, worst, all: Object.keys(P.cards).length };
}
if (process.argv[1].endsWith('ninety.mjs')) { const band = +(process.argv[2] ?? 1), wrap = +(process.argv[3] ?? 0.5); console.log('档位   计划说学 / 真学到   计划说记得 / 真记得   每天几分钟   最后一天没擦完  最多积压'); for (const mins of MINS) { const o = ninety({ band, mins, wrap }); console.log(String(mins).padStart(3), '分  ', o.said, '/', o.met, '   ', o.saidKeep, '/', o.keep, '   ', o.min, '分   ', o.back, ' ', o.worst); } }

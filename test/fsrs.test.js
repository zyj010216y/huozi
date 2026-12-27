import test from 'node:test'; import assert from 'node:assert/strict'; import { fsrs, createEmptyCard, generatorParameters } from 'ts-fsrs'; import { review, interval, recall, W, DAY } from '../core/fsrs.js';
test('和 ts-fsrs 逐步对照：稳定度、难度一致', () => {
  const p = generatorParameters({ enable_fuzz: false, enable_short_term: false, request_retention: 0.9, w: W }); const F = fsrs(p); const seqs = [[3, 3, 3, 3], [1, 3, 3, 2, 4], [4, 4, 1, 3, 3], [2, 1, 1, 3, 4, 3], [3, 1, 3, 1, 3, 3, 3]];
  for (const seq of seqs) { let a = createEmptyCard(new Date(0)), b = null, day = 0; for (const g of seq) { a = F.next(a, new Date(day * DAY), g).card; b = review(b, g, day); assert.ok(Math.abs(a.stability - b.s) / a.stability < 0.002, `${seq} 稳定度 ${a.stability} ${b.s}`); assert.ok(Math.abs(a.difficulty - b.d) < 0.002, `${seq} 难度 ${a.difficulty} ${b.d}`); day += interval(b.s) + (g === 2 ? 3 : 0); } }
});
test('记得率随时间下降，稳定度处正好九成', () => { assert.ok(Math.abs(recall(10, 10) - 0.9) < 1e-6); assert.ok(recall(30, 10) < recall(10, 10)); });

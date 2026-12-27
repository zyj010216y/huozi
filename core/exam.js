// 升段考：读 12、听 8、说 4。每项七成、总分八成才过；只考记牢七天以上的词，外加三成没见过的词。
import { gap } from './gap.js'; import { lookalikes, guess } from './quiz.js'; import { slug } from './lexicon.js'; import { mark } from './memory.js'; import { STOP } from './queue.js'; import { LADDER } from './game-data.js';
const lc = s => s.toLowerCase(); const BAND = [0, 1, 1, 2, 2, 3, 3, 4];
export function makeExam({ P, lex, S, scenes, day, R, mic }) {
  const next = Math.min(8, P.game.rank + 1), band = BAND[next - 1]; const known = R.shuffle(Object.keys(P.cards).filter(w => P.cards[w].s >= 7 && lex.get(w))); const fresh = R.shuffle(lex.words.filter(o => !P.cards[lc(o.w)] && o.c <= band && o.c >= band - 1 && o.r < 5000 && !/[A-Z-]/.test(o.w) && o.w.length > 3 && !STOP.has(lc(o.w)))).map(o => o.w); const uk = P.set.accent === 'uk' ? 'uk' : 'us'; const q = [];
  const take = (n, f) => { let k = 0; const want = Array.from({ length: n }, (_, i) => (i < Math.round(n * 0.7) ? known : fresh)); for (const src of want) { for (let g = 0; g < 200; g++) { const w = (src.length ? src : fresh).pop(); if (!w) break; const o = lex.get(w), s = S[o.i], gp = gap(s[0], o.w); if (!gp || !gp.base) continue; q.push(f(o, gp, s, k++)); break; } } };
  take(12, (o, g, s) => ({ k: 'read', t: 'pick', w: o.w, g, zh: s[1], o: lookalikes(lex, o, R) }));
  take(8, (o, g, s, i) => (i % 2 ? { k: 'hear', t: 'type', w: o.w, g, a: `ex/${slug(o.w)}` } : { k: 'hear', t: 'pick', w: o.w, a: `${uk}/${slug(o.w)}`, g, o: guess(lex, o, R) }));
  if (mic) { const sc = R.shuffle(scenes.filter(s => s.lv <= band && s.lv >= band - 1)); for (const s of (sc.length >= 4 ? sc : R.shuffle(scenes.slice())).slice(0, 4)) { const i = R.int(s.q.length); q.push({ k: 'say', zh: s.q[i][0], en: s.q[i][1], a: `talk/${s.id}-q${i}` }); } } return { q, next };
}
const same = (a, b) => lc(String(a || '').trim()) === lc(b);
export function gradeExam(E, P, lex, day) {
  const N = { read: '读', hear: '听', say: '说' }; const part = [], wrong = []; let sum = 0, of = 0;
  for (const k in N) { const L = E.q.filter(q => q.k === k); if (!L.length) continue; let ok = 0; for (const q of L) { const r = k === 'say' ? (q.v > 0 ? 1 : 0) : q.t === 'type' ? same(q.v, q.g.w) || same(q.v, q.w) : !!q.o[q.v]?.ok; if (r) ok++; else if (q.w) wrong.push(q.w); if (q.w && P.cards[lc(q.w)]) mark(P, q.w, r ? 3 : 1, day); else if (q.w && !r) { (P.want ||= {})[lc(q.w)] = 1; } } part.push({ k, n: N[k], ok, of: L.length, pass: ok / L.length >= 0.7 }); sum += ok; of += L.length; }
  const all = sum / of, pass = all >= 0.8 && part.every(x => x.pass); const G = P.game; G.exam = { day, tries: (G.exam?.tries || 0) + 1 }; if (pass) { G.rank++; G.top = Math.max(G.top || 1, G.rank); G.pts = LADDER.start; G.exam.pass = day; } return { pass, all, part, wrong };
}

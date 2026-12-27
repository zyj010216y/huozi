// 入门定级：认词、听写空、补全短文、跟说四段，约七分半。只给“起步位置”，不冒充等级证书。
import { rng } from './rng.js';
const GRID = Array.from({ length: 61 }, (_, i) => i / 10); // 0–6；A1=1 A2=2 B1=3 B2=4 C1=5
const prior = () => { const p = GRID.map(x => Math.exp(-((x - 3) ** 2) / 8)); const s = p.reduce((a, b) => a + b); return p.map(x => x / s); };
const bump = (p, b, ok, g) => { const q = p.map((v, i) => { const r = g + (1 - g) / (1 + Math.exp(-1.2 * (GRID[i] - b))); return v * (ok ? r : 1 - r); }); const s = q.reduce((a, b) => a + b); return q.map(x => x / s); };
const mean = p => p.reduce((n, v, i) => n + v * GRID[i], 0);
export const BANDS = ['A1', 'A2', 'B1', 'B2', 'C1'];
export const CAN = [
  { q: '听到 “Where are you from?”，能答上来吗？', o: ['还不行', '能', '能，还能多聊几句'] },
  { q: '看一封英文工作邮件，要查多少词？', o: ['基本看不懂', '边查边看', '偶尔查一两个'] },
  { q: '用英文讲讲昨天做了什么，能讲多久？', o: ['讲不出来', '几句话', '两三分钟'] },
];
export function newTest({ place, lex, seed, can = [1, 1, 1] }) {
  const R = rng(seed); const s = can.reduce((a, b) => a + b); const start = s <= 1 ? 1 : s <= 3 ? 2 : s <= 4 ? 3 : 4;
  const T = { seed, start, stage: 'word', n: 0, p: { word: prior(), gap: prior(), cloze: prior(), say: prior() }, hit: 0, real: 0, fa: 0, fake: 0, words: [], raw: [], used: { gap: [], cloze: [], say: [] }, q: [], skipSay: false, t: 0 };
  const byC = c => R.shuffle(lex.words.filter(o => o.c === c && o.w.length > 3 && !/[A-Z-]/.test(o.w) && o.r < 9000)); T.bank = [0, 1, 2, 3, 4].map(c => byC(c).slice(0, 14).map(o => o.w)); T.fakes = R.shuffle(place.fake).slice(0, 15);
  T.words = R.shuffle([...[0, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 0].map(c => [T.bank[c].pop(), c]), ...T.fakes.splice(0, 6).map(w => [w, -1])]); return T;
}
/** 眼下这一题 */
export function item(T, place) {
  if (T.stage === 'word') { const [w, c] = T.words[T.n]; return { k: 'word', w, c, i: T.raw.length, of: 45 }; }
  if (T.stage === 'done') return null; const at = est(T);
  const near = (list, lv) => list.map((x, i) => [i, Math.abs(lv(x) + 1 - at)]).filter(([i]) => !T.used[T.stage].includes(i)).sort((a, b) => a[1] - b[1])[0]?.[0];
  if (T.cur === undefined) { const l = T.stage === 'gap' ? place.gap : T.stage === 'cloze' ? place.cloze : place.say; T.cur = near(l, x => (T.stage === 'cloze' ? x[0] : x[1])); }
  if (T.stage === 'gap') { const [id, lv, t] = place.gap[T.cur]; return { k: 'gap', id, lv, parts: t.split(/\{(.+?)\}/), i: T.used.gap.length, of: 6 }; }
  if (T.stage === 'cloze') { const [lv, t] = place.cloze[T.cur]; return { k: 'cloze', lv, parts: t.split(/\[(.+?)\]/), i: T.used.cloze.length, of: 2 }; }
  const [id, lv, t] = place.say[T.cur]; return { k: 'say', id, lv, t, i: T.used.say.length, of: 4 };
}
/** 目前估计的位置，用来挑下一题的难度 */
export function est(T) { const m = []; if (T.raw.length >= 10) m.push([mean(T.p.word), 0.2]); if (T.used.gap.length) m.push([mean(T.p.gap), 0.4]); if (T.used.cloze.length) m.push([mean(T.p.cloze), 0.35]); const w = m.reduce((n, x) => n + x[1], 0); return w ? m.reduce((n, x) => n + x[0] * x[1], 0) / w : T.start; }
const near1 = (a, b) => { if (a === b) return true; if (b.length < 6 || Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; } else { if (++d > 1) return false; if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; } } } return d + (a.length - i) + (b.length - j) <= 1; };
export const same = (a, b) => near1(String(a || '').trim().toLowerCase().replace(/[^a-z']/g, ''), b.toLowerCase());
/** 不方便出声：跟读不考了，按前三段算 */
export function quiet(T) { T.stage = 'done'; T.cur = undefined; }
/** 作答。word: true/false 认不认识；gap、cloze: 填的数组；say: 0/1/2 自评 */
export function answer(T, place, v) {
  const q = item(T, place); let marks = null; if (!q) return { marks };
  if (q.k === 'word') { T.raw.push([q.w, q.c, v ? 1 : 0]); if (q.c < 0) { T.fake++; if (v) T.fa++; } else { T.real++; if (v) T.hit++; } T.n++; if (T.n >= T.words.length) nextWords(T); return { marks }; }
  T.used[T.stage].push(T.cur); T.cur = undefined; const b = q.lv + 1;
  if (q.k === 'say') { T.p.say = bump(T.p.say, b, v > 0, v === 2 ? 0.1 : 0.4); if (T.used.say.length >= 4) T.stage = 'done'; return { marks }; }
  marks = q.parts.filter((_, i) => i % 2).map((w, i) => (q.k === 'cloze' ? String(v[i] || '').trim().toLowerCase() === w.toLowerCase() : same(v[i], w))); for (const ok of marks) T.p[q.k] = bump(T.p[q.k], b, ok, q.k === 'gap' ? 0.02 : 0.05);
  if (q.k === 'gap' && T.used.gap.length >= (T.zero ? 3 : 6)) T.stage = T.zero ? 'done' : 'cloze'; else if (q.k === 'cloze' && T.used.cloze.length >= 2) T.stage = T.skipSay ? 'done' : 'say'; return { marks };
}
function nextWords(T) {
  if (T.raw.length < 20) { const low = T.raw.filter(r => r[1] === 0 || r[1] === 1); if (low.filter(r => r[2]).length < low.length / 2) { score(T); T.zero = true; T.stage = 'gap'; return; } score(T); const c = Math.max(0, Math.min(4, Math.round(mean(T.p.word)) - 1)); const R = rng(T.seed + 7); const pick = d => { const k = Math.max(0, Math.min(4, c + d)); return [T.bank[k].pop() || T.bank[c].pop(), k]; }; T.words = R.shuffle([...[-1, -1, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1].map(pick).filter(x => x[0]), ...T.fakes.splice(0, 9).map(w => [w, -1])]); T.n = 0; return; }
  score(T); T.stage = 'gap';
}
function score(T) { const g = Math.min(0.9, (T.fa + 0.8) / (T.fake + 5)); T.g = g; let p = prior(); for (const [, c, v] of T.raw) if (c >= 0) p = bump(p, c + 1, v === 1, g); T.p.word = p; }
/** 结果。read 用认词和补全，listen 用听写，speak 只定第一课的难度 */
export function result(T, lex) {
  const bad = T.fake > 5 && T.fa / T.fake > 0.3; const W = { word: bad ? 0 : 0.2, gap: 0.35, cloze: T.zero ? 0 : 0.3, say: T.used.say.length ? 0.15 : 0 }; const sum = Object.values(W).reduce((a, b) => a + b); const th = Object.entries(W).reduce((n, [k, w]) => n + mean(T.p[k]) * w, 0) / sum; const theta = T.zero ? Math.min(th, 1.4) : th;
  const cut = x => Math.max(0, Math.min(4, Math.floor(x - 0.5))); const band = cut(theta); const hit = c => { const r = T.raw.filter(x => x[1] === c); return r.length ? Math.max(0, (r.filter(x => x[2]).length / r.length - (T.g || 0)) / (1 - (T.g || 0))) : null; };
  let known = 0, last = 1; for (let c = 0; c < 5; c++) { let h = hit(c); if (h === null) h = Math.max(0, last - 0.3); last = Math.min(last, h); known += last * lex.words.filter(o => o.c === c).length; }
  const part = k => +mean(T.p[k]).toFixed(1); const read = T.zero ? part('word') : (part('word') * (bad ? 0 : 1) + part('cloze') * 1.5) / (bad ? 1.5 : 2.5);
  return { theta: +theta.toFixed(2), band, half: theta - (band + 0.5) >= 0.5 ? 1 : 0, read: cut(read), listen: cut(part('gap')), speak: T.used.say.length ? Math.max(0, band - 1, Math.min(4, band + 1, cut(part('say')))) : null, vocab: Math.round(known / 50) * 50, bad, zero: !!T.zero, words: T.raw.filter(r => r[1] >= 0).map(r => [r[0], r[2]]) };
}

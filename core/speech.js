// 比对“你说的”和“原句”：逐词对齐，标出漏的和错的。识别不准时只当参考，不扣分。
const NUM = { 0: 'zero', 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten', 11: 'eleven', 12: 'twelve', 15: 'fifteen', 20: 'twenty', 30: 'thirty', 40: 'forty', 50: 'fifty', 100: 'hundred' };
const EXP = [[/\bcan't\b/g, 'can not'], [/\bcannot\b/g, 'can not'], [/\bwon't\b/g, 'will not'], [/n't\b/g, ' not'], [/'re\b/g, ' are'], [/'ll\b/g, ' will'], [/'ve\b/g, ' have'], [/\bi'm\b/g, 'i am'], [/\blet's\b/g, 'let us'], [/'d\b/g, ' would'], [/\bgonna\b/g, 'going to'], [/\bwanna\b/g, 'want to']];
export const tokens = s => { let t = String(s || '').toLowerCase().replace(/[’‘]/g, "'").replace(/\bok\b/g, 'okay'); for (const [a, b] of EXP) t = t.replace(a, b); return t.replace(/(\w)'(s|d)\b/g, '$1 $2').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean).map(w => NUM[w] || w); };
const stem = w => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w); const like = (a, b) => a === b || (a.length > 3 && stem(a) === stem(b));
/** 返回 {pct 对上的比例, words:[[原词, 对上没有]], extra 多说的词} */
export function compare(want, got) {
  const show = want.split(/\s+/).filter(Boolean); const W = []; show.forEach((s, i) => { for (const t of tokens(s)) W.push([t, i]); }); const G = tokens(got); const n = W.length, m = G.length; const d = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) d[i][j] = like(W[i][0], G[j]) ? d[i + 1][j + 1] + 1 : Math.max(d[i + 1][j], d[i][j + 1]); const hit = Array(n).fill(false); let i = 0, j = 0; const extra = []; while (i < n && j < m) { if (like(W[i][0], G[j]) && d[i][j] === d[i + 1][j + 1] + 1) { hit[i] = true; i++; j++; } else if (d[i + 1][j] >= d[i][j + 1]) i++; else extra.push(G[j++]); }
  const ok = show.map((_, k) => W.every(([, x], q) => x !== k || hit[q])); return { pct: n ? hit.filter(Boolean).length / n : 0, words: show.map((s, k) => [s, ok[k]]), extra: extra.concat(G.slice(j)) };
}
/** 说的话里用上了哪些指定的词或套话 */
export const used = (got, list) => { const t = ' ' + tokens(got).join(' ') + ' '; return list.map(p => { const k = tokens(p.replace(/\.\.\./g, ' ')); let i = -1; for (const w of k) { const x = t.indexOf(' ' + w, Math.max(0, i)); if (x < 0) return false; i = x + 1; } return true; }); };

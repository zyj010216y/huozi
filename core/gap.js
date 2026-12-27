// 在例句里挖空：找出目标词（含常见变形），返回 [前文, 挖掉的词形, 露出的词尾, 后文]
const V = 'aeiou';
export function forms(w) {
  const l = w.toLowerCase(), out = [[l, '']]; const add = (stem, end) => out.push([stem, end]);
  add(l, 's'); add(l, 'es'); add(l, 'ed'); add(l, 'd'); add(l, 'ing'); add(l, "'s"); add(l, 'er'); add(l, 'r'); add(l, 'est'); add(l, 'st'); add(l, 'ly');
  if (l.endsWith('e')) { add(l.slice(0, -1), 'ing'); } if (l.endsWith('y') && !V.includes(l[l.length - 2])) { add(l.slice(0, -1), 'ies'); add(l.slice(0, -1), 'ied'); add(l.slice(0, -1), 'ier'); add(l.slice(0, -1), 'iest'); }
  if (/[aeiou][bdgklmnprt]$/.test(l)) { const c = l[l.length - 1]; add(l, c + 'ed'); add(l, c + 'ing'); add(l, c + 'er'); add(l, c + 'est'); } return out;
}
export function gap(sentence, word) {
  const s = sentence; const low = s.toLowerCase(); let best = null;
  for (const [stem, end] of forms(word)) { const f = stem + end; let i = -1; while ((i = low.indexOf(f, i + 1)) >= 0) { const a = low[i - 1], b = low[i + f.length]; if (/[a-z'-]/.test(a || ' ') || /[a-z-]/.test(b || ' ')) continue; if (b === "'" && /[a-z]/.test(low[i + f.length + 1] || ' ') && !end) { /* 所有格也算 */ } const full = stem === word.toLowerCase(); const c = { i, f, stem, end, full }; if (!best || (c.full && !best.full) || (c.full === best.full && end.length < best.end.length)) best = c; break; } }
  if (!best) return null; const cut = best.full ? best.stem.length : best.f.length; return { a: s.slice(0, best.i), w: s.slice(best.i, best.i + cut), e: best.full ? s.slice(best.i + cut, best.i + best.f.length) : '', b: s.slice(best.i + best.f.length), base: best.full };
}

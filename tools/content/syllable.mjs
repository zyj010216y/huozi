// 把拆不出词根的词按拼写音节切成 2~4 块散字。规则切，不求和字典完全一致，只求读得顺、块不碎。
const V = 'aeiouy'; const isV = (w, i) => V.includes(w[i]) && !(w[i] === 'y' && i === 0) && !(w[i] === 'u' && w[i - 1] === 'q');
const BLEND = new Set(['bl', 'br', 'ch', 'ck', 'cl', 'cr', 'dr', 'fl', 'fr', 'gh', 'gl', 'gr', 'kn', 'ph', 'pl', 'pr', 'qu', 'sc', 'sh', 'sk', 'sl', 'sm', 'sn', 'sp', 'st', 'sw', 'th', 'tr', 'tw', 'wh', 'wr', 'scr', 'shr', 'spl', 'spr', 'str', 'thr', 'sch']);
const TAIL = ['ough', 'ight', 'tion', 'sion', 'ture', 'cian', 'ble', 'ple', 'tle', 'dle', 'gle', 'fle', 'kle', 'zle', 'cle'];
let COMMON = new Set(); export const useCommon = s => { COMMON = s; };
const TAILS2 = ['ment', 'less', 'ness', 'ful', 'ly', 'ty', 'some'];
function compound(w) { let best = null; for (let i = 3; i <= w.length - 3; i++) { const a = w.slice(0, i), b = w.slice(i); if (COMMON.has(a) && COMMON.has(b)) { const m = Math.min(a.length, b.length); if (!best || m > best[0]) best = [m, a, b]; } } return best && [best[1], best[2]]; }
export function syllables(word) {
  const w0 = word.toLowerCase(); if (!w0.includes('-') && w0.length >= 6) { const c = compound(w0); if (c) return c.flatMap(p => p.length >= 8 ? base(p) : [p]).slice(0, 4).length === c.flatMap(p => p.length >= 8 ? base(p) : [p]).length ? c.flatMap(p => p.length >= 8 ? base(p) : [p]) : c;
    for (const t of TAILS2) if (w0.endsWith('e' + t) && w0.length > t.length + 3) { const h = base(w0.slice(0, -t.length)); return h.length < 4 ? [...h, t] : base(w0); } }
  return base(w0);
}
function base(word) {
  const w = word.toLowerCase(); if (w.includes('-')) return w.split('-').map((p, i, a) => p + (i < a.length - 1 ? '-' : '')); if (w.length <= 3) return [w];
  let tail = ''; let body = w; for (const t of TAIL) if (w.endsWith(t) && w.length > t.length + 1) { tail = t; body = w.slice(0, -t.length); break; }
  const parts = split(body, !tail); if (tail) { if (tail === 'ight' || tail === 'ough') { if (parts.length) parts[parts.length - 1] += tail; else parts.push(tail); if (parts.length === 1) return onset(w); } else parts.push(tail); }
  let out = parts.filter(Boolean); if (out.length === 1) return onset(w);
  // 太碎就并：单个字母并到邻居
  for (let i = 0; i < out.length;) { if (out[i].length === 1 && out.length > 2) { if (i + 1 < out.length) { out.splice(i, 2, out[i] + out[i + 1]); } else { out.splice(i - 1, 2, out[i - 1] + out[i]); } } else i++; }
  while (out.length > 4) { let k = 0; for (let i = 1; i < out.length - 1; i++) if (out[i].length + out[i + 1].length < out[k].length + out[k + 1].length) k = i; out.splice(k, 2, out[k] + out[k + 1]); }
  return out;
}
function split(w, final) {
  // 找元音团；词尾不发音的 e 不算
  const nuc = []; let i = 0; while (i < w.length) { if (isV(w, i)) { let j = i; while (j + 1 < w.length && isV(w, j + 1)) j++; nuc.push([i, j]); i = j + 1; } else i++; }
  if (final && nuc.length > 1) { const [a, b] = nuc.at(-1); if (a === b && a === w.length - 1 && w[a] === 'e' && !isV(w, a - 1)) nuc.pop(); else if (a === b && w[a] === 'e' && a === w.length - 2 && 'sd'.includes(w[a + 1]) && !'tdsxz'.includes(w[a - 1])) nuc.pop(); }
  // ia io ua eo iu 这类两个音节的元音团拆开
  const cuts = []; const HI = new Set(['ia', 'io', 'iu', 'eo', 'ua', 'uo', 'iou', 'yi', 'oe', 'ui']);
  for (let n = 0; n < nuc.length - 1; n++) { const e = nuc[n][1] + 1, s = nuc[n + 1][0]; const cons = w.slice(e, s); let c; if (cons.length === 0) c = s; else if (cons.length === 1) c = cons === 'x' ? s : e; else if (cons.length === 2) c = BLEND.has(cons) && cons !== 'ck' && cons !== 'st' && cons !== 'sp' && cons !== 'sk' ? e : cons === 'ck' ? s : e + 1; else c = BLEND.has(cons.slice(-3)) ? s - 3 : BLEND.has(cons.slice(-2)) ? s - 2 : s - 1; cuts.push(c); }
  const out = []; let p = 0; for (const c of cuts) { out.push(w.slice(p, c)); p = c; } out.push(w.slice(p)); return out;
}
function onset(w) { let i = 0; while (i < w.length && !isV(w, i)) i++; if (i === 0 && w.length <= 5) return [w]; if (i === 0) { let j = 0; while (j < w.length && isV(w, j)) j++; return j < w.length ? [w.slice(0, j), w.slice(j)] : [w]; } return i >= w.length ? [w] : [w.slice(0, i), w.slice(i)]; }

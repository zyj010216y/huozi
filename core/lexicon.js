// 词库：把总表变成好查的样子，并负责“这几块字能不能拼成一个词”。网页和小程序共用，不碰界面。
export const POS_ZH = { 'n.': '名', 'v.': '动', 'adj.': '形', 'adv.': '副', 'prep.': '介', 'conj.': '连', 'pron.': '代', 'det.': '限', 'num.': '数', 'int.': '叹', 'modal': '情态' };
export const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const pos1 = p => (/^n/.test(p) ? 'n' : /^v|^modal|^aux/.test(p) ? 'v' : /^adj/.test(p) ? 'a' : /^adv/.test(p) ? 'd' : 'o');
export function makeLexicon(index, lex = [], syn = {}) {
  const pieces = index.pieces, faces = {}; for (const id in pieces) faces[id] = new Set(pieces[id].fs);
  const byW = new Map(), seq = new Map(), words = index.w.map(([w, pos, zh, c, r, t, enc, us], i) => {
    const o = { i, w, pos, p: pos1(pos), zh, c, r: r || 20000, t, us, g: null, h: null };
    if (enc[0] === '-') { o.h = enc.slice(1).split('|'); o.g = o.h.map(s => ['h:' + s.toLowerCase(), s]); }
    else o.g = enc.split(' ').map(x => { const k = x.indexOf('/'); const id = k < 0 ? x : x.slice(0, k); const s = k < 0 ? (pieces[id] ? pieces[id].f : id.slice(2)) : x.slice(k + 1); (faces[id] ||= new Set()).add(s); return [id, s]; });
    byW.set(w.toLowerCase(), o); const key = o.g.map(s => s[0]).join('+'); const a = seq.get(key); a ? a.push(o) : seq.set(key, [o]); return o;
  });
  for (const i of index.np || []) words[i].np = 1;
  const extra = new Map(lex); const fl = {}; for (const id in faces) fl[id] = [...faces[id]];
  const tile = id => {
    const p = pieces[id]; if (p) return { id, k: p.k, f: p.f, fs: p.fs, zh: p.zh, pos: p.pos || '' };
    const s = id.slice(2); if (id[0] === 'w') { const o = byW.get(s); return { id, k: 'word', f: o ? o.w : s, fs: fl[id] || [s], zh: o ? o.zh : '', pos: o ? o.p : '' }; }
    return { id, k: 'chunk', f: s, fs: [s], zh: '', pos: '' };
  };
  /** 几块字按顺序排，能拼成什么词。prefer：优先认的词（当前稿签上的） */
  function compose(ids, prefer = []) {
    if (!ids.length) return null; const pre = new Set(prefer.map(w => w.toLowerCase()));
    const ex = seq.get(ids.join('+')); if (ex) { const o = ex.find(x => pre.has(x.w.toLowerCase())) || ex.slice().sort((a, b) => a.r - b.r)[0]; return { w: o.w, o, via: 'exact', g: o.g }; }
    let best = null; const opts = ids.map(id => fl[id] || [id.slice(2)]); let n = 0;
    const walk = (k, s, g) => { if (n++ > 6000) return; if (k === ids.length) { const o = byW.get(s); if (o) { const sc = (pre.has(s) ? 1e6 : 0) + 1e5 - o.r; if (!best || sc > best.sc) best = { w: o.w, o, via: 'face', g, sc }; } else if (extra.has(s) && !best) best = { w: s, o: null, zh: extra.get(s), via: 'lex', g, sc: 0 }; return; } for (const f of opts[k]) walk(k + 1, s + f.toLowerCase(), [...g, [ids[k], f]]); };
    walk(0, '', []); return best;
  }
  /** 拼错时：手里这几块最接近哪些真词 */
  function nearest(ids, max = 3) {
    const has = new Set(ids), out = []; const core = ids.filter(id => id[0] === 'r' || id[0] === 'w'); if (!core.length && !ids.some(id => id[0] === 'h')) return out;
    for (const o of words) { if (!o.g || o.h && !ids.some(id => id[0] === 'h')) continue; let hit = 0; for (const s of o.g) if (has.has(s[0])) hit++; if (!hit || (core.length && !o.g.some(s => core.includes(s[0])))) continue; const miss = o.g.length - hit + (ids.length - hit); out.push([miss, o.r, o]); }
    return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, max).map(x => x[2]);
  }
  const fam = new Map(); for (const o of words) for (const [id] of o.g) if (id[0] !== 'h') { const a = fam.get(id); a ? a.push(o) : fam.set(id, [o]); }
  return { words, byW, pieces, tile, compose, nearest, extra, family: id => (fam.get(id) || []).slice().sort((a, b) => a.r - b.r), topics: index.topics, chunk: index.chunk, get: w => byW.get(String(w).toLowerCase()) || null,
    /** 两个词在同一条标题里是不是都说得通（近义、同词性） */
    kin: (a, b) => { const x = byW.get(a.toLowerCase()), y = byW.get(b.toLowerCase()); return !!x && !!y && ((syn[x.i] || []).includes(y.i) || (syn[y.i] || []).includes(x.i)); } };
}
export const slug = w => w.toLowerCase().replace(/[^a-z0-9]+/g, '-');

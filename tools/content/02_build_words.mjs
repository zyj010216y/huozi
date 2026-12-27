// 把词条、拆字、中文铅字表合成一份干净的词库。输出 content/build/{pieces,words}.json 和一份体检报告。
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { ROOTS, PREFIXES, SUFFIXES, SPLIT, PREFIX_IS_ROOT, BAD_FREE } from '../../content/src/pieces.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); const RAW = ROOT + '/content/raw/';
const J = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const E = new Map(); const dir = RAW + 'word-atlas/public/atlas/entries/';
for (const f of fs.readdirSync(dir)) { const d = J(dir + f); for (const x of (Array.isArray(d) ? d : d.entries || Object.values(d))) E.set(x.w.toLowerCase(), x); }
// 词频
const ec = J(RAW + 'ecdict-top.json'); const isLemma = r => !(r[7] || '').split('/').some(p => p.startsWith('0:') && p.slice(2) !== r[0]);
const rank = new Map(ec.filter(r => r[1] > 0 && isLemma(r)).sort((a, b) => a[1] - b[1]).map((r, i) => [r[0], i + 1])); const ecz = new Map(ec.map(r => [r[0], r[8] || '']));
// 补充词
const POS = { noun: 'n.', verb: 'v.', adjective: 'adj.', adverb: 'adv.' }; const spr = {}; const sprW = new Map();
for (const f of fs.readdirSync(RAW + 'specroots/public/data/roots')) { const d = J(RAW + 'specroots/public/data/roots/' + f); spr[d.id] = d; for (const w of d.words) { const k = w.id.toLowerCase(); if (!sprW.has(k)) sprW.set(k, []); sprW.get(k).push([d.id, w]); } }
let extra = 0;
for (const line of fs.readFileSync(ROOT + '/content/src/extra-words.txt', 'utf8').trim().split('\n')) {
  const [w, ipa, cefr, zh, exzh] = line.split('|'); if (E.has(w)) continue; const s = sprW.get(w)[0][1];
  const best = s.sentences.map(x => x.en.replace(/[\[\]]/g, '')).sort((a, b) => a.length - b.length)[0];
  E.set(w, { w, us: `/${ipa}/`, uk: '', cefr, topic: '', senses: [{ pos: POS[s.pos] || s.pos, zh, en: s.gloss.en }], ex: [{ en: best, zh: exzh }], col: [], fam: [], syn: [], ant: [], tip: '', extra: 1 }); extra++;
}
// 本站补写的常用词：词光没收的基础词、外贸词。最后一列是拆法
const own = new Map(); for (const f of fs.readdirSync(ROOT + '/content/src').filter(f => /^basic-words-\d+\.txt$/.test(f)).sort()) for (const line of fs.readFileSync(ROOT + '/content/src/' + f, 'utf8').trim().split('\n')) {
  const [w, pos, ipa, cefr, topic, zh, gloss, ex, exzh, g] = line.split('|'); if (E.has(w)) { console.log('已经有了', w); continue; }
  E.set(w, { w, us: `/${ipa}/`, uk: '', cefr, topic, senses: [{ pos, zh, en: gloss }], ex: [{ en: ex, zh: exzh }], col: [], fam: [], syn: [], ant: [], tip: '', extra: 2 }); own.set(w, g || '');
}
// 写法 → 铅字编号
const preMap = {}, sufMap = {}; for (const [id, , , ks] of PREFIXES) for (const k of ks) preMap[k] = 'p:' + id; for (const [id, , , , ks] of SUFFIXES) for (const k of ks) sufMap[k] = 's:' + id;
const rootOf = {}; for (const [id, d] of Object.entries(spr)) for (const f of d.forms) (rootOf[f] ||= []).push(id); Object.assign(rootOf, { olog: ['log'], meter: ['metr'], script: ['scrib'], fact: ['fac'], vers: ['vert'], main: ['manu'], psycho: ['psych'], thermo: ['therm'], loco: ['loc'], parti: ['part'] });
const strip = p => p.replace(/^-|-$/g, '').replace(/-not$/, '').replace(/-gr$/, '').replace(/-can$/, '').replace(/-before$/, '');
function fromParts(rid, parts) { // 返回 [[tile, surface]...] 或 null
  let q = []; for (const p of parts) q.push(...(SPLIT[p] || [p])); const out = [];
  for (const p of q) {
    if (p.endsWith('-')) { if (PREFIX_IS_ROOT[p]) out.push(['r:' + PREFIX_IS_ROOT[p], strip(p)]); else if (preMap[p]) out.push([preMap[p], strip(p)]); else return null; }
    else if (p.startsWith('-')) { if (sufMap[p]) out.push([sufMap[p], strip(p)]); else return null; }
    else { const c = rootOf[p] || []; out.push(['r:' + (c.includes(rid) ? rid : c.length === 1 ? c[0] : rid), p]); }
  } return out;
}
const segs = new Map(), odd = [];
for (const [w, arr] of sprW) { if (!E.has(w)) continue; let best = null; for (const [rid, x] of arr) { const s = fromParts(rid, x.parts); if (s && s.map(t => t[1]).join('') === w && (!best || s.length > best.length)) best = s; } if (best) segs.set(w, best); else odd.push([w, arr[0][1].parts.join('')]); }
// 常用词 + 词缀
const free = J(ROOT + '/content/drafts/free-stems.json'); const bad = new Set(BAD_FREE); const IN_IN = new Set(['income', 'input', 'inside', 'insight', 'install', 'insure', 'invest', 'immigrate']); const FIXBASE = { fatal: 'fate' };
const raw2 = new Map();
for (const [w, x] of Object.entries(free)) {
  if (bad.has(w) || segs.has(w)) continue; let { base, seg, kind, affix } = x; seg = [...seg]; base = FIXBASE[w] || base;
  if (kind === 'suf' && w.endsWith('ly') && affix === '-y') { affix = '-ly'; seg = [w.slice(0, -2), 'ly']; }
  if (w === 'basically') { base = 'basic'; affix = '-ly'; seg = ['basic', 'ally']; } if (w === 'effectiveness') { base = 'effective'; affix = '-ness'; seg = ['effective', 'ness']; }
  let t; if (kind === 'pre') { if (affix === 'en-' || affix === 'em-') t = 'p:enable'; else if ((affix === 'in-' || affix === 'im-') && !IN_IN.has(w)) t = 'p:not'; else t = preMap[affix]; } else t = sufMap[(SPLIT[affix] ? null : affix)];
  if (!t && kind === 'suf' && SPLIT[affix]) { const sp = SPLIT[affix]; raw2.set(w, { base, b: seg[0], tail: sp.map(s => [sufMap[s], strip(s)]), kind }); continue; }
  if (!t) { odd.push([w, seg.join('+')]); continue; }
  raw2.set(w, kind === 'pre' ? { base, b: seg[1], head: [[t, seg[0]]], kind } : { base, b: seg[0], tail: [[t, seg[1]]], kind });
}
const memo = new Map();
function expand(w, depth = 0) { if (segs.has(w)) return segs.get(w); if (memo.has(w)) return memo.get(w); const r = raw2.get(w); if (!r || depth > 3) return null; memo.set(w, null);
  const inner = expand(r.base, depth + 1); let mid;
  if (inner && inner.map(s => s[1]).join('') === r.base) { mid = inner.map(s => [...s]); if (r.b !== r.base) { const pre = mid.slice(0, -1).map(s => s[1]).join(''); if (r.b.startsWith(pre) && r.b.length > pre.length) mid[mid.length - 1][1] = r.b.slice(pre.length); else mid = null; } }
  if (!mid) mid = [['w:' + r.base, r.b]]; const out = [...(r.head || []), ...mid, ...(r.tail || [])]; const ok = out.map(s => s[1]).join('') === w && out.every(s => s[0]); memo.set(w, ok ? out : null); return ok ? out : null; }
for (const w of raw2.keys()) { const s = expand(w); if (s) segs.set(w, s); }
const faceOf = {}; for (const [id, f] of PREFIXES) faceOf['p:' + id] = f; for (const [id, f] of SUFFIXES) faceOf['s:' + id] = f;
for (const [w, g] of own) { if (!g) { if (!segs.has(w)) segs.delete(w); continue; } const s = g.split(' ').map(x => { const [i, f] = x.split('/'); return [i, f || faceOf[i] || i.slice(2)]; }); if (s.map(x => x[1]).join('') !== w) throw new Error('拆法拼不回 ' + w); segs.set(w, s); }
// 只有一块的不算能拼
for (const [w, s] of segs) if (s.length < 2) segs.delete(w);
// 中文核对：词光释义和 ECDICT 至少共用一个汉字
const norm = s => new Set((s || '').replace(/[^\u4e00-\u9fa5]/g, '').split('')); const doubt = [];
for (const [w, x] of E) { if (x.extra) continue; const z = norm(ecz.get(w)); if (!z.size) continue; const mine = norm(x.senses.map(s => s.zh).join('')); if (![...mine].some(c => z.has(c) && !'的地得了人不使为有与和在'.includes(c))) doubt.push([w, x.senses[0].zh, ecz.get(w).slice(0, 40)]); }
const CE = { A1: 0, A2: 1, B1: 2, B2: 3, C1: 4, C2: 5 }; const words = [];
for (const [w, x] of E) { if (!/^[a-z]+$/i.test(w) && !/^[a-z]+(-[a-z]+)*$/i.test(w)) continue; words.push({ w: x.w, us: x.us, uk: x.uk, c: CE[x.cefr] ?? 3, r: rank.get(w) || 0, t: x.topic || '', s: x.senses, ex: x.ex, col: x.col, fam: x.fam, syn: x.syn, ant: x.ant, tip: x.tip, note: x.note || '', g: segs.get(w) || null, x: x.extra || 0 }); }
words.sort((a, b) => a.w.toLowerCase() < b.w.toLowerCase() ? -1 : 1);
// 铅字：主面取出现最多的写法
const cnt = {}, faces = {}; for (const { g } of words) if (g) for (const [t, s] of g) { cnt[t] = (cnt[t] || 0) + 1; (faces[t] ||= {})[s] = (faces[t][s] || 0) + 1; }
const byN = o => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).map(e => e[0]); const pieces = {};
for (const [id, [zh, from, hint]] of Object.entries(ROOTS)) { const t = 'r:' + id; if (!cnt[t]) continue; pieces[t] = { k: 'root', f: byN(faces[t])[0], fs: byN(faces[t]), zh, from, hint, n: cnt[t] }; }
for (const [id, f, zh] of PREFIXES) { const t = 'p:' + id; if (cnt[t]) pieces[t] = { k: 'pre', f, fs: byN(faces[t]), zh, n: cnt[t] }; }
for (const [id, f, pos, zh] of SUFFIXES) { const t = 's:' + id; if (cnt[t]) pieces[t] = { k: 'suf', f, fs: byN(faces[t]), pos, zh, n: cnt[t] }; }
fs.mkdirSync(ROOT + '/content/build', { recursive: true }); fs.writeFileSync(ROOT + '/content/build/pieces.json', JSON.stringify(pieces)); fs.writeFileSync(ROOT + '/content/build/words.json', JSON.stringify(words));
const G = words.filter(w => w.g); const wt = new Set(G.flatMap(w => w.g.map(s => s[0]).filter(t => t.startsWith('w:'))));
console.log('词', words.length, '补充', extra, '本站补写', own.size, '能拼', G.length, '词根拼', G.filter(w => w.g.some(s => s[0].startsWith('r:'))).length, '整词加词缀', G.filter(w => w.g.some(s => s[0].startsWith('w:'))).length, '整词铅字', wt.size, '词根', Object.values(pieces).filter(p => p.k === 'root').length, '前缀', Object.values(pieces).filter(p => p.k === 'pre').length, '后缀', Object.values(pieces).filter(p => p.k === 'suf').length);
console.log('拆不进铅字表的', odd.length, odd.slice(0, 400).map(x => x[0]).join(' ')); console.log('中文对不上，要看', doubt.length); fs.writeFileSync(ROOT + '/content/build/doubt.json', JSON.stringify(doubt, null, 0));
console.log(doubt.slice(0, 150).map(d => `${d[0]}:${d[1]}≠${d[2].replace(/\n/g, ' ')}`).join(' ¦ '));
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); console.log([...G].sort(() => rnd() - .5).slice(0, 110).map(w => w.g.map(s => s[1] + (s[0].startsWith('w:') && s[0].slice(2) !== s[1] ? `(${s[0].slice(2)})` : '')).join('+')).join(' '));

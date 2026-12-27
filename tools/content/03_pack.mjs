// 打包成网页和小程序都用的数据：总表 index.json、词条分包 e/<n>.json、合法词补充表 lex.json。
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { syllables, useCommon } from './syllable.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); const J = p => JSON.parse(fs.readFileSync(ROOT + '/' + p, 'utf8'));
const words = J('content/build/words.json'), pieces = J('content/build/pieces.json'); const ec = J('content/raw/ecdict-top.json');
const isLemma = r => !(r[7] || '').split('/').some(p => p.startsWith('0:') && p.slice(2) !== r[0]); const sorted = ec.filter(r => r[1] > 0 && isLemma(r)).sort((a, b) => a[1] - b[1]);
useCommon(new Set(sorted.slice(0, 5000).map(r => r[0]).filter(w => w.length >= 3)));
const TOP = ['daily', 'work', 'economy', 'travel', 'education', 'technology', 'science', 'environment', 'health', 'society', 'government', 'media', 'arts', 'city', 'nature', 'emotion', 'thinking', 'sport', 'history'];
const short = zh => { const a = zh.split(/[；;]/).map(s => s.trim()).filter(Boolean); let s = a[0]; if (a[1] && (s + a[1]).length <= 11) s += '；' + a[1]; return s; };
const recase = (w, parts) => { let i = 0; return parts.map(p => { const s = w.slice(i, i + p.length); i += p.length; return s; }); };
const enc = (w, g) => g ? g.map(([t, s]) => { const f = pieces[t]?.f ?? t.slice(2); return s === f ? t : `${t}/${s}`; }).join(' ') : '-' + recase(w, syllables(w)).join('|');
const slug = w => w.toLowerCase().replace(/[^a-z0-9]+/g, '-'); const CH = 120; const rows = [], det = [];
words.forEach((x, i) => { rows.push([x.w, x.s[0].pos, short(x.s[0].zh), x.c, x.r, TOP.indexOf(x.t), enc(x.w, x.g), (x.us || '').replace(/\//g, '')]);
  const n = Math.floor(i / CH); (det[n] ||= []).push([x.s.map(s => [s.pos, s.zh, s.en]), x.ex.map(e => [e.en, e.zh]), x.col || [], x.fam || [], x.syn || [], x.ant || [], x.tip || '', x.note || '', (x.uk || '').replace(/\//g, '')]); });
// 合法词补充表：能用现有铅字拼出来、字典里有、但没单独收词条的
const have = new Set(words.map(w => w.w.toLowerCase())); const sf = { p: new Set(), m: new Set(), s: new Set() };
for (const w of words) if (w.g) for (const [t, s] of w.g) (t[0] === 'p' ? sf.p : t[0] === 's' ? sf.s : sf.m).add(s); for (const r of sorted.slice(0, 3000)) if (r[0].length >= 4) sf.m.add(r[0]);
const pmax = 7; function fit(w) { const pre = [0]; for (const k of [1, 2]) for (const i of [...pre]) for (let j = 1; j <= pmax && i + j < w.length; j++) if (sf.p.has(w.slice(i, i + j))) pre.push(i + j);
  const tail = (i, d) => i === w.length ? true : d === 0 ? false : (() => { for (let j = w.length - i; j >= 1; j--) if (sf.s.has(w.slice(i, i + j)) && tail(i + j, d - 1)) return true; return false; })();
  for (const i of new Set(pre)) for (let j = 2; i + j <= w.length; j++) if (sf.m.has(w.slice(i, i + j)) && (i > 0 || i + j < w.length) && tail(i + j, 3)) return true; return false; }
const cut = z => (z || '').split(/[\n/]/)[0].replace(/^\s*(\[[^\]]*\]|[a-z]+\.)\s*/i, '').split(/[,，;；]/)[0].trim().slice(0, 8);
const lex = sorted.filter(r => !have.has(r[0]) && /^[a-z]{4,}$/.test(r[0]) && fit(r[0])).map(r => [r[0], cut(r[8])]).filter(r => /[\u4e00-\u9fa5]/.test(r[1]));
const out = ROOT + '/content/data'; fs.rmSync(out + '/e', { recursive: true, force: true }); fs.mkdirSync(out + '/e', { recursive: true });
fs.writeFileSync(out + '/index.json', JSON.stringify({ v: 1, chunk: CH, topics: TOP, pieces, np: words.map((w, i) => (fs.existsSync(`${ROOT}/media/pic/${slug(w.w)}.webp`) ? -1 : i)).filter(i => i >= 0), w: rows })); det.forEach((d, n) => fs.writeFileSync(`${out}/e/${n}.json`, JSON.stringify(d))); fs.writeFileSync(out + '/lex.json', JSON.stringify(lex));
// 近义词表：标题里填了意思相近、词性相同的词，也算说得通
const at = new Map(words.map((w, i) => [w.w.toLowerCase(), i])); const p1 = p => (/^n/.test(p) ? 'n' : /^v/.test(p) ? 'v' : /^adj/.test(p) ? 'a' : /^adv/.test(p) ? 'd' : 'o'); const syn = {};
words.forEach((x, i) => { const l = (x.syn || []).map(s => at.get(s.toLowerCase())).filter(j => j !== undefined && j !== i && p1(words[j].s[0].pos) === p1(x.s[0].pos)); if (l.length) syn[i] = l; }); fs.writeFileSync(out + '/syn.json', JSON.stringify(syn)); console.log('近义词表', Object.keys(syn).length);
// 首句例句一次装好，出标题时不用再翻词条分包
fs.writeFileSync(out + '/s.json', JSON.stringify(words.map(x => [x.ex[0].en, x.ex[0].zh])));
const kb = p => Math.round(fs.statSync(p).size / 1024); console.log('总表', rows.length, kb(out + '/index.json') + 'KB', '词条分包', det.length, '合法词补充', lex.length, kb(out + '/lex.json') + 'KB');
let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; console.log(rows.filter(x => x[6][0] === '-').sort(() => r() - .5).slice(0, 120).map(x => x[6].slice(1)).join('  ')); console.log(lex.sort(() => r() - .5).slice(0, 60).map(x => x.join(':')).join(' ')); console.log(rows.filter(x => x[6][0] !== '-').slice(100, 106));

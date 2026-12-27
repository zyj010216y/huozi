// 语法课文本 → content/data/grammar.json。顺手查格式：每课要有几道题、挖空有没有、勘误标没标。
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); const R = p => fs.readFileSync(ROOT + '/' + p, 'utf8'); const LV = { A1: 0, A2: 1, B1: 2, B2: 3, C1: 4 };
const out = []; const bad = []; let g = null; const two = (s, sep) => { const i = s.lastIndexOf(sep); return i < 0 ? [s.trim(), ''] : [s.slice(0, i).trim(), s.slice(i + sep.length).trim()]; };
for (const f of [1, 2, 3]) for (const raw of R(`content/src/grammar-${f}.txt`).split('\n')) {
  const l = raw.trim(); if (!l) continue; if (l.startsWith('#')) { const m = l.match(/^# (g\d\d) \| (\w\d) \| (\w+) \| (.+?) \| (.+)$/); if (!m) continue; g = { id: m[1], lv: LV[m[2]], st: m[3], t: m[4], s: m[5], rule: [], form: '', ex: [], bad: [], q: [], n: 0 }; out.push(g); continue; }
  const k = l[0], s = l.slice(1).trim();
  const say = (en, zh) => { let i = g.ex.findIndex(x => x[0] === en); if (i < 0) { g.ex.push([en, zh]); i = g.ex.length - 1; } return i; };
  if (k === '=') g.rule.push(s); else if (k === '/') g.form = s; else if (k === '+') { const [en, zh] = two(s, '¦'); say(en, zh); g.n = g.ex.length; }
  else if (k === '-') { const [a, why] = two(s, '¦'); const [w, r] = two(a, '→'); if (!w || !r || !why) bad.push(g.id + ' ' + l); g.bad.push([w, r, why]); }
  else if (k === '?') { const [a, why] = two(s, '¦'); const o = a.split(' | ').map(x => x.trim()); if (o.length !== 4 || !o[0].includes('___') || !why) bad.push(g.id + ' ' + l); if (new Set(o.slice(1)).size !== 3) bad.push(g.id + ' 选项重复 ' + l); g.q.push({ k: 'pick', s: o[0], o: o.slice(1), why }); }
  else if (k === '~') { const [a, zh] = two(s, '¦'); const t = a.split('/').map(x => x.trim()); if (t.length < 3 || !zh) bad.push(g.id + ' ' + l); const j = t.join(' '); const isQ = /^(Where|What|Who|How|When|Why|Do|Does|Did|Is|Are|Can|Could|Would|Have|Shall)$/.test(t[0]); const en = j + (isQ ? '?' : '.'); g.q.push({ k: 'order', t, zh, a: say(en, zh) }); }
  else if (k === '×') { const [a, why] = two(s, '¦'); const m = a.match(/^(.*?)\[(.+?)>(.*?)\](.*)$/); if (!m || !why) { bad.push(g.id + ' ' + l); continue; } g.q.push({ k: 'fix', b: m[1], w: m[2], r: m[3], e: m[4], why }); }
  else if (k === '>') { const [zh, en] = two(s, '|'); g.q.push({ k: 'say', zh, a: say(en, zh) }); } else bad.push('看不懂：' + l);
}
if (out.length !== 48) bad.push('课数 ' + out.length); for (const x of out) { const c = t => x.q.filter(q => q.k === t).length; if (c('pick') !== 3 || c('order') !== 2 || c('fix') !== 2 || c('say') !== 1 || x.n !== 3 || x.bad.length !== 2) bad.push(`${x.id} 数目不对 ${c('pick')}/${c('order')}/${c('fix')}/${c('say')} 例${x.n} 错${x.bad.length}`); }
fs.writeFileSync(ROOT + '/content/data/grammar.json', JSON.stringify(out)); console.log('语法课', out.length, '题', out.reduce((n, x) => n + x.q.length, 0), '要念的句子', out.reduce((n, x) => n + x.ex.length, 0), Math.round(fs.statSync(ROOT + '/content/data/grammar.json').size / 1024) + 'KB'); if (bad.length) { console.log(bad.join('\n')); process.exitCode = 1; }

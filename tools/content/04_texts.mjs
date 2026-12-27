// 把手写的场景、短报文本解析成 JSON，并列出要配音的句子清单。
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); const R = p => fs.readFileSync(ROOT + '/' + p, 'utf8'); const LV = { A1: 0, A2: 1, B1: 2, B2: 3, C1: 4 };
const VO = { s01: 'af_bella am_michael', s02: 'bf_emma am_puck', s03: 'bm_george af_heart', s04: 'af_heart bm_fable', s05: 'bf_emma am_michael', s06: 'am_fenrir af_heart', s07: 'af_bella am_puck', s08: 'am_michael af_heart', s09: 'af_heart am_fenrir', s10: 'bm_george af_bella', s11: 'bm_fable af_heart', s12: 'am_michael bf_emma', s13: 'af_heart am_puck', s14: 'am_michael bf_emma', s15: 'af_bella am_fenrir', s16: 'bf_emma am_michael', s17: 'af_heart bm_george', s18: 'am_puck bf_emma', s19: 'am_fenrir af_bella', s20: 'af_heart am_michael', s21: 'am_puck af_bella', s22: 'bm_george af_heart', s23: 'bf_emma am_fenrir', s24: 'am_michael af_bella', s25: 'bf_emma am_puck', s26: 'bm_george af_heart', s27: 'am_michael bf_emma', s28: 'am_fenrir bf_emma', s29: 'bf_emma am_michael', s30: 'am_puck af_bella', s31: 'bm_george af_heart', s32: 'af_bella bm_fable', s33: 'af_heart am_fenrir', s34: 'am_michael bf_emma', s35: 'bm_george af_heart', s36: 'bf_emma am_puck' };
const SPEED = [0.88, 0.93, 0.98, 1.03, 1.06]; const say = []; const add = (f, t, v, lv) => { say.push([f, t, v, SPEED[lv]]); return f; };
const spoken = t => t.replace(/ \.\.\. /g, ' ... ').replace(/B12/g, 'B twelve').replace(/\b402\b/g, 'four oh two');
const scenes = [];
for (const file of ['content/src/scenes-1.txt', 'content/src/scenes-2.txt']) for (const blk of R(file).split(/^# /m).slice(1)) {
  const [head, ...ls] = blk.trim().split('\n'); const [id, lv, cat, en, zh, goal, ai] = head.split(' | ').map(s => s.trim()); const [va, vb] = VO[id].split(' '); const s = { id, lv: LV[lv], cat, en, zh, goal, ai, uk: [va, vb].map(v => (v[0] === 'b' ? 1 : 0)), l: [], k: [], q: [] };
  for (const l of ls) { let m; if ((m = l.match(/^([AB]): (.+?) ¦ (.+)$/))) { const n = s.l.length; s.l.push([m[1] === 'A' ? 0 : 1, m[2], m[3]]); add(`talk/${id}-${n}`, spoken(m[2]), m[1] === 'A' ? va : vb, s.lv); } else if ((m = l.match(/^! (.+?) \| (.+)$/))) s.k.push([m[1], m[2]]); else if ((m = l.match(/^> (.+?) \| (.+)$/))) { add(`talk/${id}-q${s.q.length}`, m[2], vb, s.lv); s.q.push([m[1], m[2]]); } else if (l.trim()) throw new Error(id + ' 看不懂：' + l); }
  if (s.l.length < 8 || s.k.length < 3 || s.q.length < 3) throw new Error(id + ' 缺内容'); scenes.push(s);
}
const READ = ['af_heart', 'bm_george', 'bf_emma', 'am_michael']; const arts = [];
for (const blk of R('content/src/articles.txt').split(/^# /m).slice(1)) {
  const [head, ...ls] = blk.trim().split('\n'); const [id, lv, cat, en, zh, topic] = head.split(' | ').map(s => s.trim()); const a = { id, lv: LV[lv], cat, en, zh, topic, p: [], q: [] }; const v = READ[arts.length % 4]; a.uk = v[0] === 'b' ? 1 : 0; const body = ls.filter(l => !l.startsWith('? '));
  for (let i = 0; i < body.length; i += 2) { a.p.push([body[i], body[i + 1]]); add(`read/${id}-${i / 2}`, body[i], v, a.lv); } for (const l of ls.filter(l => l.startsWith('? '))) { const [q, ...o] = l.slice(2).split(' | '); a.q.push([q, ...o.map(x => x.replace(/^\*/, ''))]); if (!o[0].startsWith('*')) throw new Error(id + ' 正确项要放第一个'); }
  if (a.p.length < 3 || a.q.length !== 3 || !/[\u4e00-\u9fa5]/.test(a.p.at(-1)[1])) throw new Error(id + ' 缺内容'); arts.push(a);
}
// 定级题库
const PV = ['af_heart', 'bm_george', 'am_fenrir', 'bf_emma']; const place = { gap: [], cloze: [], say: [] }; let sec = -1;
for (const l of R('content/src/placement.txt').split('\n')) { if (l.startsWith('#')) { sec++; continue; } if (!l.trim()) continue; const k = l.indexOf(' | '); const lv = +l.slice(0, k), t = l.slice(k + 3).trim();
  if (sec === 0) { const id = 'g' + place.gap.length; const w = [...t.matchAll(/\{(.+?)\}/g)].map(m => m[1]); if (w.length !== 2) throw new Error('听写要两个空：' + t); place.gap.push([id, lv, t]); add(`place/${id}`, t.replace(/[{}]/g, ''), PV[place.gap.length % 4], 2 + (lv > 2)); }
  else if (sec === 1) { if ((t.match(/\[/g) || []).length !== 7) throw new Error('短文要七个空：' + t); place.cloze.push([lv, t]); }
  else { const id = 'r' + place.say.length; place.say.push([id, lv, t]); add(`place/${id}`, t, PV[place.say.length % 4], 2); } }
place.fake = JSON.parse(R('content/drafts/pseudowords.json')).items.filter(x => x.type === 'simple').map(x => x.word);
fs.writeFileSync(ROOT + '/content/data/place.json', JSON.stringify(place)); console.log('定级', place.gap.length, place.cloze.length, place.say.length, '假词', place.fake.length);
// 易混音：每个词三种声音
/* 单个词念出来开头常常发糊，套一句 I said … 就清楚；每个词挑听写认得准的三种声音，见 pair-voices.json */ const PVOX = JSON.parse(R('content/src/pair-voices.json')); const pairs = []; const seenP = new Set(); const pslug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+$/, '');
for (const l of R('content/src/pairs.txt').split('\n').filter(l => l.trim() && !l.startsWith('#'))) { const [id, ipa, tip, list] = l.split('|').map(s => s.trim()); const ps = id === 'cn' ? list.split(/(?<=today\.|price\.|here\.|Friday\.|color\.|cash\.) (?=[A-Z])/).map(x => x.split('/')) : list.split(' ').map(x => x.split('/')); if (ps.some(p => p.length !== 2)) throw new Error('成对出错 ' + id); pairs.push({ id, ipa, tip, p: ps });
  for (const w of ps.flat()) { const s = pslug(w); if (seenP.has(s)) continue; seenP.add(s); (PVOX[w] || ['af_heart', 'bm_george', 'am_michael']).forEach((v, k) => add(`pair/${s}-${k}`, id === 'cn' ? w : `I said ${w}.`, v, 1)); } }
fs.writeFileSync(ROOT + '/content/data/pairs.json', JSON.stringify(pairs)); console.log('易混音', pairs.length, '组', pairs.reduce((n, p) => n + p.p.length, 0), '对', seenP.size, '词');
let own = 0; const words = JSON.parse(R('content/build/words.json')).filter(w => w.x); for (const w of words) { const s = w.w.toLowerCase(); add(`us/${s}`, w.w + '.', 'af_heart', 2); add(`uk/${s}`, w.w + '.', 'bf_emma', 2); add(`ex/${s}`, w.ex[0].en, w.x === 2 ? ['af_heart', 'am_michael', 'af_bella'][own++ % 3] : 'af_heart', 2); }
fs.writeFileSync(ROOT + '/content/data/scenes.json', JSON.stringify(scenes)); fs.writeFileSync(ROOT + '/content/data/articles.json', JSON.stringify(arts));
if (fs.existsSync(ROOT + '/content/data/grammar.json')) for (const g of JSON.parse(R('content/data/grammar.json'))) g.ex.forEach((e, i) => add(`gram/${g.id}-${i}`, e[0].replace(/[\[\]*]/g, ''), i % 2 ? 'bf_emma' : 'af_heart', g.lv));
// 套话的录音由 07_chunks.mjs 排，这里别把它冲掉
if (fs.existsSync(ROOT + '/content/build/say.json')) { const now = new Set(say.map(x => x[0])); for (const x of JSON.parse(R('content/build/say.json'))) if (x[0].startsWith('chunk/') && !now.has(x[0])) say.push(x); }
fs.writeFileSync(ROOT + '/content/build/say.json', JSON.stringify(say)); console.log('场景', scenes.length, '短报', arts.length, '要配音', say.length, '句；约', Math.round(say.reduce((n, s) => n + s[1].split(' ').length, 0) / 150), '分钟');

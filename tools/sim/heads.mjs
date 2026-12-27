// 数一数每轮有几条标题、挑词性的编辑有没有混进别的词性。node tools/sim/heads.mjs [局数]
import { lex, play, profileFor, PLAYERS, base, all } from './run.mjs';
const N = +process.argv[2] || 150; const tally = {}; const bump = (k, n) => { const t = (tally[k] ||= { n: 0, 0: 0, 1: 0, 2: 0, 3: 0, mix: 0, news: 0 }); t.n++; t[n]++; return t; };
const watch = run => { const r = run.round; if (r.kind === 'talk') return; const k = r.boss ? r.boss.id + '-' + r.boss.lv : r.kind === 'phone' ? '电话稿' : r.kind === 'set' ? '采访改排' : '普通'; const t = bump(k, r.heads.length); if (r.heads.some(h => h.k === 'new')) t.news++; if (r.boss?.id === 'b03' && new Set(r.heads.map(h => h.p)).size > 1) t.mix++; };
for (let rank = 1; rank <= 8; rank++) for (let i = 0; i < N; i++) for (const u of [base, all]) play(profileFor(rank, i), rank, PLAYERS['中'], i * 13 + rank, u, 1, watch);
console.log('轮次        次数   0条 1条 2条 3条   词性混杂  带新词'); for (const k of Object.keys(tally).sort()) { const t = tally[k]; const pc = x => String(Math.round((x / t.n) * 100)).padStart(3) + '%'; console.log(k.padEnd(9), String(t.n).padStart(6), pc(t[0]), pc(t[1]), pc(t[2]), pc(t[3]), '  ', k.startsWith('b03') ? pc(t.mix) : '  - ', '  ', pc(t.news)); }

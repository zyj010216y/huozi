// 按每个段位自己的编辑和词汇水平，量出每一轮的得分分布，反推目标分，写回 core/game-data.js。用法：node tools/sim/calib.mjs [局数] [各轮过稿率]
import fs from 'node:fs'; import { RULE, ROUNDS } from '../../core/game-data.js'; import { play, profileFor, PLAYERS, base, all } from './run.mjs';
const N = +process.argv[2] || 200; const PASS = (process.argv[3] || '0.99,0.975,0.98,0.95,0.9,0.95,1,0.68').split(',').map(Number); const out = []; const n = ROUNDS.length; const talk = ROUNDS.findIndex(r => r.k === 'talk');
const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * p)] || 0;
for (let rank = 1; rank <= 8; rank++) {
  RULE.targets = Array.from({ length: 8 }, () => Array(n).fill(1)); RULE.minHeads = 0; const S = Array.from({ length: n }, () => []);
  for (let i = 0; i < N; i++) { const by = {}; const r = play(profileFor(rank, i), rank, PLAYERS['中'], i * 13 + rank, i % 3 ? base : all); for (const l of r.run.log) if (l.s) by[l.i] = (by[l.i] || 0) + l.s; for (let j = 0; j < n; j++) S[j].push(by[j] || 0); }
  const t = S.map((a, j) => (j === talk ? 0 : q(a, 1 - PASS[j]))); const seq = [...Array(n).keys()].filter(j => j !== talk);
  for (let k = seq.length - 2; k >= 0; k--) t[seq[k]] = Math.min(t[seq[k]], t[seq[k + 1]] / 1.08); for (const j of seq) t[j] = Math.round(t[j] / 10) * 10; out.push(t);
}
const f = new URL('../../core/game-data.js', import.meta.url).pathname; const src = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, src.replace(/targets: .*?, \/\/ 每个段位/, `targets: ${JSON.stringify(out)}, // 每个段位`)); console.log(out.map((t, i) => `${i + 1}: ${t.join(' ')}`).join('\n'));

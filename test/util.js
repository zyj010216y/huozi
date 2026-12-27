import fs from 'node:fs'; import path from 'node:path'; import { makeLexicon } from '../core/lexicon.js';
export const ROOT = path.resolve(import.meta.dirname, '..'); export const J = n => JSON.parse(fs.readFileSync(`${ROOT}/content/data/${n}.json`, 'utf8')); export const has = p => fs.existsSync(`${ROOT}/media/${p}`);
export const lex = makeLexicon(J('index'), J('lex'), J('syn')); export const kv = () => { const m = new Map(); return { m, get: k => (m.has(k) ? m.get(k) : null), set: (k, v) => m.set(k, String(v)), del: k => m.delete(k) }; };

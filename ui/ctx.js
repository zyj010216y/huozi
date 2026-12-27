// 全局：平台接口、词库、档案。界面从这里拿东西，不直接碰浏览器或微信。
import { useState, useEffect, useReducer } from 'preact/hooks';
import { makeLexicon, slug } from '../core/lexicon.js';
import { makeStore } from '../core/store.js';
import { dayNo } from '../core/fsrs.js';
import { rng } from '../core/rng.js';
export const A = { plat: null, store: null, lex: null, S: null, ready: false };
const cache = {};
export const load = name => (cache[name] ||= A.plat.json(name).catch(e => { delete cache[name]; throw e; }));
let booting = null;
export const boot = plat => (booting ||= (async () => {
  A.plat = plat; A.store = makeStore(plat.kv); const [i, x, s] = await Promise.all([load('index'), load('lex'), load('syn')]); A.lex = makeLexicon(i, x, s); A.ready = true; load('s').then(v => { A.S = v; }).catch(() => {});
})().catch(e => { booting = null; throw e; }));
export const P = () => A.store.P;
export const today = () => dayNo(Date.now());
export const seedR = (n = 0) => rng((Date.now() + n * 7919) % 2147483647);
export const cls = (...a) => a.filter(Boolean).join(' ');
export const save = now => A.store.save(now);
/** 档案变了就重画 */
export function useStore() { const [, f] = useReducer(x => x + 1, 0); useEffect(() => A.store.on(f), []); return A.store.P; }
export function useData(...names) { const [v, set] = useState(null); const key = names.join(); useEffect(() => { let on = 1; Promise.all(names.map(load)).then(r => on && set(r)).catch(() => on && set(false)); return () => { on = 0; }; }, [key]); return v; }
/** 词条详情：[义项, 例句, 搭配, 词族, 近义, 反义, 提示, 用法, 英音音标] */
export const detail = o => load('e/' + Math.floor(o.i / A.lex.chunk)).then(a => a[o.i % A.lex.chunk]);
export function useDetail(o) { const [v, set] = useState(null); useEffect(() => { let on = 1; set(null); if (o) detail(o).then(d => on && set(d)).catch(() => {}); return () => { on = 0; }; }, [o?.i]); return v; }
export const go = p => A.plat.go(p), back = () => A.plat.back(), swap = p => A.plat.replace(p);
/* ---------- 声音 ---------- */
export const say = path => { if (!path) return Promise.resolve(false); return A.plat.audio.play(path); };
export const hush = () => A.plat.audio.stop();
export const wordAudio = w => `${P()?.set.accent === 'uk' ? 'uk' : 'us'}/${slug(w)}`;
export const exAudio = w => `ex/${slug(w)}`;
export const sfx = n => { if (P()?.set.sound) A.plat.sfx(n); };
export const buzz = n => { if (P()?.set.haptic) A.plat.buzz(n); };
/* ---------- 一句话提示 ---------- */
const subs = new Set(); export const toast = t => subs.forEach(f => f(t)); export const onToast = f => (subs.add(f), () => subs.delete(f));
/* ---------- 日期 ---------- */
const M = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'], W = ['Sun.', 'Mon.', 'Tues.', 'Wed.', 'Thurs.', 'Fri.', 'Sat.'];
const N = '〇一二三四五六七八九'; const th = n => n + (n > 10 && n < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export const zhNum = n => { if (n < 10) return N[n]; if (n < 20) return '十' + (n % 10 ? N[n % 10] : ''); if (n < 100) return (n === 20 ? '二十' : n < 30 ? '廿' : N[Math.floor(n / 10)] + '十') + (n % 10 ? N[n % 10] : ''); return String(n).split('').map(d => N[d]).join(''); };
export const cnNum = n => { if (n < 100) return n >= 21 && n < 30 ? '二十' + N[n % 10] : zhNum(n); return String(n).split('').map(d => N[d]).join(''); };
/** 天号 → 日期（凌晨四点换日，所以按当地正午算） */
export const dayDate = day => { const now = new Date(Date.now() - 4 * 3600e3); const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12); d.setDate(d.getDate() + (day - today())); return d; };
export const dateEn = d => `${W[d.getDay()]}, ${M[d.getMonth()]} ${th(d.getDate())}, ${d.getFullYear()}`;
export const dateZh = d => `${String(d.getFullYear()).split('').map(x => N[x]).join('')}年${zhNum(d.getMonth() + 1)}月${zhNum(d.getDate())}日`;
export const dateShort = d => `${cnNum(d.getMonth() + 1)}月${zhNum(d.getDate())}日`;
export function moon(d) { if (typeof Intl === 'undefined') return ''; try { const p = new Intl.DateTimeFormat('en-u-ca-chinese', { month: 'numeric', day: 'numeric' }).formatToParts(d); const m = parseInt(p.find(x => x.type === 'month').value, 10), k = parseInt(p.find(x => x.type === 'day').value, 10); return m && k ? `${th(m)} Moon, ${th(k)} Day` : ''; } catch { return ''; } }
/** 创刊到今天的第几号：按真正出报的天数 */
export const issueNo = p => Object.keys(p.paper || {}).length + 1;
export const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function useTick(ms, on = true) { const [n, f] = useReducer(x => x + 1, 0); useEffect(() => { if (!on) return; const t = setInterval(f, ms); return () => clearInterval(t); }, [ms, on]); return n; }
/** 做完一样活：给今日计划打勾，记时长 */
export function doneJob(k, sec = 0) { const p = P(), d = today(); const D = (p.done[d] ||= {}); D[k] = (D[k] || 0) + 1; A.store.stat({ [k]: 1, sec: Math.round(Math.min(sec, 3600)) }); save(true); }
/** 电脑上：1 到 4 选答案，回车按主按钮 */
export const useKeys = () => useEffect(() => { if (__WX__) return; const f = e => { if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input,textarea,.veil')) return; const n = '1234'.indexOf(e.key), box = document.querySelector('.quiz'); if (!box) return; const b = n >= 0 ? box.querySelectorAll('.opt')[n] : e.key === 'Enter' && e.target.tagName !== 'BUTTON' ? box.querySelector('.btn-ink') : null; if (b) { e.preventDefault(); b.click(); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
/** 页面里头的可用宽度；字号调大时整页放大，宽度要折回来 */
export const BIG = 1.12; export const inner = pad => Math.floor(Math.min(A.plat.width(), 430) / (P()?.set.size === 2 ? BIG : 1)) - pad;
/** 中英文挨着时空一格 */
export const air = t => String(t || '').replace(/([\u4e00-\u9fff])([A-Za-z0-9])/g, '$1 $2').replace(/([A-Za-z0-9])([\u4e00-\u9fff])/g, '$1 $2');
export { slug };

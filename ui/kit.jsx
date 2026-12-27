// 公用零件：铅字、按钮、题头、点线目录、字卡、弹纸。
import { useState, useEffect, useRef } from 'preact/hooks';
import { A, P, cls, say, wordAudio, exAudio, sfx, back, go, hush, useDetail, slug, air } from './ctx.js';
import { POS_ZH } from '../core/lexicon.js';
export const Ic = ({ n, c }) => <span class={cls('ic', 'ic-' + n, c)} />;
/** 按钮。k: ink 主 / frame 次 / line 细框 / text 文字 / off 不能按 */
export function Btn({ k = 'ink', s, onClick, children, off, c, label }) { return <button type="button" class={cls('btn tap', off ? (k === 'text' ? 'btn-text btn-dim' : 'btn-off') : 'btn-' + k, s && 'btn-s', c)} aria-label={label} disabled={!!off} onClick={e => { if (off) return; sfx('tap'); onClick && onClick(e); }}>{children}</button>; }
export const Keys = ({ children }) => <div class="keys">{children}</div>;
export const Bar = ({ t, r, onBack, x }) => <div class="bar">{__WX__ && !x && !onBack ? <span class="bar-b" /> : <button type="button" class="bar-b tap" onClick={() => { hush(); (onBack || back)(); }}><Ic n={x ? 'x' : 'back'} />{x ? '' : '返回'}</button>}<div class="bar-t">{t}</div><div class="bar-r">{r}</div></div>;
export const Mast = ({ t, e, r, l }) => <div><div class="folio"><span class="folio-en">{l}</span><span class="folio-r">{r}</span></div><div class="mast"><div class="mast-in" /><span class="mast-t">{t}</span><span class="mast-e">{e}</span></div></div>;
export const Sect = ({ t, s, r }) => <div class="sect"><span class="sect-t">{t}</span><span class="sect-s g1">{s}</span>{r}</div>;
export const Idx = ({ t, s, r, done, onClick }) => <button type="button" class={cls('idx tap', done && 'idx-done')} style="width:100%;text-align:left" onClick={() => { sfx('tap'); onClick && onClick(); }}><span class="idx-t">{t}</span>{s ? <span class="idx-s">{s}</span> : null}<span class="idx-d" /><span class="idx-r">{r}</span></button>;
export const Seal = ({ t, k, c }) => <span class={cls('seal', k && 'seal-' + k, c)}>{t}</span>;
export const Prog = ({ v }) => <div class="prog"><div class="prog-f" style={`width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%`} /></div>;
export const Sw = ({ on, onClick, label }) => <button type="button" class={cls('sw tap', on && 'sw-on')} role="switch" aria-checked={!!on} aria-label={label} onClick={onClick}><span class="sw-k" /></button>;
export const Seg = ({ v, o, onPick, w }) => <div class={cls('seg', w && 'seg-w')}>{o.map(([k, t], i) => <button type="button" key={k} class={cls('seg-i tap', !i && 'seg-1', v === k && 'seg-on')} onClick={() => { sfx('tap'); onPick(k); }}>{t}</button>)}</div>;
export function Sheet({ children, onClose, mid }) { return <div class={cls('veil', mid && 'veil-c')} onClick={e => { if (e.target === e.currentTarget) onClose && onClose(); }}><div class="sheet">{children}</div></div>; }
/** 会滚的一块。into：把哪个 id 露出来 */
export function Scroller({ c, into, children }) { const r = useRef(null); useEffect(() => { if (A.plat.reveal) A.plat.reveal(r.current, into); }, [into]); return <div class={c} ref={r} data-into={into}>{children}</div>; }
export const Load = ({ t = '正在拣字……' }) => <div class="ct c2 fang" style="padding:72px 0">{t}</div>;
export const Fail = ({ onRetry }) => <div class="ct" style="padding:56px 12px"><div class="h3">这一版没送到</div><div class="fang c2 mt8">网络断了，或者这台设备还没存过这一版。</div><Keys><Btn k="frame" onClick={onRetry}>再要一次</Btn></Keys></div>;
/** 喇叭：path 音频路径 */
export function Ear({ path, l, on, label = '听发音' }) { const [p, set] = useState(false); const live = useRef(true); useEffect(() => () => { live.current = false; }, []); const f = e => { e && e.stopPropagation && e.stopPropagation(); if (p) { hush(); set(false); return; } set(true); say(path).then(() => live.current && set(false)); }; return <button type="button" class={cls('round tap', l && 'round-l', (p || on) && 'round-on')} aria-label={label} onClick={f}><Ic n={p ? 'stop' : 'ear'} /></button>; }

/* ---------- 铅字 ---------- */
const WD = { i: 0.31, j: 0.32, l: 0.31, t: 0.38, f: 0.36, r: 0.45, s: 0.44, m: 0.94, w: 0.82, "'": 0.25, '-': 0.33, ' ': 0.25, c: 0.5, e: 0.5, a: 0.55, z: 0.5 };
export const wide = s => [...s].reduce((n, c) => n + (WD[c] ?? (c >= 'A' && c <= 'Z' ? 0.8 : 0.58)), 0);
export const nickOf = id => (id[0] === 'p' ? 1 : id[0] === 's' ? 3 : id[0] === 'h' ? 0 : 2);
export const kindZh = id => ({ p: '词头', r: '词根', w: '整字', s: '词尾', h: '散字' })[id[0]];
const cut = (s, n) => { const a = String(s || '').split(/[；;，,（(、]/)[0]; return a.length > n ? a.slice(0, n) : a; };
export const gloss = id => (id[0] === 'h' ? '' : cut(A.lex.tile(id).zh, 5));
export function Sort({ id, fs = 30, h, g = true, up, bad, onClick, gone, face }) {
  const t = A.lex.tile(id); const z = g ? gloss(id) : ''; const f = face || t.f;
  return <button type="button" class={cls('sort tap', 'n' + nickOf(id), up && 'sort-up', bad && 'sort-bad', gone && 'sort-gone')} style={h ? `height:${h}px` : ''} aria-label={`${kindZh(id)} ${f} ${z}`} onClick={onClick}><span class="sort-c"><span class="sort-f" style={`font-size:${fs}px`}>{f}</span>{g ? <span class="sort-g">{z}</span> : null}</span><span class="sort-n" /><span class="sort-b" /></button>;
}
/** 手里的字放两排能放下的最大字号 */
export function fitHand(ids, width, rows = 2, max = 32) { const w = (id, fs) => Math.max(44, wide(A.lex.tile(id).f) * fs + 14, gloss(id).length * 12 + 8) + 5; for (const fs of [32, 30, 28, 26, 24, 22, 20]) { if (fs > max) continue; let r = 1, x = 0; for (const id of ids) { const k = w(id, fs); if (x + k > width + 5) { r++; x = 0; } x += k; } if (r <= rows) return fs; } return 18; }
export const fitWord = (s, width, max, min = 16) => Math.max(min, Math.min(max, Math.floor(width / Math.max(1, wide(s)))));
/** 手盘。字在盘里是上下倒着的，和真的排字工看到的一样 */
export function Stick({ ids, inked, press, bad = [], tip, onPop, width = 300, faces = {} }) {
  const all = ids.map(id => faces[id] || A.lex.tile(id).f).join(''); const fs = Math.min(38, Math.floor((width - ids.length * 9 - 12) / Math.max(1, wide(all))));
  return <div class={cls('stick', inked && 'stick-ink', press && 'stick-press', bad.length && 'stick-bad')}><div class="stick-knee" /><div class="stick-lead" /><div class={cls('line', !ids.length && 'line-0')}><span class="quad quad-1" />{ids.map((id, i) => <Sort key={i + id} id={id} g={false} fs={fs} face={faces[id]} bad={bad.includes(i)} onClick={() => onPop && onPop(i)} />)}<span class="quad" /></div>{!ids.length && tip ? <div class="stick-tip"><span>{tip}</span></div> : null}<div class="stick-end" /><div class="stick-rail" /></div>;
}
export const Nicks = () => <div class="row fang s14 c2" style="justify-content:center;gap:18px"><span><span class="nick nick1" />词头</span><span><span class="nick nick2" />词根、整字</span><span><span class="nick nick3" />词尾</span></div>;

/* ---------- 词 ---------- */
export const PosTag = ({ p, n }) => <span class={cls('tagp', n && 'tagn')}>{({ n: '名', v: '动', a: '形', d: '副', o: '虚' })[p] || POS_ZH[p] || p}</span>;
export const POSN = { n: '名词', v: '动词', a: '形容词', d: '副词', o: '虚词' };
/** 拆字：词头、词根、词尾各占一格 */
export function Parts({ o }) { if (o.h) return null; return <div class="parts">{o.g.map(([id, s], i) => <button type="button" key={i} class={cls('part tap', !i && 'part-1', nickOf(id) === 2 && 'part-r')} onClick={() => go('piece/' + encodeURIComponent(id))}><div class="part-f">{s}</div><div>{gloss(id) || kindZh(id)}</div></button>)}</div>; }
export const how = o => (o.h ? '' : o.g.map(([id, s]) => `${s} ${gloss(id)}`).join(' + '));
/** 完整字卡 */
export function WordCard({ o, brief, auto }) {
  const d = useDetail(o); const uk = P()?.set.accent === 'uk'; useEffect(() => { if (auto) say(wordAudio(o.w)); }, [o.i]);
  return <div class="card pull"><div class="card-in">
    <div class={cls('word', o.w.length > 11 && 'word-m', o.w.length > 15 && 'word-s')}>{o.w}</div>
    <div class="row" style="justify-content:center;gap:10px"><span class="ipa">/{(uk && d && d[8]) || o.us}/</span><Ear path={wordAudio(o.w)} /></div>
    <Parts o={o} />
    {d ? d[0].slice(0, brief ? 1 : 4).map((s, i) => <div key={i} class="mt8"><span class="tagp">{POS_ZH[s[0]] || s[0]}</span> <span class="b s18">{s[1]}</span>{brief ? null : <div class="en c2 s15">{s[2]}</div>}</div>) : <div class="mt8"><span class="b s18">{o.zh}</span></div>}
    {d ? <div class="row gap12 mt12" style="align-items:flex-start"><div class="g1"><div class="exen">{d[1][0][0]}</div><div class="exzh">{d[1][0][1]}</div></div><Ear path={exAudio(o.w)} label="听例句" /></div> : null}
    {d && !brief && d[1][1] ? <div class="mt12"><div class="exen">{d[1][1][0]}</div><div class="exzh">{d[1][1][1]}</div></div> : null}
    {d && !brief && d[2].length ? <div class="mt12"><div class="s14 b">常这么搭</div>{d[2].map((x, i) => <div key={i} class="row gap8"><span class="en">{x.split('｜')[0]}</span><span class="fang s14 c2">{x.split('｜')[1]}</span></div>)}</div> : null}
    {d && !brief && (d[6] || d[7]) ? <div class="note mt12">{air(d[6] || d[7])}</div> : null}
  </div></div>;
}
export const Pic = ({ w, c }) => <img class={cls('pic', c)} src={A.plat.pic(slug(w))} alt="" loading="lazy" />;

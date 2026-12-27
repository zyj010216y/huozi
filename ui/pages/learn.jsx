// 领字：新词一个个认。先猜，再看，四个一组当场考回来；早就会的，换一个。
import { useState, useEffect, useRef } from 'preact/hooks';
import { A, P, cls, go, back, swap, save, sfx, say, hush, today, seedR, useStore, useDetail, useKeys, wordAudio, doneJob, cnNum, slug, air } from '../ctx.js';
import { Btn, Keys, Bar, Sect, Prog, Ear, WordCard, how } from '../kit.jsx';
import { guess } from '../../core/quiz.js'; import { intro } from '../../core/memory.js'; import { dueList, newsLeft, pickNew } from '../../core/queue.js'; import { Card } from './rub.jsx';
const lc = s => s.toLowerCase();
/** 当场考的题型：拆得开的让他自己拼，拆不开的靠耳朵和句子。刚入门的只认不拼 */
const askOf = (o, band, i) => (band < 2 ? ['mean', 'hear'] : o.h ? ['gap', 'hear'] : ['spell', 'gap'])[i % 2];
/** 一组四个：先挨个见面，再打乱了考 */
function deck(ws, band, R) { const out = []; for (let i = 0; i < ws.length; i += 4) { const g = ws.slice(i, i + 4); out.push(...g.map(w => ({ t: 'meet', w })), ...R.shuffle(g).map((w, k) => ({ t: 'ask', w, k: askOf(A.lex.get(w), band, k), n: 0 }))); } return out; }
export function Learn() {
  const p = useStore(), day = today(), band = p.test?.band ?? 1; const [S, setS] = useState(null); const [, redo] = useState(0); const R = useRef(null); useKeys();
  const start = n => { R.current = seedR(9); const ws = pickNew(A.lex, p, n, { rng: R.current, day }); if (!ws.length) { (p.done[day] ||= {}).none = 1; save(); } setS({ L: deck(ws, band, R.current), at: 0, all: ws, got: [], t0: Date.now(), end: 0 }); };
  /* 旧的积压太多，名额是停着的：先劝去擦字，坚持要领也行 */ const stuck = !newsLeft(p, day) && (p.done[day]?.nw || 0) < (p.plan?.news ?? 4);
  useEffect(() => { if (!stuck) start(Math.min(8, newsLeft(p, day) || 4)); return hush; }, []);
  if (!S) return stuck ? <div class="page sub"><Bar x t="领字" /><div class="ct" style="padding:72px 0"><div class="h2">{cnNum(dueList(p, day).length)}个旧字等着擦</div><div class="fang c2 mt8">旧的没擦完，新的领回来也留不住。先擦两轮再来。</div><Keys><Btn k="line" onClick={() => start(4)}>还是要领</Btn><Btn onClick={() => swap('rub')}>先去擦字</Btn></Keys></div></div> : null;
  if (!S.all.length) return <div class="page sub"><Bar t="领字" /><div class="ct" style="padding:72px 0"><div class="h2">这一级的字领完了</div><div class="fang c2 mt8">去“我的计划”把水平往上调一级，还有新的。</div><Keys><Btn onClick={() => swap('plan')}>去调</Btn></Keys></div></div>;
  const sec = () => (Date.now() - S.t0) / 1000; const step = () => { S.at++; if (S.at >= S.L.length) { S.end = sec(); if (S.got.length) doneJob('new', S.end); sfx('win'); A.plat.top(); } redo(x => x + 1); };
  const took = w => { const o = A.lex.get(w); intro(p, w, day); S.got.push(o.w); const pg = (p.paper[day] ||= { w: [], n: Object.keys(p.paper).length, t: '' }); if (!pg.w.some(x => x[0] === o.w)) pg.w.push([o.w, o.zh]); A.store.stat({ fresh: 1 }); save(); step(); };
  /* 早就会的不占名额：划掉，补一个进来 */
  const knew = w => { p.seen[lc(w)] = 9; save(); const nx = pickNew(A.lex, p, 1, { rng: R.current, day, avoid: new Set(S.all.map(lc)) })[0]; const k = S.L.findIndex((x, i) => i > S.at && x.t === 'ask' && x.w === w); if (nx) { S.all.push(nx); S.L[S.at] = { t: 'meet', w: nx }; S.L[k] = { ...S.L[k], w: nx, k: askOf(A.lex.get(nx), band, k) }; } else { S.L.splice(k, 1); S.L.splice(S.at, 1); } S.all = S.all.filter(x => x !== w); if (S.at >= S.L.length) { S.at--; step(); } else redo(x => x + 1); };
  const asked = g => { const q = S.L[S.at]; if (!g && q.n < 2) { let k = S.L.findIndex((x, i) => i > S.at && x.t === 'meet'); if (k < 0) k = S.L.length; S.L.splice(k, 0, { ...q, k: q.k === 'hear' ? 'mean' : 'hear', n: q.n + 1 }); } step(); };
  if (S.end) return <Done S={S} left={newsLeft(p, day)} onMore={start} />;
  const q = S.L[S.at], n = S.all.length;
  return <div class="page sub quiz learn"><Bar x t={q.t === 'meet' ? '领字' : '当场考回来'} r={`${S.got.length} / ${n}`} onBack={() => { if (S.got.length) doneJob('new', sec()); back(); }} /><Prog v={S.at / S.L.length} />{q.t === 'meet' ? <Meet key={q.w} w={q.w} R={R.current} onOk={() => took(q.w)} onKnew={() => knew(q.w)} /> : <Card key={S.at} q={q} R={R.current} onDone={asked} />}</div>;
}
const Shot = ({ o, onBad }) => <img class="pic" src={A.plat.pic(slug(o.w))} alt="" onError={onBad} />;
function Meet({ w, R, onOk, onKnew }) {
  const o = A.lex.get(w), d = useDetail(o); const [pic, setPic] = useState(!o.np); /* 没图又拆不开的，没处可猜，直接看 */ const [op] = useState(() => (o.h && o.np ? null : guess(A.lex, o, R))); const [pick, setPick] = useState(null); useEffect(() => { say(wordAudio(o.w)); }, []);
  const seen = !op || pick !== null, hit = seen && op && op[pick]?.ok, note = d && (d[6] || d[7]);
  if (!seen) return <div class="qz"><div class="ct">{pic ? <Shot o={o} onBad={() => setPic(false)} /> : null}<div class="row" style="justify-content:center;gap:12px;margin-top:8px"><span class={cls('word', o.w.length > 9 && 'word-m')}>{o.w}</span><Ear path={wordAudio(o.w)} /></div><div class="fang c2 mt8">{o.h ? '看图猜猜是什么意思。猜错不要紧。' : how(o)}</div></div><div class="mt12">{op.map((x, i) => <button type="button" key={i} class="opt tap" style="width:100%;text-align:left" onClick={() => { sfx(x.ok ? 'seal' : 'tap'); setPick(i); say(wordAudio(o.w)); }}><span class="opt-k">{'ABCD'[i]}</span><span class="g1">{x.zh}</span></button>)}</div><Keys><Btn k="text" onClick={onKnew}>早就会了</Btn><Btn k="text" onClick={() => setPick(-1)}>猜不出，看答案</Btn></Keys></div>;
  return <div class="qz"><div class={cls('ct b s18', op && !hit && pick >= 0 && 'cp')}>{!op ? '新字' : hit ? '猜中了' : pick >= 0 ? `不是“${op[pick].zh}”` : '记一下'}</div><WordCard o={o} brief />{pic || note ? <div class="row gap12 mt12" style="align-items:flex-start">{pic ? <Shot o={o} onBad={() => setPic(false)} /> : null}{note ? <div class="g1 fang">{air(note)}</div> : null}</div> : null}<Keys><Btn k="line" onClick={onKnew}>早就会了</Btn><Btn onClick={onOk}>记下了</Btn></Keys></div>;
}
function Done({ S, left, onMore }) {
  const n = S.got.length; return <div class="page sub"><Bar x t="领字" onBack={() => swap('')} /><div class="ct pull" style="padding:32px 0 8px"><div class="h1">{n ? `领回${cnNum(n)}字` : '这一批都会了'}</div><div class="fang c2 mt8">{n ? `用了 ${Math.max(1, Math.round(S.end / 60))} 分钟。明天它们第一次回来，排字、擦字都会碰上。` : '一个新的也没有，再领一批看看。'}</div></div>
    {S.got.map(w => { const o = A.lex.get(w); return <button type="button" key={w} class="wl tap" style="width:100%;min-height:48px;align-items:center" onClick={() => go('word/' + encodeURIComponent(o.w))}><span style="text-align:left"><span class="wl-e">{o.w}</span>{o.h ? null : <span class="fang c2 s14" style="display:block;text-align:left">{how(o)}</span>}</span><span class="wl-z">{o.zh}</span></button>; })}
    <div class="fang c2 mt12">{left ? `今天还差 ${left} 个。` : '今天的份领完了。想多背，可以接着领，往后要擦的也跟着多。'}</div>
    <Keys>{left ? <><Btn k="line" onClick={() => swap('')}>回头版</Btn><Btn onClick={() => onMore(Math.min(8, left))}>接着领</Btn></> : <><Btn k="frame" onClick={() => onMore(4)}>再领四个</Btn><Btn onClick={() => swap('')}>回头版</Btn></>}</Keys></div>;
}

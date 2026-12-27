// 排字牌局：挑道具 → 八轮稿子 → 材料房 → 见报或拆版。
import { useState, useEffect, useRef, useReducer } from 'preact/hooks';
import { A, P, cls, say, hush, sfx, buzz, go, swap, back, save, today, toast, useStore, useDetail, wordAudio, exAudio, cnNum, issueNo, doneJob, seedR, load } from '../ctx.js';
import { Ic, Btn, Keys, Bar, Sect, Scroller, Sort, Stick, Sheet, PosTag, POSN, WordCard, Ear, Seal, fitHand, how, gloss, kindZh } from '../kit.jsx';
import { print, act, wrapRound, canWrap, filled, growNow, sellPrice, boss as bossOf, roundName, targetOf, toolOf, consOf, equipOf, newRun } from '../../core/game.js';
import { RULE, ROUNDS, PAGES, BOSSES, RANKS, LADDER } from '../../core/game-data.js';
import { gap } from '../../core/gap.js'; import { mark, intro } from '../../core/memory.js'; import { onPrint, onMiss, onRunEnd, unlocked, quota } from '../../core/ladder.js'; import { buildPool, newsLeft } from '../../core/queue.js'; import { guess } from '../../core/quiz.js'; import { rng } from '../../core/rng.js';
import { Speak } from '../speak.jsx';
const N3 = ['一', '二', '三']; const lc = s => s.toLowerCase();

/* ---------- 开一局 ---------- */
export async function openRun({ practice = 0, legend = null, root = null } = {}) {
  const p = P(), day = today(), R = seedR(p.game.runs); const news = Math.min(4, newsLeft(p, day)); const pool = buildPool(A.lex, p, day, R, { news }); let talk = null;
  if (p.set.mic) { try { const sc = await load('scenes'); const band = p.test?.band ?? 1; const fit = sc.filter(s => s.lv <= band + 1); const s = R.pick(fit.length ? fit : sc); talk = R.shuffle(s.q.map((q, i) => ({ zh: q[0], en: q[1], a: `talk/${s.id}-q${i}`, s: s.id, t: s.zh }))).slice(0, 3); } catch { talk = null; } }
  const run = newRun({ seed: R.int(2 ** 30), rank: p.game.rank, pool, unlocked: unlocked(p, A.lex), lex: A.lex, day, clock: p.set.clock, talk, legend, root, adj: quota(p), practice }); run.t = Date.now(); p.game.run = run; save(true); go('run');
}

/* ---------- 主页面 ---------- */
export function Run() {
  const p = useStore(); const [, redo] = useReducer(x => x + 1, 0); const run = p.game.run; const [last] = useState({}); if (run) last.run = run;
  const R = run || last.run; if (!R) return <div class="page sub"><Bar t="排字房" /><div class="ct" style="padding-top:80px"><div class="h2">机台空着</div><div class="fang c2 mt8">现在没有正在排的版。</div><Keys><Btn onClick={() => swap('press')}>去开工</Btn></Keys></div></div>;
  const again = () => { save(); redo(); };
  if (R.phase === 'pick') return <Pick run={R} again={again} />;
  if (R.phase === 'shop') return <Shop run={R} again={again} />;
  if (R.phase === 'end') return <End run={R} />;
  return R.round.kind === 'talk' ? <TalkRound key={R.i} run={R} again={again} /> : <Round key={R.i} run={R} again={again} />;
}
const Top = ({ run, t }) => <div class="run-top"><button type="button" class="run-x tap" aria-label="先停在这里" onClick={() => { hush(); save(true); back(); }}><Ic n="x" /></button><div class="run-t">{t || roundName(run)}{run.practice ? '（试印）' : ''}</div><div class="run-c">铜元 <span class="b">{run.coin}</span></div></div>;

/* ---------- 开局挑一件道具 ---------- */
function Pick({ run, again }) {
  return <div class="page sub"><Bar x t={run.practice ? '开工（试印）' : '开工'} />
    <Sect t="挑一件家伙" s="带着什么，就多来什么词。" />
    {run.pick.map(id => { const t = toolOf(id); return <button type="button" key={id} class="opt tap" style="width:100%;text-align:left" onClick={() => { sfx('set'); act(run, A.lex, { t: 'pick', id }, Date.now()); again(); }}><span class="g1"><span class="b s18">{t.n}</span><span class="fang c2" style="display:block">{t.text}</span></span><Ic n="next" /></button>; })}
    <Sect t="今天谁签字" s="三版清样，各过一位编辑。" />
    {run.boss.map(([id, lv], i) => <div class="setr" key={i}><span class="c2 s14" style="width:48px">{PAGES[i]}</span><span class="g1"><span class="b">{BOSSES[id].n}</span><span class="fang c2 s15" style="display:block">{BOSSES[id].lv[lv - 1]}</span></span></div>)}
  </div>;
}

/* ---------- 一轮 ---------- */
function headline(h) { const e = A.S?.[A.lex.get(h.w).i]; const g = e ? gap(e[0], h.w) : null; return g ? { ...g, zh: e[1] } : { a: '', w: h.w, e: '', b: '', zh: e?.[1] || '' }; }
function Round({ run, again }) {
  const r = run.round; const [us, setUs] = useState([]); const [at, setAt] = useState(() => { const k = r.heads.findIndex(h => !h.done); return k < 0 ? 'f' : k; }); const [ev, setEv] = useState(null); const [note, setNote] = useState(null); const [info, setInfo] = useState(null); const [ink, setInk] = useState(0); const [ask, setAsk] = useState(null); const [brief, setBrief] = useState(!r.go); const busy = useRef(false); const L = A.lex; const [, tick] = useReducer(x => x + 1, 0);
  useEffect(() => { if (A.S) return; const t = setInterval(() => { if (A.S) { clearInterval(t); tick(); } }, 200); return () => clearInterval(t); }, []);
  const ids = us.map(u => r.hand.find(h => h.u === u)?.id).filter(Boolean); const hand = r.hand; const typed = ids.map(id => L.tile(id).f).join(''); const b = bossOf(r, run, A.lex); const width = Math.min(A.plat.width(), 430) - 20; const fs = fitHand(hand.map(h => h.id), width, 2, A.plat.height() <= 700 ? 28 : 32);
  const openNext = () => { const k = r.heads.findIndex(h => !h.done); setAt(k < 0 ? 'f' : k); };
  const put = u => { if (busy.current) return; sfx('set'); setNote(null); setInfo(hand.find(h => h.u === u).id); setUs(us.includes(u) ? us.filter(x => x !== u) : [...us, u]); };
  const start = () => { r.go = 1; act(run, L, { t: 'begin' }, Date.now()); setBrief(false); save(); };
  const finishEv = e => { busy.current = false; setEv(null); setInk(0); setUs([]); setInfo(null); if (e.end) { again(); return; } openNext(); again(); };
  const doPrint = () => {
    if (busy.current || !us.length) return; const day = today(); const e = print(run, L, us, at, Date.now()); if (e.type === 'no') return;
    if (e.type === 'refuse') { sfx('wrong'); setNote({ t: e.zh ? `${e.w}（${e.zh}）${e.why}` : e.why }); save(); return; }
    if (e.type === 'miss') { sfx('wrong'); buzz('bad'); const h = r.heads[e.hi]; if (h) onMiss(P(), h.w); if (e.review) mark(P(), e.review.w, e.review.g, day); A.store.stat({ miss: 1 }); setNote({ miss: e, bad: e.ids.map((id, i) => (e.bad.includes(id) ? i : -1)).filter(i => i >= 0) }); save(); if (e.end) setTimeout(again, 1500); return; }
    busy.current = true; onPrint(P(), e, day); if (e.review) { if (e.review.g) mark(P(), e.review.w, e.review.g, day); else intro(P(), e.review.w, day); } A.store.stat({ print: 1, ...(e.review?.g > 1 ? { recall: 1 } : {}), ...(e.sample ? { fresh: 1 } : {}) });
    sfx('press'); buzz(); setNote(null); setInk(1); if (P().set.autoplay && e.known) setTimeout(() => say(wordAudio(e.w)), 260); setTimeout(() => setEv(e), A.plat.still() ? 0 : 300); save();
  };
  const closeProof = e => { if (e.trial) { setEv(null); setAsk({ e }); return; } finishEv(e); };
  const doneTrial = ok => { const e = ask.e; const o = act(run, L, { t: 'trial', ok, base: e.trial.base, x: e.trial.x }, Date.now()); if (ok) { toast(`加试通过，多得 ${o.extra} 分`); if (e.trial.kind === 'stress') { const c = (P().game.cnt ||= {}); c.stress = (c.stress || 0) + 1; } } setAsk(null); finishEv({ end: o.end }); };
  const doSwap = () => { if (!us.length) { setNote({ t: '先把不要的字排进手盘，再按换字。一次最多换四块。' }); return; } const o = act(run, L, { t: 'swap', us }, Date.now()); if (!o.ok) { setNote({ t: o.why }); return; } sfx('page'); setUs([]); setInfo(null); again(); };
  const hint = i => { const o = act(run, L, { t: 'peek', i }, Date.now()); if (!o.ok) return; sfx('page'); if (o.review) mark(P(), o.review.w, 1, today()); setAt(i); again(); };
  const wrap = () => { const e = wrapRound(run, L); if (e) { sfx('seal'); again(); } };
  const can = canWrap(run); const bad = note?.bad || [];
  /* 电脑上用键盘排：数字拣字，回车付印，退格拿掉，上下换标题 */
  const key = useRef(null); key.current = e => {
    if (brief || ask || ev || busy.current || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target?.tagName)) return; const h = /^[1-9]$/.test(e.key) && hand[e.key - 1];
    if (h) put(h.u); else if (e.key === 'Enter') doPrint(); else if (e.key === 'Backspace' && us.length) { sfx('pop'); setNote(null); setUs(us.slice(0, -1)); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const o = [...r.heads.map((x, i) => (x.done ? -1 : i)).filter(i => i >= 0), ...(r.fill ? [] : ['f'])], k = o.indexOf(at); if (o.length) { sfx('tap'); setAt(o[(k + (e.key === 'ArrowDown' ? 1 : o.length - 1)) % o.length]); } } else return; e.preventDefault();
  };
  useEffect(() => { if (__WX__) return undefined; const f = e => key.current(e); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  return <div class="run"><Top run={run} />
    <Gauge run={run} r={r} />
    <Rack run={run} ev={ev} onTap={id => setAsk({ tool: id })} onDrawer={() => setAsk({ drawer: 1 })} />
    <Scroller c="heads" into={at === 'f' ? 'hf' : 'h' + at}>
      {b ? <div class="fillr" style="border-bottom:1px solid var(--rule-soft)"><span class="b" style="font-family:var(--song)">{b.n}</span><span class="g1">{b.text}</span></div> : null}
      {r.heads.map((h, i) => <Head key={h.w} h={h} i={i} on={at === i} typed={at === i ? typed : ''} mute={run.tools.includes('u05')} onPick={() => { if (!h.done && !busy.current) { sfx('tap'); setAt(i); } }} onHint={() => hint(i)} onMute={() => { act(run, L, { t: 'mute', i }); again(); }} />)}
      <button type="button" id="hf" class={cls('fillr tap', at === 'f' && 'headl-on')} style="width:100%;text-align:left" onClick={() => !r.fill && setAt('f')}><span class="b" style="font-family:var(--song);color:var(--ink)">补白</span>{r.fill ? <span><span class="en b">{r.fill.w}</span> {r.fill.zh}</span> : at === 'f' && typed ? <span class="en b">{typed}</span> : <span>一格。什么真词都收，分低。</span>}</button>
    </Scroller>
    <Note note={note} run={run} info={info} />
    <Stick ids={ids} inked={ink} press={ink} bad={bad} width={width - 60} tip={r.n || r.err ? '' : '点下面的铅字，一块块排进来'} onPop={i => { if (!busy.current) { sfx('pop'); setNote(null); setUs(us.filter((_, k) => k !== i)); } }} />
    <div class="hand">{hand.map(h => <Sort key={h.u} id={h.id} fs={fs} gone={us.includes(h.u)} onClick={() => put(h.u)} />)}</div>
    <div class="runkeys">
      <Btn k="line" c="k1" off={!r.swaps && !us.length} onClick={doSwap}>换字 {r.swaps}</Btn>
      {can ? <Btn k="frame" c="k1" onClick={wrap}>收版</Btn> : <Btn k="line" c="k1" off={!us.length} onClick={() => { sfx('pop'); setUs([]); setNote(null); }}>退字</Btn>}
      <Btn c="k2" off={!us.length} onClick={doPrint}>付印</Btn>
    </div>{__WX__ ? null : <div class="wide keytip">数字键拣字，回车付印，退格拿掉一块，上下键换标题。</div>}
    {brief ? <Brief run={run} r={r} onGo={start} /> : null}
    {ev ? <Proof e={ev} onDone={() => closeProof(ev)} /> : null}
    {ask?.e ? <Trial e={ask.e} onDone={doneTrial} /> : null}
    {ask?.tool ? <ToolSheet run={run} id={ask.tool} onClose={() => setAsk(null)} again={again} /> : null}
    {ask?.drawer ? <Drawer run={run} us={us} at={at} onClose={() => setAsk(null)} onUsed={o => { setAsk(null); if (o.check !== undefined) setNote({ t: ['这几块拼不成词。', '是个真词，但不是标题要的。', '对，就是标题要的那个。'][o.check] }); if (o.family) setNote({ t: `${A.lex.tile(o.family.id).f} 的亲戚：${o.family.list.map(x => x.w + ' ' + x.zh).join('，')}` }); if (o.use === 'cast' || o.use === 'change' || o.use === 'fix') { setUs([]); openNext(); } again(); }} /> : null}
  </div>;
}
function Gauge({ run, r }) {
  const pips = (n, m) => <span class="pips">{Array.from({ length: Math.max(m, n) }, (_, i) => <span key={i} class={cls('pip', i < n && 'pip-on')} />)}</span>;
  return <div class="gauge"><div class="gauge-r"><span><span class="gauge-n">{r.score}</span> <span class="gauge-l">/ {r.target} 分{run.adj !== 1 ? (run.adj < 1 ? '（已放宽）' : '（已加码）') : ''}</span></span><span class="gauge-l">标题 {filled(r)}/3　付印{pips(r.plays, RULE.plays)}</span></div><div class="gauge-b"><div class="gauge-f" style={`width:${Math.min(100, (r.score / r.target) * 100)}%`} /></div></div>;
}
function Rack({ run, ev, onTap, onDrawer }) {
  const hit = new Set((ev?.steps || []).map(s => s.src));
  return <div class="rack">{Array.from({ length: RULE.toolSlots }, (_, i) => { const id = run.tools[i]; if (!id) return <span key={i} class="slot slot-0">空</span>; const g = growNow(run, id); return <button type="button" key={id} class={cls('slot tap', hit.has(id) && 'slot-hit')} onClick={() => onTap(id)}><span>{toolOf(id).n}</span>{g ? <span class="slot-g">{g}</span> : null}</button>; })}<button type="button" class="slot slot-c tap" aria-label="抽屉" onClick={onDrawer}><span>抽屉</span><span class="slot-g">{run.cons.length}/{RULE.consSlots}</span></button></div>;
}
function Head({ h, i, on, typed, mute, onPick, onHint, onMute }) {
  const g = headline(h); const o = A.lex.get(h.w); const cue = h.sample || h.cue || h.peek || h.hint; const first = h.hint ? o.g[0][1] : ''; const show = h.done ? h.alt || g.w : typed || (h.hint >= 2 || h.sample ? g.w : first ? first + '…' : '');
  return <div id={'h' + i} class={cls('headl', on && !h.done && 'headl-on')} role="button" tabindex={h.done ? -1 : 0} onClick={onPick}>
    <span class="headl-no">{N3[i]}</span>
    <span class="g1"><span class="headl-s">{g.a}<span class={cls('blank', h.done ? 'blank-ok' : !typed && 'blank-w')}>{show || '　'}</span>{g.e}{g.b}</span>
      <span class="headl-q">{h.done ? <span>{g.zh}</span> : <><PosTag p={h.p} />{h.sample ? <span class="tagp tagn">新词</span> : null}{cue ? <span style="color:var(--ink)">{o.zh}</span> : h.listen ? <span>只给声音，听写</span> : <span>没有中文，凭句子猜</span>}{h.sample ? <span>{how(o) || '照样排字'}</span> : null}</>}</span></span>
    {h.done ? <span class="headl-b"><Ic n="tick" /></span> : <span class="headl-b">{h.listen ? <Ear path={exAudio(h.w)} label="听这句" /> : h.sample || h.hint >= 2 ? null : <button type="button" class="headl-h tap" onClick={e => { e.stopPropagation(); onHint(); }}>{cue ? '提示' : '中文'}</button>}{h.listen ? null : mute && !h.sample && !h.peek && !h.hint && on ? <button type="button" class="s12 tap" onClick={e => { e.stopPropagation(); onMute(); }}>只听</button> : null}</span>}
  </div>;
}
/** 勘误、提示，或者刚拿起那块字的来历 */
function Note({ note, info, run }) {
  if (note?.t) return <div class="note pull" style="padding:6px 2px;flex:none">{note.t}</div>;
  if (note?.miss) { const e = note.miss; const cost = { swap: '扣一次换字。', play: '扣一次付印。', free: '这次不扣。' }[e.cost]; const want = POSN[run.round.heads[e.hi]?.p]; let t; if (e.why === 'pos') t = <span><span class="en b">{e.got.w}</span> 是{POSN[e.got.got]}（{e.got.zh}），这里要{want}。换个词尾。</span>; else if (e.why === 'off') t = <span><span class="en b">{e.got.w}</span>（{e.got.zh}）不是这条标题要的。</span>; else if (e.turned) t = <span>字拣对了，顺序不对：<span class="en b">{e.turned.w}</span> {e.turned.zh}。</span>; else t = <span>没有 <span class="en b">{e.spell}</span> 这个词。{e.near?.length ? <span>像的有 {e.near.map(x => `${x.w} ${x.zh}`).join('，')}。</span> : null}</span>; return <div class="note pull" style="padding:6px 2px;flex:none">{t}{cost}</div>; }
  if (info) { const t = A.lex.tile(info); const z = info[0] === 'h' ? '一段音节，不单独成义' : t.zh; return <div class="fang s14 c2" style="padding:5px 2px;flex:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><span class="en b" style="color:var(--ink)">{t.f}</span>　{kindZh(info)}　{z}{t.fs?.length > 1 ? `　也写作 ${t.fs.filter(x => x !== t.f).slice(0, 4).join('、')}` : ''}</div>; }
  return <div style="height:6px;flex:none" />;
}

/* ---------- 开工单：目标、编辑、生词先猜 ---------- */
function Brief({ run, r, onGo }) {
  const h = r.heads.find(x => x.sample && !x.done); const o = h && A.lex.get(h.w); const known = o && P().cards[lc(o.w)]; const [pick, setPick] = useState(null); const [opts] = useState(() => (o && !known ? guess(A.lex, o, rng(run.seed + run.i)) : null)); const b = bossOf(r, run, A.lex); const said = pick !== null || !opts;
  return <Sheet><div class="row" style="justify-content:space-between"><span class="h2">{roundName(run)}</span><span class="fang">要 <span class="b" style="font:700 24px var(--roman)">{r.target}</span> 分</span></div>
    <div class="fang c2">{r.kind === 'phone' ? '三条标题只给声音。听句子，把缺的词排出来。' : `${cnNum(r.plays)}次付印，三条至少填两条。${r.swaps ? `能换字 ${r.swaps} 次。` : '这轮不能换字。'}`}</div>
    {b ? <div class="plain" style="background:var(--paper)"><div class="row gap12"><Seal t={b.n.slice(0, 2)} k="s" /><div class="g1"><div class="b">{b.n}：「{b.line}」</div><div class="fang c2">{b.text}。</div></div></div></div> : null}
    {o ? <div class="mt12">{!said ? <div><div class="s14 c2 fang">这轮有个新词。先猜猜看，猜错不扣分。</div><div class="row" style="justify-content:center;gap:12px;margin-top:4px"><span class="word word-m">{o.w}</span><Ear path={wordAudio(o.w)} /></div>{o.h ? null : <div class="ct fang c2">{o.g.map(([id, s]) => `${s}（${gloss(id) || '？'}）`).join(' + ')}</div>}{opts.map((x, i) => <button type="button" key={i} class="opt tap" style="width:100%;text-align:left" onClick={() => { sfx(x.ok ? 'seal' : 'tap'); setPick(i); say(wordAudio(o.w)); }}><span class="opt-k">{'ABCD'[i]}</span><span class="g1">{x.zh}</span></button>)}</div>
      : <div>{opts ? <div class={cls('ct b', !opts[pick].ok && 'cp')}>{opts[pick].ok ? '猜中了' : `不是「${opts[pick].zh}」`}</div> : null}<WordCard o={o} brief /></div>}</div> : null}
    <Keys>{said ? <Btn onClick={onGo}>开工</Btn> : <Btn k="text" onClick={() => setPick(opts.findIndex(x => x.ok))}>不猜了，看答案</Btn>}</Keys>
  </Sheet>;
}

/* ---------- 付印之后：清样和算分 ---------- */
function Proof({ e, onDone }) {
  const still = A.plat.still() || !P().set.motion; const [n, setN] = useState(still ? e.steps.length : 1); const done = n >= e.steps.length; const o = e.known ? A.lex.get(e.w) : null; const s = e.steps[Math.min(n, e.steps.length) - 1];
  useEffect(() => { if (done) { if (e.total > 0) sfx(e.coin ? 'coin' : 'seal'); const t = setTimeout(onDone, e.alt || e.shown ? 2600 : 1500); return () => clearTimeout(t); } const t = setTimeout(() => { sfx('tick'); setN(n + 1); }, Math.max(60, 640 / e.steps.length)); return () => clearTimeout(t); }, [n]);
  const lab = x => `${x.n}${x.lead ? ` 铅+${x.lead}` : ''}${x.ink ? ` 墨+${x.ink}` : ''}${x.x ? ` ×${x.x}` : ''}${x.again ? ' 计两遍' : ''}${x.coin ? ` 铜元+${x.coin}` : ''}`;
  return <div class="veil" onClick={() => (done ? onDone() : setN(e.steps.length))}><div class="proofbox">
    <div class="pull"><div class={cls('word', e.w.length > 11 && 'word-m')}>{e.w}</div><div class="row" style="justify-content:center;gap:10px"><PosTag p={e.pos} /><span class="s18 b">{e.zh}</span></div>{o && !o.h ? <div class="fang c2 s15">{how(o)}</div> : null}</div>
    <div class="steps">{e.steps.slice(0, n).map((x, i) => <span key={i} class={cls(i === n - 1 && !done && 'steps-on')}>{lab(x)}</span>)}</div>
    <div class="calc">铅<span class="calc-n">{s.L}</span><span class="calc-x">×</span>墨<span class="calc-n">{s.I}</span>{done ? <><span class="calc-x">=</span><span class="calc-n">{e.total}</span>分</> : null}</div>
    {done && e.fit ? <div class="fang c2 s15 pull">{e.alt ? `也说得通。原稿写的是 ${e.alt.w}（${e.alt.zh}）` : e.shown ? '看着答案排的，不加词性和贴题。明天再来一次。' : e.fixed ? '错词改正，另得 2 铜元' : e.sample ? '新词入盘，过几轮还会来考你' : '贴题'}</div> : done ? <div class="fang c2 s15">进了补白，没有贴题加倍</div> : null}
  </div></div>;
}

/* ---------- 加试 ---------- */
const nuclei = s => { const out = []; const m = s.replace(/[ˌ.]/g, ''); const re = /[aeiouɪʊʌæɔɒɑəɛɜɚɝ]+ː?|l̩|n̩/g; let x; while ((x = re.exec(m))) out.push(x.index); return { n: out.length, at: out.filter(i => i < m.indexOf('ˈ')).length, ok: m.includes('ˈ') }; };
function Trial({ e, onDone }) {
  const o = A.lex.get(e.w); const d = useDetail(o); const k = e.trial.kind; const [pick, setPick] = useState(null); const [q] = useState({}); const R = q.R || (q.R = seedR(3)); useEffect(() => { if (d && q.kind === 'none') onDone(false); }, [d]); if (!d) return null;
  if (!q.kind) { q.kind = k; const st = nuclei(o.us); if (k === 'stress' && (!st.ok || st.n < 2)) q.kind = 'spoken'; if (k === 'antonym' && !d[5].length) q.kind = 'colloc'; if (q.kind === 'colloc' && !d[2].length) q.kind = 'spoken'; if (q.kind === 'spoken' && !P().set.mic) q.kind = 'none';
    if (q.kind === 'stress') q.o = Array.from({ length: st.n }, (_, i) => ({ t: Array.from({ length: st.n }, (_, j) => (i === j ? '●' : '•')).join('  '), ok: i === st.at })); if (q.kind === 'antonym') q.o = R.shuffle([{ t: d[5][0], ok: 1 }, ...R.shuffle([...d[4], ...A.lex.words.filter(x => x.p === o.p && x.c <= 2).slice(0, 80).map(x => x.w)]).filter(x => !d[5].includes(x) && x !== o.w).slice(0, 2).map(t => ({ t, ok: 0 }))]);
    if (q.kind === 'colloc') { const c = R.pick(d[2]); const wrong = []; for (let g = 0; wrong.length < 2 && g < 60; g++) { const x = R.pick(A.lex.words); if (x.p === o.p && !x.zh.includes(o.zh[0]) && x.c <= 3 && !/[A-Z-]/.test(x.w)) wrong.push(x.w); } q.c = c.split('｜'); q.hole = q.c[0].replace(new RegExp(o.w.slice(0, Math.max(3, o.w.length - 2)) + '\\w*', 'i'), '____'); q.o = R.shuffle([{ t: o.w, ok: 1 }, ...wrong.map(t => ({ t, ok: 0 }))]); } }
  if (q.kind === 'none') return null;
  return <Sheet><div class="row" style="justify-content:space-between"><span class="h3">加试 · {toolOf(e.trial.id).n}</span><span class="fang c2">过了 ×{e.trial.x}</span></div>
    {q.kind === 'spoken' ? <div><div class="exen mt8">{d[1][0][0]}</div><div class="exzh">把整句读出来。</div><Speak want={d[1][0][0]} audio={exAudio(o.w)} max={12} simple onDone={r => onDone(r > 0)} /></div>
      : <div><div class="mt8 b">{q.kind === 'stress' ? `${o.w} 重音在第几个音节？` : q.kind === 'antonym' ? `${o.w}（${o.zh}）的反义词？` : <span><span class="en s18">{q.hole}</span>　{q.c[1]}</span>}</div>{q.kind === 'stress' ? <div class="row mt8"><Ear path={wordAudio(o.w)} /></div> : null}{q.o.map((x, i) => <button type="button" key={i} class={cls('opt tap', pick !== null && (x.ok ? 'opt-ok' : pick === i ? 'opt-no' : 'opt-dim'))} style="width:100%;text-align:left" onClick={() => { if (pick !== null) return; sfx(x.ok ? 'coin' : 'wrong'); setPick(i); setTimeout(() => onDone(!!x.ok), x.ok ? 700 : 1600); }}><span class="opt-k">{i + 1}</span><span class="en s18">{x.t}</span></button>)}</div>}
    <Keys><Btn k="text" onClick={() => onDone(false)}>不考了</Btn></Keys></Sheet>;
}

/* ---------- 道具、抽屉 ---------- */
function ToolSheet({ run, id, onClose, again }) { const t = toolOf(id), i = run.tools.indexOf(id), g = growNow(run, id); return <Sheet onClose={onClose}><div class="h2">{t.n}</div><div class="fang s18 mt8">{t.text}</div>{g ? <div class="mt8">已经攒到：{g}</div> : null}<div class="c2 s14 mt8">练的是：{t.skill}</div><Keys><Btn k="line" off={i < 1} onClick={() => { act(run, A.lex, { t: 'move', id, to: i - 1 }); again(); }}>往前挪</Btn><Btn k="line" onClick={() => { act(run, A.lex, { t: 'sell', id }); sfx('coin'); again(); onClose(); }}>卖掉，得 {sellPrice(id)}</Btn></Keys><Keys><Btn onClick={onClose}>知道了</Btn></Keys></Sheet>; }
function Drawer({ run, us, at, onClose, onUsed }) { return <Sheet onClose={onClose}><div class="h2">抽屉</div>{run.cons.length ? run.cons.map((id, k) => { const c = consOf(id); return <div class="setr" key={k}><span class="g1"><span class="b">{c.n}</span><span class="fang c2" style="display:block">{c.text}</span></span><Btn s k="frame" onClick={() => { const o = act(run, A.lex, { t: 'use', id, us, i: typeof at === 'number' ? at : run.round.heads.findIndex(h => !h.done) }, Date.now()); if (!o.ok) { toast(o.why); return; } sfx('set'); onUsed(o); }}>用掉</Btn></div>; }) : <div class="fang c2 mt8">空的。材料房里能买到纸条，用一次少一张。</div>}<Keys><Btn onClick={onClose}>关上</Btn></Keys></Sheet>; }

/* ---------- 采访稿：限时开口 ---------- */
function TalkRound({ run, again }) {
  const r = run.round; const i = r.talk.findIndex(t => t.rate === null); const q = r.talk[i]; if (!q) return null;
  return <div class="page sub"><Top run={run} /><Sect t="采访稿" s={`${q.t}。不判输，开口就有铜元。`} /><div class="s14 c2 ct">第 {i + 1} 问，共 {r.talk.length} 问</div>
    <div class="plain"><div class="fang s18">{q.zh}</div></div><Speak key={i} want={q.en} audio={q.a} free max={20} onDone={(rate, x) => { A.store.stat({ talk: 1, talkMs: x?.ms || 0 }); const o = act(run, A.lex, { t: 'talk', i, rate }, Date.now()); if (o.end) toast(o.good >= 2 ? '采访成稿' : '采访做完了'); sfx('coin'); again(); }} />
    <Keys><Btn k="text" onClick={() => { act(run, A.lex, { t: 'silent' }, Date.now()); again(); }}>现在不方便出声，换成普通稿</Btn></Keys></div>;
}

/* ---------- 材料房 ---------- */
function Shop({ run, again }) {
  const S = run.shop; const [see, setSee] = useState(null); const full = run.tools.length >= RULE.toolSlots; const next = ROUNDS[run.i]; const buy = a => { const o = act(run, A.lex, a, Date.now()); if (!o.ok) { toast(o.why); return; } sfx('coin'); again(); };
  const L = [...run.log].filter(l => l.i === run.i - 1 && l.ok); const b = next.k === 'boss' ? BOSSES[run.boss[next.pg][0]] : null;
  return <div class="page sub"><Top run={run} t="材料房" />
    <div class="plain mt12"><div class="row" style="justify-content:space-between"><span class="b">上一轮过稿</span><Seal t="校讫" k="s" /></div>{L.map((l, i) => <div class="wl" key={i}><span class="wl-e">{l.w}</span><span class="wl-z">{l.zh}　{l.s} 分</span></div>)}</div>
    <Sect t="家伙" s={full ? '架子满了，先卖一件。' : `架子上还能放 ${RULE.toolSlots - run.tools.length} 件。`} r={<Btn s k="line" off={run.coin < S.roll} onClick={() => buy({ t: 'roll' })}>换一批 {S.roll}</Btn>} />
    {S.tools.length ? S.tools.map(id => <Good key={id} n={toolOf(id).n} t={toolOf(id).text} tag={['', '精', '稀'][toolOf(id).r]} c={toolOf(id).c} ok={run.coin >= toolOf(id).c && !full} onBuy={() => buy({ t: 'buy', id })} />) : <div class="fang c2">卖完了。</div>}
    {S.cons.length ? <Sect t="纸条、字模" s="纸条用一次少一张，字模买了马上生效。" /> : null}{S.cons.map(id => <Good key={id} n={consOf(id).n} t={consOf(id).text} c={consOf(id).c} ok={run.coin >= consOf(id).c} onBuy={() => buy({ t: 'cons', id })} />)}
    {S.eq.length ? <Sect t="添设备" s="二选一，整局有效。" /> : null}{S.eq.map(id => <Good key={id} n={equipOf(id).n} t={equipOf(id).text} c={equipOf(id).c} ok={run.coin >= equipOf(id).c} onBuy={() => buy({ t: 'equip', id })} />)}
    <Sect t="手里的" s="点开能卖、能换次序。" /><div class="chips">{run.tools.map(id => <button type="button" key={id} class="chip tap" onClick={() => setSee(id)}>{toolOf(id).n}</button>)}{run.cons.map((id, k) => <button type="button" key={id + k} class="chip tap c2" onClick={() => { if (consOf(id).use === 'loan') { const o = act(run, A.lex, { t: 'use', id }); if (o.ok) { toast('借到 8 铜元，下一轮目标多一成半'); again(); } } else toast(consOf(id).text); }}>{consOf(id).n}</button>)}</div>
    <div class="plain mt20"><span class="b">下一轮：{roundName(run)}</span><span class="fang c2" style="display:block">要 {targetOf(run)} 分。{b ? `签字的是${b.n}：${b.lv[run.boss[next.pg][1] - 1]}。` : next.k === 'phone' ? '标题只给声音。' : next.k === 'talk' ? '开口答三问，不判输。' : ''}</span></div>
    <Keys><Btn onClick={() => { act(run, A.lex, { t: 'leave' }, Date.now()); sfx('page'); A.plat.top(); again(); }}>回去接着排</Btn></Keys>
    {see ? <ToolSheet run={run} id={see} onClose={() => setSee(null)} again={again} /> : null}</div>;
}
const Good = ({ n, t, c, tag, ok, onBuy }) => <div class="setr"><span class="g1"><span class="b">{n}</span>{tag ? <span class="tagp tagn" style="margin-left:8px">{tag}</span> : null}<span class="fang c2" style="display:block;line-height:24px">{t}</span></span><Btn s k={ok ? 'frame' : 'line'} off={!ok} onClick={onBuy}>{c} 元</Btn></div>;

/* ---------- 收场 ---------- */
function settle(run) {
  const p = P(); if (run.done) return run.done; const day = today(), now = Date.now(); const words = {}; for (const l of run.log) if (l.ok && (l.fit || !words[lc(l.w)])) words[lc(l.w)] = { w: l.w, zh: l.zh, s: Math.max(l.s, words[lc(l.w)]?.s || 0), nw: l.nw || words[lc(l.w)]?.nw };
  const o = onRunEnd(p, A.lex, run, day, now); const list = Object.values(words).sort((a, b) => b.s - a.s); run.done = { ...o, list, wrong: run.wrong.slice(), sec: Math.round((now - run.t) / 1000), no: issueNo(p) };
  const pg = (p.paper[day] ||= { w: [], n: Object.keys(p.paper).length, t: '' }); pg.runs = (pg.runs || 0) + 1; for (const x of list) if (!pg.w.some(y => y[0] === x.w)) pg.w.push([x.w, x.zh]); if (run.result === 'win') { pg.win = 1; pg.t = headlineOf(list); } if (!pg.best || run.best.s > pg.best[1]) pg.best = [run.best.w, run.best.s];
  doneJob('run', (now - run.t) / 1000); p.game.run = null; save(true); return run.done;
}
export const headlineOf = l => { const n = l.length; const nw = l.filter(x => x.nw).length; return nw ? `新铸${cnNum(nw)}字，见报${cnNum(n)}字` : `${cnNum(n)}字见报，全是熟面孔`; };
function End({ run }) {
  const [d] = useState(() => settle(run)); const p = P(); const win = run.result === 'win'; useEffect(() => { sfx(win ? 'win' : 'wrong'); }, []); const [see, setSee] = useState(null); const rk = RANKS[p.game.rank - 1];
  const sky = run.round && run.round.score >= run.round.target;
  return <div class="page sub"><Bar x t={win ? '见报' : '拆版'} onBack={() => swap('')} />
    {win ? <div class="ct pull" style="padding:18px 0 4px"><div class="h1 h1-s">{headlineOf(d.list)}</div><div class="fang c2 mt8">八轮全过，头版付印。最高一手：<span class="en b">{run.best.w}</span>，{run.best.s} 分。</div></div>
      : <div class="ct pull" style="padding:18px 0 4px"><div class="h1">{sky ? '开了天窗' : '差一口气'}</div><div class="fang c2 mt8">{roundName(run)}，{sky ? '分够了，标题没填满两条' : `要 ${run.round.target} 分，排到 ${run.round.score} 分`}。版拆了，学过的字都留着。</div></div>}
    <div class="plain">{run.practice ? <div class="fang">试印，不计段位分。</div> : <div><div class="row" style="justify-content:space-between"><span class="b">{rk.n}</span><span>{d.d >= 0 ? `+${d.d}` : d.d} 分，现在 {p.game.pts} / {LADDER.exam}</span></div><div class="prog mt8"><div class="prog-f" style={`width:${Math.min(100, p.game.pts)}%`} /></div>{d.down ? <div class="note mt8">零分再输，降一班，从 {LADDER.back} 分攒起。最高段位的章还是你的。</div> : null}{d.back ? <div class="mt8">攒回来了，官复{rk.n}。</div> : null}{d.up ? <div class="mt8 b">分满了，可以报考{RANKS[p.game.rank]?.n}。</div> : null}</div>}</div>
    {d.fresh.length ? <div class="plain"><div class="b">新添家伙</div>{d.fresh.map(id => <div key={id} class="fang mt8"><span class="b" style="font-family:var(--song)">{toolOf(id).n}</span>　{toolOf(id).text}</div>)}</div> : null}
    {d.wrong.length ? <><Sect t="勘误" s="这几个还没排对，下局先来。" />{d.wrong.map(w => { const o = A.lex.get(w); return o ? <button type="button" key={w} class="wl tap" style="width:100%" onClick={() => setSee(o)}><span class="wl-e cp">{o.w}</span><span class="wl-z">{o.zh}</span></button> : null; })}</> : null}
    <Sect t="今日排出" s={`${d.list.length} 个词，点开看字卡。`} />{d.list.map(x => { const o = A.lex.get(x.w); return <button type="button" key={x.w} class="wl tap" style="width:100%" onClick={() => o && setSee(o)}><span class="wl-e">{x.w}{x.nw ? <span class="tagp tagn" style="margin-left:6px;vertical-align:2px">新</span> : null}</span><span class="wl-z">{x.zh}</span></button>; })}
    <Keys>{d.up && !run.practice ? <Btn onClick={() => swap('exam')}>去报考</Btn> : <Btn onClick={() => { swap('press'); }}>再开一局</Btn>}<Btn k="frame" onClick={() => swap('')}>回头版</Btn></Keys>
    {see ? <Sheet mid onClose={() => setSee(null)}><WordCard o={see} auto /><Keys><Btn onClick={() => setSee(null)}>合上</Btn></Keys></Sheet> : null}</div>;
}

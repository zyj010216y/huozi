// 头版：竖排报头和头条，今日要目，一篇英文，招考告白。

import { A, cls, go, sfx, today, useStore, useData, dateEn, dateZh, moon, dayDate, cnNum, issueNo } from '../ctx.js';
import { Btn, Idx, Ear, Sect } from '../kit.jsx';
import { today as jobs, allDone } from '../../core/plan.js'; import { dueList } from '../../core/queue.js'; import { counts } from '../../core/memory.js'; import { examGate } from '../../core/ladder.js'; import { RANKS } from '../../core/game-data.js'; import { roundName } from '../../core/game.js';
import { pickRead } from './read.jsx'; import { pickScene, voiceDue } from './talk.jsx';
export const Tabs = ({ at }) => <nav class="tabs"><div class="tabs-in">{[['', '今日'], ['press', '排字房'], ['case', '字盘'], ['house', '本馆']].map(([k, t]) => <button type="button" key={k} class={cls('tab tap', at === k && 'tab-on')} aria-current={at === k ? 'page' : undefined} onClick={() => { if (at !== k) { sfx('page'); go(k); } }}>{t}</button>)}</div></nav>;
/** 头条按他自己的近况写。每行最多八个字，第二行最多七个 */
function news(p, day) {
  const G = p.game, n = counts(p), due = dueList(p, day).length, y = p.paper[day - 1], t = p.paper[day]; const first = !G.runs && !n.all; const last = (G.last || [])[(G.last || []).length - 1];
  if (first) return { a: '活字报今日开张', b: '学徒一人上工', c: '先排八轮，好坏不论', t: '本馆讯', p: '本馆今日开张，收学徒一名。今天的活列在下面，做完一样勾掉一样。字认错了不要紧，排字房向来是错了拆，拆了再排。' };
  if (allDone(p, day)) return { a: '今日活计做完', b: '机器可以歇了', c: `本日过手${cnNum(t?.w?.length || 0)}字`, t: '本馆晚讯', p: `今天的活全做完了。这张报已经装进合订本，是第${cnNum(Object.keys(p.paper).length)}号。愿意接着排也行，不排也不算旷工，字在盘里等着，明天再擦。` };
  if (examGate(p).ok) return { a: '段位分已攒满', b: '今日可以报考', c: `考过便升${RANKS[G.rank]?.n}`, t: '本馆讯', p: `段位分满一百，记牢的词也够数，今天就能报考。读十二题，听八题，说四题。考不过不扣分，明天再来。` };
  if (due >= 12) return { a: `${cnNum(due)}字等着回炉`, b: '再放就要忘了', c: '先排字，再擦字', t: '字盘急讯', p: `字盘清点，${cnNum(due)}个字颜色发暗，再不擦就认不出了。排一局能救回十几个，剩下的用擦字，一个几秒。忘得越久，救回来加的铅越多。` };
  if (y?.win) return { a: `昨日${cnNum(y.w.length)}字见报`, b: '头版顺利付印', c: y.best ? `最高一手 ${y.best[0]}` : '编辑三位都签了字', t: '本馆讯', p: `昨天八轮全过，头版照登。${y.best ? `最高一手是 ${y.best[0]}，${y.best[1]} 分。` : ''}今天的编辑换了人，脾气也换了，照昨天的排法未必过得去。` };
  if (last === 0 && G.runs) return { a: '上一版拆了', b: '学过的字都在', c: '排错的字今天先来', t: '本馆讯', p: `上一局没过稿，整版拆掉。拆的是版，不是字：${cnNum(n.all)}个字都还在盘里。上回排错的几个，今天先摆到你手边。` };
  if (n.stored >= 10) return { a: `入库已有${cnNum(n.stored)}字`, b: '两周内忘不掉', c: `见过的共${cnNum(n.all)}字`, t: '字盘清点', p: `入库，是说隔开两天都想对过，两周之内忘不掉。盘里见过的有${cnNum(n.all)}个字，入库的${cnNum(n.stored)}个。今天再添几个新的，旧的照例先擦。` };
  return { a: '今日照常开工', b: `盘中存${cnNum(n.all)}字`, c: due ? `${cnNum(due)}个字该擦了` : '没有快忘的字', t: '本馆讯', p: `今天的活列在下面。先排一局，把快忘的字救回来，再学一样新的。做不完也没关系，字盘会记得停在哪里。` };
}
export function Front() {
  const p = useStore(), day = today(), d = dayDate(day); const N = news(p, day), J = jobs(p, day); const data = useData('articles', 'scenes', 's'); const art = data ? pickRead(p, data[0], data[2]) : null, sc = data ? pickScene(p, data[1]) : null; const run = p.game.run; const g = examGate(p); const left = J.filter(j => !j.done).reduce((n, j) => n + j.m, 0);
  const to = j => ({ run: () => go(run ? 'run' : 'press'), rub: () => go('rub'), new: () => go('learn'), gram: () => go('gram/next'), wire: () => go('wire/next'), talk: () => go('scene/' + (sc?.id || 's01')), read: () => go('read/' + (art?.id || 'a01')) })[j.k]();
  return <div class="page front"><div class="folio"><span class="folio-en">{dateEn(d)}<span class="folio-moon">{moon(d) ? ` — ${moon(d)}` : ''}</span></span><span class="folio-r">第一版</span></div>
    <div class={cls('fore', (N.a.length > 8 || N.b.length > 7) && 'lead-3')}><div class="fore-in" /><div class="lead"><div><div class="lead-1">{N.a}</div><div class="lead-1 lead-1b">{N.b}</div></div><div class="lead-2">{N.c}</div><div class="lead-p"><span class="b">【{N.t}】</span>{N.p}</div></div>
      <div class="plate"><div class="plate-t" role="img" aria-label="活字报" /><div class="plate-e">The Movable Type</div><div class="plate-l">第{cnNum(issueNo(p) - (p.paper[day] ? 1 : 0) || 1)}号</div><div class="plate-l">今日一张</div></div></div>
    <div class="jobs">{__WX__ ? null : <div class="wide"><Sect t="今日的活" s="做完一样，勾掉一样。" /></div>}{run ? <Idx t="台上那一版" s={run.phase === 'round' ? roundName(run) : ''} r="接着排" onClick={() => go('run')} /> : null}{J.map((j, i) => <Idx key={i} t={j.n} s={j.d} r={j.done ? '已毕' : `${cnNum(j.m)}分`} done={j.done} onClick={() => to(j)} />)}
      {voiceDue(p) ? <Idx t="留声" s={voiceDue(p) === 1 ? '录一段，三个月后好对比' : '又到日子，再录一遍'} r="一分" onClick={() => go('voice')} /> : null}{J.length ? <div class="rt fang c2 s14" style="padding:2px 0 6px">{left ? `今天还剩约${cnNum(left)}分钟` : '今天的活做完了'}</div> : null}</div>
    {art ? <div class="story"><div class="story-t">{art.en}</div><div class="story-s">{art.zh}</div><div class="story-b"><div class="story-p">{art.p[0][0]}</div>{__WX__ ? null : art.p.slice(1, 6).map((x, i) => <div class="story-p wide" key={i}>{x[0]}</div>)}</div><div class="row" style="justify-content:space-between"><Ear path={`read/${art.id}-0`} label="听这一段" /><Btn k="text" onClick={() => go('read/' + art.id)}>转第四版，读完</Btn></div></div> : null}
    <div class="ad">{g.ok ? <><div class="ad-t">招考</div><div class="ad-p">{RANKS[p.game.rank]?.n}一名<br />读听说三场，今天就能考</div><Btn k="text" onClick={() => go('exam')}>去报考</Btn></> : sc ? <><div class="ad-t">会客室</div><div class="ad-p">今日接待：{sc.zh}<br />{sc.goal}</div><Btn k="text" onClick={() => go('scene/' + sc.id)}>进去坐坐</Btn></> : <div class="ad-t">活字报</div>}</div>
    <div class="dept"><Sect t="各版" s="想练哪样，直接进。" /><Idx t="擦字" s="快忘的词，一个几秒"  r="随时" onClick={() => go('rub')} /><Idx t="领字" s="新词一个个认" r="随时" onClick={() => go('learn')} /><Idx t="版式" s="四十八课语法" r={Object.keys(p.gram).length ? `学了${cnNum(Object.keys(p.gram).length)}课` : '没上过'} onClick={() => go('grams')} /><Idx t="收电" s="听故事、听写、口音、辨音" r="四样" onClick={() => go('wire')} /><Idx t="采访" s="三十六个场景开口说" r={Object.values(p.talk).some(t => t.role) ? `谈成${cnNum(Object.values(p.talk).filter(t => t.role).length)}处` : '没去过'} onClick={() => go('scenes')} /><Idx t="读报" s="二十四篇，点词就查" r={Object.keys(p.read).length ? `读了${cnNum(Object.keys(p.read).length)}篇` : '没读过'} onClick={() => go('reads')} /></div>
    <div class="ct fang c3 s14 mt32 foot">{dateZh(d)}　{RANKS[p.game.rank - 1].n}{p.name === '排字学徒' ? '' : `　${p.name}`}　排印</div></div>;
}

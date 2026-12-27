// 本馆：段位、合订本、收藏、启事（设置）、档案、科学说明、致谢、隐私、模型密钥。
import { useState, useEffect } from 'preact/hooks';
import { A, cls, go, swap, save, sfx, today, toast, useStore, cnNum, zhNum, dayDate, dateZh, dateEn, dateShort } from '../ctx.js';
import { Btn, Keys, Bar, Mast, Sect, Idx, Seg, Sw, Sheet, Seal, WordCard } from '../kit.jsx';
import { RANKS, TOOLS, ALBUMS, BOSSES } from '../../core/game-data.js'; import { progress, open as isOpen, need } from '../../core/ladder.js'; import { counts } from '../../core/memory.js'; import { MODELS, chat, explain, listUrl, names } from '../../core/ai.js'; 
export function House() {
  const p = useStore(), G = p.game, c = counts(p), S = Object.values(p.stat); const sum = k => S.reduce((n, s) => n + (s[k] || 0), 0); const set = progress(p, A.lex); const days = Object.keys(p.done).length;
  return <div class="page"><Mast t="本馆" e="The House" l={`Est. ${dateEn(new Date(p.made)).replace(/^\S+ /, '')}`} r="第四版" />
    <div class="two"><div class="two-a"><div class="row gap12 mt12"><Seal t={RANKS[G.rank - 1].n} k="solid" /><div class="g1"><div class="h2">{p.name}</div><div class="fang c2">{RANKS[G.rank - 1].n}{(G.top || 1) > G.rank ? `，最高做到${RANKS[G.top - 1].n}` : ''}。开了 {G.runs} 局，见报 {G.wins} 回。</div></div></div>
    <div class="row ct mt12" style="padding:10px 0;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule)">{[['上工', days, '天'], ['过手', c.all, '字'], ['用时', Math.round(sum('sec') / 60), '分钟'], ['开口', sum('talk'), '次']].map(([t, v, u], i) => <div key={t} class="g1" style={i ? 'border-left:1px solid var(--rule-soft)' : ''}><div class="s14 c2">{t}</div><div><span class="en b" style="font-size:26px;line-height:32px">{v}</span> <span class="s12">{u}</span></div></div>)}</div>
    <Sect t="收藏" s="八套，学到了才有。" />{ALBUMS.map(a => { const s = set[a.id]; return <Idx key={a.id} t={a.n} r={`${s[0]} / ${s[1]}`} onClick={() => go(a.id === 's8' ? 'papers' : 'albums/' + a.id)} />; })}</div>
    <div class="two-b"><Sect t="计划" s="" /><Idx t="我的计划" s={p.plan ? `每天 ${p.plan.mins} 分钟，${p.plan.news} 个新词` : ''} r="看看" onClick={() => go('plan')} /><Idx t="留声" s="同一段话，隔一个月再录一遍" r={p.voice?.length ? `${p.voice.length} 段` : '还没录'} onClick={() => go('voice')} />{__AI__ ? <Idx t="会客先生" s="接上你自己的 AI，陪你聊" r={A.store.key.get()?.key ? '已接上' : '没接'} onClick={() => go('ai')} /> : null}
    <Sect t="馆务" s="" /><Idx t="本馆启事" s="规则一条条写明，都能关" r="设置" onClick={() => go('settings')} /><Idx t="学徒名册" s="换人、备份、搬家" r={`${A.store.list().length} 人`} onClick={() => go('profiles')} /><Idx t="为什么这么教" s="研究怎么说，哪些不灵" r="几分钟" onClick={() => go('about')} /><Idx t="隐私" r="很短" onClick={() => go('privacy')} /><Idx t="致谢与许可" r="来源" onClick={() => go('credits')} /></div></div></div>;
}
/* ---------- 启事：每条机制写明白，都能关 ---------- */
const RULES = [
  ['rankLoss', '输了扣段位分', '关掉：输了不扣，赢了只加一半。'], ['cooldown', '连输保护', '连输两局劝你试印，三局停二十分钟。关掉第二天才生效，免得上头时乱关。'], ['clock', '计时', '八秒内排对有奖，有的编辑限时。关掉就都不算时间，限时的编辑改成少一次换字。'],
  ['quota', '行情', '最近赢多了目标抬一点，输多了降一点，最多一成半。关掉就用标准目标。'], ['collect', '逐件解锁', '家伙要学到相应的本事才开。关掉：五十件全开。'], ['mic', '开口题', '采访稿、加试、考试里要不要出声。关掉就都换成不出声的题。'], ['asr', '机器听写', '说完自动比对。要用浏览器自带的识别，声音会送到浏览器厂家那里。关掉就只录音，自己听。'],
];
const FEEL = [['sound', '排字声', ''], ['haptic', '震动', ''], ['motion', '动画', '关掉以后只淡入淡出。'], ['autoplay', '自动发音', '排对一个词就念一遍。']];
export function Settings() {
  const p = useStore(), s = p.set; const set = (k, v) => { s[k] = v; if (k === 'cooldown' && !v) p.game.guardOff = today(); save(true); };
  return <div class="page sub"><Bar t="本馆启事" />
    <Sect t="看和听" s="" /><Row t="日夜班" d="夜班底色是黑的。"><Seg v={s.theme} o={[['auto', '随手机'], ['day', '日'], ['night', '夜']]} onPick={v => set('theme', v)} /></Row><Row t="口音" d="单词念哪一种。例句和对话有好几种声音。"><Seg v={s.accent} o={[['us', '美'], ['uk', '英']]} onPick={v => set('accent', v)} /></Row><Row t="字号" d="整页放大。排字盘不变。"><Seg v={s.size} o={[[1, '标准'], [2, '大']]} onPick={v => set('size', v)} /></Row>{FEEL.map(([k, t, d]) => <Row key={k} t={t} d={d}><Sw on={s[k]} label={t} onClick={() => set(k, s[k] ? 0 : 1)} /></Row>)}
    <Sect t="规矩" s="让你想接着玩的几样，都写在这儿。" />{RULES.filter(x => A.plat.rec.asr || x[0] !== 'asr').map(([k, t, d]) => <Row key={k} t={t} d={d}><Sw on={s[k] ?? (k === 'asr' ? (A.plat.rec.both ? 1 : 0) : 1)} label={t} onClick={() => set(k, (s[k] ?? (k === 'asr' && !A.plat.rec.both ? 0 : 1)) ? 0 : 1)} /></Row>)}
    <div class="plain fang c2 s15">这里没有连续打卡，断几天不罚。也没有碰运气的东西，每样怎么得，图鉴里都写着。</div>
    <Sect t="记性" s="想把词记多牢。" /><Row t="目标记住率" d="越高越牢，每天要擦的字也越多。九成是合算的一档。"><Seg v={s.retention} o={[[0.85, '85%'], [0.9, '90%'], [0.93, '93%']]} onPick={v => set('retention', v)} /></Row><Idx t="每天几分钟、想练什么" r="改计划" onClick={() => go('plan')} /></div>;
}
const Row = ({ t, d, children }) => <div class="setr"><span class="g1"><span class="b">{t}</span>{d ? <span class="fang c2 s14" style="display:block">{d}</span> : null}</span>{children}</div>;
/* ---------- 名册 ---------- */
export function Profiles() {
  const p = useStore(); const [nm, setNm] = useState(''); const [del, setDel] = useState(null); const L = A.store.list(); const web = A.plat.kind === 'web'; const [box, setBox] = useState(null);
  const out = async () => { const txt = A.store.exportText(); const d = new Date(); const ok = await A.plat.saveFile(`活字报-${p.name}-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`, txt); if (ok) { p.exported = today(); save(true); toast('已经导出，自己收好'); } else if (ok === false) toast(await A.plat.copy(txt) ? '文件发不出去，档案文字已复制，找个地方贴好' : '这台设备导不出去'); };
  const take = t => { const had = !!A.store.P; try { A.store.importText(t.trim()); toast('档案搬进来了'); setBox(null); if (!had) swap(''); } catch (e) { toast(e.message); } }; const into = async () => { const t = await A.plat.pickFile(); if (t) take(t); };
  const paste = <div><textarea class="inp area" value={box || ''} placeholder="把档案文字整段贴进来" onInput={e => setBox(e.target.value)} /><Keys>{p ? <Btn k="line" onClick={() => A.plat.copy(A.store.exportText()).then(ok => toast(ok ? '档案文字已复制' : '复制不了'))}>复制我的档案</Btn> : null}<Btn off={!box} onClick={() => take(box)}>贴好了，导入</Btn></Keys></div>;
  if (!L.length) return <div class="page sub"><Bar t="我有档案" onBack={() => swap('onboard')} /><div class="para mt12">进度、段位、报纸都在那份档案里，搬进来就能接着排。</div>{web ? <><Sect t="贴文字" s="在别处复制过档案的，贴这儿。" />{paste}</> : null}<Sect t="选文件" s="导出过文件的，从这儿拿。" /><Keys><Btn k="frame" onClick={into}>选一份档案文件</Btn></Keys></div>;
  return <div class="page sub"><Bar t="学徒名册" onBack={p ? null : () => swap('onboard')} />{L.map(x => <div class="setr" key={x.id}><span class="g1"><span class="b">{x.name}</span>{p?.id === x.id ? <span class="tagp tagn" style="margin-left:8px">在班</span> : null}</span>{p?.id === x.id ? null : <Btn s k="line" onClick={() => { A.store.open(x.id); swap(''); }}>换他上班</Btn>}<Btn s k="text" onClick={() => setDel(x)}>除名</Btn></div>)}
    <Sect t="添人" s="各学各的，互不相干。" /><div class="row gap8"><input class="inp g1" value={nm} maxlength={10} placeholder="名字" onInput={e => setNm(e.target.value)} /><Btn s k="frame" off={!nm.trim()} onClick={() => { A.store.create(nm.trim()); swap('onboard'); }}>添上</Btn></div>
    <Sect t="搬家" s="档案只在这台设备上，换设备靠它。" /><div class="fang c2">导出一份文件，在另一台设备上导入，进度就过去了。隔一阵导一份，也算备份。{p?.exported ? `上次导出：${dateShort(dayDate(p.exported))}。` : ''}</div><Keys>{p ? <Btn k="frame" onClick={out}>导出档案</Btn> : null}<Btn k="line" onClick={into}>导入档案</Btn></Keys>{web ? <Btn k="text" onClick={() => setBox(box === null ? '' : null)}>没法选文件？贴文字也行</Btn> : null}{box !== null ? paste : null}
    {del ? <Sheet mid onClose={() => setDel(null)}><div class="h2">把{del.name}除名？</div><div class="fang mt8">他的字、段位、报纸会从这台设备上删掉，找不回来。要留就先导出。</div><Keys><Btn k="line" onClick={() => { A.store.remove(del.id); setDel(null); if (!A.store.P) swap('onboard'); }}>删掉</Btn><Btn onClick={() => setDel(null)}>留着</Btn></Keys></Sheet> : null}</div>;
}
/* ---------- 合订本 ---------- */
export function Papers() { const p = useStore(); const D = Object.keys(p.paper).map(Number).sort((a, b) => b - a); return <div class="page sub"><Bar t="合订本" r={`${D.length} 张`} />{D.length ? D.map((d, i) => <Idx key={d} t={`第${cnNum(D.length - i)}号`} s={p.paper[d].t || `${p.paper[d].w.length}字过手`} r={dateShort(dayDate(d))} onClick={() => go('paper/' + d)} />) : <div class="ct fang c2" style="padding:64px 0">还没有报。排一局，或者领几个字，当天就有一张。</div>}<div class="fang c3 s14 ct mt20">不要求天天来。隔多久都接着装。</div></div>; }
export function PaperPage({ arg }) {
  const p = useStore(), d = +arg, g = p.paper[d]; const [see, setSee] = useState(null); if (!g) return <div class="page sub"><Bar t="合订本" /><div class="ct fang c2" style="padding:60px 0">这天没有出报。</div></div>; const no = Object.keys(p.paper).map(Number).filter(x => x <= d).length; const half = Math.ceil(g.w.length / 2), st = p.stat[d] || {}, dn = p.done[d] || {};
  return <div class="page sub"><Bar t={`第${cnNum(no)}号`} /><div class="paper"><div class="paper-h"><span class="paper-n" role="img" aria-label="活字报" /><span class="rt s12">{dateZh(dayDate(d))}<br />第{cnNum(no)}号</span></div><div class="folio-en ct" style="border-bottom:1px solid var(--rule);line-height:24px">{dateEn(dayDate(d))}</div>
    <div class="h1 ct" style="padding:16px 0 4px;font-size:28px;line-height:38px">{g.t || (g.runs ? '版拆了，字留下' : `新领${cnNum(g.w.length)}字`)}</div>{g.best ? <div class="ct fang c2">最高一手 <span class="en b">{g.best[0]}</span>，{g.best[1]} 分</div> : null}<div class="dash" />
    <div class="cols">{[g.w.slice(0, half), g.w.slice(half)].map((l, i) => <div class="col" key={i}>{l.map(x => <button type="button" key={x[0]} class="tap" style="display:block;width:100%;text-align:left;padding:3px 0" onClick={() => setSee(A.lex.get(x[0]))}><span class="en b" style="font-size:17px">{x[0]}</span><span class="fang c2 s14" style="display:block;line-height:18px">{x[1]}</span></button>)}</div>)}</div>
    <div class="hr" /><div class="fang s14 c2">当日：排字 {st.print || 0} 手，排错 {st.miss || 0} 手，{dn.nw ? `新词 ${dn.nw} 个，` : ''}开口 {st.talk || 0} 次，用时 {Math.round((st.sec || 0) / 60)} 分钟。{[['gram', '版式'], ['wire', '收电'], ['talk', '采访'], ['read', '读报']].filter(([k]) => dn[k]).map(([k, t]) => `${t} ${dn[k]} 次`).join('，')}{['gram', 'wire', 'talk', 'read'].some(k => dn[k]) ? '。' : ''}</div></div>
    {see ? <Sheet mid onClose={() => setSee(null)}><WordCard o={see} auto /><Keys><Btn onClick={() => setSee(null)}>合上</Btn></Keys></Sheet> : null}</div>;
}
/* ---------- 图鉴 ---------- */
export function Albums({ arg: id }) {
  const p = useStore(), L = A.lex, set = progress(p, L), a = ALBUMS.find(x => x.id === id) || ALBUMS[2]; const s = set[a.id]; useEffect(() => { if (id === 's1' || id === 's2') swap('case'); if (id === 's6') swap('scenes'); }, [id]); const RN = ['普通', '精良', '稀有', '传世'];
  return <div class="page sub"><Bar t={a.n} r={`${s[0]} / ${s[1]}`} /><div class="fang c2 mt12">{a.how}</div>
    {a.id === 's3' ? [0, 1, 2, 3].map(r => <div key={r}><Sect t={RN[r]} s="" />{TOOLS.filter(t => t.r === r).map(t => { const o = isOpen(p, t, set), n = need(p, t, set); return <div class="setr" key={t.id} style={o ? '' : 'color:var(--ink-3)'}><span class="g1"><span class="b">{t.n}</span><span class="fang" style="display:block;line-height:24px">{t.text}</span>{o ? null : <span class="s14 fang" style="display:block">怎么开：{n[2]}（{n[0]} / {n[1]}）</span>}</span>{o ? <Seal t="在架" k="s" /> : null}</div>; })}</div>) : null}
    {a.id === 's4' ? Object.entries(BOSSES).map(([k, b]) => <div class="setr" key={k}><span class="g1"><span class="b">{b.n}</span><span class="fang c2" style="display:block">「{b.line}」{b.lv[0]}。</span></span>{p.game.bosses[k] ? <Seal t="已签" k="s" /> : <span class="c3 s14">未签</span>}</div>) : null}
    {a.id === 's5' ? <div class="ct mt20"><div class="chips" style="justify-content:center">{Array.from({ length: 12 }, (_, i) => <span key={i} class={cls('chip', i < s[0] && 'chip-on')}>{zhNum(i + 1)}更</span>)}</div></div> : null}
    {a.id === 's7' ? (Object.entries(p.game.wrong || {}).length ? Object.entries(p.game.wrong).map(([w, d]) => { const o = L.get(w); return o ? <Idx key={w} t={o.w} s={o.zh} r={d.length >= 3 ? '改正入柜' : `改对 ${d.length} / 3 天`} onClick={() => go('word/' + encodeURIComponent(o.w))} /> : null; }) : <div class="ct fang c2" style="padding:48px 0">柜子空着。排错过的词会进来。</div>) : null}</div>;
}
/* ---------- 模型密钥 ---------- */
export function AiSet() {
  useStore(); const cur = A.store.key.get() || { id: 'deepseek', key: '', url: '', model: '' }; const [k, setK] = useState(cur); const [st, setSt] = useState(''); const [L, setL] = useState(null); const [busy, setBusy] = useState(false); const m = MODELS.find(x => x.id === k.id) || MODELS[0]; const url = k.id === 'custom' ? k.url : m.url, model = k.model || m.model; const good = k.key && /^https?:\/\/\S+$/.test(url) && !busy, ok = good && model;
  const look = async () => { const r = await A.plat.get(listUrl(url), { authorization: 'Bearer ' + k.key }); const n = r.status === 200 ? names(r.json) : []; setL(n); return [n, r.status]; };
  const ask = async () => { setBusy(true); setSt('正在问……'); const [n, s] = await look(); setSt(n.length ? '点一个，再按下面的键试。' : s === 200 ? '这家没给清单，去它的后台看模型名。' : explain(s)); setBusy(false); };
  const test = async () => { setBusy(true); setSt('正在试……'); const r = await chat(A.plat.post, { ...k, url, model }, [{ role: 'user', content: 'Say "ready" and nothing else.' }]); const t = r.json?.choices?.[0]?.message?.content;
    if (r.status === 200 && t) { A.store.key.set({ ...k, url: k.id === 'custom' ? url : '', model: model === m.model ? '' : model }); setL(null); setSt('通了。去采访里找一个场景，就能和它聊。'); sfx('seal'); save(); }
    else { const e = r.json?.error?.message || r.json?.message; const [n] = r.status === 400 || r.status === 404 ? await look() : [[]]; setSt(explain(r.status) + (e ? `（${String(e).slice(0, 80)}）` : '') + (n.length ? '也可能是模型改名了，下面是这家现在有的，点一个再试。' : '')); } setBusy(false); };
  const inp = (o, f) => <input class="inp mt12" autocapitalize="off" autocorrect="off" spellcheck={false} {...o} onInput={e => { setK({ ...k, [f]: e.target.value.trim() }); setSt(''); }} />;
  return <div class="page sub"><Bar t="会客先生" /><div class="fang mt12">接上你自己的 AI 模型，它就能照场景跟你对话，专挑你学过的词来问，说错了顺手改。不接也不耽误别的。</div>
    <Sect t="哪一家" s="兼容 OpenAI 格式的都行。" /><div class="chips">{MODELS.filter(x => (__WX__ ? 1 : !x.noWeb)).map(x => <button type="button" key={x.id} class={cls('chip tap', k.id === x.id && 'chip-on')} onClick={() => { sfx('tap'); setK({ ...k, id: x.id, model: '', url: '' }); setSt(''); setL(null); }}>{x.n}</button>)}</div>
    {k.id === 'custom' ? inp({ placeholder: '接口地址，以 /chat/completions 结尾', value: k.url }, 'url') : null}{inp({ type: 'password', autocomplete: 'off', placeholder: '密钥（API key）', value: k.key }, 'key')}{inp({ placeholder: m.model ? `模型名，空着就用 ${m.model}` : '模型名', value: k.model }, 'model')}
    {st ? <div class="note mt12">{st}</div> : null}{L?.length ? <div class="chips mt12">{L.map(n => <button type="button" key={n} class={cls('chip en tap', model === n && 'chip-on')} onClick={() => { sfx('tap'); setK({ ...k, model: n }); }}>{n}</button>)}</div> : null}
    <Keys>{cur.key ? <Btn k="line" onClick={() => { A.store.key.set(null); setK({ ...k, key: '' }); setL(null); setSt('密钥已从这台设备删掉。'); }}>删掉密钥</Btn> : null}<Btn off={!ok} onClick={test}>{cur.key ? '再试一下' : '试一下，通了就存'}</Btn></Keys><Btn k="text" off={!good} onClick={ask}>看这家现在有哪些模型</Btn>
    <div class="plain fang c2 s15 mt12">密钥只存在这台设备里，不进档案，也不会跟着导出。对话直接发给你选的那一家，花的是你账户里的钱：聊十分钟通常几分钱。别在公用电脑上存。</div></div>;
}
/* ---------- 为什么这么教 ---------- */
const WHY = [
  ['靠词尾认词性，词性就是位置', '看见 -tion 知道是名词，名词站在动词前后；看见 -able 知道是形容词，站在名词前面。每条标题都在练这个：填什么词性，句子才立得住。语法课讲的也是位置。'],
  ['词根法有用，但没有传说中那么神', '汇总很多实验，学词根词缀对记单词帮助偏小。中国大学生的一次对照里，它并不比自己原来的办法好。它真正强的是拆新词：碰到没见过的词，能猜个八九。所以头两级词根只当个钩子，从中级起才加重。'],
  ['自己想出来，比看十遍管用', '每次排字都是在回忆。想不起来再看，也比直接看记得牢。新词先猜一下，猜错了反而记得更清楚。'],
  ['隔开来复习', '每个词按你自己的记性排下次的日子，快忘的时候才拿出来。用的是公开的 FSRS-6 算法。目标是记住九成。当天想对一两次就停，多刷没用。'],
  ['像的词不放一起学', '同一个词根的、长得像的，一次只进一个，前一个牢了再来下一个。放一起学，容易串。'],
  ['听：原速，不给字幕，再给，再不给', '先硬听一遍，看着英文听一遍，再不看听一遍。中文最后才给。口音换着来，录音里有十来种。'],
  ['说：先听，再照着说，最后限时自己说', '同一个话题连说三遍，一遍比一遍短。说不出口的时候，有几句救场的话先背下来。'],
  ['玩法只负责让你坐下来', '排一局八九分钟，只复习十来个词，比翻卡慢。它的好处是你愿意开。所以每天另配几分钟擦字，把剩下的补上。'],
];
export function About() { const p = useStore(); return <div class="page sub"><Bar t="为什么这么教" />{WHY.map(([t, d]) => <div key={t}><div class="h3 mt20">{t}</div><div class="para">{d}</div></div>)}<Sect t="别指望" s="说在前头。" /><div class="para">三个月到不了流利。每天二十分钟，三个月大约认得三四百个新词，熟话题能聊几分钟。每天一小时，能翻三倍。想听懂快聊，要更久。</div><div class="para">开口最后还是得跟人说。这里能把你练到敢开口，练不到不用人。</div>{p?.plan ? null : <Keys><Btn onClick={() => swap('')}>知道了</Btn></Keys>}</div>; }
/* ---------- 隐私、致谢 ---------- */
export const Privacy = () => <div class="page sub"><Bar t="隐私" />{[['你的进度在哪', __WX__ ? '全存在这台手机的微信里。没有账号，没有服务器，我们看不到。删掉小程序，或者清掉微信的存储，进度就没了，所以隔一阵导出一份。' : '全存在这台设备的浏览器里。没有账号，没有服务器，我们看不到。清掉浏览器数据就没了，所以隔一阵导出一份。苹果手机上，网页七天没打开会被系统清掉，加到主屏幕就不会。'], ['录音', `只在你按下话筒时录，不上传。平时录的离开那一页就没了；“留声”那几段会存在这台设备上，随时能删。${__WX__ ? '' : '开着“机器听写”时，声音会交给浏览器自带的识别服务，那是浏览器厂家的，关掉就不会。'}`], ...(__AI__ ? [['AI 陪聊', '只有你自己填了密钥才会用到。对话直接从你的设备发给你选的那家公司，按他们的规矩处理。']] : []), ['统计', `没有统计代码，没有广告，没有第三方脚本。${__WX__ ? '录音和配图' : '网页'}放在 GitHub Pages 上，GitHub 会记下访问的网络地址，这是它自己的日志。`]].map(([t, d]) => <div key={t}><div class="h3 mt20">{t}</div><div class="para">{d}</div></div>)}</div>;
const CR = [
  ['词条、例句、释义、配图、单词和例句录音', 'Word Atlas contributors', 'CC BY 4.0', '改动：重排了数据，例句音频转成低码率，配图转灰度缩小，另外补了约五百五十个词（基础词和外贸词，由本站补写）。内容由 AI 生成，录音是合成的，不是真人。', 'https://github.com/designfuchen/word-atlas'],
  ['词根资料', 'specroots（Eren Can Almaz）', 'MIT', '参考了词根的写法和来源，中文说明自己写。'], ['词根拆分', 'RootSlots', 'MIT', '参考了部分单词的拆法。'], ['词频和释义核对', 'ECDICT', 'MIT', '用来排词频、核对中文。'],
  ['口音录音', 'CSTR VCTK Corpus 0.92（C. Veaux, J. Yamagishi, K. MacDonald, CSTR, University of Edinburgh）', 'CC BY 4.0', '改动：挑了二十几句，剪掉头尾静音，转成 mp3。真人录音。', 'https://doi.org/10.7488/ds/2645'],
  ['场景、短报、语法课和补充词的朗读', 'Kokoro-82M', 'Apache-2.0', '合成语音，在自己电脑上配的。'], ['复习算法', 'FSRS-6（Open Spaced Repetition）', 'MIT', '照公开公式重写，和官方实现逐步对过。'],
  ['中文宋体', '寒蝉锦书明朝', 'SIL OFL 1.1', '切了子集，改名 Huozi Song。'], ['中文仿宋', '朱雀仿宋', 'SIL OFL 1.1', '切了子集，改名 Huozi Fang。'], ['英文', 'Old Standard TT、UnifrakturCook、Courier Prime', 'SIL OFL 1.1', '切了子集并改名。'], ['界面框架', 'Preact', 'MIT', ''],
];
export const Credits = () => <div class="page sub"><Bar t="致谢与许可" />{CR.map(([t, w, l, n, u]) => <div class="setr" key={t}><span class="g1"><span class="b">{t}</span><span style="display:block">{w}　<span class="tagp">{l}</span></span>{n ? <span class="fang c2 s15" style="display:block">{n}</span> : null}{u ? <span class="en c2 s14" style="display:block;word-break:break-all">{u}</span> : null}</span></div>)}<div class="para mt20">语法课、场景对话、短报都是本馆自己编的，等级也是自己排的，不是官方考级。报上的人和事都是虚构。程序代码按 MIT 许可公开。</div></div>;

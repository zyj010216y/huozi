// 开口说：录音、听写比对、回放、自评。没有听写的浏览器就靠自己听。
import { useState, useEffect, useRef } from 'preact/hooks';
import { A, P, cls, say, hush, sfx, useTick } from './ctx.js';
import { Ic, Btn, Keys, Ear } from './kit.jsx';
import { compare, used } from '../core/speech.js';
const why = e => (/NotAllowed|denied|deny|Permission/i.test(`${e?.name || ''} ${e?.message || e}`) ? (__WX__ ? '麦克风没放行。点右上角三个点，去“设置”里打开。' : '麦克风没放行。去浏览器的网站设置里打开。') : '这台设备现在录不了音。');
/** want 参考说法；free 自己组织语言（不逐字比）；keys 要用上的词；onDone(0 没说出来 / 1 磕巴 / 2 顺, {ms,text}) */
export function Speak({ want, audio, free, simple, max = 20, keys = [], onDone, again = true, skip = '' }) {
  const [st, setSt] = useState('idle'); const [res, setRes] = useState(null); const [live, setLive] = useState(''); const [err, setErr] = useState(''); const t0 = useRef(0); const alive = useRef(1); const rec = A.plat.rec; useTick(200, st === 'rec'); useEffect(() => () => { alive.current = 0; rec.cancel(); hush(); }, []);
  const asr = rec.asr && (rec.both ? P().set.asr !== 0 : P().set.asr === 1);
  const stop = async () => { if (!alive.current) return; setSt('wait'); const r = await rec.stop(); sfx('end'); if (!alive.current) return; if (!r || r.ms < 500) { setSt('idle'); setErr('太短了，没录上。'); return; } setRes(r); setSt('done'); };
  const start = async () => { setErr(''); setLive(''); setRes(null); hush(); try { setSt('wait'); await rec.start({ asr, max, onText: t => alive.current && setLive(t), onEnd: stop }); if (!alive.current) return; t0.current = Date.now(); sfx('rec'); setSt('rec'); } catch (e) { setSt('idle'); setErr(why(e)); } };
  if (!rec.can && !rec.asr) return <NoMic want={want} audio={audio} onDone={onDone} />;
  const left = Math.max(0, Math.ceil(max - (Date.now() - t0.current) / 1000));
  if (st !== 'done') return <div class="ct mt20"><button type="button" class={cls('round round-l tap', st === 'rec' && 'round-rec')} style="margin:0 auto" aria-label={st === 'rec' ? '说完了' : '开始说'} onClick={() => (st === 'rec' ? stop() : st === 'idle' ? start() : null)}><Ic n={st === 'rec' ? 'stop' : 'mic'} /></button><div class={cls('mt8 fang', st === 'rec' ? 'cr' : 'c2')}>{st === 'rec' ? `正在录，还剩 ${left} 秒。说完再按一下` : st === 'wait' ? '等一下……' : '按一下开始说'}</div>{live ? <div class="en c2 mt8">{live}</div> : null}{err ? <div class="note mt8">{err}</div> : null}{err || skip ? <div style={st === 'idle' ? '' : 'visibility:hidden'}><Keys><Btn k="text" onClick={() => st === 'idle' && onDone(0, null)}>{skip || '跳过这一句'}</Btn></Keys></div> : null}</div>;
  const heard = res.text; const c = heard && !free ? compare(want, heard) : null; const hit = keys.length && heard ? used(heard, keys) : null;
  return <div class="mt12"><div class="row gap12" style="justify-content:center">{res.url ? <span class="ct"><button type="button" class="round tap" style="margin:0 auto" aria-label="听自己的" onClick={() => say(res.url)}><Ic n="play" /></button><span class="s12 c2" style="display:block">我的</span></span> : null}{audio ? <span class="ct"><Ear path={audio} label="听参考" /><span class="s12 c2" style="display:block">参考</span></span> : null}</div>
    {c ? <div class="plain"><div class="en s18">{c.words.map(([w, ok], i) => <span key={i} class={cls(!ok && 'under')}>{w} </span>)}</div><div class="fang c2 s14">机器听到 {Math.round(c.pct * 100)}%。画线的没听清，可能是你，也可能是它。</div></div> : null}
    {!c && !free ? <div class="plain"><div class="s14 c2 fang">原句</div><div class="en s18 b">{want}</div></div> : null}
    {free ? <div class="plain">{heard ? <div><span class="s14 c2 fang">你说的</span><div class="en s18">{heard}</div></div> : null}<div class="s14 c2 fang">参考说法</div><div class="en s18 b">{want}</div>{hit ? <div class="chips mt8">{keys.map((k, i) => <span key={k} class={cls('tagp', hit[i] && 'tagn')}>{k}</span>)}</div> : null}</div> : null}
    {simple && c ? <Keys><Btn k="line" onClick={() => setSt('idle')}>再读一遍</Btn><Btn onClick={() => onDone(c.pct >= 0.7 ? 2 : c.pct >= 0.45 ? 1 : 0, res)}>交卷</Btn></Keys>
      : <><div class="ct fang c2 mt12">自己判一判：</div><div class="keys" style="margin-top:6px"><Btn k="line" s onClick={() => onDone(0, res)}>没说出来</Btn><Btn k="line" s onClick={() => onDone(1, res)}>磕磕巴巴</Btn><Btn k="frame" s onClick={() => onDone(2, res)}>说顺了</Btn></div>{again ? <Keys><Btn k="text" onClick={() => setSt('idle')}>重说一遍</Btn></Keys> : null}</>}
  </div>;
}
/** 录不了音：看一眼情境，自己出声说，再看参考 */
function NoMic({ want, audio, onDone }) { const [o, setO] = useState(false); return <div class="mt12">{o ? <><div class="plain"><div class="en s18 b">{want}</div></div>{audio ? <div class="row" style="justify-content:center"><Ear path={audio} /></div> : null}<Keys><Btn k="line" s onClick={() => onDone(0)}>没说出来</Btn><Btn k="line" s onClick={() => onDone(1)}>磕磕巴巴</Btn><Btn k="frame" s onClick={() => onDone(2)}>说顺了</Btn></Keys></> : <><div class="fang c2 ct">这台设备录不了音。先自己大声说出来，再对参考。</div><Keys><Btn onClick={() => setO(true)}>我说完了</Btn></Keys></>}</div>; }

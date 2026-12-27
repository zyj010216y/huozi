// 外壳：装载、路由、日夜班、提示条。path 由平台给：网页是地址栏的 #/…，小程序是页面参数。
import { useState, useEffect } from 'preact/hooks';
import { A, boot, cls, useStore, onToast, load } from './ctx.js';
import { Load, Fail } from './kit.jsx';
import { Tabs, Front } from './pages/front.jsx'; import { Press, Exam } from './pages/press.jsx'; import { Run } from './pages/run.jsx'; import { Case, Piece, Word } from './pages/case.jsx'; import { House, Settings, Profiles, Papers, PaperPage, Albums, About, Credits, Privacy, AiSet } from './pages/house.jsx';
import { Onboard, Placement, Plan } from './pages/start.jsx'; import { Rub } from './pages/rub.jsx'; import { Learn } from './pages/learn.jsx'; import { Grams, Gram } from './pages/gram.jsx'; import { Wire, Pairs, Dictate } from './pages/wire.jsx'; import { Scenes, Scene, Chat, Phrases, Voice, Notes } from './pages/talk.jsx'; import { Reads, Read } from './pages/read.jsx';
const TAB = { '': Front, press: Press, case: Case, house: House };
const SUB = { run: Run, exam: Exam, piece: Piece, word: Word, settings: Settings, profiles: Profiles, papers: Papers, paper: PaperPage, albums: Albums, about: About, credits: Credits, privacy: Privacy, onboard: Onboard, placement: Placement, plan: Plan, rub: Rub, learn: Learn, grams: Grams, gram: Gram, wire: Wire, pairs: Pairs, dictate: Dictate, scenes: Scenes, scene: Scene, phrases: Phrases, voice: Voice, notes: Notes, reads: Reads, read: Read, ...(__AI__ ? { ai: AiSet, chat: Chat } : {}) };
export function App({ plat, path: fixed }) {
  const [st, setSt] = useState(A.ready ? 1 : 0); const [path, setPath] = useState(fixed ?? plat.path()); const [dark, setDark] = useState(plat.dark());
  const start = () => { setSt(0); boot(plat).then(() => setSt(1), e => { console.error(e); setSt(-1); }); };
  useEffect(() => { if (!A.ready) start(); const off = plat.onDark(e => setDark(e.matches)); if (__WX__) return off; const f = () => { setPath(plat.path()); plat.top(); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  if (st < 1) return <div class={cls('app', dark ? 'night' : 'day')}>{st ? <Fail onRetry={start} /> : <Load />}</div>;
  return <Body path={fixed ?? path} dark={dark} plat={plat} />;
}
function Body({ path, dark, plat }) {
  const p = useStore(); const [msg, setMsg] = useState(null); useEffect(() => { let t; const off = onToast(m => { setMsg(m); clearTimeout(t); t = setTimeout(() => setMsg(null), 1500 + String(m).length * 70); }); return () => { off(); clearTimeout(t); }; }, []);
  const th = p?.set.theme || 'auto'; const nt = th === 'night' || (th === 'auto' && dark); useEffect(() => { plat.theme(nt); }, [nt]);
  const [name, ...rest] = path.split('/'); const arg = rest.join('/'); let Page = TAB[name] || SUB[name] || Front; let tab = !!TAB[name] || Page === Front;
  /* 新人进门走到第几步：报到、定级、计划。前一步没做完，后一步的地址也不给开 */
  const step = p?.plan ? 3 : !p?.goal ? 0 : !p.test ? 1 : 2; if (step < 3 && !['about', 'credits', 'privacy', 'profiles'].includes(name) && !({ onboard: 0, placement: 1, plan: 2 }[name] <= step)) { Page = [Onboard, Placement, Plan][step]; tab = false; }
  return <div class={cls('app', nt ? 'night' : 'day', p && !p.set.motion && 'still', p?.set.size === 2 && 'big')}><Page key={path} arg={decodeURIComponent(arg)} />{tab ? <Tabs at={name in TAB ? name : ''} /> : null}{msg ? <div class="toast" role="status"><div class="toast-in pull">{msg}</div></div> : null}</div>;
}
export { load };

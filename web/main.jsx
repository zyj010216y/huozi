import { render } from 'preact';
import plat from './plat.js';
import { App } from '../ui/app.jsx';
import { A } from '../ui/ctx.js';
// 记住走到第几页，返回时才知道是退一步还是回头版
let n = history.state?.n || 0; if (!history.state) history.replaceState({ n: 0 }, ''); addEventListener('hashchange', () => { if (history.state?.n === undefined) history.replaceState({ n: ++n }, ''); else n = history.state.n; });
render(<App plat={plat} />, document.getElementById('app'));
addEventListener('pagehide', () => A.store?.flush()); document.addEventListener('visibilitychange', () => { if (document.hidden) A.store?.flush(); });
// 离线。有新版在等，就趁刚打开、还没动手的时候换上；动手以后不打断，下回再换
if ('serviceWorker' in navigator && (location.protocol === 'https:' || /[?&]sw\b/.test(location.search))) {
  const born = Date.now(), sw = navigator.serviceWorker; let had = !!sw.controller; sw.register('sw.js').then(r => { if (r.waiting && had) r.waiting.postMessage('skip'); }).catch(() => {});
  sw.addEventListener('controllerchange', () => { if (had && Date.now() - born < 4000) location.reload(); had = true; });
}

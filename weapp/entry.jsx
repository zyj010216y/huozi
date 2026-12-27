// 小程序入口。页面文件只管转手点按和输入，画什么全在 ui/ 里。
import { render, options } from 'preact';
import { App } from '../ui/app.jsx';
import { A } from '../ui/ctx.js';
import { makeRoot, fire, EMPTY, watch } from './dom.js';
import { makePlat } from './plat.js';
import { makeFonts } from './fonts.js';
options.requestAnimationFrame = f => setTimeout(f, 16);
let plat = null; const home = { path: '' };
export function init(config, files, ranges) { plat = makePlat(config, files, home); watch(makeFonts(files, ranges)); }
export const flush = () => A.store && A.store.flush();
const SHARE = { title: '活字报：拣几块铅字，拼一个词', path: '/pages/index/index' };
export const page = isHome => ({
  data: EMPTY,
  onLoad(q) { this.$r = makeRoot(this); this.$p = isHome ? home.path : decodeURIComponent((q && q.p) || ''); this.paint(); },
  paint() { render(<App plat={plat} path={this.$p} />, this.$r); },
  show(p) { this.$p = p; if (this.$r) this.paint(); },
  onShow() { plat.retheme(); },
  onUnload() { this.$r._dead = true; render(null, this.$r); }, onHide() { flush(); },
  tap(e) { const d = e.target && e.target.dataset; if (d) fire(this.$r, d.i, 'click'); },
  inp(e) { fire(this.$r, e.currentTarget.dataset.i, 'input', { value: e.detail.value }); },
  cfm(e) { fire(this.$r, e.currentTarget.dataset.i, 'input', { value: e.detail.value }); fire(this.$r, e.currentTarget.dataset.i, 'keydown', { key: 'Enter' }); },
  err(e) { fire(this.$r, e.currentTarget.dataset.i, 'error'); },
  nop() {}, onShareAppMessage: () => SHARE, onShareTimeline: () => ({ title: SHARE.title }),
});

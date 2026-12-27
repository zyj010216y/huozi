// 迷你 DOM。界面用 Preact 写，它只管改节点；这里把改动攒成一份 setData 路径，一次交给小程序去画。
// 节点交出去的样子：{ i 编号, n 种类, c 类名, s 行内样式, t 文字, k 子节点 … }，页面模板照着 n 选组件。
let seq = 0; const NS = 'http://www.w3.org/1999/xhtml';
const KIND = { button: 2, input: 3, img: 4, textarea: 5 }; const INLINE = { span: '_s', button: '_b', br: '_r' };
class Style { constructor(e) { this.e = e; this.m = ''; this.o = null; } get cssText() { return this.m; } set cssText(v) { if (v === this.m) return; this.m = v || ''; this.o = null; touch(this.e, 's'); }
  setProperty(k, v) { const o = (this.o ||= Object.fromEntries(this.m.split(';').filter(Boolean).map(x => { const i = x.indexOf(':'); return [x.slice(0, i).trim(), x.slice(i + 1).trim()]; }))); if (v === '' || v == null) delete o[k]; else o[k] = v; this.m = Object.entries(o).map(x => x.join(':')).join(';'); touch(this.e, 's'); } }
class Node {
  constructor(type) { this.nodeType = type; this.parentNode = null; this.childNodes = []; this._i = 'n' + (++seq); this.ownerDocument = doc; }
  get firstChild() { return this.childNodes[0] || null; }
  get nextSibling() { const p = this.parentNode; return (p && p.childNodes[p.childNodes.indexOf(this) + 1]) || null; }
  insertBefore(n, ref) { if (n.parentNode) n.remove(); const a = this.childNodes, i = ref ? a.indexOf(ref) : -1; if (i < 0) a.push(n); else a.splice(i, 0, n); n.parentNode = this; touch(this, 'k'); return n; }
  appendChild(n) { return this.insertBefore(n, null); }
  removeChild(n) { n.remove(); return n; }
  remove() { const p = this.parentNode; if (!p) return; p.childNodes.splice(p.childNodes.indexOf(this), 1); this.parentNode = null; touch(p, 'k'); }
}
class Text extends Node { constructor(t) { super(3); this._t = String(t); } get data() { return this._t; } set data(v) { v = String(v); if (v === this._t) return; this._t = v; touch(this, 't'); } }
export class Element extends Node {
  constructor(tag) { super(1); this.localName = tag; this.namespaceURI = NS; this.style = new Style(this); this._a = {}; this._v = ''; this._n = undefined; this._off = false; this._e = {}; }
  get value() { return this._v; } set value(v) { v = v == null ? '' : String(v); if (v === this._v) return; this._v = v; touch(this, 'v'); }
  get disabled() { return this._off; } set disabled(v) { this._off = !!v; }
  setAttribute(k, v) { v = v === true ? '' : String(v); if (this._a[k] === v) return; this._a[k] = v; touch(this, k === 'class' ? 'c' : 'a'); }
  removeAttribute(k) { if (!(k in this._a)) return; delete this._a[k]; touch(this, k === 'class' ? 'c' : 'a'); }
  addEventListener(t, f) { (this._e[t] ||= []).push(f); } removeEventListener(t, f) { const a = this._e[t]; if (a) { const i = a.indexOf(f); if (i >= 0) a.splice(i, 1); } }
}
const doc = { createElement: t => new Element(t), createElementNS: (n, t) => new Element(t), createTextNode: t => new Text(t) };

let seen = () => {}; /** 有新字要上屏时告诉谁（装字体用） */ export const watch = f => { seen = f; };
/* ---------- 改动登记 ---------- */
const rootOf = n => { while (n.parentNode) n = n.parentNode; return n._page ? n : null; };
function touch(n, key) { const r = rootOf(n); if (!r) return; if (key === 'k') r._kids.add(n); else { let s = r._attr.get(n); if (!s) r._attr.set(n, (s = new Set())); s.add(key); } if (!r._wait) { r._wait = true; Promise.resolve().then(() => flush(r)); } }
const cls = n => { const t = INLINE[n.localName], c = n._a.class || ''; return t ? (c ? t + ' ' + c : t) : c; };
const solo = n => n.childNodes.length === 1 && n.childNodes[0].nodeType === 3;
/** 节点 → 交给模板的数据 */
function pack(n) {
  if (n.nodeType === 3) { seen(n._t); return { i: n._i, n: 0, t: n._t }; }
  const a = n._a, k = 'data-into' in a ? 6 : KIND[n.localName] || 1, o = { i: n._i, n: k, c: cls(n) }; if (n.style.m) o.s = n.style.m;
  if (k === 3 || k === 5) { n._n = n._v; o.v = n._v; o.p = a.placeholder || ''; o.m = +a.maxlength || (k === 5 ? -1 : 140); if (a.type === 'password') o.w = true; return o; }
  if (k === 4) { o.u = a.src || ''; o.l = a.alt || ''; return o; }
  if (k === 2 && /(^| )tap( |$)/.test(o.c)) o.h = 'tap-on'; if (a.id) o.d = a.id; if (a['aria-label']) o.l = a['aria-label']; if (k === 6) o.o = a['data-into'];
  if (solo(n)) seen(o.t = n.childNodes[0]._t); else if (n.childNodes.length) o.k = n.childNodes.map(pack); return o;
}
const at = n => { const p = n.parentNode; if (!p) return 'r'; const q = at(p); return n.nodeType === 3 && solo(p) ? q : `${q}.k[${p.childNodes.indexOf(n)}]`; };
function flush(r) {
  r._wait = false; const page = r._page, kids = r._kids, attr = r._attr; r._kids = new Set(); r._attr = new Map(); if (!page || r._dead) return;
  const under = n => { for (let p = n.parentNode; p; p = p.parentNode) if (kids.has(p)) return true; return false; }; const d = {}; const again = [];
  for (const n of kids) { if (rootOf(n) !== r || under(n)) continue; const p = at(n); if (solo(n)) { seen(d[p + '.t'] = n.childNodes[0]._t); d[p + '.k'] = []; } else { d[p + '.t'] = ''; d[p + '.k'] = n.childNodes.map(pack); } }
  for (const [n, keys] of attr) {
    if (rootOf(n) !== r || under(n)) continue; const p = at(n);
    if (n.nodeType === 3) { seen(d[p + '.t'] = n._t); continue; }
    if (keys.has('c')) d[p + '.c'] = cls(n); if (keys.has('s')) d[p + '.s'] = n.style.m;
    // 输入框：先把手机上正显示的字对齐，再改成要的字，不然清空会没反应
    if (keys.has('v') && n._v !== n._n) { d[p + '.v'] = n._n ?? ''; again.push([p + '.v', n]); }
    if (keys.has('a')) { const o = pack(n), m = o.n === 4 ? 'ul' : o.n === 3 || o.n === 5 ? 'p' : o.n === 6 ? 'ldo' : 'ld'; for (const k of m) d[`${p}.${k}`] = o[k] || ''; }
  }
  if (kids.size) { const v = open(r); if (v !== !!r._lock) d.lock = r._lock = v; } // 弹着纸的时候，底下的版面不跟着滚
  if (Object.keys(d).length) page.setData(d); if (again.length) { const e = {}; for (const [p, n] of again) { n._n = n._v; e[p] = n._v; } page.setData(e); }
}
const open = n => / veil | veil-c /.test(` ${n._a?.class || ''} `) || n.childNodes.some(open);
/** 给一个小程序页面开一棵树 */
export function makeRoot(page) { const r = new Element('div'); r._page = page; r._kids = new Set(); r._attr = new Map(); r._wait = false; return r; }
export const EMPTY = { r: { i: 'root', n: 1, c: '', t: '', k: [] } };
const find = (n, i) => { if (n._i === i) return n; for (const c of n.childNodes) { const x = find(c, i); if (x) return x; } return null; };
/** 手机上的一次点按、输入，照网页的规矩从里往外传 */
export function fire(root, i, type, more) {
  const n = i && find(root, i); if (!n) return; const path = []; for (let x = n; x; x = x.parentNode) path.push(x); if (type === 'click' && path.some(x => x.localName === 'button' && x._off)) return;
  if (type === 'input') { n._n = more.value; n._v = more.value; } let stop = false; const e = { type, target: n, currentTarget: null, stopPropagation() { stop = true; }, preventDefault() {}, ...more };
  for (const x of path) { const l = x._e[type]; if (!l) continue; e.currentTarget = x; for (const f of l.slice()) f.call(x, e); if (stop) break; }
}

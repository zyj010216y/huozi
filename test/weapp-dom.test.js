// 小程序的迷你 DOM：攒出来的 setData 路径，一条条打到页面数据上，要和整棵树重画的一模一样。
import test from 'node:test'; import assert from 'node:assert/strict'; import * as esbuild from 'esbuild'; import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import { pathToFileURL } from 'node:url';
const R = path.resolve(import.meta.dirname, '..');
async function lib() {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hz-dom-')), 'x.mjs');
  await esbuild.build({ stdin: { contents: `export * from './weapp/dom.js'; export { render, h, Fragment, options } from 'preact'; export { useState, useEffect } from 'preact/hooks';`, resolveDir: R, loader: 'js' }, bundle: true, format: 'esm', outfile: out });
  return import(pathToFileURL(out).href);
}
/** 照小程序的规矩把 { 'r.k[0].t': … } 打到数据上 */
function apply(data, patch) { for (const [k, v] of Object.entries(patch)) { const ks = k.replace(/\[(\d+)\]/g, '.$1').split('.'); let o = data; for (const s of ks.slice(0, -1)) { assert.ok(o[s] !== undefined, '路径断了：' + k); o = o[s]; } o[ks[ks.length - 1]] = JSON.parse(JSON.stringify(v)); } }
const strip = n => { const o = {}; for (const k of ['n', 'c', 's', 't', 'v', 'u', 'o', 'l']) if (n[k]) o[k] = n[k]; if (n.k && n.k.length) o.k = n.k.map(strip); return o; };
const L = await lib(); const { render, h, Fragment, useState, useEffect, makeRoot, EMPTY, fire, options } = L; options.requestAnimationFrame = f => setTimeout(f, 1);
const tick = () => new Promise(r => setTimeout(r, 12));
const mount = () => { const page = { data: JSON.parse(JSON.stringify(EMPTY)), n: 0, bytes: 0, setData(d) { this.n++; this.bytes += JSON.stringify(d).length; apply(this.data, d); } }; const root = makeRoot(page); return { page, root }; };
const same = (page, vnode) => { const { page: q, root } = mount(); render(vnode, root); return tick().then(() => assert.deepEqual(strip(page.data.r), strip(q.data.r))); };

test('随便怎么改，小改动和整棵重画一致', async () => {
  let s = 7; const rnd = n => (s = (s * 16807) % 2147483647) % n; const tags = ['div', 'span', 'button', 'nav'];
  const tree = d => { const k = rnd(4); if (d > 5 || !k) return 'w' + rnd(9); const kids = Array.from({ length: rnd(5) }, (_, i) => (rnd(6) ? h(Fragment, { key: rnd(3) ? 'k' + ((i * 7 + rnd(3)) % 9) + '-' + i : i }, tree(d + 1)) : null)); return h(tags[rnd(4)], { class: rnd(3) ? 'c' + rnd(4) : undefined, style: rnd(3) ? `width:${rnd(5)}px` : undefined, 'aria-label': rnd(4) ? undefined : 'x' + rnd(3) }, kids); };
  const { page, root } = mount(); for (let i = 0; i < 400; i++) { const v = h('div', { class: 'app' }, tree(0), tree(0)); render(v, root); await tick(); const keep = s; await same(page, v); s = keep; }
});
test('点按从里往外传，停得住；禁用的按钮不响', async () => {
  const log = []; const { page, root } = mount(); render(h('div', { onClick: e => log.push('外' + (e.target === e.currentTarget)) }, h('button', { onClick: () => log.push('里') }, h('span', null, '字')), h('button', { onClick: e => { e.stopPropagation(); log.push('停'); } }, '乙'), h('button', { disabled: true, onClick: () => log.push('不该响') }, '丙')), root); await tick();
  const k = page.data.r.k[0]; fire(root, k.k[0].k[0].i, 'click'); assert.deepEqual(log, ['里', '外false']); log.length = 0; fire(root, k.k[1].i, 'click'); assert.deepEqual(log, ['停']); log.length = 0; fire(root, k.k[2].i, 'click'); assert.deepEqual(log, []); fire(root, k.i, 'click'); assert.deepEqual(log, ['外true']); fire(root, '没有这个', 'click');
});
test('输入框清得掉：先对齐手机上的字，再改', async () => {
  let set; const F = () => { const [v, f] = useState(''); set = f; return h('div', null, h('input', { value: v, placeholder: '名字', maxlength: 10, onInput: e => f(e.target.value), onKeyDown: e => { if (e.key === 'Enter') f(''); } }), h('span', null, v)); };
  const { page, root } = mount(); const seen = []; const old = page.setData; page.setData = function (d) { seen.push(d); old.call(this, d); }; render(h(F), root); await tick(); const id = page.data.r.k[0].k[0].i; assert.equal(page.data.r.k[0].k[0].m, 10);
  fire(root, id, 'input', { value: '王' }); await tick(); assert.equal(page.data.r.k[0].k[1].t, '王'); assert.ok(!seen.some(d => Object.keys(d).some(x => x.endsWith('.v'))), '跟着打字走时不回写');
  seen.length = 0; fire(root, id, 'keydown', { key: 'Enter' }); await tick(); const vs = seen.flatMap(d => Object.entries(d).filter(([x]) => x.endsWith('.v')).map(x => x[1])); assert.deepEqual(vs, ['王', '']); set('李'); await tick(); assert.equal(page.data.r.k[0].k[0].v, '李');
});
test('卸掉的页面不再画', async () => { const { page, root } = mount(); let bump; const F = () => { const [n, f] = useState(0); bump = f; useEffect(() => () => {}, []); return h('div', null, n); }; render(h(F), root); await tick(); const n = page.n; root._dead = true; render(null, root); bump(3); await tick(); assert.equal(page.n, n); });

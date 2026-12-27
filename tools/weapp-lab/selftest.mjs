// 检查脚本自测：每种坏样本都必须亮红。node selftest.mjs [--no-official]
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
const W = (r, f, s) => { mkdirSync(dirname(join(r, f)), { recursive: true }); writeFileSync(join(r, f), s) }
const app = (r, fn) => { const j = JSON.parse(readFileSync(join(r, 'app.json'))); fn(j); W(r, 'app.json', JSON.stringify(j)) }
const cases = {
  '好样本': [0, () => {}],
  'JSON 少逗号': [1, r => W(r, 'pages/table/table.json', '{ "a": 1 "b": 2 }')],
  '页面不存在': [1, r => app(r, j => j.pages.push('pages/none/none'))],
  '组件路径写错': [1, r => W(r, 'pages/table/table.json', '{"usingComponents":{"type-tile":"/components/none/none"}}')],
  '字段取值不对': [1, r => app(r, j => { j.window.navigationBarTextStyle = 'red' }), 'official'],
  'WXML 没闭合': [1, r => W(r, 'pages/index/index.wxml', '<view><text>a</view>'), 'official'],
  'WXML 表达式错': [1, r => W(r, 'pages/index/index.wxml', '<view>{{a +}}</view>')],
  'WXML 用了 div': [1, r => W(r, 'pages/index/index.wxml', '<div>a</div>')],
  'WXSS 没闭合': [1, r => W(r, 'pages/index/index.wxss', '.a { color: red; ')],
  'WXSS import 不存在': [1, r => W(r, 'pages/index/index.wxss', '@import "./none.wxss";')],
  'JS 语法错': [1, r => W(r, 'pages/index/index.js', 'Page({ data: { ')],
  'require 不存在': [1, r => W(r, 'pages/index/index.js', 'const a = require("./none"); Page({ a })')],
  '用了 localStorage': [1, r => W(r, 'pages/index/index.js', 'Page({ onLoad() { localStorage.setItem("a", 1) } })')],
  '主包引用分包': [1, r => W(r, 'pages/index/index.js', 'const a = require("../../lesson/pages/speak/speak"); Page({ a })')],
  '主包超 2M': [1, r => W(r, 'utils/big.js', 'module.exports = "' + randomBytes(1700000).toString('base64') + '"')],
  'tabBar 指向分包': [1, r => app(r, j => { j.tabBar = { list: [{ pagePath: 'pages/index/index', text: 'a' }, { pagePath: 'lesson/pages/speak/speak', text: 'b' }] } })],
  '公开版混进 AI 地址': [1, r => W(r, 'utils/ai.js', 'module.exports = "https://api.deepseek.com/chat/completions"'), '--release'],
  '同名变量不误报': [0, r => W(r, 'utils/ok.js', 'function f(location, name) { const o = { window: 1, fetch() {} }; return o.window + location + name }\nmodule.exports = { f }')],
}
const off = process.argv.includes('--no-official'); let bad = 0
for (const [name, [want, mut, extra]] of Object.entries(cases)) {
  if (off && extra === 'official') { console.log('跳过  ' + name + '（要官方编译器）'); continue }
  const r = mkdtempSync(join(tmpdir(), 'weapp-self-')); cpSync('./app', r, { recursive: true }); mut(r)
  const p = spawnSync(process.execPath, ['check.mjs', r, ...(extra === '--release' ? ['--release'] : []), ...(off ? ['--no-official'] : [])], { encoding: 'utf8' })
  const ok = p.status === want; if (!ok) bad++
  console.log((ok ? '对  ' : '错  ') + name + '  ' + (p.stdout.split('\n').find(l => l.startsWith('红  ')) || '').slice(0, 130))
  rmSync(r, { recursive: true, force: true })
}
console.log(bad ? `有 ${bad} 项不对` : '全部符合预期'); process.exit(bad ? 1 : 0)

// 静态检查：node check.mjs <小程序目录> [--release] [--no-official]
// 三层：自写规则 → dimina 编译 → 微信官方编译器（ci/ 里装过才跑）。有红灯就退出码 1。
import { existsSync, readFileSync, readdirSync, statSync, mkdtempSync, rmSync } from 'node:fs'
import { dirname, extname, join, relative, resolve, posix } from 'node:path'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { parseAst } from 'vite'
import { compileApp } from './lab.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2), flags = new Set(args.filter(a => a.startsWith('--')))
const root = resolve(args.find(a => !a.startsWith('--')) || './app')
const MB = 1024 * 1024, red = [], yellow = []
const R = (f, m) => red.push(`${f}  ${m}`), Y = (f, m) => yellow.push(`${f}  ${m}`)
const all = readdirSync(root, { recursive: true }).map(f => f.split('\\').join('/')).filter(f => statSync(join(root, f)).isFile() && !/(^|\/)(node_modules|\.git)\/|\.DS_Store$/.test(f))
const has = f => existsSync(join(root, f)) && statSync(join(root, f)).isFile()
const read = f => readFileSync(join(root, f), 'utf8')
const at = (from, p) => p.startsWith('/') ? p.slice(1) : posix.normalize(posix.join(posix.dirname(from), p))

// 1. JSON 与页面、组件、图标是否存在
const J = {}
for (const f of all.filter(f => f.endsWith('.json'))) try { J[f] = JSON.parse(read(f)) } catch (e) { R(f, 'JSON 坏了：' + e.message) }
const app = J['app.json'] || {}
const subs = (app.subpackages || app.subPackages || []).map(s => ({ ...s, root: s.root.replace(/^\/|\/$/g, '') }))
const pages = [...(app.pages || []), ...subs.flatMap(s => s.pages.map(p => s.root + '/' + p))]
for (const p of pages) for (const x of ['.js', '.wxml', '.json']) if (!has(p + x)) R('app.json', `页面缺文件 ${p + x}`)
for (const t of app.tabBar?.list || []) {
  if (!(app.pages || []).includes(t.pagePath)) R('app.json', `tabBar 页必须在主包：${t.pagePath}`)
  for (const k of ['iconPath', 'selectedIconPath']) if (t[k]) { if (!has(t[k])) R('app.json', `图标不存在 ${t[k]}`); else if (statSync(join(root, t[k])).size > 40 * 1024) R('app.json', `图标超过 40KB ${t[k]}`) }
}
const pkgOf = f => subs.find(s => f.startsWith(s.root + '/'))?.root || '主包'
for (const [f, j] of Object.entries(J)) for (const [n, p] of Object.entries(j?.usingComponents || {})) {
  if (/^(plugin|weui|ext):\/\//.test(p)) continue
  const c = at(f, p); if (!has(c + '.wxml') && !has(c + '/index.wxml')) R(f, `组件 ${n} 找不到：${p}`)
  if (pkgOf(c) !== '主包' && pkgOf(c) !== pkgOf(f) && !j.componentPlaceholder?.[n]) R(f, `组件 ${n} 在别的分包，要写 componentPlaceholder`)
}

// 2. 脚本：浏览器专有全局、引用是否存在、跨分包引用
const BAN = new Set(['window', 'document', 'localStorage', 'sessionStorage', 'indexedDB', 'XMLHttpRequest', 'fetch', 'navigator', 'location', 'Audio', 'Image', 'alert', 'eval', 'requestAnimationFrame', 'SpeechSynthesisUtterance', 'speechSynthesis'])
const RISKY = new Set(['Intl', 'structuredClone', 'crypto', 'AbortController', 'TextDecoder', 'TextEncoder', 'URL', 'URLSearchParams', 'Blob', 'performance', 'queueMicrotask'])
const walk = (n, f, parent, key) => { if (!n || typeof n.type !== 'string') return; f(n, parent, key); for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(x => walk(x, f, n, k)); else if (v && typeof v.type === 'string') walk(v, f, n, k) } }
const used = { privacy: new Set() }
for (const f of all.filter(f => f.endsWith('.js'))) {
  const src = read(f); let ast
  try { ast = parseAst(src, { lang: 'js' }) } catch (e) { R(f, '脚本语法错：' + e.message.split('\n')[0]); continue }
  const own = new Set(), hits = new Map(), line = p => src.slice(0, p).split('\n').length
  const bind = p => { if (!p) return; if (p.type === 'Identifier') own.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach(q => bind(q.value || q.argument)); else if (p.type === 'ArrayPattern') p.elements.forEach(bind); else if (p.type === 'AssignmentPattern') bind(p.left); else if (p.type === 'RestElement') bind(p.argument) }
  walk(ast, n => { if (n.type === 'VariableDeclarator') bind(n.id); if (/Function|ClassDeclaration/.test(n.type)) { bind(n.id); (n.params || []).forEach(bind) } if (n.type === 'CatchClause') bind(n.param) })
  const guarded = new Set(); walk(ast, n => { if (n.type === 'UnaryExpression' && n.operator === 'typeof' && n.argument.type === 'Identifier') guarded.add(n.argument.name) })
  walk(ast, (n, p, k) => {
    if (n.type === 'Identifier' && (BAN.has(n.name) || RISKY.has(n.name)) && !own.has(n.name) && !(p?.type === 'MemberExpression' && k === 'property' && !p.computed) && !(p?.type === 'Property' && k === 'key' && !p.computed) && !/^(MethodDefinition|PropertyDefinition|LabeledStatement)$/.test(p?.type || '')) hits.set(n.name, line(n.start))
    if (n.type === 'NewExpression' && n.callee.name === 'Function') R(`${f}:${line(n.start)}`, '不能用 new Function')
    if (n.type === 'CallExpression' && n.callee.name === 'require' && !own.has('require')) {
      const a = n.arguments[0]; if (a?.type !== 'Literal') return Y(`${f}:${line(n.start)}`, 'require 要写死字符串，拼出来的路径打包时找不到')
      const t = at(f, a.value), hit = [t, t + '.js', t + '/index.js'].find(has)
      if (/\.json$/.test(a.value)) R(`${f}:${line(n.start)}`, `别 require JSON，构建时转成 .js：${a.value}`)
      else if (!hit) R(`${f}:${line(n.start)}`, `require 找不到 ${a.value}`)
      else if (pkgOf(hit) !== '主包' && pkgOf(hit) !== pkgOf(f) && n.arguments.length < 2) R(`${f}:${line(n.start)}`, `不能直接引用别的分包：${a.value}`)
    }
    if (n.type === 'MemberExpression' && n.object.name === 'wx') { const m = n.property.name; if (['getRecorderManager', 'setClipboardData', 'getClipboardData', 'chooseMessageFile', 'chooseMedia', 'saveImageToPhotosAlbum'].includes(m)) used.privacy.add(m) }
    if (n.type === 'Literal' && typeof n.value === 'string') {
      if (/github\.io/.test(n.value) && !/(^|\/)config\.js$/.test(f)) Y(`${f}:${line(n.start)}`, '媒体域名只该写在 config.js 一处')
      if (flags.has('--release') && /chat\/completions|api\.(deepseek|openai)\.com/.test(n.value)) R(`${f}:${line(n.start)}`, '公开版里不该有 AI 对话代码：' + n.value.slice(0, 60))
    }
  })
  for (const [n, l] of hits) {
    if (guarded.has(n)) Y(`${f}:${l}`, `用到 ${n}，已有 typeof 判断，确认微信里走另一条路`)
    else if (BAN.has(n)) R(`${f}:${l}`, `小程序里没有 ${n}`)
    else Y(`${f}:${l}`, `${n} 不保证每台手机都有，先 typeof 判断或自带实现`)
  }
}

// 3. WXML / WXSS 引用
for (const f of all.filter(f => f.endsWith('.wxss'))) {
  const css = read(f).replace(/\/\*[\s\S]*?\*\//g, '')
  for (const m of css.matchAll(/([^{};]*(?:\[[a-z-]+[^\]]*\]|:(?:nth-[a-z-]+|not|is|where|has)\()[^{};]*)\{/gi)) Y(f, `官方说这类选择器不支持，改用 class：${m[1].trim().slice(0, 60)}`)
}
for (const f of all.filter(f => f.endsWith('.wxss'))) for (const m of read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@import\s+["']([^"']+)["']|url\(\s*["']?([^"')]+)/g)) {
  if (m[1] && !has(at(f, m[1]))) R(f, `@import 找不到 ${m[1]}`)
  if (m[2] && !/^(https:|data:)/.test(m[2])) R(f, `WXSS 里不能用本地图：${m[2]}`)
}
for (const f of all.filter(f => f.endsWith('.wxml'))) {
  const s = read(f).replace(/<!--[\s\S]*?-->/g, '')
  for (const m of s.matchAll(/<(import|include|wxs)\b[^>]*\ssrc="([^"]+)"/g)) if (!has(at(f, m[2]))) R(f, `<${m[1]}> 找不到 ${m[2]}`)
  for (const m of s.matchAll(/<image\b[^>]*\ssrc="([^"{]+)"/g)) if (!/^(https:|data:)/.test(m[1]) && !has(at(f, m[1]))) R(f, `图片不存在 ${m[1]}`)
  for (const m of s.matchAll(/<(div|span|p|img|a|ul|li|h[1-6]|br|svg|audio)\b/g)) R(f, `微信没有 <${m[1]}> 标签`)
  for (const m of s.matchAll(/<[\w-]+\b[^>]*\swx:for=[^>]*>/g)) if (!/wx:key=/.test(m[0])) Y(f, 'wx:for 没写 wx:key')
  if (/<image\b[^>]*\.webp/.test(s)) for (const m of s.matchAll(/<image\b[^>]*\.webp[^>]*>/g)) if (!/\swebp\b(?!\.)/.test(m[0].replace(/src="[^"]*"/, ''))) Y(f, '<image> 用 webp 要加 webp="{{true}}"')
}

// 4. 分包体积（按源文件算，微信实际按压缩后算，会更小）
const size = {}; for (const f of all) if (!/^(project\.(private\.)?config\.json|README)/.test(f)) size[pkgOf(f)] = (size[pkgOf(f)] || 0) + statSync(join(root, f)).size
const total = Object.values(size).reduce((a, b) => a + b, 0)
for (const [k, v] of Object.entries(size)) { if (v > 2 * MB) R(k, `体积 ${(v / MB).toFixed(2)}M，超过 2M`); else if (v > 1.6 * MB) Y(k, `体积 ${(v / MB).toFixed(2)}M，快到 2M`) }
if (total > 30 * MB) R('整包', `体积 ${(total / MB).toFixed(1)}M，超过 30M`)

// 5. dimina 编译（能查出表达式错）
const tmp = mkdtempSync(join(tmpdir(), 'weapp-check-')), log = console.log, warn = console.warn; console.log = console.warn = () => {}
try { await compileApp(root, tmp) } catch (e) { R('dimina 编译', String(e.message).replace(/\s+/g, ' ').slice(0, 300)) } finally { console.log = log; console.warn = warn; rmSync(tmp, { recursive: true, force: true }) }

// 6. 微信官方编译器
let official = '没装，跳过（cd ci && npm install）'
if (flags.has('--no-official')) official = '按要求跳过'
else if (existsSync(join(here, 'ci/node_modules/miniprogram-ci'))) {
  let out = ''; try { out = execFileSync(process.execPath, [join(here, 'ci/official.cjs'), root], { cwd: join(here, 'ci'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 90000 }) } catch (e) { out = (e.stdout || '') + (e.stderr || '') }
  official = out.split('\n').find(l => l.startsWith('OFFICIAL_')) || '没有结果：' + out.slice(-200)
  if (!official.startsWith('OFFICIAL_OK')) R('官方编译器', official.replace('OFFICIAL_FAIL ', ''))
}
console.log(`页面 ${pages.length}，分包 ${subs.length}，文件 ${all.length}`)
console.log('体积  ' + Object.entries(size).map(([k, v]) => `${k} ${(v / 1024).toFixed(1)}KB`).join('  ') + `  合计 ${(total / 1024).toFixed(1)}KB`)
console.log('隐私接口  ' + ([...used.privacy].join('、') || '无') + (used.privacy.size ? '  ← 后台《用户隐私保护指引》要逐项声明' : ''))
console.log('官方编译器  ' + official)
yellow.forEach(l => console.log('黄  ' + l)); red.forEach(l => console.log('红  ' + l))
console.log(red.length ? `不通过：${red.length} 处红` : `通过：0 处红，${yellow.length} 处黄`)
process.exit(red.length ? 1 : 0)

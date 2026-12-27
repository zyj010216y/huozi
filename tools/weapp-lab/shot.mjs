// 一条命令出图：node shot.mjs <小程序目录> <页面路径> <输出.png> [宽] [高]
// 例：node shot.mjs ./app pages/table/table shots/table.png 390 844
import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { withApp } from './lab.mjs'
const [root = './app', path = '', out = 'shots/shot.png', w = '390', h = '844'] = process.argv.slice(2)
await mkdir(dirname(out), { recursive: true })
await withApp({ projectRoot: root, path: path || undefined, width: +w, height: +h }, async ({ page, errors, logs, timing }) => {
  await page.waitForTimeout(400)
  await page.screenshot({ path: out })
  const bad = [...errors, ...logs.filter(l => l.startsWith('error:'))]
  console.log(`已存 ${out}  编译 ${timing.compileAndBundle}ms 启动 ${timing.launch}ms  报错 ${bad.length} 条`)
  bad.slice(0, 20).forEach(l => console.log('  ' + l))
  if (bad.length) process.exitCode = 1
})

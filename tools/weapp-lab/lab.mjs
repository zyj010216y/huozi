// 编译一个原生小程序目录，在无头浏览器里起逻辑线程 + 渲染页，返回可点按的页面句柄。
import { copyFile, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile, access } from 'node:fs/promises'
import { existsSync, readdirSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'

const here = dirname(fileURLToPath(import.meta.url))

if (!isMainThread && workerData?.labCompile) {
  const { default: compile } = await import('@dimina/compiler')
  const { appId, path } = await compile(workerData.outDir, workerData.projectRoot, false)
  parentPort.postMessage({ appId, path })
}

// 用本机已有的浏览器，不下载。
export function findBrowser() {
  if (process.env.WEAPP_LAB_BROWSER) return process.env.WEAPP_LAB_BROWSER
  const root = join(homedir(), 'Library/Caches/ms-playwright')
  if (existsSync(root)) {
    const dirs = readdirSync(root).filter(d => d.startsWith('chromium_headless_shell-')).sort((a, b) => +b.split('-')[1] - +a.split('-')[1])
    for (const d of dirs) {
      const p = join(root, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell')
      if (existsSync(p)) return p
    }
  }
  return '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
}

export async function compileApp(projectRoot, outDir) {
  const worker = new Worker(fileURLToPath(import.meta.url), {
    env: { ...process.env, TARGET_PATH: outDir },
    execArgv: [],
    workerData: { labCompile: true, projectRoot: resolve(projectRoot), outDir },
  })
  try {
    return await new Promise((ok, no) => {
      worker.once('message', ok)
      worker.once('error', no)
      worker.once('exit', code => no(new Error('编译线程退出但没有结果，代码 ' + code)))
    })
  } finally { await worker.terminate() }
}

const ACTIVE = [
  '.dimina-native-view:not(.dimina-native-view--slide-out)',
  ':not(.dimina-native-view--before-enter):not(.dimina-native-view--enter-anima)',
  ' > .dimina-native-webview .dimina-native-webview__window:visible',
].join('')

export async function withApp({ projectRoot, path, width = 390, height = 844, dpr = 2, shim = true, seed = {}, options = {}, touch = true, launch = {}, context = {}, preparePage, keep = false }, run) {
  const { build, preview } = await import('vite')
  const { chromium } = await import('playwright-core')
  const work = await mkdtemp(join(tmpdir(), 'weapp-lab-'))
  const pub = join(work, 'public'), compiled = join(work, 'compiled'), out = join(work, 'host')
  const logs = [], errors = []
  let server, browser
  try {
    const t0 = Date.now()
    const { appId, path: entry } = await compileApp(projectRoot, compiled)
    await mkdir(pub, { recursive: true })
    await rename(compiled, join(pub, appId))
    // 脚本里写的包内音频是绝对路径（/sfx/x.mp3），编译器不管这种，照原样放到根上
    for (const f of (await readdir(projectRoot, { recursive: true })).filter(f => /\.(mp3|m4a|aac|wav)$/.test(f))) { await mkdir(join(pub, dirname(f)), { recursive: true }); await copyFile(join(projectRoot, f), join(pub, f)) }
    if (shim) {
      const lf = join(pub, appId, 'main/logic.js')
      const code = await readFile(lf, 'utf8')
      await writeFile(lf, `var __LAB_SEED__ = ${JSON.stringify(seed)};\n` + await readFile(join(here, 'shim/logic-shim.js'), 'utf8') + '\n' + code)
    }
    if (shim) {
      // 容器没做 agreePrivacyAuthorization 按钮。只在编译产物里改道到它做了的 getUserInfo，源码不动。
      for (const f of (await readdir(join(pub, appId), { recursive: true })).filter(f => f.endsWith('.js') && !f.endsWith('logic.js'))) {
        const p = join(pub, appId, f), c = await readFile(p, 'utf8')
        if (/agreePrivacyAuthorization/i.test(c)) await writeFile(p, c.replace(/"agreePrivacyAuthorization"/g, '"getUserInfo"').replace(/(bind|catch)(:?)agreeprivacyauthorization/g, '$1$2getuserinfo'))
      }
    }
    const conf = { root: join(here, 'host'), base: '/', configFile: false, appType: 'mpa', logLevel: 'error' }
    await build({ ...conf, publicDir: pub, build: { outDir: out, minify: false, emptyOutDir: false, chunkSizeWarningLimit: 9999, rollupOptions: { input: [join(here, 'host/index.html'), join(here, 'host/pageFrame.html')], onwarn() {} } } })
    server = await preview({ ...conf, build: { outDir: out }, preview: { host: '127.0.0.1', port: 0 } })
    const t1 = Date.now()
    browser = await chromium.launch({ headless: true, executablePath: findBrowser(), args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'], ...launch })
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch, locale: 'zh-CN', timezoneId: 'Asia/Shanghai', ...context })
    const page = await ctx.newPage()
    page.setDefaultTimeout(15000)
    page.on('pageerror', e => errors.push('pageerror: ' + (e.stack || e)))
    page.on('console', m => logs.push(m.type() + ': ' + m.text()))
    if (shim) {
      await page.addInitScript(o => { window.__LAB_OPTIONS__ = o }, options)
      await page.addInitScript({ path: join(here, 'shim/host-shim.js') })
    }
    await preparePage?.(page, ctx)
    // 容器不能冷启动到分包页：先开首页，再 navigateTo 过去。
    const conf0 = JSON.parse(await readFile(join(projectRoot, 'app.json'), 'utf8'))
    const inSub = path && (conf0.subpackages || conf0.subPackages || []).some(p => path.replace(/^\//, '').startsWith(p.root.replace(/\/$/, '') + '/'))
    const first = inSub ? entry : (path ?? entry)
    const url = new URL(server.resolvedUrls.local[0])
    url.searchParams.set('appId', appId)
    if (first) url.searchParams.set('path', first)
    await page.goto(url.href)
    const st = page.locator('#mount[data-startup]')
    await st.waitFor({ state: 'attached' })
    if (await st.getAttribute('data-startup') === 'failed') throw new Error(await st.getAttribute('data-error'))
    if (inSub) {
      const err = await page.workers()[0].evaluate(u => new Promise(r => wx.navigateTo({ url: u, success: () => r(''), fail: e => r(e.errMsg) })), '/' + path.replace(/^\//, ''))
      if (err) throw new Error(err)
    }
    const t2 = Date.now()
    const cur = () => page.frameLocator(ACTIVE).last()
    return await run({ page, ctx, cur, logs, errors, url: url.href, timing: { compileAndBundle: t1 - t0, launch: t2 - t1 } })
  } catch (e) {
    e.message += '\n--- 控制台末尾 ---\n' + logs.slice(-25).join('\n') + '\n--- 页面错误 ---\n' + errors.join('\n')
    throw e
  } finally {
    await browser?.close().catch(() => {})
    await server?.close().catch(() => {})
    if (!keep) await rm(work, { recursive: true, force: true }).catch(() => {})
  }
}

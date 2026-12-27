import { withApp } from './lab.mjs'
let failed = 0
await withApp({ projectRoot: './app' }, async ({ page, cur, logs, errors, timing }) => {
  const step = async (n, f) => { try { const r = await f(); console.log('OK  ', n, r === undefined ? '' : JSON.stringify(r)) } catch (e) { failed++; console.log('FAIL', n, String(e.message).split('\n')[0]) } }
  await step('列表行点按 + dataset + setData', async () => { await cur().locator('.row').nth(2).tap(); await cur().locator('#picked').filter({ hasText: 'ink' }).waitFor({ timeout: 3000 }) })
  await step('navigateTo 牌桌页', async () => { await cur().locator('#start').tap(); await cur().locator('#moves').waitFor() ; return await cur().locator('#moves').innerText() })
  await page.waitForTimeout(300)
  await page.screenshot({ path: 'shots/01-table.png' })
  await step('组件属性 + 样式隔离', async () => await cur().locator('.tile').first().evaluate(el => ({ h: el.getBoundingClientRect().height, bg: getComputedStyle(el).backgroundColor })))
  await step('组件自定义事件 bind:pick', async () => { await cur().getByText('press', { exact: true }).tap(); await cur().locator('.tile--picked').waitFor({ timeout: 3000 }) })
  await step('配错一对有动画', async () => { await cur().getByText('活字', { exact: true }).tap(); await cur().locator('.tile--wrong').first().waitFor({ timeout: 3000 }); await page.screenshot({ path: 'shots/02-wrong.png' }); return await cur().locator('#moves').innerText() })
  await page.waitForTimeout(500)
  await step('canvas 2d 有像素', async () => await cur().locator('canvas').first().evaluate(c => { const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return { w: c.width, h: c.height, painted: n } }))
  await step('WXS 拖动：移动中', async () => {
    const b = await cur().locator('.drag').boundingBox()
    const cdp = await page.context().newCDPSession(page)
    const x = b.x + 30, y = b.y + 20
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * 15, y: y - i * 6 }] })
    await page.waitForTimeout(120)
    await page.screenshot({ path: 'shots/03-drag.png' })
    const st = await cur().locator('.drag').getAttribute('style')
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await cur().locator('#slot').filter({ hasText: '已入版' }).waitFor({ timeout: 3000 })
    return { during: st, slot: await cur().locator('#slot').innerText(), after: await cur().locator('.drag').getAttribute('style') }
  })
  await step('整局打完并写存储', async () => {
    for (const [a, b] of [['press', '印刷'], ['type', '活字'], ['ink', '油墨'], ['proof', '校样'], ['galley', '字盘']]) { await cur().getByText(a, { exact: true }).tap(); await cur().getByText(b, { exact: true }).tap(); await page.waitForTimeout(60) }
    await cur().locator('#win').waitFor({ timeout: 4000 })
    await page.screenshot({ path: 'shots/04-win.png' })
    return { moves: await cur().locator('#moves').innerText(), ls: await page.evaluate(() => Object.keys(localStorage).map(k => k + '=' + localStorage[k])) }
  })
  await step('返回上页并读到存档', async () => { await page.workers()[0].evaluate(() => wx.navigateBack()); await cur().locator('#few').waitFor({ timeout: 4000 }); return (await cur().locator('.scores').innerText()).replace(/\n/g, ' ') })
  await step('navigator 进分包页', async () => { await cur().locator('#speak').tap(); await cur().locator('#rec').waitFor({ timeout: 4000 }); await page.screenshot({ path: 'shots/05-speak.png' }) })
  await step('input 双向', async () => { await cur().locator('input').fill('It prints newspapers.'); await cur().locator('#echo').filter({ hasText: 'It prints' }).waitFor({ timeout: 3000 }) })
  await step('worker 里能直接调 wx', async () => await page.workers()[0].evaluate(async () => { const r = {}; for (const k of ['getWindowInfo','getDeviceInfo','getAppBaseInfo','getSystemInfoSync','getMenuButtonBoundingClientRect','canIUse']) { try { r[k] = JSON.stringify(k === 'canIUse' ? wx.canIUse('getRecorderManager') : wx[k]()).slice(0, 160) } catch (e) { r[k] = 'ERR ' + e.message } } return r }))
  await step('同步存储', async () => await page.workers()[0].evaluate(() => { try { wx.setStorageSync('a', { x: 1 }); const got = wx.getStorageSync('a'); if (!got || got.x !== 1) throw new Error('读回来不对'); return { got } } catch (e) { throw e } }))
  await step('逻辑线程全局', async () => await page.workers()[0].evaluate(() => ({ window: typeof window, document: typeof document, self: typeof self, fetch: typeof fetch, require: typeof require, module: typeof module, process: typeof process })))
  await step('request', async () => await page.workers()[0].evaluate(() => new Promise(r => wx.request({ url: location.origin + '/touristappid/main/app-config.json', success: x => r({ s: x.statusCode, t: typeof x.data }), fail: e => r(e) }))))
  if (errors.length) failed++
  console.log('errors', errors)
  console.log('warn/err logs', logs.filter(l => /^(error|warning)/.test(l)).slice(0, 20))
})
process.exit(failed ? 1 : 0)

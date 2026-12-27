import { withApp } from './lab.mjs'
const quiet = console.log
let failed = 0
async function scene(name, opts, run) {
  try { const r = await withApp({ projectRoot: './app', path: 'lesson/pages/speak/speak?src=' + encodeURIComponent('data:audio/wav;base64,' + wav()), ...opts }, run); quiet('RESULT', name, JSON.stringify(r)) }
  catch (e) { failed++; quiet('RESULT', name, 'FAIL', e.message.slice(0, 1500)) }
}
function wav() { const n = 4000, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.sin(i / 3) * 9000, 44 + i * 2); return b.toString('base64') }
const text = async f => (await f.locator('#log').innerText()).trim().split('\n')
await scene('同意隐私→录→回放', {}, async ({ page, cur }) => {
  await cur().locator('#play').tap(); await cur().locator('#log').filter({ hasText: '播完' }).waitFor()
  await cur().locator('#rec').tap(); await cur().locator('#sheet').waitFor(); await page.screenshot({ path: 'shots/06-privacy.png' })
  await cur().locator('#agree-btn').tap(); await cur().locator('#log').filter({ hasText: '开始录' }).waitFor()
  await page.waitForTimeout(700); await cur().locator('#rec').tap(); await cur().locator('#back').waitFor()
  await cur().locator('#back').tap(); await page.waitForTimeout(1500); await page.screenshot({ path: 'shots/07-recorded.png' })
  return { log: await text(cur()), audio: await page.evaluate(() => __lab.audio.map(a => a[1])), privacy: await page.evaluate(() => __lab.privacy.log) }
})
await scene('拒绝隐私', {}, async ({ page, cur }) => { await cur().locator('#rec').tap(); await cur().locator('#refuse-btn').tap(); await cur().locator('#log').filter({ hasText: '失败' }).waitFor(); return await text(cur()) })
await scene('后台没声明', { options: { privacyDeclared: false } }, async ({ cur }) => { await cur().locator('#rec').tap(); await cur().locator('#log').filter({ hasText: '失败' }).waitFor(); return await text(cur()) })
await scene('麦克风被拒', { options: { privacyAgreed: true }, launch: { args: ['--deny-permission-prompts'] } }, async ({ cur }) => { await cur().locator('#rec').tap(); await cur().locator('#log').filter({ hasText: '失败' }).waitFor(); return await text(cur()) })
await scene('同步存储+种子+域名拦截+震动', { seed: { hello: { n: 7 } }, options: { allowHosts: ['ok.example.com'] } }, async ({ page }) => page.workers()[0].evaluate(async () => {
  const a = wx.getStorageSync('hello'); wx.setStorageSync('b', [1, 2]); wx.vibrateShort({ type: 'light' })
  const r = await new Promise(k => wx.request({ url: 'https://not-listed.example.org/x', success: k, fail: k }))
  const asy = await new Promise(k => wx.getStorage({ key: 'b', success: k, fail: k }))
  let big; try { wx.setStorageSync('big', 'x'.repeat(1100000)); big = 'saved' } catch (e) { big = e.message }
  return { a, sync: wx.getStorageSync('b'), async: asy.data, req: r.errMsg, info: wx.getStorageInfoSync(), big }
}))
process.exit(failed ? 1 : 0)

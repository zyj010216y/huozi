// 用官方 miniprogram-ci 的本地编译器查一遍，不上传、不要密钥、不要 AppID。
// 正常流程里 attr() 会拿密钥去微信服务器问账号上限；这里直接给一份写死的，所以能离线跑。
// 数值照官方包的 DefaultProjectAttr；整包上限按 2026-06-16 的分包文档写 30M（包里旧默认是 12M）。
// 这是用包的内部结构，官方没承诺稳定，所以版本锁死 2.1.31，升级后要用坏样本重测。
const ci = require('miniprogram-ci')
const root = require('node:path').resolve(process.argv[2] || '../app')
const attr = {
  appType: 0, isSuperAdmin: false, gameApp: false, releaseVersion: '',
  setting: { MaxCodeSize: 2, MaxSubpackageSubCodeSize: 2, MaxSubpackageFullCodeSize: 30, NavigateMiniprogramLimit: 10, RequestDomain: [], MaxSubPackageLimit: 100, MinTabbarCount: 2, MaxTabbarCount: 5, MaxTabbarIconSize: 40, MaxJsonFileSize: 500 },
}
;(async () => {
  const project = new ci.Project({ appid: 'touristappid', type: 'miniProgram', projectPath: root, privateKey: 'offline', ignores: ['node_modules/**/*'] })
  project.attr = async () => attr
  const files = await ci.getCompiledResult({ project, version: '0.0.0', setting: { es6: true, minify: true, minifyWXML: true, minifyWXSS: true }, onProgressUpdate() {} })
  const kb = Object.values(files).reduce((n, v) => n + Buffer.byteLength(v), 0) / 1024
  console.log(`OFFICIAL_OK ${Object.keys(files).length} 个文件，编译后 ${kb.toFixed(1)}KB`)
  process.exit(0)
})().catch(e => { console.log('OFFICIAL_FAIL ' + String(e.message || e).replace(/\s+/g, ' ').slice(0, 600) + ' code ' + e.code); process.exit(1) })

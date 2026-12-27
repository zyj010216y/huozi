# 小程序实验室

不装微信开发者工具，在本机无头浏览器里编译、渲染、点按原生小程序。
2026-12-28 实测可用。只供本地验证，**不能代替真机**。

## 三条命令

```bash
cd tools/weapp-lab
npm install                       # 第一次才要，162MB，不下载浏览器
(cd ci && npm install)            # 可选，微信官方编译器，279MB

# 1. 出一张图：目录 页面 输出 [宽 高]
node shot.mjs ./app pages/table/table shots/table.png 390 844

# 2. 静态检查。公开发布的包加 --release
node check.mjs ./app
node check.mjs ./app --release

# 3. 回归
npm test                          # 互动 15 步 + 录音隐私 5 场景
npm run selftest                  # 18 个样本反测检查脚本，约 40 秒
```

把 `./app` 换成任何原生小程序目录（里面有 `app.json`）就能用。

## 写自己的测试

```js
import { withApp } from './lab.mjs'
await withApp({ projectRoot: '../../dist/weapp', path: 'pages/index/index' }, async ({ page, cur, errors }) => {
  await cur().locator('#start').tap()                       // cur() 是当前页
  await page.workers()[0].evaluate(() => wx.navigateBack()) // 在逻辑线程里调 wx
  await page.screenshot({ path: 'shots/x.png' })
})
```

| 选项 | 作用 |
|---|---|
| `seed: {键: 值}` | 启动前塞好存档 |
| `options.privacyDeclared: false` | 装作后台没声明麦克风，录音报 errno 112 |
| `options.privacyAgreed: true` | 装作用户早就同意过隐私 |
| `options.allowHosts: ['域名']` | 只放行这些域名，其余 `wx.request`、`wx.downloadFile` 失败 |
| `shim: false` | 不加补丁，看容器原样 |

浏览器用本机 Playwright 缓存里的 headless shell，没有就用系统 Chrome。也可以设 `WEAPP_LAB_BROWSER=/路径`。

## 用了什么

| 东西 | 版本 | 许可 | 干什么 |
|---|---|---|---|
| `@dimina/compiler` | 1.5.2 | Apache-2.0 | 滴滴星河小程序编译器 |
| `@dimina/fe-container-sdk` | 1.9.4 | Apache-2.0 | 网页容器，逻辑在 Worker，页面在 iframe |
| `vite` / `playwright-core` | 8.4.6 / 1.66.1 | MIT / Apache-2.0 | 起服务、驱动浏览器 |
| `miniprogram-ci`（在 `ci/`） | 2.1.31 | MIT | 微信官方编译器，离线查语法 |

`lab.mjs` 的启动方式参考了 didi/dimina 仓库里的 `fe/packages/e2e`（Apache-2.0，提交 46e33c7）。

## 文件

- `lab.mjs` 编译并打开。`shot.mjs` 出图。`check.mjs` 静态检查。
- `shim/` 本地补丁：音频、录音、隐私、同步存储、请求、震动。**绝不能进正式包。**
- `app/` 样例小程序：3 页、1 组件、1 分包。
- `ci/official.cjs` 官方编译器离线跑法。它用了包的内部结构，所以版本锁死，升级后先跑 `npm run selftest`。

## 仿不了的

- Skyline、插件（同声传译）、微信登录、支付、分享、转发文件。
- 域名白名单的真实判定，官方隐私弹窗，真麦克风权限。
- iPhone 的 WKWebView、刘海安全区、真机流畅度、真机字体。
- 冷启动直接进分包页。这里是先开首页再跳过去。
- 内置组件的默认样式有出入，例如输入框宽度。
- Worker 里有 `fetch`，微信没有。`check.mjs` 会拦。

## 依赖漏洞

`npm audit`：主目录 10 条（9 高），来自 dimina 的旧解析库；`ci/` 82 条（41 严重），来自官方包的旧依赖。
只在本机处理自己的代码，风险可控。别装进产品，别拿它处理来路不明的小程序。

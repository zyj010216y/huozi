# 微信小程序工程调研

2026-12-28 03:45（北京）。官方文档当天读的。标"实测"的是在本机跑过的。真机一次没上。

## 一、结论与 15 条工程规则

**结论**

1. 能做。个人号能发布"词汇练习"，AI 对话进不了公开版。
2. 没有开发者工具，也能在本机渲染和点按小程序。用滴滴的 dimina，已跑通。
3. 核心代码不用改，编译成一个 13KB 的文件就能用。5.7M 文字内容拆成 5 个分包，已过官方编译器。
4. 最大的未知：github.io 上的**音频**，正式版能不能直接放。官方没写，要真机试一次。

**15 条规则**

| # | 规则 | 为什么 |
|---|---|---|
| 1 | 渲染用 WebView，不开 Skyline | Skyline 要专门工具调试，本机也仿不了 |
| 2 | 媒体地址只写在 `config.js` 一处 | 将来换域名只改一行 |
| 3 | github.io 的媒体只交给 `<image src>` 和 `InnerAudioContext.src` | `wx.request`、`wx.downloadFile`、`wx.getImageInfo` 都要白名单 |
| 4 | 文字内容全部进包，构建时把 JSON 转成 `.js` | github.io 加不进白名单，正式版拉不到 JSON |
| 5 | 内容放 `pages: []` 的内容分包，每个不超过 1.7M，用 `require(路径, 成功, 失败)` 取 | 单包上限 2M，留余量 |
| 6 | 取内容的路径写死，由构建脚本生成对照表 | 拼出来的路径编译器看不见 |
| 7 | 核心用 esbuild 打成一个 CommonJS 文件，不走"构建 npm" | 导入即可编译，少一步 |
| 8 | 主包只放首页、标签页、核心、报头图 | 主包也是 2M |
| 9 | 进度拆成多个键，每个远小于 1MB；写失败要提示 | 单键 1MB，总共 10MB |
| 10 | 动画只动 `transform` 和 `opacity`；拖牌用 WXS；落牌才 `setData` 一次 | 逐帧 `setData` 会卡 |
| 11 | 样式只用 class 选择器；包内图用 PNG/JPG，网络 webp 图加 `webp` 属性 | 属性选择器和带参数伪类，官方说不支持 |
| 12 | 报头用预渲染图，正文用系统字体 | 整套中文字体太大 |
| 13 | 录音走三道关：后台声明 → 用户同意隐私 → 麦克风授权，每关失败都有话说 | 漏一关就录不了 |
| 14 | AI 对话在**编译时**剔除，不做远程开关 | 审核版和线上版不一致属违规 |
| 15 | 对外文案写"排字练习"，不写游戏、牌局、抽卡、抽奖 | 防止被划成游戏，抽奖内容会被拒 |

每次提交前跑 `node check.mjs <目录>`。第 2、4、5、8、11、14 条它能查一部分，其余靠人看。

## 二、逐条答案

### 1. 域名、备案、调试模式

[网络说明](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/network.html)：白名单管 `wx.request`、`wx.uploadFile`、`wx.downloadFile`、`wx.connectSocket`。只认 https/wss，"域名必须经过 ICP 备案"。

| 用法 | 要不要白名单 | 依据 |
|---|---|---|
| `wx.request`、`wx.downloadFile` | 要 | 上面的网络说明 |
| `wx.getImageInfo` 网络图 | 要，download 域名 | [接口页](https://developers.weixin.qq.com/miniprogram/dev/api/media/image/wx.getImageInfo.html)明写 |
| `<image src>` | 官方没列。社区帖摘要说正式版不配也能显示 | [image](https://developers.weixin.qq.com/miniprogram/dev/component/image.html)、[社区帖](https://developers.weixin.qq.com/community/develop/doc/0000a6f03a09e8d1054acdd6d5e400)（只看到搜索摘要，原帖要登录） |
| `InnerAudioContext.src` | 官方没写。网上说法打架 | [接口页](https://developers.weixin.qq.com/miniprogram/dev/api/media/audio/InnerAudioContext.html) |
| `BackgroundAudioManager.src` | 官方没写。本产品用不到 | [接口页](https://developers.weixin.qq.com/miniprogram/dev/api/media/background-audio/BackgroundAudioManager.html) |
| `wx.loadFontFace` | 要 https 和跨域头；白名单没写 | [接口页](https://developers.weixin.qq.com/miniprogram/dev/api/ui/font/wx.loadFontFace.html) |

| 在哪儿跑 | 查不查域名 |
|---|---|
| 开发者工具 | 勾了"不校验"就不查 |
| 手机开发版、体验版，没开调试 | 查 |
| 手机开发版、体验版，开了调试 | 不查 |
| 正式版 | 查。但[官方写明](https://developers.weixin.qq.com/miniprogram/dev/api/base/debug/wx.setEnableDebug.html)调试开关对正式版也有效 |

**github.io 的意思**：域名不归我们，备不了案，加不进白名单。能指望的只有图片和音频直连。大陆访问还时快时慢。

**现在自己试**：申请[测试号](https://developers.weixin.qq.com/miniprogram/dev/devtools/sandbox.html)，扫码就有，能真机预览。手机上点右上角"打开调试"。媒体留在 github.io。

**以后公开**，按顺序选：

1. 正式做：自己的已备案域名加国内 CDN。只改 `MEDIA_BASE`。
2. 不想备域名：发音转成 base64 放内容分包，取出来写成本地文件再放。按现有对话音频 48kbps 估，一个单词约 9KB，剩下约 22M 能装两千多个词。**没试过。**
3. 媒体加载不出来时，练习照常走。图片换成文字牌，音频按钮变灰。

注意：[官方规定](https://developers.weixin.qq.com/miniprogram/dev/framework/subpackages/basic.html)一个分包不能用另一个分包的图片和音频，只能用主包和自己的。所以"媒体分包"直接引用行不通，JS 模块可以。

### 2. 各种上限

| 项 | 数字 | 出处 |
|---|---|---|
| 主包、每个分包 | 2M | [分包](https://developers.weixin.qq.com/miniprogram/dev/framework/subpackages.html) |
| 整个小程序 | 30M（服务商代开发 20M） | 同上 |
| 预下载 | 同一分包的页面共用 2M | [预下载](https://developers.weixin.qq.com/miniprogram/dev/framework/subpackages/preload.html) |
| 异步取别的分包的 JS | 基础库 2.11.2 起 | [分包异步化](https://developers.weixin.qq.com/miniprogram/dev/framework/subpackages/async.html) |
| 本地存储 | 单键 1MB，总共 10MB | [存储](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/storage.html) |
| 本地文件 | 200MB | [文件系统](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/file-system.html) |
| setData | 体验评分要求一次不超过 256KB | [性能评分](https://developers.weixin.qq.com/miniprogram/dev/framework/audits/performance.html) |
| 节点 | 建议少于 1000 个，深度少于 30 层 | 同上 |
| 页面栈 | 最多十层 | [navigateTo](https://developers.weixin.qq.com/miniprogram/dev/api/route/wx.navigateTo.html) |
| 页面总数 | 没找到官方上限 | — |
| 标签页图标 | 40KB，只能用本地图 | [全局配置](https://developers.weixin.qq.com/miniprogram/dev/reference/configuration/app.html) |

- **基础库**：最新 [3.18.3](https://developers.weixin.qq.com/miniprogram/dev/framework/release/)。最低设 2.32.3，隐私接口从这版起有。3.7.9 才有的能力先判断再用。
- **渲染引擎**：默认就是 WebView。[Skyline](https://developers.weixin.qq.com/miniprogram/dev/framework/runtime/skyline/introduction.html) 更顺，但限制多，先不碰。
- **webp**：WebView 下默认不解析，要加 `webp="{{true}}"`，而且只支持网络图。
- **音频**：mp3、m4a、aac、wav 两个平台都行。ogg、flac 只有安卓行。用 mp3。
- **语法**：不能用 `eval` 和 `new Function`，见 [JS 支持](https://developers.weixin.qq.com/miniprogram/dev/framework/runtime/js-support.html)。没有 `window`、`document`、`fetch`。
- **TypeScript**：工具插件只去掉类型，不查错，见[编译说明](https://developers.weixin.qq.com/miniprogram/dev/devtools/codecompile.html)。我们自己先编译好。
- **npm**：用了才要点"构建 npm"，见 [npm](https://developers.weixin.qq.com/miniprogram/dev/devtools/npm.html)。预编译好的 JS 没有这一步。实测：现有 `core/` 打成一个文件后，官方编译器通过，间隔算法在本机跑出结果。

### 3. 录音为什么会悄悄失败

三道关，缺一不可：

1. **后台声明**。小程序后台《用户隐私保护指引》勾"访问你的麦克风"。没勾，直接报 errno 112。见[隐私条目](https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/miniprogram-intro.html)。
2. **用户同意隐私**。2023-10-17 起一律生效，写不写 `__usePrivacyCheck__` 都一样。见[隐私开发指南](https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/PrivacyAuthorize.html)。
3. **麦克风授权** `scope.record`。拒绝过一次就不再弹窗，只能引导去 `wx.openSetting`。见[授权](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/authorize.html)。

`requiredPrivateInfos` 只管 8 个定位接口，`permission` 只管定位，都和麦克风无关，见[全局配置](https://developers.weixin.qq.com/miniprogram/dev/reference/configuration/app.html)。

代码必须有：

- 先挂 `onStart`、`onStop`、`onError`，再 `start`。开始后两秒没回音，当失败处理。
- 自己接 `wx.onNeedPrivacyAuthorization`，就要放 `<button open-type="agreePrivacyAuthorization">`，**在它的回调里**才能 `resolve({ event: 'agree', buttonId })`。不接也行，微信会弹自带的框。
- 码率要配采样率。16000 只能配 24000–96000，配错就失败。见 [start 参数](https://developers.weixin.qq.com/miniprogram/dev/api/media/recorder/RecorderManager.start.html)。一次最长 10 分钟。
- 推荐：`{ duration: 15000, sampleRate: 16000, numberOfChannels: 1, encodeBitRate: 48000, format: 'mp3' }`。
- 样板代码在 `tools/weapp-lab/app/lesson/pages/speak/speak.js`，四种结果都测过。

**别漏**：剪贴板和选聊天文件也是隐私接口。导出导入进度要用，得一起声明。

### 4. 动画和手势

| 用在哪 | 用什么 | 注意 |
|---|---|---|
| 翻牌、压印、错牌抖动 | CSS `transition`、`@keyframes` | 首选 |
| 拖牌 | [WXS 响应事件](https://developers.weixin.qq.com/miniprogram/dev/framework/view/interactive-animation.html) | 2.4.4 起。不经过逻辑线程，所以跟手 |
| 时间点要算出来的动画 | [`this.animate`](https://developers.weixin.qq.com/miniprogram/dev/framework/view/animation.html) | 2.9.0 起，只有 WebView 能用 |
| 纸屑、油墨、分享图 | [canvas 2d](https://developers.weixin.qq.com/miniprogram/dev/component/canvas.html) | 单边最大 1365 |
| 简单拖动 | [movable-view](https://developers.weixin.qq.com/miniprogram/dev/component/movable-view.html) | 样子难改，只当备用 |

牌桌用 CSS 加 WXS。点按必须能完成整局，拖动只是多一种玩法。`setData` 的写法看[官方建议](https://developers.weixin.qq.com/miniprogram/dev/framework/performance/tips/runtime_setData.html)。

### 5. 字体

- `wx.loadFontFace` 收 https 地址。3.7.9 起也收 Data URL。
- 用 TTF 或 WOFF。官方提醒 WOFF2 在低版本 iOS 会失败。
- 远程字体要跨域头，要全局生效得在 `app.js` 里调。画布里要用，`scopes` 加 `native`。
- 没查到官方的字体大小上限。
- **做法**：报头、大标题、段位名预渲染成 PNG。字数固定的那几十个字，可以裁一个小子集走 Data URL。失败就用系统宋体，版面不能乱。
- 原生组件基本都能同层渲染了，输入框获得焦点时除外，见[原生组件](https://developers.weixin.qq.com/miniprogram/dev/component/native-component.html)。

### 6. 发音和语音识别

官方[微信同声传译](https://developers.weixin.qq.com/miniprogram/dev/platform-capabilities/extended/translator.html)插件，免后端。

| 项 | 内容 |
|---|---|
| 声明 | 先在后台"插件管理"添加，再写进 `app.json` 的 `plugins`：`WechatSI`，版本 `0.0.7`，`provider` 为 `wx069ba97219f66d99` |
| 识别 | 英文可用，一次最长 60 秒，返回文字和录音文件。每分钟 250 次，每天 3 万次 |
| 合成 | 英文可用，一次最多 50 字，地址 3 小时后失效。每分钟 100 次，每天 2 万次 |
| 个人号 | 申请额度的模板写"个人则填写个人"，看来能用。没实测 |

**做法**：发音用提前生成的 mp3，不靠插件。插件只用来听写用户说的话，再和原句比对。包一层 `asr.js`，用不了就退回"录音加回放"。插件只在口语分包里引用。

### 7. 个人号发布

**类目**。[个人类目表](https://developers.weixin.qq.com/miniprogram/product/material/)里有"教育服务-教育信息展示"和"工具-信息查询"。没有游戏，没有深度合成。前者不许卖课、不许放教学视频。建议两个都选。

**备案**。[流程](https://developers.weixin.qq.com/miniprogram/product/record/)：填信息 → 平台初审 1–2 个工作日 → 24 小时内短信核验 → 省通管局 1–20 个工作日。

- [备案服务内容](https://developers.weixin.qq.com/miniprogram/product/record/receord_category.html)里，教育下面四项全写着"个人备案：不建议选择"。
- 可选的有"咨询广场"（含科普）和部分"其他"。建议选咨询广场。
- 名字不能带新闻、报刊、期刊、出版、教育、培训，见[常见问题](https://developers.weixin.qq.com/miniprogram/product/record/record_faq.html)。"活字报"不含这些词。人工会不会联想到报刊，没把握，先备一个名字。

**会不会被当成小游戏**。有风险。

- [选了游戏类目就改不回来](https://developers.weixin.qq.com/miniprogram/product/reject.html)（2.1.3）。注册时别选。
- 小游戏里，[个人不能选牌类](https://developers.weixin.qq.com/minigame/introduction/guide/type.html)。所以别叫"牌局"。
- 首页先看到"今日词汇"和"查词"，两下之内能用到，练习放在后面。
- 赌博、有奖竞猜、抽奖内容会被拒（3.2.8.9）。收藏用"凑齐解锁"，不用随机抽。
- 官方禁"测试类内容"，举的例子是算命、抽签、星座（3.2.4）。英语定级应该不算，我的判断，没核实。

**AI 对话**。个人号公开版放不了。

- 深度合成类目不对个人开放。社区有同样被拒的例子（[帖子](https://developers.weixin.qq.com/community/develop/doc/00028a88718718562b848de0166c00)，只看到摘要）。
- 用户自己填 key，官方没有豁免的说法。
- [运营规范](https://developers.weixin.qq.com/miniprogram/product/) 2.5.19 要求审核版和线上版一致。先关后开就是违规。
- 自由输入还要内容安全检查，[接口](https://developers.weixin.qq.com/miniprogram/dev/server/API/sec-center/sec-check/api_msgseccheck.html)要从服务器调。我们没有服务器。
- **安排**：网页版照常有。小程序自用版编译进去，开调试使用。公开版整页剔除，用 `check.mjs --release` 把关。将来换企业主体、办好手续再放开。

### 8. 不装开发者工具能不能验证

能。下面几个查过，只有 dimina 真跑了渲染。

| 工具 | 版本 | 许可 | 结果 |
|---|---|---|---|
| [didi/dimina](https://github.com/didi/dimina) | 编译器 1.5.2，容器 1.9.4 | Apache-2.0 | **可用**。渲染、点按、拖动、分包都通 |
| miniprogram-simulate | 1.7.0 | MIT | 只测单个组件，不能开整页。没跑 |
| glass-easel | 1.3.0 | MIT | 微信官方组件框架，要自己搭壳。没跑 |
| @weapp-vite/web | 2.4.0 | MIT | 自称实验性。没跑 |
| wept、hera-cli | 0.9.6、1.3.1 | — | 2022 年后没更新，不用 |

不必自己另写一套。现在的补丁加脚本一共 480 行左右。

### 9. 能自动查什么

`check.mjs` 三层：

1. **自写规则**：文件缺失、浏览器专有全局、跨分包引用、JSON 引用、体积、隐私接口清单、公开版混进 AI 地址。
2. **dimina 编译**：能抓出模板表达式写错。
3. **微信官方编译器** `miniprogram-ci`：不要 AppID，不要密钥，断网也能跑。

官方编译器的 12 种坏样本，抓住 8 种。漏掉的是表达式错、样式引用缺失、脚本引用缺失、超过 2M，前两层都补上了。现在 18 个样本全部符合预期。

[miniprogram-ci](https://developers.weixin.qq.com/miniprogram/dev/devtools/ci.html) 的上传和预览要代码上传密钥。这两样留给你本人。

## 三、可用的本地验证办法

```bash
cd tools/weapp-lab
npm install && (cd ci && npm install)     # 只在第一次

node shot.mjs ./app pages/table/table shots/table.png 390 844   # 渲染一页
node check.mjs ./app                                            # 静态检查
npm test                                                        # 点按、拖动、录音
```

换成自己的目录：`node shot.mjs ../../dist/weapp pages/index/index shots/home.png`

实测（Node 22.23.2，无头 Chrome 148）：

| 项 | 结果 |
|---|---|
| 编译加打包 | 约 0.6 秒 |
| 启动 | 0.5–0.9 秒 |
| 互动 15 步 | 全过：循环、条件、模板、组件事件、WXS 拖动、画布、存档、分包、输入框 |
| 录音隐私 5 场景 | 全过：同意、拒绝、没声明、麦克风被拒、存储和域名拦截 |
| 真实数据 | `core/` 四个文件打成 13KB，内容 5.7M 拆 5 个分包，异步取到一块 |

截图在 `tools/weapp-lab/shots/`。

录音、音频、隐私、同步存储是我写的**模拟**。它证明代码流程对，不证明手机上一定行。仿不了的清单在 `tools/weapp-lab/README.md`。

## 四、推荐的工程目录结构

```
huozi/
  core/                  纯逻辑，不碰 wx 和 window
  content/data/          index.json、lex.json、e/*.json
  weapp/                 小程序源码
    app.js  app.json  app.wxss  config.js
    platform/            store.js  audio.js  recorder.js  asr.js  share.js
    pages/               home  words  me        （主包，标签页）
    components/          type-tile  masthead  privacy-sheet
    pkg-play/            排字练习
    pkg-speak/           口语，录音和插件都在这里
    pkg-ai/              只有自用版编译进去
  tools/build-weapp.mjs  打包核心、转内容、拆分包、剔除 AI
  tools/weapp-lab/       本地验证
  dist/weapp/            产物，开发者工具导入这个目录
```

按 12-28 的内容量算出的分包：

| 分包 | 装什么 | 大小 |
|---|---|---|
| 主包 | 首页、核心、报头 | 目标 1.5M 以内 |
| `content-0` | 词表索引、词根表 | 0.69M（索引实测 0.56M） |
| `content-1` 到 `content-3` | 词条详情，每个 20 块左右 | 各约 1.66M |
| `content-4` | 剩下 2 块 | 0.17M |

核心打包：

```bash
npx esbuild weapp/core-entry.js --bundle --format=cjs --platform=neutral \
  --target=es2018 --charset=utf8 --outfile=dist/weapp/utils/core.js
```

取内容的对照表由构建脚本生成，每条都写死路径：

```js
// dist/weapp/utils/content-map.js
module.exports = {
  0: (ok, no) => require('../content-1/0.js', ok, no),
  1: (ok, no) => require('../content-1/1.js', ok, no),
}
```

`project.config.json` 里 `urlCheck` 写 `true`。自己调试要关，写进 `project.private.config.json`，不提交。

存储统一用异步接口，启动时读进内存。导出进度用 `wx.shareFileMessage` 发文件，它只能在点按时调；剪贴板做备用。导入用 `wx.chooseMessageFile`。

## 五、发布前清单

**代码**

- [ ] `node check.mjs dist/weapp --release` 零红
- [ ] 公开版里搜不到 AI 页面、模型地址、key 输入框
- [ ] `MEDIA_BASE` 不是 github.io，或已真机证明能用
- [ ] 断网、媒体加载失败时，练习能走完
- [ ] 全程没有"游戏、牌局、抽卡、抽奖、测试版"字样

**后台（要你本人扫码）**

- [ ] 注册时不选游戏
- [ ] 类目：教育信息展示、工具-信息查询
- [ ] 隐私指引声明：麦克风、剪贴板、选中的文件
- [ ] 最低基础库 2.32.3
- [ ] 备案通过，手机保持能接电话
- [ ] 用了识别才加同声传译插件

**真机（iPhone 和安卓各一台）**

- [ ] 关掉调试模式，图片能显示，音频能响
- [ ] iPhone 静音键打开时有声音（`obeyMuteSwitch: false`）
- [ ] 第一次录音：同意、拒绝、去设置里打开，三条路都走一遍
- [ ] 拖牌跟手，刘海和底部横条不挡东西
- [ ] 导出再导入，进度一致

## 六、没核实

1. github.io 的音频在正式版能不能直接放。**最要紧，先试这条。**
2. github.io 的图片在正式版能不能显示。只有社区摘要说能。
3. 远程字体要不要白名单。字体大小有没有上限。
4. `api.deepseek.com` 能不能加进 request 白名单。
5. 个人号实际能不能用同声传译。
6. `pages: []` 的内容分包在真机上能不能用。只过了官方编译器和本机渲染。
7. base64 音频写成本地文件再放。只是设想。
8. "活字报"能不能过名称审核，排字玩法会不会被判成游戏。
9. 各版本基础库的用户占比。官方页面是动态加载的，没读到。
10. 真机流畅度、发热、字体观感。跳过，没有设备。
11. 微信社区原帖。要登录才能看，我没有登录，只用了搜索摘要。

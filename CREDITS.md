# 署名与许可

程序代码按 [MIT](LICENSE) 公开。下面这些不是我们的，各按各的许可。

| 用在哪 | 出处 | 许可 | 我们改了什么 |
|---|---|---|---|
| 约 7,300 个词的词条、例句、释义、配图、单词和例句录音 | [Word Atlas](https://github.com/designfuchen/word-atlas)，Word Atlas contributors | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 重排数据；例句音频转低码率；配图转灰度并缩小；另外补写约 550 个词。内容由 AI 生成，没有逐条人工校对；录音是合成的 |
| 词根的写法和来源、约 180 个补充词的例句 | [specroots](https://github.com/writerforight/specroots)，Eren Can Almaz | MIT | 中文说明、中文翻译自己写 |
| 部分单词的拆法 | [RootSlots](https://github.com/amazing1102/RootSlots) | MIT | 只取拆分，人工挑掉不成立的 |
| 词频、中文释义核对 | [ECDICT](https://github.com/skywind3000/ECDICT) | MIT | 只用来排序、核对和补短释义 |
| 「各地口音」录音 | CSTR VCTK Corpus 0.92. C. Veaux, J. Yamagishi, K. MacDonald, CSTR, University of Edinburgh. <https://doi.org/10.7488/ds/2645> | CC BY 4.0 | 挑了 27 句 155 条，剪掉头尾静音，转成 mp3。请勿用来识别说话人或克隆声音 |
| 场景、短报、语法课、套话、辨音、补充词的朗读 | [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) 在本机合成 | Apache-2.0 | 合成语音 |
| 复习算法 | [FSRS-6](https://github.com/open-spaced-repetition/ts-fsrs)，Open Spaced Repetition | MIT | 照公开公式重写，测试里和官方实现逐步对照 |
| 界面框架 | [Preact](https://github.com/preactjs/preact) | MIT | 未改 |

## 字体

都切了子集，并按 SIL OFL 1.1 的要求改了名。许可原文在 [`web/fonts/`](web/fonts)。

| 改名后 | 原字体 |
|---|---|
| Huozi Song | 寒蝉锦书明朝 Chill Jinshu Mincho |
| Huozi Fang | 朱雀仿宋 Zhuque Fangsong |
| Huozi Roman | Old Standard TT |
| Huozi Black | UnifrakturCook |
| Huozi Wire | Courier Prime |

## 自己编的

语法 48 课、场景对话 36 段、短报 24 篇、套话 120 句、辨音 111 对、定级题、牌局规则和音效。
等级是自己排的，参考了 CEFR 和 CEFR-J，不是官方考级。报上的人和事都是虚构。

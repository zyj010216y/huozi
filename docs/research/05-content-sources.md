# 05 内容来源：能用什么，怎么署名

日期：2026-12-28（北京）。用途：公开仓库，以后可能商用。
判断标准：允许再分发，允许商用。律师没看过，这里只是按许可原文做的工程判断。

## 一、推荐组合

| 模块 | 用什么 | 许可 | 说明 |
|---|---|---|---|
| 单词分级 A1–B2 | CEFR-J 词表 1.6 | 免费，可商用，须引用 | 主力，6,868 个词头 |
| 单词分级 C1 和补缺 | word-atlas | CC BY 4.0 | 两份合并后 9,513 词 |
| 补到 1 万以上 | ECDICT 考试标签加词频 | MIT | 还有 1,030 个高频考试词可补。先剔掉混进来的人名，等级标“估” |
| 语法顺序 | CEFR-J 语法表做依据，48 点自己写 | 须引用 | 等级是事实，例句和讲解全是自写 |
| 真人口音 | VCTK 0.92 | CC BY 4.0 | 主力，11 种口音，日常短句 |
| 补充口音 | GLOBE V3 | CC0 | 新加坡、香港、菲律宾、非洲等 |
| 真实对话听力 | AMI 会议录音 | CC BY 4.0 | B2 以上再用，没试取 |
| 阅读 | VOA 慢速英语、Wikinews 存档、Global Voices、1931 年前老报纸 | 公有领域或 CC BY | 老报纸最贴“老报馆”主题 |
| 语块、场景、假词 | 自己写 | 自有 | 现成词表都没有开放许可 |

合并后的等级分布：A1 1,125，A2 1,354，B1 2,327，B2 3,165，C1 1,281，C2 261。
两份词表重合 4,805 词，94% 的等级相差不超过一级。冲突时听 CEFR-J 的。

**一个缺口：** VCTK 是一句一句念的，不是自然对话。口音丰富、又能商用的真人对话，目前只找到 AMI。场景对话先用自写稿加合成语音，页面上写明是合成的。

## 二、许可表

“看过”一列：**原件**指打开了许可文件或官方页面；**搜索**指只看到检索摘要。

### 1. 单词分级

| 来源 | 许可要点 | 能不能用 | 署名怎么写 | 看过 |
|---|---|---|---|---|
| [CEFR-J Wordlist 1.6](http://www.cefr-j.org/download.html) | 版权归东京外国语大学投野研究室。免费，含商用。改过再用也行。都要引用，不担保 | **能，主力** | The CEFR-J Wordlist Version 1.6. Compiled by Yukio Tono, Tokyo University of Foreign Studies. Retrieved from http://www.cefr-j.org/download.html on 28/12/2026 | 原件（日文条款） |
| [word-atlas](https://github.com/designfuchen/word-atlas) | 内容 CC BY 4.0 | **能** | Word Atlas contributors（词光）, https://github.com/designfuchen/word-atlas, CC BY 4.0。加一句改动说明 | 原件 |
| [ECDICT](https://github.com/skywind3000/ECDICT) | MIT | **能，补缺** | 附 MIT 声明。别用它的柯林斯、牛津两列 | 原件 |
| [Words-CEFR-Dataset](https://github.com/Maximax67/Words-CEFR-Dataset) | MIT，17 万词 | 能，但不准 | 附 MIT 声明 | 原件 |
| [Zenodo 12501](https://zenodo.org/records/12501) | CC BY 4.0，约 5,756 词，老师打分 | 只做核对 | 作者、标题、链接 | 原件 |
| [Octanove C1/C2](https://github.com/openlanguageprofiles/olp-en-cefrj) | CC BY-SA 4.0 | **慎用**，见第四节 | Octanove Labs 加链接 | 原件 |
| [NGSL 1.2](https://www.newgeneralservicelist.com/new-general-service-list) | CC BY-SA 4.0 | **慎用** | 按页面要求引用作者 | 原件 |
| [wordfreq](https://github.com/rspeer/wordfreq) | 数据是 CC BY-SA 4.0 | **慎用** | 见它的 README | 原件 |
| [EFLLex](https://cental.uclouvain.be/cefrlex/efllex/) | CC BY-NC-SA 4.0 | **不能** | — | 搜索 |
| 牛津 3000/5000、English Vocabulary Profile | 没有开放许可 | **不能抄** | — | 条款页没打开 |

Words-CEFR-Dataset 为什么不靠谱：CEFR-J 之外的词，和 word-atlas 完全一致的只有 22%。它是按词频推的。

### 2. 语法

| 来源 | 许可要点 | 能不能用 | 署名怎么写 | 看过 |
|---|---|---|---|---|
| [CEFR-J Grammar Profile](http://www.cefr-j.org/download.html) | 官网要求引用。“可商用”这句写在 [OLP 仓库](https://github.com/openlanguageprofiles/olp-en-cefrj) 的 README 里，官网没写 | **能，当等级依据** | 投野由紀夫研究室 (2020) CEFR-J Grammar Profile 教員版；Ishii, Y. (2025) CEFR-J Grammar Profile 2025 [Data set] | 原件 |
| English Grammar Profile、GSE、Core Inventory | 没有开放许可 | 只私下核对，不进仓库 | — | 条款页没打开 |

各家等级分歧很大。例如现在完成时：CEFR-J 放 A2，EGP 从 B1 起，GSE 放 A1–A2。
所以产品里要写“等级由本站编排”，不要写“官方等级”。

### 3. 真人语音

| 来源 | 许可要点 | 口音 | 能不能用 | 署名怎么写 | 看过 |
|---|---|---|---|---|---|
| [VCTK 0.92](https://datashare.ed.ac.uk/handle/10283/3443) | CC BY 4.0 | 英格兰 33 人、美 22、苏格兰 19、爱尔兰 9、加 8、北爱 6、南非 4、印度 3、澳 2、威尔士 1、新西兰 1 | **能，主力** | CSTR VCTK Corpus 0.92. C. Veaux, J. Yamagishi, K. MacDonald, CSTR, University of Edinburgh. https://doi.org/10.7488/ds/2645. CC BY 4.0。加一句改动说明 | 原件 |
| [GLOBE V3](https://huggingface.co/datasets/MushanW/GLOBE_V3) | CC0，来自 Common Voice 21.0 | 说话人自报，几十种 | **能，补充** | 不强制。建议写 GLOBE V3 (Wang, Song, Jha 2024), from Mozilla Common Voice | 原件 |
| [AMI 会议语料](https://groups.inf.ed.ac.uk/ami/corpus/) | CC BY 4.0 | 参会者来自多国 | **能**，没试取 | AMI Meeting Corpus, CC BY 4.0 | 原件 |
| [CMU ARCTIC](http://www.festvox.org/cmu_arctic/) | 任何用途，含商用。保留声明，改动要标 | 18 人，有苏格兰、加、印、德等 | 能，备用。句子来自老小说，偏书面 | 保留 COPYING 全文 | 原件 |
| [LibriSpeech](https://www.openslr.org/12/) | CC BY 4.0 | 没标口音 | 能，用处小 | Panayotov, Chen, Povey, Khudanpur (2015) | 原件 |
| [LibriVox](https://librivox.org/pages/public-domain/) | 公有领域 | 没标口音 | 能，适合长朗读 | 不强制，建议写朗读者 | 原件 |
| [VoxPopuli](https://github.com/facebookresearch/voxpopuli) | CC0，另有欧洲议会的声明 | 欧洲各国口音 | 能，C1 备用，没试取 | 附欧洲议会来源说明 | 数据卡 |
| [speechocean762](https://www.openslr.org/101/) | CC BY 4.0 | 学习者录音，带专家评分 | 能，用来校准发音打分 | speechocean762, OpenSLR 101 | 原件 |
| [Lingua Libre 英语](https://commons.wikimedia.org/wiki/Category:Lingua_Libre_pronunciation-eng) | 逐个文件不同。抽 300 个：185 个 BY-SA，88 个 CC0，27 个 CC BY | 按录音者 | 只挑 CC0 和 CC BY。多是单词，约 1 秒 | 逐个文件署名 | 接口数据 |
| [EdAcc](https://doi.org/10.7488/ds/7914) | CC BY-SA 4.0，约 40 小时对话 | 很多 | **慎用** | 见第四节 | 原件 |
| [OpenSLR 83](https://www.openslr.org/83/)、[70](https://www.openslr.org/70/) | CC BY-SA 4.0 | 英国和爱尔兰方言；尼日利亚 | **慎用** | 见第四节 | 原件 |
| Common Voice（[Mozilla Data Collective](https://datacollective.mozillafoundation.org/) 版） | 标 CC0，但下载条款禁止转存、转分享和克隆声音 | 很多 | **不能放进仓库** | — | 原件 |
| [Tatoeba 音频](https://tatoeba.org/en/downloads) | 英语音频 98% 是 CC BY-NC-ND | 没标口音 | **不能**。只有约 3,843 条是 CC BY | — | 原件（官方导出表） |
| [L2-ARCTIC](https://psi.engr.tamu.edu/l2-arctic-corpus/) | CC BY-NC 4.0 | 六种母语，含中文 | **不能** | — | 转载页，官网打不开 |
| [Speech Accent Archive](https://accent.gmu.edu/) | BY-NC-SA 4.0 | 最全 | **不能** | — | 原件（页脚） |

**word-atlas 的音频不是真人。** 它的 README 写明由 ElevenLabs 合成。页面上不要写“真人发音”。
释义、例句、插画也是 AI 生成的，作者说还没逐条人工审校。用之前要抽查。

### 4. 阅读

| 来源 | 许可要点 | 能不能用 | 署名怎么写 | 看过 |
|---|---|---|---|---|
| [VOA Learning English](https://learningenglish.voanews.com/p/6861.html) | 自制文字、录音、图片是公有领域，可商用。美联社、路透、法新的稿件除外 | **直接用**，先剔掉通讯社稿 | VOA Learning English, learningenglish.voanews.com | 原件 |
| [Wikinews](https://en.wikinews.org/) | 2024-12-16 起是 CC BY 4.0，之前是 CC BY 2.5。2026-05-04 起停更只读 | **直接用** | 标题、Wikinews、链接、对应版本 | 原件 |
| [Global Voices](https://globalvoices.org/about/global-voices-attribution-policy/) | CC BY，可商用、可改写 | **直接用** | 作者、Global Voices、原文链接 | 原件 |
| [African Storybook](https://www.africanstorybook.org/) | CC BY 4.0 | **直接用**，适合 A1–A2 | 作者、画者、African Storybook | 原件 |
| [Project Gutenberg](https://www.gutenberg.org/policy/license.html) | 美国公有领域。去掉它的名称和许可段就能自由用。别爬网站 | **直接用** | 作者、书名、年份 | 原件 |
| [Chronicling America](https://www.loc.gov/collections/chronicling-america/) | 1931 年前的美国报纸已过 95 年 | **直接用**，扫描识别错字多，要人工校 | 报名、日期、Library of Congress | 搜索，官网拦自动访问 |
| [NASA](https://www.nasa.gov/nasa-brand-center/images-and-media/) | 美国政府作品，不能暗示它背书 | **直接用** | NASA | 原件 |
| [简单英语维基](https://simple.wikipedia.org/) | CC BY-SA 4.0 | **慎用**，建议只借题材 | 条目名、链接、许可 | 原件 |
| OneStopEnglish 语料 | 标 CC BY-SA，但原文是报社稿 | **别用** | — | 原件 |

别国法律不同。老报纸和老书在中国也要看作者去世是否满 50 年。

### 5. 语块和假词

| 来源 | 许可要点 | 能不能用 | 看过 |
|---|---|---|---|
| PHRASE List、PHaVE List、Academic Formulas List、Academic Collocation List | 没找到开放许可 | **不能抄**，已改成自写 120 句 | 搜索 |
| LexTALE、ARC 假词库 | 没找到再分发许可 | **不能抄**，已改成自造 60 个 | 搜索 |
| [Wuggy](https://github.com/WuggyCode/wuggy) | MIT，假词生成器 | 能，以后要更多假词用它 | 原件 |

## 三、口音素材获取办法

### 主路线：VCTK，不用下整包

整包 11.7 GB。爱丁堡大学的服务器支持分段下载。脚本先读目录，再只取要的句子。

```bash
cd content/accents-sample

# 30 条样片。约 1 分钟，下载约 15 MB，得到 clips/ 和 manifest.json
python3 fetch_samples.py

# 155 条。27 句日常话，每句有好几种口音，适合做“同一句，换个人说”
mkdir -p ../accents
python3 fetch_samples.py selection-shared-lines.json ../accents
```

只要 Python 3 和 ffmpeg。换句子就改 `selection.json` 里的编号，例如 `p231_129`。

实测结果：

| | 30 条样片 | 155 条同句对比 |
|---|---|---|
| 来源 | VCTK 20 条，GLOBE 10 条 | 全部 VCTK |
| 用时 | 69 秒 | 4 分 37 秒 |
| 从 VCTK 下载 | 15.1 MB | 29.6 MB |
| 成品大小 | 0.6 MB | 2.8 MB，共 451 秒 |
| 每条 | 2 到 6 秒，4 到 12 词 | 2 到 5 秒，4 到 11 词 |
| 口音 | 约 20 种。VCTK 11 种，GLOBE 补 10 条 | 11 种。英格兰 27、苏格兰 26、爱尔兰 25、北爱 19、美 17、加 14、印度 10、威尔士 9、南非 5、新西兰 2、澳 1 |
| 机器听写对得上 | 27 条 | 148 条（95%） |

对不上的 7 条已在 `selection-shared-lines.json` 里标了 `match: false`，要人听一遍，或者直接删。
155 条目前只在临时目录跑过，没放进仓库。跑上面的命令就能得到。

还能挖多少：全库 13,896 句不同的话，92.8% 是 4 到 12 个词。只含 A1–A2 词、没有人名地名的有 5,929 句，共 16,007 条录音。

挑句子要避开两段：“Please call Stella” 和彩虹那篇。每个人都读，不像日常话。

### 补充路线：GLOBE V3

用来补 VCTK 没有的口音。先查，再把行号填进 `selection.json`。

```bash
curl -G https://datasets-server.huggingface.co/filter \
  --data-urlencode 'dataset=MushanW/GLOBE_V3' \
  --data-urlencode 'config=default' \
  --data-urlencode 'split=test' \
  --data-urlencode "where=\"common_voice_accents\" LIKE '%Singapore%' AND \"utmos\">2.8" \
  --data-urlencode 'length=20'
```

返回里的 `row_idx` 就是行号。报 503 就等几秒再试。

**句子没有过滤。** 上面这条命令查出 5 句，其中 1 句是性暴力内容。每一句都要先看文字再收。

GLOBE 取自 Common Voice 21.0，那时还没有禁止转存的条款。想更稳，收费版可以只用 VCTK。

### 用录音的三条规矩

1. 不猜说话人是谁，不拿这些声音做克隆。
2. 有人要求删，就删。Mozilla 收紧条款，原因就是有人撤回了同意。
3. 每条的来源、许可、改动都在 `manifest.json` 里。页面上要有一页“声音来源”。

## 四、CC BY-SA 的后果

- 可以商用。
- 但改过、合并过的数据，必须用同一个许可公开。
- 混进主词表，整张主词表就得跟着开放。
- 做法：单独一个文件夹，单独署名，不和主表合并。最省事是不用。

涉及的有：Octanove、NGSL、wordfreq、EdAcc、OpenSLR 83 和 70、简单英语维基。

## 五、已经写好的四份草稿

都在 `content/drafts/`。

| 文件 | 内容 | 查过什么 |
|---|---|---|
| `grammar-syllabus.json` | 48 个语法点。A1 13，A2 11，B1 12，B2 8，C1 4 | 前置关系没有倒挂。CEFR-J 条目号和等级逐个对过原表 |
| `chunks.json` | 120 句语块，8 类用途，每类 15 句 | 没有重复 |
| `scenes.json` | 36 个场景，8 大类，257 句关键表达 | 每个场景 6 到 8 句 |
| `pseudowords.json` | 60 个假词：32 个普通长相，28 个带假词缀 | 五份词典都查不到，维基百科没有同名条目，和 3.5 万常用词至少差两个字母 |

语法表里，错因有研究或手册支持的是 17 点。另外 31 点是经验判断，文件里标了 `judgement`。
错因主要参考：[Sun 2014](https://ccsenet.org/journal/index.php/elt/article/view/34251)、[NUCLE 语料](https://aclanthology.org/W13-1703.pdf)、[圣何塞州立大学写作手册](https://gcp-web.sjsu.edu/wac/docs/MandarinEnglishGuide.pdf)。

一处和常识不同：间接疑问句语序错（I don't know where is it），别的母语背景也常犯。讲解里别说成“都怪中文”。

## 六、没核实

**上线前必须处理**

- 录音没有真人听过。机器听写对不上的要人听一遍：样片 3 条（菲律宾、尼日利亚、法国各一条），155 条里 7 条。
- 语块、场景、例句、假词都没请母语者看过。等级是我的判断。
- word-atlas 的音频由 ElevenLabs 合成。上游条款准不准把它当数据集再分发，没查。
- CEFR-J 语法表的商用许可，官网没写。正式收费前，建议发邮件问一句。

**没打开原件**

- 美国国会图书馆、L2-ARCTIC 官网拦自动访问，没绕。
- 牛津词表、EVP、EGP、GSE 的条款页没打开，一律按“不能用”处理。
- 两篇错因研究只看到摘要：although 错误研究、定语从句错误研究。
- Kelly 词表、StoryWeaver、BCcampus、Svarah（印度口音，要申请）没查实。

**没试过**

- VOA 慢速英语现在还更不更新，没确认。旧稿不受影响。
- AMI 和 VoxPopuli 只看了许可，没取过录音。
- Lingua Libre 只抽了前 300 个文件，不是随机样本。

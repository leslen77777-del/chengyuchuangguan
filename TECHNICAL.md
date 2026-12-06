# 技术设计说明

## 技术选型

微信原生小程序（WXML + WXSS + JavaScript），无 npm、无框架、无云服务、无云开发、无云函数、无后端接口、无数据库、无大模型调用。

V1.0 的数据全部在前端：

- **静态题库**：源数据 `data/*.json`，经 `tools/build-data.js` 编译为 `data/*.js`（`module.exports = [...]`）后随代码打包，业务模块通过 `require('../data/xxx.js')` 读取。微信小程序不能直接 `require` JSON 文件，否则运行时报 `module 'xxx.json.js' is not defined`。
- **用户进度**：`wx.setStorageSync('idiom_user_data', ...)`，保存在用户当前设备。
- **网络请求**：核心玩法零请求；仅激励视频广告使用微信官方广告 API，且需开发者主动配置广告位 ID。

因此 `project.config.json` 中没有 `cloudfunctionRoot`，`app.js` 中没有 `wx.cloud.init`，项目不依赖任何云端环境即可运行。

## 分层

| 层 | 目录 | 职责 |
|---|---|---|
| 页面层 | `pages/` | 交互与展示，只调用 services，不直接改金币 |
| 服务层 | `services/` | 游戏流程结算、奖励发放、签到、每日挑战、成就、广告 |
| 引擎层 | `utils/` | 接龙规则、答题规则、儿童点选玩法引擎、计分、等级、索引、搜索、分享 |
| 数据层 | `data/` | 游戏精选题库与配置 |
| 全量词库层 | `pkgDictA/B/C/` | 30895 条成语分包数据，异步加载与搜索 |
| 存储层 | `utils/storage.js` | 默认值合并、版本迁移、统一读写 |

## 关键设计

### 奖励防重复

- 签到使用 `lastCheckInDate` 判断。
- 每日挑战奖励 key 为 `daily:日期:任务key`。
- 成就奖励 key 为 `achievement:成就id`。
- 广告奖励 key 为 `ad:日期:第n次`，且只在 `res.isEnded === true` 时发放。
- 游戏结算使用 `sessionId` 写入 `settledSessions`，重复进入结果页不会重复发奖。

### 成语接龙

- 建立 `byWord / byFirst / byLast` 三个索引。
- 校验顺序：四字汉字 → 词库存在 → 首字匹配 → 本局未使用。
- 电脑根据难度选择候选：简单优先常见且后续可接多的成语；困难优先后续可接少的成语；均排除已使用成语。
- 单局最多 30 回合，玩家回合 45/30/20 秒。
- **点选模式**：`chainEngine.getChoiceOptions()` 生成 1 个可接成语 + 3 个干扰成语，玩家点选即可完成接龙，无需手动输入。首字不符时给出即时提示且不消耗回合。

### 儿童点选玩法

统一由 `utils/kid-games-engine.js` 提供纯逻辑，页面只负责展示与调用服务层：

- **成语填字**：从成语库抽题，挖中间一个字；难度决定题量（8/10/12）和候选字数（4/6/8）。干扰字从其他成语中抽取，避免与本题重复。
- **看图猜成语**：从 `data/picture-quiz.js` 抽题，以 emoji 场景图 + 一句话提示作为线索，四选一作答；答后展示释义与拼音。
- **成语消消乐**：每关 3 个成语共 12 个字块打乱，玩家按成语顺序点击消除；消完进入下一关，连击加分。提示可点亮下一个应点的字块。
- 三个玩法共用一套选择题会话结构（进度、正确数、连胜、提示排除、错题本、结算），结算统一走 `services/game-service.js` 与奖励服务。

### 每日挑战

使用 `dateUtils.createSeededRandom('zhonghua-word-game-' + YYYY-MM-DD)` 生成固定题目，同一天重复进入保持一致，跨天自动重建。答题状态保存在 `userData.daily.questions`。

### 转发分享

所有页面统一引入 `utils/share.js`，实现 `onShareAppMessage` 与 `onShareTimeline`。封面图为 `assets/images/share-cover.png`。页面内 `open-type="share"` 按钮与右上角菜单共用同一套分享参数。

## 数据来源与包体积控制

- 内置题库：原 670 条成语、269 条歇后语为人工校验数据，合并时**全部保留**，接口不变。
- 外部数据源：`chinese-xinhua` 项目的 `idiom.json`（30,895 条）与 `xiehouyu.json`（14,032 条）。经 `tools/merge-external-data.py` 清洗、去重、字段映射后合并。
  - 成语保留四字汉字、拼音、释义、例句齐全的条目；带声调拼音统一转为无声调以兼容现有拼音搜索；按常用字覆盖率估算难度、按释义关键词归类。
  - 歇后语过滤异常长度与重复前半句；源数据答案常含「答案；别名（解释）」，已拆出主答案与别名（`aliases`），运行时补充四选一干扰项、提示文案与来源分类。
  - 合并前的题库备份在 `tools/backup/before-merge/`。
- 微信代码质量检查要求主包 < 1.5MB（硬上限 2MB）。`tools/build-data.js` 从源 JSON 生成运行时模块时自动精简：游戏题库取 **1,200 成语 + 400 歇后语 + 60 看图题**（数据 JS 约 0.46MB），主包实际约 0.7MB；源 JSON 保留 4,000 / 1,200 条完整数据，仅用于校验与再生成，由 `packOptions.ignore` 排除出包。
- `app.js` 顶层只 require 轻量的 `storage.js`；含题库的 `daily-service.js` 延迟到 `onLaunch`/`onShow` 内以 try-catch 加载。这样任一重模块异常都不会阻断 `App()` 注册，避免首页显示「页面不存在」。
- **不要配置 `preloadRule` 预下载多个词库分包**：微信对 `preloadRule` 预下载总量有 2MB 上限，词典页/学习页各预下载 `pkgDictA/B/C`（合计约 3.6MB）会触发「系统错误，错误码 80058，preloadRule source size 3608KB exceed max limit 2MB」，导致预览包上传失败、扫码预览不可用。分包下载改由加载器用 `wx.loadSubPackage` 在需要时显式触发，不占用 preloadRule 配额。
- **全量 30,895 条成语**采用「首屏秒开 + 逐批加载」：`tools/build-full-dict.py` 将每条压缩为 `[word, pinyin, explanation, example]` 紧凑数组，输出 `data/idioms-preview.js`（首屏 100 条、13.9KB，主包同步加载）和 31 个分片 `pkgDictA/B/C/data/chunk-XX.js`（每片 1000 条、约 120KB，3 个分包各约 1.2MB，低于单包 2MB 上限）；全量数据总量约 3.5MB，分包只在首次进入时下载一次。
- **加载器 `utils/full-dict-loader.js` 的可靠性设计**（修复「部分词库加载失败 / 又慢又错」）：
  - `require.async` 跨分包加载的前提是分包已下载到本地，否则会全部失败。加载器在 `startLoad()` 时先用 `wx.loadSubPackage` 显式下载 3 个分包（name 失败时回退 root），下载完成再加载分片，彻底解决「学习页进入时分包未就绪 → 31 片全失败」。
  - 分片由串行改为**并行分批**（每批 4 片），去掉原来每片 16ms 的等待，速度大幅提升。
  - 单分片失败自动重试 2 次（`MAX_RETRY`），仍失败才计入 `failedChunks` 并显示「点此重试」；`retryFailed()` 只重试失败分片，不重复加载已成功的。
  - `subscribe` 状态新增 `packageReady / loading / failed` 字段，页面可展示下载进度与失败提示。
  - **关键：分片路径必须静态化**。`tools/build-full-dict.py` 生成 `utils/full-dict-chunks.js`，内含 31 个 `require.async('../pkgDictA/data/chunk-01.js')` 形式的静态字面量调用。微信小程序的模块依赖在编译期分析，动态拼接路径（`require.async(chunkPath(index))`）在真机上会全部加载失败，而 Node 测试因支持动态 require 会误判通过。`tools/test-require-paths.js` 全项目扫描，强制所有 require 路径为静态字面量，防止该 bug 回归。
- `utils/full-dict-loader.js` 用 `require.async(path).then(...).catch(...)` 逐批加载分片，每批完成后 `setTimeout(16ms)` 让出主线程并通知订阅者刷新；加载器维护单一数据源，页面通过 `subscribe()` 接收进度。`require.async(path, ok, fail)` 回调式写法在微信中不触发回调，是之前长时间卡在加载态的根因。
- 词典页首屏同步读取 100 条立即渲染，加载器在后台逐批扩充，页面显示进度条且搜索结果随加载实时更新。游戏引擎仍同步读取主包精简题库，不受影响。
- 学习页另用 `data/common-idioms.js` 内置常用 100 条（约 13KB，由 `tools/generate-common-idioms.py` 从全量词库生成），`utils/idiom-pool.js` 提供每日精讲、A-Z 首字母筛选、本地搜索和首字母分布统计；学习页秒开不依赖分包。
- **学习页搜索走全量**：关键词/首字母筛选时 `buildResults()` 合并「常用池命中 + 加载器已加载的分片命中」并去重，始终在全量 30895 条范围内搜索，不再局限于常用 100 条；结果以列表展示（`resultList`，点条目弹详情看拼音/注释/例句/收藏），无筛选时仍是翻卡模式。输入关键词触发 `dictLoader.startLoad()`，分片到达后自动刷新结果。
- **A-Z 字母网格**：学习页与词典页的字母条从横向 `scroll-view` 改为 `flex-wrap` 网格，`initials` 为 `{letter, count}` 数组（count 来自全量固定分布 `FULL_INITIAL_COUNTS`，U/V 为 0 置灰拦截），26 个字母一次全部可见，解决了「只看到 A-H」的问题。点字母会清空关键词，避免筛选叠加导致空结果。
- 全量词库不发出任何网络请求、不依赖云服务；`project.config.json` 的 `packOptions.ignore` 已排除源 JSON、文档与工具脚本。

以 `tools/validate-data.py` 输出为最终校验依据。

# 中华文字大闯关 · 微信小程序

微信原生小程序 V1.0，**纯本地版本**：题库源数据为 `data/*.json`，编译为 `data/*.js` 模块后打包在小程序前端，用户进度用 `wx.setStorageSync` 保存在本机。全量 30895 条成语：首屏 100 条放主包秒开，其余拆成 31 个分片放 3 个分包逐批加载（无网络接口、无云服务）。

**不需要云服务、不需要云开发、不需要云函数、不需要后端数据库、不需要大模型 API。** 除激励视频广告由微信平台提供外，核心玩法没有任何网络请求，断网也能正常闯关。

## 功能

- 成语填字：**点选汉字补全成语**，8/10/12 题三档难度，全程不用打字，最适合小朋友。
- 看图猜成语：**看表情图片猜成语**，60 道图形题库、四选一点选作答，附一句话提示与释义。
- 成语消消乐：**按顺序点字块消除成语**，2/3/4 关递进，消除动画与连击加分。
- 成语接龙：改为**点选接龙**（不再需要手动输入），人机对战、三档难度、倒计时、提示、30 回合上限。
- 歇后语猜答案：10 题四选一、答案解释、提示排除错误选项、错题本。
- 每日挑战：按本地日期生成固定 10 题（5 成语 + 5 歇后语），进度与奖励防重复。
- 每日签到：连续签到、第 7 天 100 金币。
- 金币与积分：统一服务管理，初始 100 金币，金币不能为负。
- 等级与成就：8 级成长体系、7 个基础成就。
- 全量成语词典：**30895 条成语**按成语/拼音/释义搜索，查看拼音、注释、例句，可收藏。首屏 100 条秒开显示，其余逐批后台加载，边看边加载不白屏。
- 成语学习：每日精讲从常用 100 条按日期轮换；成语卡片默认 100 张，可切换常用/全量词库；搜索（成语/拼音/释义）与 A-Z 首字母筛选均走全量 30895 条，以结果列表展示、点开看拼音/注释/例句并可收藏；字母网格一次显示全部 26 个字母并标注条数；可翻卡、收藏复习。
- 个人中心：数据统计、收藏、成就、记录、设置、用户协议与隐私政策。
- 激励视频广告：封装完整回调判断，广告位 ID 为空时自动隐藏入口。
- 转发分享：全部 21 个页面（含分包页面）均实现 `onShareAppMessage` 与 `onShareTimeline`，可使用右上角菜单或页面内「转发」按钮分享。

## 目录

```text
app.js / app.json / app.wxss      小程序入口与全局样式
pages/                            18 个主包页面（含三个儿童点选玩法、词典、学习）
data/idioms-preview.js            首屏 100 条（13.9KB），同步加载秒开
pkgDictA/B/C/data/chunk-*.js      31 个分片，每片 1000 条，逐批加载
utils/full-dict-loader.js         进度订阅、逐批加载与全量词库搜索
data/                             精选题库源数据 JSON 与运行时 JS 模块
assets/                           转发封面与底部导航图标
tools/                            题库校验、规则测试、素材生成脚本
```

## 导入微信开发者工具

1. 打开微信开发者工具，选择「导入项目」。
2. 项目目录选择本目录（`zhonghua-word-game`）。
3. AppID 可先使用测试号；正式发布前替换为真实 AppID。
4. 编译类型选择「小程序」，点击编译即可预览。

## 本地校验

```bash
python tools/validate-data.py
node tools/test-engines.js
node tools/test-full-dict.js
```

## 转发功能说明

每个页面的 JS 中都有：

```javascript
onShareAppMessage() { return share.appMessage(this); },
onShareTimeline() { return share.timeline(this); }
```

`utils/share.js` 统一使用 `assets/images/share-cover.png` 作为分享封面。页面内的「转发」按钮使用 `open-type="share"`，微信右上角菜单分享同样生效。

## 广告配置

编辑 `services/ad-service.js` 中的 `AD_CONFIG`：

```javascript
rewardedVideoAdUnitId: '你的激励视频广告位ID'
```

未配置时广告入口自动隐藏，不影响游戏。正式发布前需满足微信流量主开通条件。

## 数据存储（V1.0 纯本地）

题库数据：源数据为 `data/idioms.json`、`data/xiehouyu.json`、`data/picture-quiz.json`、`data/levels.json`、`data/achievements.json`。微信小程序不能直接 `require` JSON 文件（会报 `module 'xxx.json.js' is not defined`），因此运行时读取的是对应的 `data/*.js` 模块（`module.exports = [...]`），随代码一起打包到前端，不经过任何接口。

修改题库后必须重新生成模块：`node tools/build-data.js`。该脚本把 JSON 编译为 JS，并**自动精简游戏题库**（成语取前 1200 条、歇后语取前 400 条），不改动源 JSON；上限定义在脚本的 `LITE_LIMITS`。若要重新生成看图猜成语题库，先执行 `python tools/generate-picture-quiz.py`。

题库分两部分：

1. **游戏精选题库**：来自内置数据 + 外部 `chinese-xinhua` 数据源（成语 30,895 条、歇后语 14,032 条）的清洗合并结果；合并脚本为 `python tools/merge-external-data.py`，合并前备份在 `tools/backup/before-merge/`。为满足微信「主包 < 1.5MB」的代码质量检查并保证首页秒开，游戏运行时只加载 **1,200 条成语 + 400 条歇后语 + 60 道看图题**（约 0.46MB）；源 JSON 仍保留 4,000 / 1,200 条完整数据供校验与再生成。主包实际约 0.7MB。
2. **全量成语词典**：`chinese-xinhua` 的 **30,895 条成语**全部保留，含拼音、注释、例句。编译脚本 `python tools/build-full-dict.py` 生成两类模块：`data/idioms-preview.js`（主包首屏 100 条，13.9KB）和 31 个 `pkgDictX/data/chunk-XX.js` 分片（每片 1000 条、约 120KB，3 个分包各约 1.2MB）。词典/学习页同步拿到首屏立即显示，再通过 `utils/full-dict-loader.js` 用 `require.async(path).then(...)` 逐批加载剩余分片，每批通知页面刷新进度。注意微信分包异步化必须用 Promise 写法，回调式 `require.async(path, ok, fail)` 不会触发。修改源数据后执行 `python tools/build-full-dict.py` 重新生成。

`app.js` 顶层只加载轻量模块，含题库的每日挑战服务延迟到 `onLaunch` 内并做容错，避免任一模块异常导致 App 未注册、首页显示「页面不存在」。`app.json` 的 `preloadRule` 使用分包 root（pkgDictA/B/C）而非 name，且只在学习/词典页预下载，首页不触发任何分包预下载。

`project.config.json` 的 `packOptions.ignore` 已排除不参与运行的源 JSON、文档与工具脚本。

用户进度：Storage Key 为 `idiom_user_data`，使用 `wx.setStorageSync` 保存在当前设备。所有金币和积分变动统一经过 `services/reward-service.js`，页面不直接修改金币。V1.0 为纯本地版本，不具备服务器级防作弊能力。

> 如需换成云服务版本，只需替换 `utils/storage.js` 的数据层，页面与业务代码无需改动；V1.0 默认不做这件事。

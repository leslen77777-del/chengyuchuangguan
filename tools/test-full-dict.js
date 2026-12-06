/**
 * 在 Node 环境模拟微信分包异步加载，测试全量词库加载器。
 * 用法: node tools/test-full-dict.js
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(ROOT, 'utils/full-dict-loader.js'), 'utf-8');
const chunksSource = fs.readFileSync(path.join(ROOT, 'utils/full-dict-chunks.js'), 'utf-8');

// 静态加载表与加载器都要把 require.async 换成受控的模拟函数。
// 关键：路径是编译期静态字面量，Node 与微信行为一致；禁止在测试里用动态路径掩盖 bug。
const patchedChunks = chunksSource.replace(/require\.async\(/g, '__asyncRequire(');
const patched = source.replace(/require\.async\(/g, '__asyncRequire(');

const sandbox = {
  module: { exports: {} },
  console: console,
  setTimeout: setTimeout,
  require: (function () {
    const realRequire = require;
    const fake = function (relativePath) {
      return realRequire(path.resolve(ROOT, 'utils', relativePath));
    };
    fake.async = function () {};
    return fake;
  }()),
  __asyncRequire(relativePath) {
    const resolved = path.resolve(ROOT, 'utils', relativePath);
    return Promise.resolve().then(function () { return require(resolved); });
  }
};

// 注入静态加载表：让 loader 的 require('./full-dict-chunks.js') 拿到模拟版本。
const chunksModule = { exports: {} };
vm.runInNewContext(patchedChunks, {
  module: chunksModule,
  console: console,
  __asyncRequire: sandbox.__asyncRequire
}, { filename: 'full-dict-chunks.js' });
const originalRequire = sandbox.require;
sandbox.require = function (relativePath) {
  if (relativePath === './full-dict-chunks.js') return chunksModule.exports;
  return originalRequire(relativePath);
};
sandbox.require.async = function () {};

vm.runInNewContext(patched, sandbox, { filename: 'full-dict-loader.js' });
const loader = sandbox.module.exports;

function assert(condition, message) {
  if (!condition) throw new Error('断言失败: ' + message);
}

function main() {
  let progressCount = 0;

  loader.subscribe(function (status) {
    if (status.type === 'progress') progressCount += 1;
  });

  const status0 = loader.getStatus();
  assert(status0.loaded === 100, '首屏 100 条立即可用');
  assert(status0.chunks === 0, '尚未加载分片');
  console.log('✓ 秒开：首屏', status0.loaded, '条立即可用');
  assert(loader.search('', 5).length === 5, '首屏搜索可用');

  loader.startLoad();

  const timer = setInterval(function () {
    const status = loader.getStatus();
    if (status.loading) return;
    clearInterval(timer);
    try {
      assert(status.loaded === 30895, '全量 30895 条，实际 ' + status.loaded);
      assert(status.chunks === 31, '31 个分片，实际 ' + status.chunks);
      assert(progressCount === 31, '31 次进度回调，实际 ' + progressCount);
      console.log('✓ 逐批加载：', progressCount, '批，最终', status.loaded, '条');

      const byWord = loader.search('守株', 5);
      assert(byWord.some(function (x) { return x.word === '守株待兔'; }), '中文搜索');
      console.log('✓ 中文搜索', byWord.map(function (x) { return x.word; }));

      const byPinyin = loader.search('shouzhudaitu', 5);
      assert(byPinyin.some(function (x) { return x.word === '守株待兔'; }), '拼音搜索');
      console.log('✓ 拼音搜索', byPinyin.map(function (x) { return x.word; }));

      const byExplain = loader.search('黑暗', 3);
      assert(byExplain.length > 0, '释义搜索');
      console.log('✓ 释义搜索', byExplain.map(function (x) { return x.word; }));

      const byInitial = loader.search('', 5, 'A');
      assert(byInitial.length === 5 && byInitial.every(function (x) { return x.initial === 'A'; }), '首字母筛选');
      console.log('✓ 首字母筛选', byInitial.map(function (x) { return x.word; }));

      const allInitial = loader.search('', 5, 'ALL');
      assert(allInitial.length === 5, 'ALL 不应过滤结果');
      console.log('✓ ALL 不过滤');

      const item = loader.getByWord('守株待兔');
      assert(item && item.pinyin === 'shouzhudaitu' && item.explanation, '精确查找');
      console.log('✓ 精确查找', JSON.stringify(item));

      const random = loader.randomItems(5);
      assert(random.length === 5, '随机卡片');
      console.log('✓ 随机卡片', random.map(function (x) { return x.word; }));

      const daily = loader.dailyItem('2026-12-04');
      const daily2 = loader.dailyItem('2026-12-04');
      assert(daily && daily.word === daily2.word, '每日精讲固定');
      console.log('✓ 每日精讲', daily.word);

      console.log('全部测试通过');
    } catch (error) {
      console.error(error.stack);
      process.exit(1);
    }
  }, 20);
}

main();

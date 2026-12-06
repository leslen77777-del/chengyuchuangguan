/**
 * 在 Node 中模拟 Page 环境，验证学习页的筛选、全量搜索、详情弹窗交互。
 * 用法: node tools/test-learning-page.js
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(ROOT, 'pages/learning/learning.js'), 'utf-8')
  .replace('Page(', '__Page(');

let checks = 0;
function check(condition, message) {
  if (!condition) throw new Error('断言失败: ' + message);
  checks += 1;
  console.log('✓ ' + message);
}

const store = {};
const toasts = [];
const wx = {
  showShareMenu: function () {},
  showToast: function (options) { toasts.push(options.title); },
  getStorageSync: function (key) { return store[key]; },
  setStorageSync: function (key, value) { store[key] = value; },
  navigateTo: function () {}
};

let config = null;
const sandbox = {
  module: { exports: {} },
  console: console,
  setTimeout: setTimeout,
  wx: wx,
  Object: Object,
  __Page: function (value) { config = value; },
  require: function (relativePath) {
    return require(path.resolve(ROOT, 'pages/learning', relativePath));
  }
};

vm.runInNewContext(source, sandbox, { filename: 'learning.js' });

const page = {
  route: 'pages/learning/learning',
  data: {},
  setData: function (patch, callback) {
    Object.keys(patch).forEach(function (key) { this.data[key] = patch[key]; }.bind(this));
    if (typeof callback === 'function') callback();
  }
};
Object.keys(config).forEach(function (key) { page[key] = config[key]; });

function main() {
  page.onLoad();
  check(page.data.mode === 'daily', '默认停留在每日精讲');
  check(!!page.data.dailyItem, '每日精讲有数据');
  check(page.data.cardList.length === 100, '默认翻卡池 100 张');
  check(page.data.initials.length === 27, '字母网格含 ALL + A-Z 共 27 项');
  check(page.data.initials[1].letter === 'A' && page.data.initials[1].count > 0, '字母项带 A 的条数');
  check(page.data.initials[0].count === 30895, 'ALL 项显示全量总数');

  // 关键词搜索：走全量，结果列表非空，自动切卡片页
  page.onInput({ detail: { value: '守株' } });
  check(page.data.mode === 'cards', '输入关键词自动切到成语卡片');
  check(page.data.isFiltering === true, '进入筛选模式');
  check(page.data.resultList.some(function (item) { return item.word === '守株待兔'; }), '关键词命中常用池结果');
  check(page.data.resultCount > 0, '结果列表有条数');

  // 生僻词搜索：常用池没有，验证全量分片命中
  page.onInput({ detail: { value: '阿鼻地狱' } });
  check(page.data.resultList.some(function (item) { return item.word === '阿鼻地狱'; }), '生僻词可由全量词库命中');

  // 拼音搜索
  page.onInput({ detail: { value: 'shouzhu' } });
  check(page.data.resultList.some(function (item) { return item.word === '守株待兔'; }), '拼音搜索命中');

  // 字母筛选：清空关键词、走全量首字母
  page.setInitial({ currentTarget: { dataset: { initial: 'A' } } });
  check(page.data.initial === 'A' && page.data.keyword === '', '点字母清空关键词');
  check(page.data.resultList.length > 0 && page.data.resultList.every(function (item) {
    return item.initial === 'A';
  }), 'A 字母筛选结果正确且全部为 A');

  // 空字母置灰拦截
  page.setInitial({ currentTarget: { dataset: { initial: 'U' } } });
  check(page.data.initial === 'A', 'U/V 空字母点击被拦截，不改变筛选');
  check(toasts.some(function (t) { return t.indexOf('暂无成语') >= 0; }), '空字母有提示');

  // 详情弹窗
  page.onInput({ detail: { value: '守株' } });
  page.openDetail({ currentTarget: { dataset: { word: '守株待兔' } } });
  check(page.data.showDetail === true && page.data.detail && page.data.detail.word === '守株待兔', '点结果打开详情弹窗');
  check(!!page.data.detail.explanation, '详情含注释');
  page.closeDetail();
  check(page.data.showDetail === false && page.data.detail === null, '关闭详情弹窗');

  // 清空筛选回到翻卡
  page.clearKeyword();
  check(page.data.isFiltering === false, '清空后退出筛选模式');
  check(page.data.cardList.length === 100, '清空后回到常用 100 翻卡');

  // 切回常用
  page.setScope({ currentTarget: { dataset: { scope: 'common' } } });
  check(page.data.scope === 'common' && page.data.cardList.length === 100, '切回常用100恢复 100 张');

  if (page.unsubscribe) page.unsubscribe();
  console.log('学习页交互测试全部通过（' + checks + ' 项）');
}

main();

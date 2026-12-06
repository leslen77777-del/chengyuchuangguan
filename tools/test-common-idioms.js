/**
 * 测试学习页常用成语池、每日精讲和 A-Z 筛选。
 * 用法: node tools/test-common-idioms.js
 */
const rows = require('../data/common-idioms.js');
const pool = require('../utils/idiom-pool.js');

function check(condition, message) {
  if (!condition) throw new Error('断言失败: ' + message);
  console.log('✓ ' + message);
}

function main() {
  check(rows.length === 100, '常用成语共 100 条，实际 ' + rows.length);

  const words = rows.map(function (row) { return row[0]; });
  check(new Set(words).size === 100, '常用成语不重复');
  check(rows.every(function (row) {
    return row.length >= 4 && row[0] && row[1] && row[2];
  }), '每条成语都有拼音和注释');

  check(pool.commonCount === 100, '成语池加载 100 条');

  const items = pool.getCommonItems();
  const daily = pool.dailyCommonItem('2026-12-04');
  const daily2 = pool.dailyCommonItem('2026-12-04');
  check(daily && daily.word === daily2.word, '每日精讲同一天固定');
  check(items.some(function (item) { return item.word === daily.word; }), '每日精讲来自常用池');

  const a = pool.searchByInitial('A');
  const b = pool.searchByInitial('B');
  const c = pool.searchByInitial('C');
  check(a.length > 0 && a.every(function (item) { return item.initial === 'A'; }), 'A 首字母筛选可用');
  check(b.length > 0 && b.every(function (item) { return item.initial === 'B'; }), 'B 首字母筛选可用');
  check(c.length > 0 && c.every(function (item) { return item.initial === 'C'; }), 'C 首字母筛选可用');

  const byPinyin = pool.searchLocal('shou', items, 10);
  check(byPinyin.some(function (item) { return item.word === '守株待兔'; }), '常用池拼音搜索');

  const byWord = pool.searchLocal('守株', items, 10);
  check(byWord.some(function (item) { return item.word === '守株待兔'; }), '常用池成语搜索');

  const combined = pool.buildPool({ initial: 'A', keyword: '安居', items: items });
  check(combined.length === 1 && combined[0].word === '安居乐业', '首字母与关键词组合筛选');

  console.log('常用成语池测试全部通过');
}

main();

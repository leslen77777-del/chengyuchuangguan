/**
 * 学习页专用成语池。
 *
 * 常用 100 条成语直接打包在主包 data/common-idioms.js 中，
 * 打开学习页即可使用，不依赖分包异步加载。
 *
 * 数据行格式：[word, pinyin, explanation, example]
 */
const commonRows = require('../data/common-idioms.js');

function toItem(row) {
  if (!Array.isArray(row) || !row[0] || !row[1] || !row[2]) return null;
  const explanation = String(row[2]);
  return {
    word: row[0],
    pinyin: row[1],
    initial: String(row[1]).charAt(0).toUpperCase(),
    explanation: explanation,
    shortExplanation: explanation.length > 34 ? explanation.slice(0, 34) + '…' : explanation,
    example: row[3] || ''
  };
}

const commonItems = (Array.isArray(commonRows) ? commonRows : [])
  .map(toItem)
  .filter(function (item) { return !!item; });

/**
 * 获取常用 100 条成语，返回副本避免页面直接修改缓存。
 */
function getCommonItems() {
  return commonItems.slice();
}

/**
 * 按日期从常用 100 条中取一条，同一天固定，日期变化自动轮换。
 */
function dailyCommonItem(dateText) {
  if (!commonItems.length) return null;
  const text = String(dateText || '').replace(/-/g, '');
  let seed = 0;
  for (let i = 0; i < text.length; i += 1) {
    seed = (seed * 31 + text.charCodeAt(i)) % 1000000007;
  }
  return commonItems[seed % commonItems.length];
}

/**
 * 按拼音首字母筛选。letter 为 A-Z；为空或 ALL 时返回全部。
 */
function searchByInitial(letter, items) {
  const source = Array.isArray(items) ? items : commonItems;
  const key = String(letter || '').trim().toUpperCase();
  if (!key || key === 'ALL') return source.slice();
  return source.filter(function (item) {
    return String(item.initial || String(item.pinyin || '').charAt(0).toUpperCase()) === key;
  });
}

/**
 * 在指定成语池中搜索成语、拼音或释义。
 * 输入单个 A-Z 字母时，按拼音首字母筛选。
 */
function searchLocal(keyword, items, limit) {
  const source = Array.isArray(items) ? items : commonItems;
  const max = limit || source.length;
  const raw = String(keyword || '').trim();
  const key = raw.toLowerCase();
  const compact = key.replace(/\s+/g, '');

  if (!key) return source.slice(0, max);
  if (/^[a-z]$/.test(compact)) return searchByInitial(compact, source).slice(0, max);

  return source.filter(function (item) {
    return (item.word && item.word.indexOf(raw) >= 0) ||
      (item.pinyin && item.pinyin.indexOf(compact) >= 0) ||
      (item.explanation && item.explanation.indexOf(raw) >= 0);
  }).slice(0, max);
}

/**
 * 组合卡片池：先按首字母筛选，再按关键词搜索。
 */
function buildPool(options) {
  const config = options || {};
  let list = Array.isArray(config.items) ? config.items.slice() : commonItems.slice();
  list = searchByInitial(config.initial, list);
  list = searchLocal(config.keyword, list, config.limit || 0);
  return list;
}

/**
 * 统计首字母分布，用于字母网格上展示每个字母下有多少条常用成语。
 */
function initialCounts(items) {
  const source = Array.isArray(items) ? items : commonItems;
  const result = {};
  source.forEach(function (item) {
    const initial = String(item.initial || String(item.pinyin || '').charAt(0).toUpperCase());
    result[initial] = (result[initial] || 0) + 1;
  });
  return result;
}

module.exports = {
  getCommonItems: getCommonItems,
  dailyCommonItem: dailyCommonItem,
  searchByInitial: searchByInitial,
  searchLocal: searchLocal,
  buildPool: buildPool,
  initialCounts: initialCounts,
  commonCount: commonItems.length
};

const idioms = require('../data/idioms.js');
const randomUtils = require('./random-utils.js');

let indexes = null;

function normalize(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, '');
}

function ensureIndexes() {
  if (indexes) return indexes;
  const byWord = {};
  const byFirst = {};
  const byLast = {};
  (idioms || []).forEach(function (item) {
    if (!item || !item.word) return;
    byWord[item.word] = item;
    const first = item.word.charAt(0);
    const last = item.word.charAt(item.word.length - 1);
    if (!byFirst[first]) byFirst[first] = [];
    byFirst[first].push(item);
    if (!byLast[last]) byLast[last] = [];
    byLast[last].push(item);
  });
  indexes = { byWord: byWord, byFirst: byFirst, byLast: byLast };
  return indexes;
}

function getAll() {
  ensureIndexes();
  return idioms || [];
}

function isValidLength(word) {
  return /^[\u4e00-\u9fa5]{4}$/.test(String(word || ''));
}

function getByWord(word) {
  ensureIndexes();
  return indexes.byWord[word] || null;
}

function getByFirst(char) {
  ensureIndexes();
  return indexes.byFirst[char] || [];
}

function getByLast(char) {
  ensureIndexes();
  return indexes.byLast[char] || [];
}

function getInitials(pinyin) {
  return String(pinyin || '')
    .split(/\s+/)
    .map(function (part) {
      return part.charAt(0);
    })
    .join('');
}

function search(keyword, limit) {
  ensureIndexes();
  const key = normalize(keyword);
  const max = limit || 60;
  if (!key) return getAll().slice(0, max);
  const result = [];
  for (let i = 0; i < getAll().length; i++) {
    const item = getAll()[i];
    const pinyinPlain = normalize(item.pinyin);
    const initials = getInitials(item.pinyin);
    if (
      item.word.indexOf(key) >= 0 ||
      item.word.charAt(0) === key ||
      pinyinPlain.indexOf(key) >= 0 ||
      initials.indexOf(key) >= 0
    ) {
      result.push(item);
      if (result.length >= max) break;
    }
  }
  return result;
}

function randomStart(rng) {
  const pool = getAll().filter(function (item) {
    return item.difficulty <= 2 && getByFirst(item.lastChar).length >= 2;
  });
  const chosen = randomUtils.pick(pool.length ? pool : getAll(), rng);
  return chosen || null;
}

function getFollowers(word, excludeWords) {
  const item = getByWord(word);
  if (!item) return [];
  const used = excludeWords || [];
  return getByFirst(item.lastChar).filter(function (candidate) {
    return used.indexOf(candidate.word) < 0;
  });
}

module.exports = {
  getAll: getAll,
  isValidLength: isValidLength,
  getByWord: getByWord,
  getByFirst: getByFirst,
  getByLast: getByLast,
  getInitials: getInitials,
  search: search,
  randomStart: randomStart,
  getFollowers: getFollowers
};

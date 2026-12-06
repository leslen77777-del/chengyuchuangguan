/**
 * 全量成语词典数据加载器（秒开 + 并行分批加载 + 失败重试）。
 *
 * 首屏：data/idioms-preview.js（100 条）同步加载，页面打开立即显示。
 * 全量：30895 条拆成 31 个分片，放在 3 个分包中，共 3.5MB。
 *
 * 加载链路（修复"部分词库加载失败 / 又慢又错"）：
 *   1) 先用 wx.loadSubPackage 显式下载 3 个分包，避免分包未就绪导致 require.async 全部失败；
 *   2) 再并行分批 require.async 分片（每批 4 片），不再串行 + 16ms 等待；
 *   3) 单分片失败自动重试 2 次，仍失败才记录，可调用 retryFailed() 重试；
 *   4) 每片成功都通知页面刷新，用户边看边加载。
 *
 * 数据行格式：[word, pinyin, explanation, example]
 *
 * 注意：微信分包异步化的正确写法是 require.async(path).then(...).catch(...)，
 * 不是 require.async(path, success, fail) 回调形式（该形式在跨分包时可能不触发）。
 */
const previewRows = require('../data/idioms-preview.js');
// 静态分片加载表：微信 require 路径必须是编译期可分析的静态字面量，
// 不能用变量拼接，否则真机上 31 片全部加载失败（Node 环境因支持动态 require 会误判为通过）。
const chunkLoaders = require('./full-dict-chunks.js');

const CHUNK_COUNT = chunkLoaders.length;
const PACKAGE_ROOTS = ['pkgDictA', 'pkgDictB', 'pkgDictC'];
const PACKAGE_NAMES = ['dictA', 'dictB', 'dictC'];
const TOTAL = 30895;
const PARALLEL = 4;
const MAX_RETRY = 2;

function chunkPath(index) {
  const number = index + 1 < 10 ? '0' + (index + 1) : String(index + 1);
  return '../' + PACKAGE_ROOTS[index % 3] + '/data/chunk-' + number + '.js';
}

function normalize(data) {
  if (!Array.isArray(data)) return [];
  return data.filter(function (row) {
    return Array.isArray(row) && row.length >= 3 && row[0] && row[1] && row[2];
  });
}

let rows = normalize(previewRows);
let loadedChunks = 0;
let loading = false;
let loadError = '';
let packageReady = false;
let failedChunks = [];
const loadedIndices = {};
const listeners = [];

function notify(type) {
  listeners.slice().forEach(function (listener) {
    try {
      listener({
        type: type,
        loaded: rows.length,
        total: TOTAL,
        chunks: loadedChunks,
        chunkCount: CHUNK_COUNT,
        packageReady: packageReady,
        loading: loading,
        error: loadError,
        failed: failedChunks.length
      });
    } catch (error) {
      // 页面回调异常不影响其他页面
    }
  });
}

/** 加载单个分片，失败自动重试。 */
function loadChunk(index, retry, resolve) {
  const path = chunkPath(index);

  function onLoaded(module) {
    const items = normalize(module);
    if (items.length) {
      rows = rows.concat(items);
      loadedIndices[index] = true;
      loadedChunks += 1;
    }
    notify('progress');
    resolve(true);
  }

  function onFailed() {
    if (retry < MAX_RETRY) {
      setTimeout(function () {
        loadChunk(index, retry + 1, resolve);
      }, 30);
      return;
    }
    failedChunks.push(index);
    loadError = '部分词库加载失败，已加载词条仍可搜索';
    notify('error');
    resolve(false);
  }

  try {
    const loader = chunkLoaders[index];
    if (typeof loader !== 'function') {
      onFailed({ errMsg: '分片加载器缺失: ' + path });
      return;
    }
    const result = loader();
    if (result && typeof result.then === 'function') {
      result.then(onLoaded).catch(onFailed);
    } else {
      onLoaded(result);
    }
  } catch (error) {
    onFailed(error);
  }
}

/** 按批并行调度分片。 */
function runBatches(indices, done) {
  let cursor = 0;

  function next() {
    if (cursor >= indices.length) {
      done();
      return;
    }
    const batch = indices.slice(cursor, cursor + PARALLEL);
    cursor += PARALLEL;
    let remaining = batch.length;
    batch.forEach(function (index) {
      loadChunk(index, 0, function () {
        remaining -= 1;
        if (remaining === 0) setTimeout(next, 0);
      });
    });
  }

  next();
}

/** 确保 3 个分包下载完成（name 失败时回退到 root）。 */
function ensurePackages(callback) {
  if (typeof wx === 'undefined' || typeof wx.loadSubPackage !== 'function') {
    packageReady = true;
    callback();
    return;
  }

  let remaining = PACKAGE_ROOTS.length;
  let anySuccess = false;

  function finish() {
    remaining -= 1;
    if (remaining === 0) {
      packageReady = anySuccess;
      callback();
    }
  }

  PACKAGE_ROOTS.forEach(function (root, i) {
    const name = PACKAGE_NAMES[i];

    function tryRoot() {
      wx.loadSubPackage({
        name: root,
        success: function () { anySuccess = true; finish(); },
        fail: finish
      });
    }

    try {
      wx.loadSubPackage({
        name: name,
        success: function () { anySuccess = true; finish(); },
        fail: tryRoot
      });
    } catch (error) {
      tryRoot();
    }
  });
}

/** 待加载分片索引：跳过已成功的，包含之前失败的。 */
function pendingIndices() {
  const indices = [];
  for (let i = 0; i < CHUNK_COUNT; i += 1) {
    if (!loadedIndices[i]) indices.push(i);
  }
  return indices;
}

/** 开始/继续加载。重复调用不会重复加载已成功的分片。 */
function startLoad() {
  if (loading || loadedChunks >= CHUNK_COUNT) return;
  loading = true;
  loadError = '';
  failedChunks = [];
  notify('start');

  function begin() {
    const indices = pendingIndices();
    if (!indices.length) {
      loading = false;
      notify('done');
      return;
    }
    runBatches(indices, function () {
      loading = false;
      notify(failedChunks.length ? 'error' : 'done');
    });
  }

  if (!packageReady) {
    ensurePackages(begin);
  } else {
    begin();
  }
}

/** 重试之前失败的分片。 */
function retryFailed() {
  if (!failedChunks.length || loading) return false;
  failedChunks = [];
  loadError = '';
  loading = true;
  notify('start');
  runBatches(pendingIndices(), function () {
    loading = false;
    notify(failedChunks.length ? 'error' : 'done');
  });
  return true;
}

/**
 * 订阅加载进度，订阅时立即收到一次当前状态。
 * 回调参数 { type, loaded, total, chunks, chunkCount, packageReady, loading, error, failed }
 */
function subscribe(listener) {
  if (typeof listener !== 'function') return function () {};
  listeners.push(listener);
  listener({
    type: 'init',
    loaded: rows.length,
    total: TOTAL,
    chunks: loadedChunks,
    chunkCount: CHUNK_COUNT,
    packageReady: packageReady,
    loading: loading,
    error: loadError,
    failed: failedChunks.length
  });
  return function () {
    const index = listeners.indexOf(listener);
    if (index >= 0) listeners.splice(index, 1);
  };
}

function getStatus() {
  return {
    loaded: rows.length,
    total: TOTAL,
    chunks: loadedChunks,
    chunkCount: CHUNK_COUNT,
    packageReady: packageReady,
    loading: loading,
    error: loadError,
    failed: failedChunks.length,
    failedChunks: failedChunks.slice()
  };
}

function getRows() {
  return rows;
}

function toItem(row) {
  const explanation = row[2] || '';
  return {
    word: row[0],
    pinyin: row[1],
    initial: String(row[1] || '').charAt(0).toUpperCase(),
    explanation: explanation,
    shortExplanation: explanation.length > 34 ? explanation.slice(0, 34) + '…' : explanation,
    example: row[3] || ''
  };
}

/**
 * 在已加载数据中搜索，支持成语、拼音、释义，可按拼音首字母筛选。
 */
function search(keyword, limit, initial) {
  const max = limit || 120;
  const key = String(keyword || '').trim().toLowerCase();
  const compactKey = key.replace(/\s+/g, '');
  const initialKey = String(initial || '').trim().toUpperCase();
  const useInitial = !!initialKey && initialKey !== 'ALL';
  const results = [];
  for (let i = 0; i < rows.length && results.length < max; i += 1) {
    const row = rows[i];
    if (useInitial && String(row[1] || '').charAt(0).toUpperCase() !== initialKey) continue;
    if (!key || row[0].indexOf(key) >= 0 || row[1].indexOf(compactKey) >= 0 || row[2].indexOf(key) >= 0) {
      results.push(toItem(row));
    }
  }
  return results;
}

function getByWord(word) {
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    if (rows[i][0] === word) return toItem(rows[i]);
  }
  return null;
}

function randomItems(n) {
  const count = Math.min(n || 1, rows.length);
  const picked = [];
  const seen = {};
  let guard = 0;
  while (picked.length < count && guard < count * 20 && rows.length > 0) {
    const index = Math.floor(Math.random() * rows.length);
    if (!seen[index]) {
      seen[index] = true;
      picked.push(toItem(rows[index]));
    }
    guard += 1;
  }
  return picked;
}

function dailyItem(dateText) {
  if (!rows.length) return null;
  const text = String(dateText || '').replace(/-/g, '');
  let seed = 0;
  for (let i = 0; i < text.length; i += 1) {
    seed = (seed * 31 + text.charCodeAt(i)) % 1000000007;
  }
  return toItem(rows[seed % rows.length]);
}

module.exports = {
  startLoad: startLoad,
  retryFailed: retryFailed,
  subscribe: subscribe,
  getStatus: getStatus,
  getRows: getRows,
  search: search,
  getByWord: getByWord,
  randomItems: randomItems,
  dailyItem: dailyItem
};

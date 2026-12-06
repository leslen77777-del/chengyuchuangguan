const dictLoader = require('../../utils/full-dict-loader.js');
const idiomPool = require('../../utils/idiom-pool.js');
const storage = require('../../utils/storage.js');
const dateUtils = require('../../utils/date-utils.js');
const share = require('../../utils/share.js');

const FULL_LIMIT = 500;

// 全量 30895 条成语按拼音首字母的固定分布，用于字母网格展示条数与置灰空字母。
const FULL_INITIAL_COUNTS = {
  A: 299, B: 2030, C: 1877, D: 1712, E: 176, F: 1314, G: 1289, H: 1490,
  I: 1, J: 2290, K: 504, L: 1511, M: 1116, N: 465, O: 15, P: 594,
  Q: 1526, R: 722, S: 2523, T: 1177, U: 0, V: 0, W: 1258, X: 1543,
  Y: 3415, Z: 2048
};

function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

function findCommon(word) {
  const list = idiomPool.getCommonItems();
  for (let i = 0; i < list.length; i += 1) {
    if (list[i].word === word) return list[i];
  }
  return null;
}

function hasFilter(keyword, initial) {
  return !!(String(keyword || '').trim() || (initial && initial !== 'ALL'));
}

Page({
  data: {
    shareTitle: '每日成语精讲｜拼音注释例句一起学',
    shareQuery: 'from=learning',
    mode: 'daily',
    dailyItem: null,
    today: '',
    keyword: '',
    initial: 'ALL',
    scope: 'common',
    initials: ['ALL', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'].map(function (letter) {
      return { letter: letter, count: letter === 'ALL' ? 30895 : (FULL_INITIAL_COUNTS[letter] || 0) };
    }),
    cardList: [],
    cardIndex: 0,
    flipped: false,
    poolCount: 0,
    commonCount: idiomPool.commonCount,
    favList: [],
    loadedCount: 100,
    loadingMore: true,
    loadError: '',
    // 搜索结果列表（关键词或字母筛选时展示）
    resultList: [],
    resultCount: 0,
    resultTruncated: false,
    isFiltering: false,
    // 详情弹窗
    detail: null,
    showDetail: false
  },

  onLoad() {
    share.enableShare();
    this.setData({ today: dateUtils.getToday() });
    // 常用 100 条直接在主包，首屏立即显示，不等分包。
    this.refreshAll();
    const self = this;
    this.unsubscribe = dictLoader.subscribe(function (status) {
      self.setData({
        loadedCount: status.loaded,
        loadingMore: status.chunks < status.chunkCount,
        loadError: status.error || ''
      });
      // 分片到达后刷新搜索结果与当前卡片，但保留浏览位置。
      if (self.data.mode === 'cards') {
        if (self.data.isFiltering) {
          self.buildResults(true);
        } else if (self.data.scope === 'full') {
          self.buildCardList(true);
        }
      }
      self.refreshFav();
    });
    dictLoader.startLoad();
  },

  onUnload() {
    if (this.unsubscribe) this.unsubscribe();
  },

  onShow() {
    this.refreshFav();
  },

  refreshAll() {
    const todayItem = idiomPool.dailyCommonItem(this.data.today);
    this.setData({
      dailyItem: todayItem ? this.decorate(todayItem) : null
    });
    this.buildCardList();
    this.refreshFav();
  },

  /** 无筛选时的翻卡池：常用 100 或已加载全量。 */
  buildCardList(preserveIndex) {
    let list;
    if (this.data.scope === 'full') {
      list = dictLoader.search('', FULL_LIMIT, 'ALL');
    } else {
      list = idiomPool.getCommonItems();
    }
    const nextIndex = preserveIndex && this.data.cardList.length
      ? Math.min(this.data.cardIndex, Math.max(0, list.length - 1))
      : 0;
    this.setData({
      cardList: list.map(this.decorate),
      cardIndex: nextIndex,
      flipped: preserveIndex ? this.data.flipped : false,
      poolCount: list.length
    });
  },

  /**
   * 有关键词或首字母筛选时的结果列表。
   * 始终走全量词库（常用池 + 已加载分片合并），不再局限于常用 100 条。
   */
  buildResults(preserveScroll) {
    const keyword = this.data.keyword;
    const initial = this.data.initial;

    // 常用池命中（首屏即可用，避免分包未加载完时空白）
    const commonMatches = idiomPool.buildPool({
      items: idiomPool.getCommonItems(),
      initial: initial,
      keyword: keyword
    });
    // 全量词库命中
    const fullMatches = dictLoader.search(keyword, FULL_LIMIT, initial);
    const commonWords = commonMatches.map(function (item) { return item.word; });
    const extra = fullMatches.filter(function (item) {
      return commonWords.indexOf(item.word) < 0;
    });
    const merged = commonMatches.concat(extra).slice(0, FULL_LIMIT);

    const data = storage.getUserData();
    const collected = data.collections.idioms || [];
    const resultList = merged.map(function (item) {
      const explanation = item.explanation || '';
      return {
        word: item.word,
        pinyin: item.pinyin,
        initial: item.initial || String(item.pinyin || '').charAt(0).toUpperCase(),
        shortExplanation: explanation.length > 42 ? explanation.slice(0, 42) + '…' : explanation,
        explanation: explanation,
        example: item.example || '',
        collected: collected.indexOf(item.word) >= 0
      };
    });

    const fullMatchesAll = dictLoader.search(keyword, FULL_LIMIT + 1, initial);
    this.setData({
      resultList: resultList,
      resultCount: resultList.length,
      resultTruncated: fullMatchesAll.length > FULL_LIMIT,
      isFiltering: true
    });
  },

  decorate(item) {
    const data = storage.getUserData();
    const collected = data.collections.idioms || [];
    return {
      word: item.word,
      pinyin: item.pinyin,
      initial: item.initial || String(item.pinyin || '').charAt(0).toUpperCase(),
      explanation: item.explanation,
      example: item.example,
      collected: collected.indexOf(item.word) >= 0
    };
  },

  refreshFav() {
    const data = storage.getUserData();
    const words = data.collections.idioms || [];
    const favList = words.slice(0, 60).map(function (word) {
      const item = dictLoader.getByWord(word) || findCommon(word);
      if (item) return item;
      return { word: word, pinyin: '', explanation: '（该成语不在当前词库中）', example: '' };
    });
    this.setData({ favList: favList });
  },

  setMode(event) {
    this.setData({
      mode: event.currentTarget.dataset.mode,
      flipped: false
    });
  },

  applyFilter(patch, message) {
    const config = patch || {};
    const keyword = typeof config.keyword === 'undefined' ? this.data.keyword : config.keyword;
    const initial = typeof config.initial === 'undefined' ? this.data.initial : config.initial;
    const scope = typeof config.scope === 'undefined' ? this.data.scope : config.scope;
    const filtering = hasFilter(keyword, initial);

    this.setData({
      mode: 'cards',
      scope: scope,
      initial: initial,
      keyword: keyword,
      flipped: false,
      isFiltering: filtering
    }, function () {
      if (filtering) {
        // 搜索/筛选都走全量词库，触发后台继续加载以覆盖更多词条。
        dictLoader.startLoad();
        this.buildResults();
      } else {
        this.buildCardList();
      }
    }.bind(this));
    if (message) wx.showToast({ title: message, icon: 'none' });
  },

  setScope(event) {
    const scope = event.currentTarget.dataset.scope;
    if (scope === 'full') {
      dictLoader.startLoad();
      const status = dictLoader.getStatus();
      const message = status.loaded >= status.total ? '已切换到全量词库' : '正在加载全量词库';
      this.applyFilter({ scope: scope }, message);
    } else {
      this.applyFilter({ scope: scope });
    }
  },

  setInitial(event) {
    const initial = event.currentTarget.dataset.initial;
    if (initial !== 'ALL' && (FULL_INITIAL_COUNTS[initial] || 0) === 0) {
      wx.showToast({ title: '这个字母暂无成语', icon: 'none' });
      return;
    }
    // 点字母时清空关键词，避免筛选叠加导致结果为空。
    this.applyFilter({ initial: initial, keyword: '' });
  },

  onInput(event) {
    const keyword = event.detail.value;
    // 输入关键词时清除首字母筛选，直接全量搜索。
    this.applyFilter({ keyword: keyword, initial: 'ALL' });
  },

  clearKeyword() {
    this.applyFilter({ keyword: '', initial: 'ALL' });
  },

  /** 打开搜索结果详情 */
  openDetail(event) {
    const word = event.currentTarget.dataset.word;
    let item = null;
    for (let i = 0; i < this.data.resultList.length; i += 1) {
      if (this.data.resultList[i].word === word) { item = this.data.resultList[i]; break; }
    }
    if (!item) item = dictLoader.getByWord(word) || findCommon(word);
    if (!item) {
      wx.showToast({ title: '未找到该成语', icon: 'none' });
      return;
    }
    const data = storage.getUserData();
    this.setData({
      detail: {
        word: item.word,
        pinyin: item.pinyin,
        initial: item.initial || String(item.pinyin || '').charAt(0).toUpperCase(),
        explanation: item.explanation,
        example: item.example || '',
        collected: (data.collections.idioms || []).indexOf(item.word) >= 0
      },
      showDetail: true
    });
  },

  closeDetail() {
    this.setData({ showDetail: false, detail: null });
  },

  noop() {},

  toggleDetailCollect() {
    if (!this.data.detail) return;
    const word = this.data.detail.word;
    let collected = false;
    storage.updateUserData(function (data) {
      if (!Array.isArray(data.collections.idioms)) data.collections.idioms = [];
      const index = data.collections.idioms.indexOf(word);
      if (index >= 0) {
        data.collections.idioms.splice(index, 1);
        collected = false;
      } else {
        data.collections.idioms.unshift(word);
        collected = true;
      }
    });
    const detail = this.data.detail;
    detail.collected = collected;
    const resultList = this.data.resultList.map(function (item) {
      if (item.word === word) {
        const copy = Object.assign({}, item);
        copy.collected = collected;
        return copy;
      }
      return item;
    });
    this.setData({ detail: detail, resultList: resultList });
    this.refreshFav();
    wx.showToast({ title: collected ? '已收藏' : '已取消收藏', icon: 'none' });
  },

  flipCard() {
    this.setData({ flipped: !this.data.flipped });
  },

  nextCard() {
    const next = (this.data.cardIndex + 1) % Math.max(1, this.data.cardList.length);
    this.setData({ cardIndex: next, flipped: false });
  },

  prevCard() {
    const total = Math.max(1, this.data.cardList.length);
    const prev = (this.data.cardIndex - 1 + total) % total;
    this.setData({ cardIndex: prev, flipped: false });
  },

  shuffleCards() {
    this.setData({
      cardList: shuffle(this.data.cardList),
      cardIndex: 0,
      flipped: false
    });
    wx.showToast({ title: '已换一批', icon: 'none' });
  },

  collectCurrent() {
    let item = null;
    if (this.data.mode === 'daily') {
      item = this.data.dailyItem;
    } else if (this.data.mode === 'cards') {
      item = this.data.cardList[this.data.cardIndex];
    }
    if (!item) return;
    const word = item.word;
    let collected = false;
    storage.updateUserData(function (data) {
      if (!Array.isArray(data.collections.idioms)) data.collections.idioms = [];
      const index = data.collections.idioms.indexOf(word);
      if (index >= 0) {
        data.collections.idioms.splice(index, 1);
        collected = false;
      } else {
        data.collections.idioms.unshift(word);
        collected = true;
      }
    });
    wx.showToast({ title: collected ? '已收藏' : '已取消收藏', icon: 'none' });
    if (this.data.mode === 'daily') {
      const daily = this.data.dailyItem;
      daily.collected = collected;
      this.setData({ dailyItem: daily });
    } else {
      const list = this.data.cardList.slice();
      list[this.data.cardIndex].collected = collected;
      this.setData({ cardList: list });
    }
    this.refreshFav();
  },

  openFavDetail(event) {
    const word = event.currentTarget.dataset.word;
    const item = dictLoader.getByWord(word) || findCommon(word);
    if (!item) {
      wx.showToast({ title: '未找到该成语', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: '/pages/dictionary/dictionary?word=' + encodeURIComponent(word) });
  },

  retryLoad() {
    const ok = dictLoader.retryFailed();
    wx.showToast({ title: ok ? '正在重试加载' : '请在加载完成后重试', icon: 'none' });
  },

  goDictionary() {
    wx.navigateTo({ url: '/pages/dictionary/dictionary' });
  },

  onShareAppMessage() {
    return share.appMessage(this);
  },

  onShareTimeline() {
    return share.timeline(this);
  }
});

const dictLoader = require('../../utils/full-dict-loader.js');
const storage = require('../../utils/storage.js');
const share = require('../../utils/share.js');

// 全量 30895 条成语按拼音首字母的固定分布，用于字母网格展示。
const FULL_INITIAL_COUNTS = {
  A: 299, B: 2030, C: 1877, D: 1712, E: 176, F: 1314, G: 1289, H: 1490,
  I: 1, J: 2290, K: 504, L: 1511, M: 1116, N: 465, O: 15, P: 594,
  Q: 1526, R: 722, S: 2523, T: 1177, U: 0, V: 0, W: 1258, X: 1543,
  Y: 3415, Z: 2048
};

Page({
  data: {
    shareTitle: '成语词典｜30895 条成语，拼音释义例句全都有',
    shareQuery: 'from=dictionary',
    keyword: '',
    initial: 'ALL',
    initials: ['ALL', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'].map(function (letter) {
      return { letter: letter, count: letter === 'ALL' ? 30895 : (FULL_INITIAL_COUNTS[letter] || 0) };
    }),
    mode: 'all',
    results: [],
    detail: null,
    showDetail: false,
    loadedCount: 100,
    totalCount: 30895,
    loadPercent: 0,
    loadingMore: true,
    loadError: ''
  },

  onLoad(options) {
    share.enableShare();
    const self = this;
    // 首屏 100 条同步显示，秒开
    this.search();
    // 订阅进度，逐批刷新
    this.unsubscribe = dictLoader.subscribe(function (status) {
      self.setData({
        loadedCount: status.loaded,
        loadPercent: Math.round(status.loaded * 100 / status.total),
        loadingMore: status.chunks < status.chunkCount,
        loadError: status.error || ''
      });
      self.search();
    });
    dictLoader.startLoad();
    if (options && options.word) {
      const item = dictLoader.getByWord(options.word);
      if (item) this.openDetailByItem(item);
    }
  },

  onUnload() {
    if (this.unsubscribe) this.unsubscribe();
  },

  onInput(event) {
    this.setData({ keyword: event.detail.value });
    this.search();
  },

  clearKeyword() {
    this.setData({ keyword: '' });
    this.search();
  },

  setMode(event) {
    this.setData({ mode: event.currentTarget.dataset.mode });
    this.search();
  },

  setInitial(event) {
    const initial = event.currentTarget.dataset.initial;
    if (initial !== 'ALL' && (FULL_INITIAL_COUNTS[initial] || 0) === 0) {
      wx.showToast({ title: '这个字母暂无成语', icon: 'none' });
      return;
    }
    this.setData({ initial: initial, keyword: '' });
    this.search();
  },

  goLearning() {
    wx.navigateTo({ url: '/pages/learning/learning' });
  },

  search() {
    const data = storage.getUserData();
    const collected = data.collections.idioms || [];
    let list = dictLoader.search(this.data.keyword, 120, this.data.initial);
    if (this.data.mode === 'fav') {
      list = list.filter(function (item) {
        return collected.indexOf(item.word) >= 0;
      });
    }
    const results = list.map(function (item) {
      return {
        word: item.word,
        pinyin: item.pinyin,
        shortExplanation: item.shortExplanation,
        collected: collected.indexOf(item.word) >= 0
      };
    });
    this.setData({ results: results });
  },

  openDetail(event) {
    const item = dictLoader.getByWord(event.currentTarget.dataset.word);
    if (item) this.openDetailByItem(item);
  },

  openDetailByItem(item) {
    const data = storage.getUserData();
    this.setData({
      detail: {
        word: item.word,
        pinyin: item.pinyin,
        explanation: item.explanation,
        example: item.example,
        collected: (data.collections.idioms || []).indexOf(item.word) >= 0
      },
      showDetail: true
    });
  },

  noop() {},

  closeDetail() {
    this.setData({ showDetail: false, detail: null });
  },

  toggleCollect() {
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
    this.setData({ detail: detail });
    this.search();
    wx.showToast({ title: collected ? '已收藏' : '已取消收藏', icon: 'none' });
  },

  onShareAppMessage() {
    return share.appMessage(this);
  },

  onShareTimeline() {
    return share.timeline(this);
  }
});

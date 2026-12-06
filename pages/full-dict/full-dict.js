const dictLoader = require('../../../utils/full-dict-loader.js');
const share = require('../../../utils/share.js');

Page({
  data: {
    shareTitle: '全量成语词库｜30895 条成语随意查',
    shareQuery: 'from=full-dict',
    total: 100,
    sample: []
  },

  onLoad() {
    share.enableShare();
    const self = this;
    this.refresh();
    this.unsubscribe = dictLoader.subscribe(function () { self.refresh(); });
    dictLoader.startLoad();
  },

  onUnload() {
    if (this.unsubscribe) this.unsubscribe();
  },

  refresh() {
    this.setData({
      total: dictLoader.getStatus().loaded,
      sample: dictLoader.randomItems(8).map(function (item) {
        return { word: item.word, pinyin: item.pinyin };
      })
    });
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

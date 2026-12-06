const storage = require('../../utils/storage.js');
const idiomEngine = require('../../utils/idiom-engine.js');
const share = require('../../utils/share.js');

Page({
  data: {
    shareTitle: '我的收藏｜成语与错题复习',
    shareQuery: 'from=collection',
    tab: 'idioms',
    idiomList: [],
    wrongList: []
  },

  onLoad() {
    share.enableShare();
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    const data = storage.getUserData();
    const words = data.collections.idioms || [];
    const idiomList = words.map(function (word) {
      const item = idiomEngine.getByWord(word);
      return {
        word: word,
        pinyin: item ? item.pinyin : '',
        explanation: item ? item.explanation : ''
      };
    });
    this.setData({
      idiomList: idiomList,
      wrongList: data.collections.wrongQuestions || []
    });
  },

  setTab(event) {
    this.setData({ tab: event.currentTarget.dataset.tab });
  },

  goDetail(event) {
    wx.navigateTo({
      url: '/pages/dictionary/dictionary?word=' + encodeURIComponent(event.currentTarget.dataset.word)
    });
  },

  removeCollect(event) {
    const word = event.currentTarget.dataset.word;
    const self = this;
    wx.showModal({
      title: '取消收藏',
      content: '确定取消收藏「' + word + '」吗？',
      success(res) {
        if (!res.confirm) return;
        storage.updateUserData(function (data) {
          const index = data.collections.idioms.indexOf(word);
          if (index >= 0) data.collections.idioms.splice(index, 1);
        });
        self.refresh();
      }
    });
  },

  onShareAppMessage() {
    return share.appMessage(this);
  },

  onShareTimeline() {
    return share.timeline(this);
  }
});

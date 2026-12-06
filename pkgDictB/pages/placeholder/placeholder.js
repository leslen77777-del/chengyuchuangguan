const share = require('../../../utils/share.js');

Page({
  data: {
    shareTitle: '中华文字大闯关｜每日学成语',
    shareQuery: 'from=dict-data'
  },
  onLoad() {
    share.enableShare();
    wx.redirectTo({ url: '/pages/dictionary/dictionary' });
  },
  onShareAppMessage() {
    return share.appMessage(this);
  },
  onShareTimeline() {
    return share.timeline(this);
  }
});

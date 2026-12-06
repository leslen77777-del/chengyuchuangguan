const achievementService = require('../../services/achievement-service.js');
const share = require('../../utils/share.js');

Page({
  data: {
    shareTitle: '我的成就｜中华文字大闯关',
    shareQuery: 'from=achievements',
    list: [],
    claimedCount: 0
  },

  onLoad() {
    share.enableShare();
    this.refresh();
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    const list = achievementService.getList();
    const claimedCount = list.filter(function (item) { return item.claimed; }).length;
    this.setData({ list: list, claimedCount: claimedCount });
  },

  goHome() {
    wx.reLaunch({ url: '/pages/index/index' });
  },

  onShareAppMessage() {
    return share.appMessage(this);
  },

  onShareTimeline() {
    return share.timeline(this);
  }
});

const rewardService = require('../../services/reward-service.js');
const adService = require('../../services/ad-service.js');
const share = require('../../utils/share.js');

Page({
  data: {
    shareTitle: '金币说明｜看广告、签到、挑战都能领金币',
    shareQuery: 'from=coin',
    coins: 100,
    adEnabled: false,
    adCount: 0,
    sources: [
      '初始金币 100',
      '每日签到 10 金币，连续第 7 天 100 金币',
      '完成每日挑战最高 50 金币',
      '完成普通游戏 10～30 金币',
      '完整观看激励视频 20 金币，每日最多 5 次'
    ],
    uses: [
      '成语接龙提示 10 金币/次',
      '歇后语提示 10 金币/次',
      '复活机会 30 金币/次（后续扩展）'
    ]
  },

  onLoad() {
    share.enableShare();
    this.refresh();
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    this.setData({
      coins: rewardService.getWallet().coins,
      adEnabled: adService.isAdEnabled(),
      adCount: adService.getDailyAdCount()
    });
  },

  watchAd() {
    const self = this;
    wx.showLoading({ title: '正在加载广告' });
    adService.showRewardedVideoAd().then(function (res) {
      wx.hideLoading();
      wx.showToast({ title: res.ok ? '获得 ' + res.reward + ' 金币！' : res.reason, icon: 'none' });
      if (res.ok) self.refresh();
    });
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

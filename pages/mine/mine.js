const storage = require('../../utils/storage.js');
const levelEngine = require('../../utils/level-engine.js');
const rewardService = require('../../services/reward-service.js');
const adService = require('../../services/ad-service.js');
const share = require('../../utils/share.js');

Page({
  data: {
    shareTitle: '我的闯关成长记录｜中华文字大闯关',
    shareQuery: 'from=mine',
    level: 1,
    levelName: '初出茅庐',
    levelProgress: 0,
    nextScore: 100,
    nickname: '文字达人',
    score: 0,
    coins: 0,
    adEnabled: false,
    stats: {},
    menuGroups: [
      {
        key: 'favorites',
        title: '我的资料',
        items: [
          { key: 'collection', icon: '藏', text: '我的收藏', path: '/pages/collection/collection' },
          { key: 'achievements', icon: '誉', text: '我的成就', path: '/pages/achievements/achievements' },
          { key: 'records', icon: '录', text: '游戏记录', path: '/pages/records/records' }
        ]
      },
      {
        key: 'tools',
        title: '设置与说明',
        items: [
          { key: 'coin', icon: '币', text: '金币说明', path: '/pages/coin/coin' },
          { key: 'settings', icon: '设', text: '游戏设置', path: '/pages/settings/settings' },
          { key: 'agreement', icon: '约', text: '用户协议', path: '/pages/info/info?type=agreement' },
          { key: 'privacy', icon: '隐', text: '隐私政策', path: '/pages/info/info?type=privacy' }
        ]
      }
    ]
  },

  onLoad() {
    share.enableShare();
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    const data = storage.getUserData();
    const level = levelEngine.getLevel(data.profile.totalScore);
    const stats = data.statistics;
    const accuracy = stats.xiehouyuQuestions
      ? Math.round((stats.xiehouyuCorrect / stats.xiehouyuQuestions) * 100)
      : 0;
    this.setData({
      level: level.level,
      levelName: level.name,
      levelProgress: level.progress,
      nextScore: level.nextScore || level.minScore,
      nickname: data.profile.nickname || '文字达人',
      score: data.profile.totalScore,
      coins: data.wallet.coins,
      adEnabled: adService.isAdEnabled(),
      stats: {
        chainGames: stats.chainGames,
        chainWins: stats.chainWins,
        maxChainCount: stats.maxChainCount,
        xhQuestions: stats.xiehouyuQuestions,
        xhAccuracy: accuracy,
        dailyCompleted: stats.dailyCompleted,
        checkInDays: data.progress.totalCheckInDays
      }
    });
  },

  handleMenuTap(event) {
    const path = event.currentTarget.dataset.path;
    if (!path) {
      wx.showToast({ title: '该功能暂未接入', icon: 'none' });
      return;
    }
    wx.navigateTo({ url: path });
  },

  watchAd() {
    const self = this;
    wx.showLoading({ title: '正在加载广告' });
    adService.showRewardedVideoAd().then(function (res) {
      wx.hideLoading();
      wx.showToast({ title: res.ok ? '获得 ' + res.reward + ' 金币！' : res.reason, icon: 'none' });
      if (res.ok) self.setData({ coins: rewardService.getWallet().coins });
    });
  },

  onShareAppMessage() {
    return share.appMessage(this);
  },

  onShareTimeline() {
    return share.timeline(this);
  }
});

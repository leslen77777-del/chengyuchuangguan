const gameService = require('../../services/game-service.js');
const rewardService = require('../../services/reward-service.js');
const adService = require('../../services/ad-service.js');
const share = require('../../utils/share.js');

Page({
  data: {
    result: null,
    adEnabled: false,
    coins: 0,
    shareTitle: '我在中华文字大闯关挑战成功，快来试试',
    shareQuery: 'from=result',
    sharePath: '/pages/result/result'
  },

  onLoad(options) {
    share.enableShare();
    const result = gameService.getLastResult();
    const mode = (options && options.mode) || (result && result.mode) || 'idiom-chain';
    if (!result) {
      this.setData({
        result: null,
        adEnabled: adService.isAdEnabled(),
        coins: rewardService.getWallet().coins,
        sharePath: '/pages/result/result?mode=' + mode
      });
      return;
    }
    this.setData({
      result: result,
      adEnabled: adService.isAdEnabled(),
      coins: rewardService.getWallet().coins,
      shareTitle: '我在《中华文字大闯关》拿了 ' + result.score + ' 分，来挑战！',
      shareQuery: 'from=result&mode=' + result.mode,
      sharePath: '/pages/result/result?mode=' + result.mode
    });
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

  replay() {
    const mode = this.data.result ? this.data.result.mode : 'idiom-chain';
    const pages = {
      'xiehouyu': '/pages/xiehouyu/xiehouyu',
      'fill-blank': '/pages/fill-blank/fill-blank',
      'picture-quiz': '/pages/picture-quiz/picture-quiz',
      'match-game': '/pages/match-game/match-game'
    };
    wx.navigateTo({ url: pages[mode] || '/pages/idiom-chain/idiom-chain' });
  },

  goHome() {
    wx.reLaunch({ url: '/pages/index/index' });
  },

  goCoin() {
    wx.navigateTo({ url: '/pages/coin/coin' });
  },

  onShareAppMessage() {
    return share.appMessage(this);
  },

  onShareTimeline() {
    return share.timeline(this);
  }
});

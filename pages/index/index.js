const storage = require('../../utils/storage.js');
const levelEngine = require('../../utils/level-engine.js');
const dateUtils = require('../../utils/date-utils.js');
const rewardService = require('../../services/reward-service.js');
const achievementService = require('../../services/achievement-service.js');
const share = require('../../utils/share.js');

Page({
  data: {
    shareTitle: '中华文字大闯关｜成语接龙与歇后语，一起来挑战',
    shareQuery: 'from=index',
    level: 1,
    levelName: '初出茅庐',
    levelProgress: 0,
    coins: 100,
    score: 0,
    checkInDone: false,
    continuousDays: 0,
    todayText: '',
    recentRecords: []
  },

  onLoad() {
    share.enableShare();
    this.refresh();
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    const data = storage.getUserData();
    const level = levelEngine.getLevel(data.profile.totalScore);
    const today = dateUtils.getToday();
    const records = data.gameRecords || [];
    this.setData({
      level: level.level,
      levelName: level.name,
      levelProgress: level.progress,
      coins: data.wallet.coins,
      score: data.profile.totalScore,
      checkInDone: data.progress.lastCheckInDate === today,
      continuousDays: data.progress.continuousCheckInDays,
      todayText: dateUtils.formatDateCN(today),
      recentRecords: records.slice(0, 3).map(function (item) {
        return {
          title: item.title || '游戏挑战',
          detail: item.detail || '',
          score: item.score || 0,
          coins: item.coins || 0,
          date: item.date || ''
        };
      })
    });
  },

  goChain() {
    wx.navigateTo({ url: '/pages/idiom-chain/idiom-chain' });
  },

  goXiehouyu() {
    wx.navigateTo({ url: '/pages/xiehouyu/xiehouyu' });
  },

  goFillBlank() {
    wx.navigateTo({ url: '/pages/fill-blank/fill-blank' });
  },

  goPictureQuiz() {
    wx.navigateTo({ url: '/pages/picture-quiz/picture-quiz' });
  },

  goMatchGame() {
    wx.navigateTo({ url: '/pages/match-game/match-game' });
  },

  goDaily() {
    wx.navigateTo({ url: '/pages/daily/daily' });
  },

  goDictionary() {
    wx.navigateTo({ url: '/pages/dictionary/dictionary' });
  },

  goLearning() {
    wx.navigateTo({ url: '/pages/learning/learning' });
  },

  goCollection() {
    wx.navigateTo({ url: '/pages/collection/collection' });
  },

  goCoin() {
    wx.navigateTo({ url: '/pages/coin/coin' });
  },

  goMine() {
    wx.switchTab({ url: '/pages/mine/mine' });
  },

  goRecords() {
    wx.navigateTo({ url: '/pages/records/records' });
  },

  checkIn() {
    const result = rewardService.checkIn();
    if (result.ok) achievementService.evaluate({ type: 'checkin' });
    wx.showToast({ title: result.reason, icon: 'none', duration: 1800 });
    this.refresh();
  },

  onShareAppMessage() {
    return share.appMessage(this);
  },

  onShareTimeline() {
    return share.timeline(this);
  }
});

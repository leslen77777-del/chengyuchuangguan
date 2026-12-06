const dailyService = require('../../services/daily-service.js');
const storage = require('../../utils/storage.js');
const share = require('../../utils/share.js');

Page({
  data: {
    shareTitle: '每日挑战｜5道成语+5道歇后语，来领金币',
    shareQuery: 'from=daily',
    progress: null,
    tasks: [],
    currentIndex: -1,
    current: null,
    coins: 0
  },

  onLoad() {
    share.enableShare();
    this.refresh();
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    dailyService.ensureToday();
    const progress = dailyService.getProgress();
    const questions = dailyService.getQuestionViews();
    let index = this.data.currentIndex;
    if (index < 0 || index >= questions.length) {
      const first = questions.findIndex(function (q) { return !q.answered; });
      index = first >= 0 ? first : questions.length - 1;
    }
    const data = storage.getUserData();
    const date = data.daily.date;
    const tasks = [
      { key: 'idioms', name: '完成 5 道成语题', coins: 10, ready: progress.idiomDone >= 5 },
      { key: 'xhy', name: '完成 5 道歇后语题', coins: 10, ready: progress.xhyDone >= 5 },
      { key: 'all', name: '完成全部 10 道题', coins: 30, ready: progress.completedCount >= 10 },
      { key: 'perfect', name: '10 题全部答对', coins: 20, ready: progress.completedCount >= 10 && progress.correct >= 10 }
    ].map(function (task) {
      return {
        key: task.key,
        name: task.name,
        coins: task.coins,
        ready: task.ready,
        claimed: data.claimedRewards.indexOf('daily:' + date + ':' + task.key) >= 0
      };
    });
    this.setData({
      progress: progress,
      tasks: tasks,
      currentIndex: index,
      current: questions[index] || null,
      coins: data.wallet.coins,
      shareTitle: '每日挑战 ' + progress.dateText + '｜已完成 ' + progress.completedCount + '/10，来试试'
    });
  },

  chooseOption(event) {
    if (!this.data.current || this.data.current.answered) return;
    const selected = event.currentTarget.dataset.text;
    const result = dailyService.answer(this.data.currentIndex, selected);
    if (!result.ok) {
      wx.showToast({ title: result.reason, icon: 'none' });
      return;
    }
    this.refresh();
  },

  next() {
    if (this.data.currentIndex < this.data.progress.total - 1) {
      this.setData({ currentIndex: this.data.currentIndex + 1 });
      this.refresh();
    } else {
      this.claim();
    }
  },

  claim() {
    const result = dailyService.claimRewards();
    wx.showToast({
      title: result.totalCoins > 0 ? '获得 ' + result.totalCoins + ' 金币！' : '今日任务还没完成',
      icon: 'none',
      duration: 2000
    });
    this.refresh();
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

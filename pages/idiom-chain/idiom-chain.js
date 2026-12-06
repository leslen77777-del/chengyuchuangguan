const gameService = require('../../services/game-service.js');
const storage = require('../../utils/storage.js');
const chainEngine = require('../../utils/chain-engine.js');
const share = require('../../utils/share.js');

Page({
  data: {
    shareTitle: '来挑战成语接龙！看看你能接多少个',
    shareQuery: 'from=chain',
    phase: 'setup',
    difficulty: 1,
    options: [],
    currentChar: '',
    remaining: 45,
    timeLimit: 45,
    score: 0,
    round: 0,
    correctCount: 0,
    computerCount: 0,
    streak: 0,
    historyViews: [],
    statusText: '选择难度后开始接龙',
    thinking: false,
    showHint: false,
    hintInfo: null,
    feedback: null
  },

  onLoad() {
    share.enableShare();
    const active = storage.getActiveSession();
    if (active && active.mode === 'idiom-chain' && active.status === 'playing') {
      this.session = active;
      this.syncSession();
      this.setData({
        phase: 'playing',
        statusText: '继续上一局，以「' + active.currentChar + '」开头'
      });
      this.refreshOptions();
      this.startTimer();
    }
  },

  onShow() {
    if (this.data.phase === 'playing' && !this.timer) this.startTimer();
  },

  onHide() {
    this.clearTimer();
  },

  onUnload() {
    this.clearTimer();
  },

  chooseDifficulty(event) {
    this.setData({ difficulty: Number(event.currentTarget.dataset.value) });
  },

  startGame() {
    const session = gameService.startChain(this.data.difficulty);
    this.session = session;
    this.syncSession();
    this.setData({
      phase: 'playing',
      statusText: '游戏开始！以「' + session.currentChar + '」开头接龙',
      thinking: false,
      feedback: null
    });
    this.refreshOptions();
    this.startTimer();
  },

  syncSession() {
    const session = this.session;
    if (!session) return;
    this.setData({
      currentChar: session.currentChar,
      remaining: session.remaining,
      timeLimit: session.timeLimit,
      score: session.score,
      round: session.round,
      correctCount: session.correctCount,
      computerCount: session.computerCount,
      streak: session.streak,
      difficulty: session.difficulty,
      historyViews: session.history.slice().reverse()
    });
  },

  startTimer() {
    this.clearTimer();
    const self = this;
    this.timer = setInterval(function () {
      if (!self.session || self.session.status !== 'playing' || self.data.thinking) return;
      self.session.remaining = Math.max(0, self.session.remaining - 1);
      self.setData({ remaining: self.session.remaining });
      if (self.session.remaining <= 0) {
        self.clearTimer();
        self.finish(false, '本回合超时');
      }
    }, 1000);
  },

  clearTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  },

  refreshOptions() {
    if (!this.session) return;
    const result = chainEngine.getChoiceOptions(this.session);
    this.setData({ options: result.ok ? result.options : [] });
  },

  chooseOption(event) {
    if (!this.session || this.data.thinking) return;
    const word = event.currentTarget.dataset.word;
    if (!word) return;
    if (word.charAt(0) !== this.session.currentChar) {
      wx.showToast({ title: '首字不对，找「' + this.session.currentChar + '」开头的成语', icon: 'none', duration: 1800 });
      return;
    }
    const result = gameService.submitChainWord(this.session, word);
    if (!result.ok) {
      wx.showToast({ title: result.reason, icon: 'none', duration: 1800 });
      return;
    }
    this.clearTimer();
    this.syncSession();
    this.setData({
      thinking: true,
      statusText: '接得漂亮！电脑正在思考…',
      feedback: { word: word }
    });
    const computer = gameService.computerTurn(this.session);
    const self = this;
    setTimeout(function () {
      if (computer.ok) {
        self.syncSession();
        if (self.session.round >= chainEngine.MAX_ROUNDS) {
          self.finish(self.session.correctCount >= self.session.computerCount, '已达到单局最大回合数');
          return;
        }
        self.refreshOptions();
        self.setData({
          thinking: false,
          statusText: '轮到你了，以「' + self.session.currentChar + '」开头',
          feedback: null
        });
        self.startTimer();
      } else {
        self.finish(true, '电脑无法接龙，你赢了！');
      }
    }, 700);
  },

  showHint() {
    if (!this.session) return;
    const hint = gameService.useChainHint(this.session);
    if (!hint.ok) {
      wx.showToast({ title: hint.reason, icon: 'none' });
      return;
    }
    this.setData({ showHint: true, hintInfo: hint });
  },

  hideHint() {
    this.setData({ showHint: false, hintInfo: null });
  },

  giveUp() {
    const self = this;
    wx.showModal({
      title: '确认退出',
      content: '现在结束本局将判定为失败，确定吗？',
      success(res) {
        if (res.confirm) self.finish(false, '玩家主动认输');
      }
    });
  },

  finish(win, reason) {
    if (!this.session) return;
    this.clearTimer();
    const outcome = gameService.finishChain(this.session, { win: win, reason: reason });
    const achievements = outcome.achievements || [];
    if (achievements.length) {
      wx.showToast({ title: '解锁成就：' + achievements[0].name, icon: 'none', duration: 2200 });
    }
    wx.redirectTo({ url: '/pages/result/result?mode=idiom-chain&t=' + Date.now() });
  },

  onShareAppMessage() {
    return share.appMessage(this);
  },

  onShareTimeline() {
    return share.timeline(this);
  }
});

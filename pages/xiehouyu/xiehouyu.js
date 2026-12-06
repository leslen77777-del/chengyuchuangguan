const gameService = require('../../services/game-service.js');
const storage = require('../../utils/storage.js');
const xhEngine = require('../../utils/xiehouyu-engine.js');
const share = require('../../utils/share.js');

Page({
  data: {
    shareTitle: '歇后语猜答案，看看你能猜对几个',
    shareQuery: 'from=xiehouyu',
    phase: 'setup',
    difficulty: 1,
    questionIndex: 0,
    total: 10,
    progressPercent: 0,
    question: null,
    correctCount: 0,
    score: 0
  },

  onLoad() {
    share.enableShare();
    const active = storage.getActiveSession();
    if (active && active.mode === 'xiehouyu' && active.status === 'playing') {
      this.session = active;
      this.syncSession();
      this.setData({ phase: 'playing' });
    }
  },

  chooseDifficulty(event) {
    this.setData({ difficulty: Number(event.currentTarget.dataset.value) });
  },

  startGame() {
    this.session = gameService.startXiehouyu(this.data.difficulty);
    storage.saveActiveSession(this.session);
    this.syncSession();
    this.setData({ phase: 'playing' });
  },

  syncSession() {
    const session = this.session;
    if (!session) return;
    const question = xhEngine.getCurrent(session);
    this.setData({
      questionIndex: session.currentIndex + 1,
      total: session.questions.length,
      progressPercent: Math.round((session.currentIndex / session.questions.length) * 100),
      correctCount: session.correctCount,
      score: session.score,
      question: question
        ? {
            front: question.front,
            answer: question.answer,
            explanation: question.explanation,
            origin: question.origin,
            answered: question.answered,
            correct: question.correct,
            optionViews: xhEngine.buildOptionViews(question)
          }
        : null
    });
  },

  vibrate() {
    const data = storage.getUserData();
    if (data.settings.vibrationEnabled) {
      try {
        wx.vibrateShort({ type: 'light' });
      } catch (error) {
        // 低版本基础库不支持时忽略
      }
    }
  },

  chooseOption(event) {
    if (!this.session || !this.data.question || this.data.question.answered) return;
    const index = Number(event.currentTarget.dataset.index);
    const result = gameService.answerXiehouyu(this.session, this.session.currentIndex, index);
    if (!result.ok) {
      wx.showToast({ title: result.reason, icon: 'none' });
      return;
    }
    this.vibrate();
    this.syncSession();
  },

  useHint() {
    if (!this.session || !this.data.question) return;
    const result = gameService.useXiehouyuHint(this.session, this.session.currentIndex);
    if (!result.ok) {
      wx.showToast({ title: result.reason, icon: 'none' });
      return;
    }
    this.syncSession();
  },

  nextQuestion() {
    if (!this.session) return;
    if (!this.data.question || !this.data.question.answered) {
      wx.showToast({ title: '请先选择一个答案', icon: 'none' });
      return;
    }
    if (this.session.currentIndex >= this.session.questions.length - 1) {
      this.finish();
      return;
    }
    this.session.currentIndex += 1;
    storage.saveActiveSession(this.session);
    this.syncSession();
  },

  finish() {
    if (!this.session) return;
    const outcome = gameService.finishXiehouyu(this.session);
    const achievements = outcome.achievements || [];
    if (achievements.length) {
      wx.showToast({ title: '解锁成就：' + achievements[0].name, icon: 'none', duration: 2200 });
    }
    wx.redirectTo({ url: '/pages/result/result?mode=xiehouyu&t=' + Date.now() });
  },

  onShareAppMessage() {
    return share.appMessage(this);
  },

  onShareTimeline() {
    return share.timeline(this);
  }
});

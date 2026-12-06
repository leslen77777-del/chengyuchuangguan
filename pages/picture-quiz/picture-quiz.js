const gameService = require('../../services/game-service.js');
const storage = require('../../utils/storage.js');
const kidEngine = require('../../utils/kid-games-engine.js');
const share = require('../../utils/share.js');

Page({
  data: {
    shareTitle: '看图猜成语！这些表情你能猜中几个',
    shareQuery: 'from=picture-quiz',
    phase: 'setup',
    difficulty: 1,
    questionIndex: 0,
    total: 0,
    progressPercent: 0,
    question: null,
    correctCount: 0,
    score: 0,
    feedback: null
  },

  onLoad() {
    share.enableShare();
    const active = storage.getActiveSession();
    if (active && active.mode === 'picture-quiz' && active.status === 'playing') {
      this.session = active;
      this.syncSession();
      this.setData({ phase: 'playing' });
    }
  },

  onHide() {
    if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
  },

  onUnload() {
    if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
  },

  chooseDifficulty(event) {
    this.setData({ difficulty: Number(event.currentTarget.dataset.value) });
  },

  startGame() {
    this.session = gameService.startPictureQuiz(this.data.difficulty);
    this.syncSession();
    this.setData({ phase: 'playing' });
  },

  syncSession() {
    const session = this.session;
    if (!session) return;
    const question = kidEngine.getCurrentChoice(session);
    this.setData({
      questionIndex: session.currentIndex + 1,
      total: session.questions.length,
      progressPercent: Math.round((session.currentIndex / session.questions.length) * 100),
      correctCount: session.correctCount,
      score: session.score,
      feedback: null,
      question: question ? {
        word: question.word,
        emoji: question.emoji,
        hint: question.hint,
        pinyin: question.pinyin,
        explanation: question.explanation,
        answer: question.answer,
        answered: question.answered,
        optionViews: kidEngine.buildOptionViews(question)
      } : null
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
    const result = gameService.answerKidChoice(this.session, this.session.currentIndex, index);
    if (!result.ok) {
      wx.showToast({ title: result.reason, icon: 'none' });
      return;
    }
    this.vibrate();
    this.syncSession();
    this.setData({
      feedback: {
        correct: result.correct,
        answer: result.answer,
        explanation: result.explanation
      }
    });
  },

  useHint() {
    if (!this.session || !this.data.question || this.data.question.answered) return;
    const result = gameService.useKidChoiceHint(this.session, this.session.currentIndex);
    if (!result.ok) {
      wx.showToast({ title: result.reason, icon: 'none' });
      return;
    }
    this.syncSession();
    wx.showToast({ title: '已排除错误选项', icon: 'none' });
  },

  nextQuestion() {
    if (!this.session) return;
    if (!this.data.question || !this.data.question.answered) {
      wx.showToast({ title: '先选一个答案吧', icon: 'none' });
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
    const outcome = gameService.finishKidChoice(this.session);
    const achievements = outcome.achievements || [];
    if (achievements.length) {
      wx.showToast({ title: '解锁成就：' + achievements[0].name, icon: 'none', duration: 2200 });
    }
    wx.redirectTo({ url: '/pages/result/result?mode=picture-quiz&t=' + Date.now() });
  },

  onShareAppMessage() {
    return share.appMessage(this);
  },

  onShareTimeline() {
    return share.timeline(this);
  }
});

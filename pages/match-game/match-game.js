const gameService = require('../../services/game-service.js');
const storage = require('../../utils/storage.js');
const kidEngine = require('../../utils/kid-games-engine.js');
const share = require('../../utils/share.js');

Page({
  data: {
    shareTitle: '成语消消乐！点字块消除成语，越玩越上瘾',
    shareQuery: 'from=match-game',
    phase: 'setup',
    difficulty: 1,
    level: 1,
    totalLevels: 3,
    targetIndex: 1,
    totalWords: 3,
    targetChar: '',
    tiles: [],
    cleared: [],
    correctCount: 0,
    wrongCount: 0,
    score: 0,
    combo: 0,
    hintTileId: '',
    feedback: null
  },

  onLoad() {
    share.enableShare();
    const active = storage.getActiveSession();
    if (active && active.mode === 'match-game' && active.status === 'playing') {
      this.session = active;
      this.syncView();
      this.setData({ phase: 'playing' });
    }
  },

  onHide() {
    this.clearHintTimer();
  },

  onUnload() {
    this.clearHintTimer();
  },

  clearHintTimer() {
    if (this.hintTimer) {
      clearTimeout(this.hintTimer);
      this.hintTimer = null;
    }
  },

  chooseDifficulty(event) {
    this.setData({ difficulty: Number(event.currentTarget.dataset.value) });
  },

  startGame() {
    this.session = gameService.startMatchGame(this.data.difficulty);
    if (!this.session) {
      wx.showToast({ title: '题库不足，请稍后再试', icon: 'none' });
      return;
    }
    this.syncView();
    this.setData({ phase: 'playing', feedback: null });
  },

  syncView() {
    if (!this.session) return;
    const view = kidEngine.getMatchView(this.session);
    if (!view) return;
    this.setData({
      level: view.level,
      totalLevels: view.totalLevels,
      targetIndex: view.targetIndex + 1,
      totalWords: view.totalWords,
      tiles: view.tiles,
      cleared: view.cleared,
      targetChar: view.target ? view.target.word.charAt(0) : '',
      correctCount: this.session.correctCount,
      wrongCount: this.session.wrongCount,
      score: this.session.score,
      combo: this.session.combo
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

  tapTile(event) {
    if (!this.session) return;
    const tileId = event.currentTarget.dataset.id;
    const result = gameService.tapMatchTile(this.session, tileId);
    if (!result.ok) {
      wx.showToast({ title: result.reason, icon: 'none' });
      return;
    }
    this.vibrate();
    this.clearHintTimer();
    this.setData({ hintTileId: '' });

    if (result.gameComplete) {
      this.finish();
      return;
    }

    this.syncView();
    if (result.wordComplete) {
      this.setData({
        feedback: {
          word: result.word,
          levelComplete: !!result.levelComplete
        }
      });
      if (result.levelComplete) {
        wx.showToast({ title: '第 ' + this.session.currentLevel + ' 关完成！', icon: 'none' });
      }
    }
  },

  useHint() {
    if (!this.session) return;
    const result = gameService.useMatchHint(this.session);
    if (!result.ok) {
      wx.showToast({ title: result.reason, icon: 'none' });
      return;
    }
    const self = this;
    this.clearHintTimer();
    this.setData({ hintTileId: result.tileId });
    this.hintTimer = setTimeout(function () {
      self.setData({ hintTileId: '' });
      self.hintTimer = null;
    }, 2500);
  },

  finish() {
    const outcome = gameService.finishMatchGame(this.session);
    const achievements = outcome.achievements || [];
    if (achievements.length) {
      wx.showToast({ title: '解锁成就：' + achievements[0].name, icon: 'none', duration: 2200 });
    }
    wx.redirectTo({ url: '/pages/result/result?mode=match-game&t=' + Date.now() });
  },

  onShareAppMessage() {
    return share.appMessage(this);
  },

  onShareTimeline() {
    return share.timeline(this);
  }
});

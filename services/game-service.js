const storage = require('../utils/storage.js');
const chainEngine = require('../utils/chain-engine.js');
const xhEngine = require('../utils/xiehouyu-engine.js');
const rewardService = require('./reward-service.js');
const achievementService = require('./achievement-service.js');
const kidEngine = require('../utils/kid-games-engine.js');

const KID_MODE_TITLE = {
  'fill-blank': '成语填字',
  'picture-quiz': '看图猜成语',
  'match-game': '成语消消乐'
};

function startChain(difficulty) {
  const session = chainEngine.createSession(difficulty);
  storage.saveActiveSession(session);
  return session;
}

function submitChainWord(session, input) {
  const validation = chainEngine.validatePlayerWord(session, input);
  if (!validation.ok) return validation;
  chainEngine.playWord(session, validation.idiom);
  storage.saveActiveSession(session);
  return { ok: true, idiom: validation.idiom };
}

function computerTurn(session) {
  const result = chainEngine.computerPlay(session);
  storage.saveActiveSession(session);
  return result;
}

function useChainHint(session) {
  const payment = rewardService.spendCoins(10, '成语接龙提示');
  if (!payment.ok) return { ok: false, reason: '金币不足，看广告可获得金币。' };
  const hint = chainEngine.getHint(session);
  storage.saveActiveSession(session);
  return hint;
}

function finishChain(session, outcome) {
  const summary = chainEngine.finish(session, outcome);
  const settled = rewardService.settleGame({
    sessionId: session.sessionId,
    mode: 'idiom-chain',
    title: '成语接龙',
    detail: '玩家 ' + session.correctCount + ' 连 · 电脑 ' + session.computerCount + ' 连',
    score: summary.score,
    coins: summary.coins,
    win: session.win,
    correct: session.correctCount,
    total: session.correctCount + session.computerCount
  });
  const achievements = achievementService.evaluate({
    type: 'idiom-chain',
    maxStreak: session.maxStreak,
    win: session.win
  });
  const result = {
    mode: 'idiom-chain',
    title: '成语接龙',
    win: session.win,
    endReason: session.endReason,
    score: summary.score,
    coins: summary.coins,
    correct: session.correctCount,
    wrong: session.wrongCount,
    maxStreak: session.maxStreak,
    computerCount: session.computerCount,
    accuracy: session.correctCount + session.computerCount
      ? Math.round((session.correctCount / (session.correctCount + session.computerCount)) * 100)
      : 0,
    history: session.history.slice(-10),
    achievements: achievements,
    settled: settled.settled,
    time: Date.now()
  };
  storage.saveLastResult(result);
  storage.clearActiveSession();
  return { result: result, summary: summary, achievements: achievements };
}

function startXiehouyu(difficulty) {
  const session = xhEngine.createSession(difficulty, 10);
  storage.saveActiveSession(session);
  return session;
}

function answerXiehouyu(session, index, selected) {
  const result = xhEngine.answer(session, index, selected);
  storage.saveActiveSession(session);
  return result;
}

function useXiehouyuHint(session, index) {
  const payment = rewardService.spendCoins(10, '歇后语提示');
  if (!payment.ok) return { ok: false, reason: '金币不足，看广告可获得金币。' };
  const result = xhEngine.useHint(session, index);
  storage.saveActiveSession(session);
  return result;
}

function finishXiehouyu(session) {
  const summary = xhEngine.finish(session);
  if (session.wrongList.length) {
    storage.updateUserData(function (data) {
      if (!Array.isArray(data.collections.wrongQuestions)) data.collections.wrongQuestions = [];
      session.wrongList.forEach(function (wrong) {
        const exists = data.collections.wrongQuestions.some(function (item) {
          return item.front === wrong.front && item.answer === wrong.answer;
        });
        if (!exists) {
          data.collections.wrongQuestions.unshift({
            front: wrong.front,
            answer: wrong.answer,
            explanation: wrong.explanation,
            selected: wrong.selected,
            time: Date.now()
          });
        }
      });
      if (data.collections.wrongQuestions.length > 100) data.collections.wrongQuestions.length = 100;
    });
  }
  const settled = rewardService.settleGame({
    sessionId: session.sessionId,
    mode: 'xiehouyu',
    title: '歇后语猜答案',
    detail: '答对 ' + session.correctCount + '/' + session.questions.length,
    score: summary.score,
    coins: summary.coins,
    win: summary.allCorrect,
    correct: session.correctCount,
    total: session.questions.length,
    allCorrect: summary.allCorrect
  });
  const achievements = achievementService.evaluate({
    type: 'xiehouyu',
    allCorrect: summary.allCorrect
  });
  const result = {
    mode: 'xiehouyu',
    title: '歇后语猜答案',
    win: summary.allCorrect,
    score: summary.score,
    coins: summary.coins,
    correct: session.correctCount,
    wrong: session.wrongCount,
    total: session.questions.length,
    accuracy: summary.accuracy,
    maxStreak: session.maxStreak,
    wrongList: session.wrongList,
    achievements: achievements,
    settled: settled.settled,
    time: Date.now()
  };
  storage.saveLastResult(result);
  storage.clearActiveSession();
  return { result: result, summary: summary, achievements: achievements };
}

function getLastResult() {
  return storage.getLastResult();
}

/* ---------------- 儿童点选玩法 ---------------- */

function startFillBlank(difficulty) {
  const session = kidEngine.createChoiceSession('fill-blank', difficulty);
  storage.saveActiveSession(session);
  return session;
}

function startPictureQuiz(difficulty) {
  const session = kidEngine.createChoiceSession('picture-quiz', difficulty);
  storage.saveActiveSession(session);
  return session;
}

function answerKidChoice(session, index, selected) {
  const result = kidEngine.answerChoice(session, index, selected);
  storage.saveActiveSession(session);
  return result;
}

function useKidChoiceHint(session, index) {
  const payment = rewardService.spendCoins(10, KID_MODE_TITLE[session.mode] + '提示');
  if (!payment.ok) return { ok: false, reason: '金币不足，看广告或签到可获得金币。' };
  const result = kidEngine.useChoiceHint(session, index);
  storage.saveActiveSession(session);
  return result;
}

function finishKidChoice(session) {
  const summary = kidEngine.finishChoice(session);
  const mode = session.mode;
  const wrongList = session.wrongList.map(function (item) {
    return {
      front: item.word,
      answer: item.answer,
      explanation: item.explanation,
      selected: item.selected
    };
  });
  const settled = rewardService.settleGame({
    sessionId: session.sessionId,
    mode: mode,
    title: KID_MODE_TITLE[mode],
    detail: '答对 ' + session.correctCount + '/' + session.questions.length,
    score: summary.score,
    coins: summary.coins,
    win: summary.allCorrect,
    correct: session.correctCount,
    total: session.questions.length
  });
  const achievements = achievementService.evaluate({
    type: mode,
    allCorrect: summary.allCorrect
  });
  const result = {
    mode: mode,
    title: KID_MODE_TITLE[mode],
    win: summary.allCorrect,
    endReason: summary.allCorrect ? '全部答对，太棒了！' : '本局完成，继续加油',
    score: summary.score,
    coins: summary.coins,
    correct: session.correctCount,
    wrong: session.wrongCount,
    total: session.questions.length,
    accuracy: summary.accuracy,
    maxStreak: session.maxStreak,
    wrongList: wrongList,
    achievements: achievements,
    settled: settled.settled,
    time: Date.now()
  };
  storage.saveLastResult(result);
  storage.clearActiveSession();
  return { result: result, summary: summary, achievements: achievements };
}

function startMatchGame(difficulty) {
  const session = kidEngine.createMatchSession(difficulty);
  if (!session) return null;
  storage.saveActiveSession(session);
  return session;
}

function tapMatchTile(session, tileId) {
  const result = kidEngine.tapTile(session, tileId);
  storage.saveActiveSession(session);
  return result;
}

function useMatchHint(session) {
  const payment = rewardService.spendCoins(10, '成语消消乐提示');
  if (!payment.ok) return { ok: false, reason: '金币不足，看广告或签到可获得金币。' };
  const result = kidEngine.useMatchHint(session);
  storage.saveActiveSession(session);
  return result;
}

function finishMatchGame(session) {
  const summary = kidEngine.finishMatch(session);
  const settled = rewardService.settleGame({
    sessionId: session.sessionId,
    mode: 'match-game',
    title: '成语消消乐',
    detail: '消除 ' + session.correctCount + ' 个成语 · ' + session.currentLevel + ' 关',
    score: summary.score,
    coins: summary.coins,
    win: summary.allCorrect,
    correct: session.correctCount,
    total: summary.total
  });
  const achievements = achievementService.evaluate({
    type: 'match-game',
    allCorrect: summary.allCorrect
  });
  const result = {
    mode: 'match-game',
    title: '成语消消乐',
    win: summary.allCorrect,
    endReason: summary.allCorrect ? '全部消除，太棒了！' : '本局完成，继续加油',
    score: summary.score,
    coins: summary.coins,
    correct: session.correctCount,
    wrong: session.wrongCount,
    total: summary.total,
    accuracy: summary.accuracy,
    maxStreak: session.maxCombo,
    wrongList: [],
    achievements: achievements,
    settled: settled.settled,
    time: Date.now()
  };
  storage.saveLastResult(result);
  storage.clearActiveSession();
  return { result: result, summary: summary, achievements: achievements };
}

module.exports = {
  startChain: startChain,
  submitChainWord: submitChainWord,
  computerTurn: computerTurn,
  useChainHint: useChainHint,
  finishChain: finishChain,
  startXiehouyu: startXiehouyu,
  answerXiehouyu: answerXiehouyu,
  useXiehouyuHint: useXiehouyuHint,
  finishXiehouyu: finishXiehouyu,
  startFillBlank: startFillBlank,
  startPictureQuiz: startPictureQuiz,
  answerKidChoice: answerKidChoice,
  useKidChoiceHint: useKidChoiceHint,
  finishKidChoice: finishKidChoice,
  startMatchGame: startMatchGame,
  tapMatchTile: tapMatchTile,
  useMatchHint: useMatchHint,
  finishMatchGame: finishMatchGame,
  getLastResult: getLastResult
};

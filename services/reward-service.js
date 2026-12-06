const storage = require('../utils/storage.js');
const levelEngine = require('../utils/level-engine.js');
const dateUtils = require('../utils/date-utils.js');

function mutateCoins(data, amount) {
  const value = Math.round(Number(amount) || 0);
  if (!value) return true;
  if (value < 0 && data.wallet.coins < -value) return false;
  data.wallet.coins = Math.max(0, data.wallet.coins + value);
  if (value > 0) data.wallet.totalEarned += value;
  else data.wallet.totalSpent += -value;
  return true;
}

function mutateScore(data, amount) {
  const value = Math.round(Number(amount) || 0);
  if (!value) return;
  data.profile.totalScore = Math.max(0, data.profile.totalScore + value);
  data.profile.level = levelEngine.getLevel(data.profile.totalScore).level;
}

function getWallet() {
  const data = storage.getUserData();
  return {
    coins: data.wallet.coins,
    totalEarned: data.wallet.totalEarned,
    totalSpent: data.wallet.totalSpent,
    score: data.profile.totalScore
  };
}

function addCoins(amount, reason) {
  let ok = true;
  storage.updateUserData(function (data) {
    ok = mutateCoins(data, amount);
  });
  return { ok: ok, wallet: getWallet(), reason: reason || '' };
}

function spendCoins(amount, reason) {
  return addCoins(-Math.abs(Number(amount) || 0), reason);
}

function addScore(amount) {
  storage.updateUserData(function (data) {
    mutateScore(data, amount);
  });
  return getWallet();
}

function claimOnce(key, options) {
  const config = options || {};
  let claimed = false;
  storage.updateUserData(function (data) {
    if (!Array.isArray(data.claimedRewards)) data.claimedRewards = [];
    if (data.claimedRewards.indexOf(key) >= 0) return;
    data.claimedRewards.push(key);
    if (data.claimedRewards.length > 500) data.claimedRewards.splice(0, 100);
    if (config.coins) mutateCoins(data, config.coins);
    if (config.score) mutateScore(data, config.score);
    claimed = true;
  });
  return { claimed: claimed, wallet: getWallet() };
}

function claimAdReward(key, coins) {
  let claimed = false;
  storage.updateUserData(function (data) {
    if (!Array.isArray(data.claimedRewards)) data.claimedRewards = [];
    if (data.claimedRewards.indexOf(key) >= 0) return;
    data.claimedRewards.push(key);
    if (data.claimedRewards.length > 500) data.claimedRewards.splice(0, 100);
    const today = dateUtils.getToday();
    if (data.wallet.lastAdRewardDate !== today) {
      data.wallet.lastAdRewardDate = today;
      data.wallet.adRewardCount = 0;
    }
    if (data.wallet.adRewardCount >= 5) return;
    mutateCoins(data, coins);
    data.wallet.adRewardCount += 1;
    claimed = true;
  });
  return { claimed: claimed, wallet: getWallet() };
}

function settleGame(summary) {
  const info = summary || {};
  const sessionId = info.sessionId;
  let settled = false;
  storage.updateUserData(function (data) {
    if (!Array.isArray(data.settledSessions)) data.settledSessions = [];
    if (sessionId && data.settledSessions.indexOf(sessionId) >= 0) return;
    if (sessionId) data.settledSessions.push(sessionId);
    if (data.settledSessions.length > 200) data.settledSessions.splice(0, 50);

    mutateScore(data, info.score);
    mutateCoins(data, info.coins);
    data.statistics.totalGames += 1;

    if (info.mode === 'idiom-chain') {
      data.statistics.chainGames += 1;
      if (info.win) data.statistics.chainWins += 1;
      data.statistics.maxChainCount = Math.max(data.statistics.maxChainCount, info.correct || 0);
    } else if (info.mode === 'xiehouyu') {
      data.statistics.xiehouyuGames += 1;
      data.statistics.xiehouyuQuestions += info.total || 10;
      data.statistics.xiehouyuCorrect += info.correct || 0;
    }

    if (!Array.isArray(data.gameRecords)) data.gameRecords = [];
    data.gameRecords.unshift({
      sessionId: sessionId,
      mode: info.mode,
      title: info.title || '游戏挑战',
      detail: info.detail || '',
      score: info.score || 0,
      coins: info.coins || 0,
      win: !!info.win,
      date: dateUtils.getToday(),
      time: Date.now()
    });
    if (data.gameRecords.length > 50) data.gameRecords.length = 50;
    settled = true;
  });
  return { settled: settled };
}

function checkIn() {
  const today = dateUtils.getToday();
  let result = { ok: false, coins: 0, continuous: 0, reason: '' };
  storage.updateUserData(function (data) {
    if (data.progress.lastCheckInDate === today) {
      result.reason = '今天已经签到啦，明天再来吧。';
      return;
    }
    const diff = data.progress.lastCheckInDate
      ? dateUtils.diffDays(data.progress.lastCheckInDate, today)
      : 999;
    const continuous = diff === 1 ? data.progress.continuousCheckInDays + 1 : 1;
    const reward = continuous % 7 === 0 ? 100 : 10;
    data.progress.totalCheckInDays += 1;
    data.progress.continuousCheckInDays = continuous;
    data.progress.lastCheckInDate = today;
    mutateCoins(data, reward);
    result = {
      ok: true,
      coins: reward,
      continuous: continuous,
      total: data.progress.totalCheckInDays,
      reason: '签到成功，获得 ' + reward + ' 金币。'
    };
  });
  return result;
}

module.exports = {
  getWallet: getWallet,
  addCoins: addCoins,
  spendCoins: spendCoins,
  addScore: addScore,
  claimOnce: claimOnce,
  claimAdReward: claimAdReward,
  settleGame: settleGame,
  checkIn: checkIn
};

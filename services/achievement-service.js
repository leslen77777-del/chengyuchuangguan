const defs = require('../data/achievements.js');
const storage = require('../utils/storage.js');
const rewardService = require('./reward-service.js');

function isMet(id, data, context) {
  const stats = data.statistics;
  const progress = data.progress;
  const ctx = context || {};
  if (id === 'first_game') return stats.totalGames >= 1;
  if (id === 'chain_newbie') return stats.chainGames >= 5;
  if (id === 'chain_master') return stats.maxChainCount >= 10 || ctx.maxStreak >= 10;
  if (id === 'xh_newbie') return stats.xiehouyuGames >= 5;
  if (id === 'perfect_xh') return ctx.allCorrect === true;
  if (id === 'daily_master') return stats.dailyCompleted >= 7;
  if (id === 'checkin_7') return progress.continuousCheckInDays >= 7;
  return false;
}

function getList() {
  const data = storage.getUserData();
  return defs.map(function (item) {
    const claimed = data.progress.claimedAchievements.indexOf(item.id) >= 0;
    return {
      id: item.id,
      name: item.name,
      condition: item.condition,
      rewardCoins: item.rewardCoins,
      claimed: claimed
    };
  });
}

function evaluate(context) {
  const data = storage.getUserData();
  const newly = [];
  defs.forEach(function (def) {
    if (data.progress.claimedAchievements.indexOf(def.id) >= 0) return;
    if (!isMet(def.id, data, context)) return;
    const result = rewardService.claimOnce('achievement:' + def.id, { coins: def.rewardCoins });
    if (!result.claimed) return;
    storage.updateUserData(function (current) {
      if (current.progress.claimedAchievements.indexOf(def.id) < 0) {
        current.progress.claimedAchievements.push(def.id);
      }
      if (current.progress.unlockedAchievements.indexOf(def.id) < 0) {
        current.progress.unlockedAchievements.push(def.id);
      }
    });
    newly.push(def);
  });
  return newly;
}

module.exports = {
  definitions: defs,
  getList: getList,
  evaluate: evaluate
};

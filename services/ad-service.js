const storage = require('../utils/storage.js');
const dateUtils = require('../utils/date-utils.js');
const rewardService = require('./reward-service.js');

const AD_CONFIG = {
  rewardedVideoAdUnitId: '',
  dailyLimit: 5,
  rewardCoins: 20
};

let adInstance = null;
let closeHandler = null;
let playing = false;
let rewardedThisPlay = false;

function isAdEnabled() {
  return !!AD_CONFIG.rewardedVideoAdUnitId && typeof wx === 'object' && typeof wx.createRewardedVideoAd === 'function';
}

function getDailyAdCount() {
  const data = storage.getUserData();
  if (data.wallet.lastAdRewardDate !== dateUtils.getToday()) return 0;
  return data.wallet.adRewardCount || 0;
}

function canWatchAd() {
  return isAdEnabled() && getDailyAdCount() < AD_CONFIG.dailyLimit;
}

function createRewardedVideoAd() {
  if (!isAdEnabled()) return null;
  if (!adInstance) {
    adInstance = wx.createRewardedVideoAd({ adUnitId: AD_CONFIG.rewardedVideoAdUnitId });
  }
  return adInstance;
}

function showRewardedVideoAd() {
  return new Promise(function (resolve) {
    if (!canWatchAd()) {
      resolve({ ok: false, reason: '广告暂不可用或今日次数已用完。' });
      return;
    }
    const instance = createRewardedVideoAd();
    if (!instance) {
      resolve({ ok: false, reason: '广告暂不可用。' });
      return;
    }
    playing = true;
    rewardedThisPlay = false;
    if (closeHandler) {
      try {
        instance.offClose(closeHandler);
      } catch (error) {
        // 低版本基础库可能没有 offClose
      }
    }
    closeHandler = function (res) {
      if (!playing) return;
      playing = false;
      if (!res || !res.isEnded) {
        resolve({ ok: false, reason: '未完整观看广告，暂不发放奖励。' });
        return;
      }
      if (rewardedThisPlay) {
        resolve({ ok: false, reason: '本次奖励已领取。' });
        return;
      }
      rewardedThisPlay = true;
      const today = dateUtils.getToday();
      const nextCount = getDailyAdCount() + 1;
      const result = rewardService.claimAdReward('ad:' + today + ':' + nextCount, AD_CONFIG.rewardCoins);
      resolve({
        ok: result.claimed,
        reward: result.claimed ? AD_CONFIG.rewardCoins : 0,
        reason: result.claimed ? '' : '今日广告奖励次数已用完。'
      });
    };
    instance.onClose(closeHandler);
    instance
      .load()
      .then(function () {
        return instance.show();
      })
      .catch(function () {
        playing = false;
        resolve({ ok: false, reason: '广告加载失败，请稍后再试。' });
      });
  });
}

function destroyRewardedVideoAd() {
  if (adInstance && closeHandler) {
    try {
      adInstance.offClose(closeHandler);
    } catch (error) {
      // 忽略
    }
  }
  adInstance = null;
  closeHandler = null;
  playing = false;
  rewardedThisPlay = false;
}

module.exports = {
  AD_CONFIG: AD_CONFIG,
  isAdEnabled: isAdEnabled,
  canWatchAd: canWatchAd,
  getDailyAdCount: getDailyAdCount,
  createRewardedVideoAd: createRewardedVideoAd,
  showRewardedVideoAd: showRewardedVideoAd,
  destroyRewardedVideoAd: destroyRewardedVideoAd
};

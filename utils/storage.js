const dateUtils = require('./date-utils.js');

const STORAGE_KEY = 'idiom_user_data';
const SCHEMA_VERSION = '1.0.0';
const LAST_RESULT_KEY = 'idiom_last_result';
const ACTIVE_SESSION_KEY = 'idiom_active_session';

function defaultUserData() {
  return {
    version: SCHEMA_VERSION,
    profile: {
      nickname: '文字达人',
      avatar: '',
      level: 1,
      totalScore: 0,
      createTime: new Date().toISOString()
    },
    wallet: {
      coins: 100,
      totalEarned: 100,
      totalSpent: 0,
      adRewardCount: 0,
      lastAdRewardDate: ''
    },
    statistics: {
      totalGames: 0,
      chainGames: 0,
      chainWins: 0,
      maxChainCount: 0,
      xiehouyuGames: 0,
      xiehouyuQuestions: 0,
      xiehouyuCorrect: 0,
      dailyCompleted: 0
    },
    progress: {
      totalCheckInDays: 0,
      continuousCheckInDays: 0,
      lastCheckInDate: '',
      unlockedAchievements: [],
      claimedAchievements: []
    },
    daily: {
      date: '',
      questions: [],
      completedCount: 0,
      rewardClaimed: false,
      answers: []
    },
    collections: {
      idioms: [],
      wrongQuestions: []
    },
    settings: {
      soundEnabled: true,
      vibrationEnabled: true
    },
    claimedRewards: [],
    settledSessions: [],
    gameRecords: []
  };
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function mergeDefaults(target, defaults) {
  const result = isObject(target) ? target : {};
  Object.keys(defaults).forEach(function (key) {
    const defaultValue = defaults[key];
    if (Array.isArray(defaultValue)) {
      if (!Array.isArray(result[key])) result[key] = defaultValue.slice();
    } else if (isObject(defaultValue)) {
      result[key] = mergeDefaults(result[key], defaultValue);
    } else if (result[key] === undefined || result[key] === null) {
      result[key] = defaultValue;
    }
  });
  return result;
}

function migrate(data) {
  const result = mergeDefaults(data, defaultUserData());
  const today = dateUtils.getToday();
  if (result.daily.date !== today && result.daily.date) {
    result.daily.questions = [];
    result.daily.completedCount = 0;
    result.daily.rewardClaimed = false;
    result.daily.answers = [];
  }
  result.version = SCHEMA_VERSION;
  return result;
}

function readRaw() {
  try {
    const value = wx.getStorageSync(STORAGE_KEY);
    if (!value) return null;
    if (typeof value === 'string') return JSON.parse(value);
    return value;
  } catch (error) {
    return null;
  }
}

function getUserData() {
  const raw = readRaw();
  if (!raw || !isObject(raw)) {
    const fresh = defaultUserData();
    saveUserData(fresh);
    return fresh;
  }
  return migrate(raw);
}

function saveUserData(data) {
  try {
    wx.setStorageSync(STORAGE_KEY, migrate(data));
    return true;
  } catch (error) {
    return false;
  }
}

function initUserData() {
  const data = getUserData();
  saveUserData(data);
  return data;
}

function updateUserData(updater) {
  const data = getUserData();
  if (typeof updater === 'function') updater(data);
  saveUserData(data);
  try {
    if (getApp()) getApp().globalData.userData = data;
  } catch (error) {
    // 页面尚未初始化时忽略
  }
  return data;
}

function resetUserData() {
  const fresh = defaultUserData();
  saveUserData(fresh);
  return fresh;
}

function saveLastResult(result) {
  try {
    wx.setStorageSync(LAST_RESULT_KEY, result || null);
  } catch (error) {
    // 存储失败不影响结算返回
  }
}

function getLastResult() {
  try {
    return wx.getStorageSync(LAST_RESULT_KEY) || null;
  } catch (error) {
    return null;
  }
}

function saveActiveSession(session) {
  try {
    wx.setStorageSync(ACTIVE_SESSION_KEY, session || null);
  } catch (error) {
    // 忽略
  }
}

function getActiveSession() {
  try {
    return wx.getStorageSync(ACTIVE_SESSION_KEY) || null;
  } catch (error) {
    return null;
  }
}

function clearActiveSession() {
  saveActiveSession(null);
}

module.exports = {
  STORAGE_KEY: STORAGE_KEY,
  SCHEMA_VERSION: SCHEMA_VERSION,
  defaultUserData: defaultUserData,
  getUserData: getUserData,
  saveUserData: saveUserData,
  initUserData: initUserData,
  updateUserData: updateUserData,
  resetUserData: resetUserData,
  saveLastResult: saveLastResult,
  getLastResult: getLastResult,
  saveActiveSession: saveActiveSession,
  getActiveSession: getActiveSession,
  clearActiveSession: clearActiveSession
};

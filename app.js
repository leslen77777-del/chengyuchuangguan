// V1.0 纯本地版：题库打包在前端 data/ 目录，用户进度保存在 wx.setStorageSync。
// 不使用云服务、云开发、云函数、后端接口或数据库。
//
// 注意：App 顶层只加载轻量模块。重模块（每日挑战等含题库的引擎）延迟到
// onLaunch 内加载并做容错，避免任何单个模块异常导致 App 未注册、首页显示"页面不存在"。
const storage = require('./utils/storage.js');

App({
  globalData: {
    appName: '中华文字大闯关',
    userData: null,
    lastResult: null
  },

  onLaunch() {
    try {
      storage.initUserData();
      this.globalData.userData = storage.getUserData();
    } catch (error) {
      console.error('初始化用户数据失败', error);
    }
    this.initDaily();
  },

  onShow() {
    try {
      this.globalData.userData = storage.getUserData();
    } catch (error) {
      console.error('读取用户数据失败', error);
    }
    this.initDaily();
  },

  initDaily() {
    try {
      const dailyService = require('./services/daily-service.js');
      dailyService.ensureToday();
    } catch (error) {
      console.error('每日挑战初始化失败', error);
    }
  }
});

const storage = require('../../utils/storage.js');
const share = require('../../utils/share.js');

Page({
  data: {
    shareTitle: '游戏设置｜中华文字大闯关',
    shareQuery: 'from=settings',
    soundEnabled: true,
    vibrationEnabled: true
  },

  onLoad() {
    share.enableShare();
    this.refresh();
  },

  refresh() {
    const data = storage.getUserData();
    this.setData({
      soundEnabled: data.settings.soundEnabled,
      vibrationEnabled: data.settings.vibrationEnabled
    });
  },

  toggleSound(event) {
    const value = event.detail.value;
    storage.updateUserData(function (data) {
      data.settings.soundEnabled = value;
    });
    this.setData({ soundEnabled: value });
  },

  toggleVibration(event) {
    const value = event.detail.value;
    storage.updateUserData(function (data) {
      data.settings.vibrationEnabled = value;
    });
    this.setData({ vibrationEnabled: value });
  },

  clearData() {
    wx.showModal({
      title: '清空数据',
      content: '将清空金币、积分、签到、收藏和游戏记录，且无法恢复。确定继续吗？',
      confirmText: '确定清空',
      confirmColor: '#C83C32',
      success: function (res) {
        if (!res.confirm) return;
        storage.resetUserData();
        wx.showToast({ title: '数据已清空', icon: 'success' });
        setTimeout(function () {
          wx.reLaunch({ url: '/pages/index/index' });
        }, 800);
      }
    });
  },

  goInfo(event) {
    wx.navigateTo({ url: '/pages/info/info?type=' + event.currentTarget.dataset.type });
  },

  goHome() {
    wx.reLaunch({ url: '/pages/index/index' });
  },

  onShareAppMessage() {
    return share.appMessage(this);
  },

  onShareTimeline() {
    return share.timeline(this);
  }
});

const storage = require('../../utils/storage.js');
const share = require('../../utils/share.js');

function formatTime(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const pad = function (value) { return value < 10 ? '0' + value : String(value); };
  return (date.getMonth() + 1) + '月' + date.getDate() + '日 ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
}

Page({
  data: {
    shareTitle: '我的游戏记录｜中华文字大闯关',
    shareQuery: 'from=records',
    records: []
  },

  onLoad() {
    share.enableShare();
    this.refresh();
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    const data = storage.getUserData();
    const records = (data.gameRecords || []).map(function (item) {
      return {
        id: item.sessionId || String(item.time),
        mode: item.mode,
        title: item.title || '游戏挑战',
        detail: item.detail || '',
        score: item.score || 0,
        coins: item.coins || 0,
        win: !!item.win,
        date: item.date || '',
        timeText: formatTime(item.time)
      };
    });
    this.setData({ records: records });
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

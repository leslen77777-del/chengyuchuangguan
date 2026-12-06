const SHARE_IMAGE = '/assets/images/share-cover.png';

function getCurrentPath(page) {
  const route = page && page.route ? page.route : 'pages/index/index';
  return '/' + route;
}

function enableShare() {
  try {
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    });
  } catch (error) {
    // 低版本基础库不支持朋友圈分享时静默降级
  }
}

function appMessage(page) {
  const data = (page && page.data) || {};
  const path = data.sharePath || getCurrentPath(page);
  return {
    title: data.shareTitle || '中华文字大闯关',
    path: path,
    imageUrl: SHARE_IMAGE
  };
}

function timeline(page) {
  const data = (page && page.data) || {};
  return {
    title: data.shareTitle || '中华文字大闯关',
    query: data.shareQuery || '',
    imageUrl: SHARE_IMAGE
  };
}

module.exports = {
  SHARE_IMAGE: SHARE_IMAGE,
  enableShare: enableShare,
  appMessage: appMessage,
  timeline: timeline
};

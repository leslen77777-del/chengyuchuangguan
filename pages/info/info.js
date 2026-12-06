const share = require('../../utils/share.js');

const CONTENT = {
  agreement: {
    title: '用户协议',
    paragraphs: [
      '欢迎使用《中华文字大闯关》。本小程序是一款以中华传统文字文化为主题的休闲益智游戏，供用户学习成语、歇后语并进行闯关挑战。',
      '本小程序 V1.0 不要求用户注册或登录，不收集用户手机号、位置、通讯录等个人敏感信息。用户的游戏进度、积分、金币、签到、收藏和游戏记录仅保存在本机微信小程序的本地存储中。',
      '用户应文明使用本小程序，不得利用本地数据修改、逆向或其他方式影响游戏公平性。由于本版本为纯本地版本，本地数据不具备服务器级防作弊能力。',
      '小程序的题库来源于公开传统文化知识和人工整理，仅用于学习与娱乐。若发现题目内容有误，欢迎反馈。',
      '本小程序可能接入微信激励视频广告。观看广告完全自愿，用户可选择不观看，不影响核心游戏功能。完整观看广告后才可获得相应金币奖励。',
      '本协议可能随版本更新而调整，继续使用即视为接受更新后的协议。'
    ]
  },
  privacy: {
    title: '隐私政策',
    paragraphs: [
      '《中华文字大闯关》重视用户隐私保护。V1.0 版本不接入后端服务器，不上传用户游戏数据，不调用第三方统计 SDK。',
      '我们仅在用户本机使用微信提供的本地存储能力保存以下数据：昵称（默认文字达人）、积分、金币、签到记录、每日挑战进度、成语收藏、错题记录和游戏记录。这些数据用于展示个人中心、恢复游戏进度和实现成就奖励。',
      '用户可以通过「我的 → 游戏设置 → 清空本地数据」删除上述信息。卸载小程序或清除微信数据也可能导致本地记录丢失。',
      '激励视频广告由微信平台提供。广告的加载、展示和观看结果由微信广告 API 处理。本小程序只在用户完整观看广告后发放金币，不获取用户的广告浏览偏好。',
      '本小程序不申请相册、摄像头、麦克风、位置等系统权限，不收集未成年人个人信息用于商业用途。',
      '如对我们的隐私政策有疑问，可通过小程序反馈入口联系我们。'
    ]
  }
};

Page({
  data: {
    shareTitle: '中华文字大闯关｜用户协议与隐私政策',
    shareQuery: 'from=info',
    title: '用户协议',
    paragraphs: []
  },

  onLoad(options) {
    share.enableShare();
    const type = (options && options.type) === 'privacy' ? 'privacy' : 'agreement';
    const content = CONTENT[type];
    this.setData({
      title: content.title,
      paragraphs: content.paragraphs,
      shareTitle: '中华文字大闯关｜' + content.title,
      shareQuery: 'from=info&type=' + type
    });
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

const share = require('../../utils/share.js');

Page({
  data: {
    shareTitle: '中华文字大闯关｜五种玩法 + 3万条成语词典',
    shareQuery: 'from=game',
    games: [
      {
        id: 'learning',
        title: '成语学习',
        desc: '每日精讲 + 卡片翻看，30895 条成语拼音注释全都有。',
        icon: '学',
        tag: '推荐',
        path: '/pages/learning/learning'
      },
      {
        id: 'dictionary',
        title: '全量成语词典',
        desc: '成语、拼音、释义都能搜，看到注释还能收藏。',
        icon: '词',
        tag: '推荐',
        path: '/pages/dictionary/dictionary'
      },
      {
        id: 'fill',
        title: '成语填字',
        desc: '点选汉字补全成语，最适合小朋友，不用打字。',
        icon: '填',
        tag: '点选玩法',
        path: '/pages/fill-blank/fill-blank'
      },
      {
        id: 'picture',
        title: '看图猜成语',
        desc: '看表情图片猜成语，四选一点一下就行。',
        icon: '图',
        tag: '点选玩法',
        path: '/pages/picture-quiz/picture-quiz'
      },
      {
        id: 'match',
        title: '成语消消乐',
        desc: '按顺序点字块消除成语，消完通关超解压。',
        icon: '消',
        tag: '点选玩法',
        path: '/pages/match-game/match-game'
      },
      {
        id: 'chain',
        title: '成语接龙',
        desc: '点选以尾字开头的成语，与电脑比拼积累。',
        icon: '成',
        tag: '点选玩法',
        path: '/pages/idiom-chain/idiom-chain'
      },
      {
        id: 'xhy',
        title: '歇后语猜答案',
        desc: '看前半句，猜后半句，四选一趣味答题。',
        icon: '歇',
        tag: '点选玩法',
        path: '/pages/xiehouyu/xiehouyu'
      }
    ],
    comingSoon: ['古诗词挑战']
  },

  onLoad() {
    share.enableShare();
  },

  goGame(event) {
    const path = event.currentTarget.dataset.path;
    if (!path) return;
    wx.navigateTo({ url: path });
  },

  goDaily() {
    wx.navigateTo({ url: '/pages/daily/daily' });
  },

  onShareAppMessage() {
    return share.appMessage(this);
  },

  onShareTimeline() {
    return share.timeline(this);
  }
});

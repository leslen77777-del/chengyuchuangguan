const storage = require('../utils/storage.js');
const dateUtils = require('../utils/date-utils.js');
const randomUtils = require('../utils/random-utils.js');
const idiomEngine = require('../utils/idiom-engine.js');
const xiehouyuQuestions = require('../data/xiehouyu.js');
const rewardService = require('./reward-service.js');

function buildQuestions(rng) {
  const idiomPool = idiomEngine.getAll().filter(function (item) {
    return item && item.word && item.explanation;
  });
  const pickedIdioms = randomUtils.pickMany(idiomPool, 5, rng);
  const questionPool = xiehouyuQuestions.filter(function (item) {
    return item && item.front && item.answer && item.options && item.options.length >= 4;
  });
  const pickedXiehouyu = randomUtils.pickMany(questionPool, 5, rng);
  const list = [];

  pickedIdioms.forEach(function (item) {
    const distractors = randomUtils
      .shuffle(idiomPool.filter(function (other) {
        return other.word !== item.word;
      }), rng)
      .slice(0, 3)
      .map(function (other) {
        return other.word;
      });
    list.push({
      id: 'daily_idiom_' + item.id,
      type: 'idiom',
      prompt: '根据释义选择成语',
      front: item.explanation,
      answer: item.word,
      explanation: item.word + '（' + item.pinyin + '）：' + item.explanation,
      options: randomUtils.shuffle([item.word].concat(distractors), rng),
      answered: false,
      selected: -1,
      correct: false
    });
  });

  pickedXiehouyu.forEach(function (item) {
    list.push({
      id: 'daily_xhy_' + item.id,
      type: 'xiehouyu',
      prompt: '猜出歇后语的后半句',
      front: item.front,
      answer: item.answer,
      explanation: item.explanation,
      options: randomUtils.shuffle(item.options.slice(0, 4), rng),
      answered: false,
      selected: -1,
      correct: false
    });
  });

  return randomUtils.shuffle(list, rng);
}

function ensureToday() {
  const today = dateUtils.getToday();
  const data = storage.getUserData();
  if (
    data.daily.date === today &&
    Array.isArray(data.daily.questions) &&
    data.daily.questions.length === 10
  ) {
    return data;
  }
  const rng = dateUtils.createSeededRandom('zhonghua-word-game-' + today);
  const questions = buildQuestions(rng);
  storage.updateUserData(function (current) {
    current.daily = {
      date: today,
      questions: questions,
      completedCount: 0,
      rewardClaimed: false,
      answers: []
    };
  });
  return storage.getUserData();
}

function getProgress() {
  const data = ensureToday();
  const questions = data.daily.questions;
  const idiomTotal = questions.filter(function (q) { return q.type === 'idiom'; }).length;
  const xhyTotal = questions.filter(function (q) { return q.type === 'xiehouyu'; }).length;
  const idiomDone = questions.filter(function (q) { return q.type === 'idiom' && q.answered; }).length;
  const xhyDone = questions.filter(function (q) { return q.type === 'xiehouyu' && q.answered; }).length;
  const correct = questions.filter(function (q) { return q.answered && q.correct; }).length;
  return {
    date: data.daily.date,
    dateText: dateUtils.formatDateCN(data.daily.date),
    completedCount: data.daily.completedCount,
    total: questions.length,
    idiomDone: idiomDone,
    idiomTotal: idiomTotal,
    xhyDone: xhyDone,
    xhyTotal: xhyTotal,
    correct: correct,
    percent: questions.length ? Math.round((data.daily.completedCount / questions.length) * 100) : 0,
    rewardClaimed: data.daily.rewardClaimed
  };
}

function answer(index, selected) {
  const data = ensureToday();
  const question = data.daily.questions[index];
  if (!question || question.answered) return { ok: false, reason: '本题已经作答。' };
  const correct = selected === question.answer;
  storage.updateUserData(function (current) {
    const item = current.daily.questions[index];
    if (!item || item.answered) return;
    item.answered = true;
    item.selected = selected;
    item.correct = correct;
    current.daily.answers[index] = { selected: selected, correct: correct, time: Date.now() };
    current.daily.completedCount = current.daily.questions.filter(function (q) {
      return q.answered;
    }).length;
    if (current.daily.completedCount === current.daily.questions.length) {
      const key = 'daily-finish:' + current.daily.date;
      if (current.claimedRewards.indexOf(key) < 0) {
        current.claimedRewards.push(key);
        current.statistics.dailyCompleted += 1;
      }
    }
  });
  return {
    ok: true,
    correct: correct,
    answer: question.answer,
    explanation: question.explanation
  };
}

function claimRewards() {
  const data = ensureToday();
  const questions = data.daily.questions;
  const date = data.daily.date;
  const idiomDone = questions.filter(function (q) { return q.type === 'idiom' && q.answered; }).length;
  const xhyDone = questions.filter(function (q) { return q.type === 'xiehouyu' && q.answered; }).length;
  const allDone = data.daily.completedCount >= questions.length;
  const allCorrect = allDone && questions.every(function (q) { return q.correct; });

  const tasks = [
    { key: 'idioms', name: '完成 5 道成语题', coins: 10, ready: idiomDone >= 5 },
    { key: 'xhy', name: '完成 5 道歇后语题', coins: 10, ready: xhyDone >= 5 },
    { key: 'all', name: '完成全部 10 道题', coins: 30, ready: allDone },
    { key: 'perfect', name: '10 题全部答对', coins: 20, ready: allCorrect }
  ];

  const result = tasks.map(function (task) {
    let claimed = false;
    if (task.ready) {
      claimed = rewardService.claimOnce('daily:' + date + ':' + task.key, { coins: task.coins }).claimed;
    }
    return {
      key: task.key,
      name: task.name,
      coins: task.coins,
      ready: task.ready,
      claimed: claimed
    };
  });

  if (allDone) {
    storage.updateUserData(function (current) {
      current.daily.rewardClaimed = true;
    });
  }
  const totalCoins = result.reduce(function (sum, item) {
    return sum + (item.claimed ? item.coins : 0);
  }, 0);
  return { tasks: result, totalCoins: totalCoins };
}

function getQuestionViews() {
  const data = ensureToday();
  return data.daily.questions.map(function (q, index) {
    const optionViews = q.options.map(function (text, i) {
      let state = 'normal';
      if (q.answered) {
        if (text === q.answer) state = 'correct';
        else if (i === q.selected) state = 'wrong';
        else state = 'muted';
      }
      return { text: text, index: i, state: state };
    });
    return {
      index: index,
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      front: q.front,
      answer: q.answer,
      explanation: q.explanation,
      answered: q.answered,
      correct: q.correct,
      optionViews: optionViews
    };
  });
}

module.exports = {
  ensureToday: ensureToday,
  getProgress: getProgress,
  getQuestionViews: getQuestionViews,
  answer: answer,
  claimRewards: claimRewards
};

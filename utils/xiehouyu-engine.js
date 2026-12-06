const questions = require('../data/xiehouyu.js');
const scoreEngine = require('./score-engine.js');
const randomUtils = require('./random-utils.js');

const DIFFICULTY_TEXT = { 1: '简单', 2: '普通', 3: '困难' };

function createSession(difficulty, count, rng) {
  const level = Number(difficulty) === 3 ? 3 : Number(difficulty) === 2 ? 2 : 1;
  const total = Number(count) === 5 ? 5 : Number(count) === 20 ? 20 : 10;
  let pool = questions.filter(function (item) {
    return item && item.difficulty <= level;
  });
  if (pool.length < total) pool = questions.slice();

  const picked = randomUtils.shuffle(pool, rng).slice(0, total);
  const list = picked.map(function (item) {
    return {
      id: item.id,
      type: 'xiehouyu',
      front: item.front,
      answer: item.answer,
      aliases: item.aliases || [],
      explanation: item.explanation,
      origin: item.origin,
      category: item.category,
      options: randomUtils.shuffle(item.options || [], rng),
      answered: false,
      selected: -1,
      correct: false,
      hintUsed: false,
      eliminated: []
    };
  });

  return {
    sessionId: 'xhy_' + Date.now() + '_' + Math.floor(Math.random() * 100000),
    mode: 'xiehouyu',
    status: 'playing',
    difficulty: level,
    difficultyText: DIFFICULTY_TEXT[level],
    questions: list,
    currentIndex: 0,
    correctCount: 0,
    wrongCount: 0,
    streak: 0,
    maxStreak: 0,
    score: 0,
    rewardCoins: 0,
    startTime: Date.now(),
    endTime: 0,
    wrongList: []
  };
}

function getCurrent(session) {
  if (!session || session.currentIndex >= session.questions.length) return null;
  return session.questions[session.currentIndex];
}

function buildOptionViews(question) {
  if (!question) return [];
  return question.options.map(function (text, index) {
    let state = 'normal';
    if (question.answered) {
      if (text === question.answer || question.aliases.indexOf(text) >= 0) {
        state = 'correct';
      } else if (index === question.selected) {
        state = 'wrong';
      } else {
        state = 'muted';
      }
    } else if (question.eliminated.indexOf(index) >= 0) {
      state = 'eliminated';
    }
    return { text: text, index: index, state: state };
  });
}

function answer(session, index, selected) {
  const question = session.questions[index];
  if (!question || question.answered) return { ok: false, reason: '本题已经作答。' };
  if (question.eliminated.indexOf(selected) >= 0) return { ok: false, reason: '该选项已被排除。' };

  const chosen = question.options[selected];
  const correct = chosen === question.answer || question.aliases.indexOf(chosen) >= 0;
  question.answered = true;
  question.selected = selected;
  question.correct = correct;
  session.streak = correct ? session.streak + 1 : 0;
  session.maxStreak = Math.max(session.maxStreak, session.streak);

  if (correct) {
    session.correctCount += 1;
  } else {
    session.wrongCount += 1;
    session.wrongList.push({
      front: question.front,
      answer: question.answer,
      explanation: question.explanation,
      selected: chosen
    });
  }
  return {
    ok: true,
    correct: correct,
    answer: question.answer,
    explanation: question.explanation,
    optionViews: buildOptionViews(question)
  };
}

function useHint(session, index) {
  const question = session.questions[index];
  if (!question || question.answered) return { ok: false, reason: '本题无法使用提示。' };
  if (question.hintUsed) return { ok: false, reason: '本题提示已使用。' };
  const candidates = [];
  question.options.forEach(function (text, i) {
    const isAnswer = text === question.answer || question.aliases.indexOf(text) >= 0;
    if (!isAnswer && question.eliminated.indexOf(i) < 0) candidates.push(i);
  });
  if (!candidates.length) return { ok: false, reason: '没有可排除的选项。' };
  const eliminated = randomUtils.pick(candidates);
  question.eliminated.push(eliminated);
  question.hintUsed = true;
  return { ok: true, eliminated: eliminated, optionViews: buildOptionViews(question) };
}

function finish(session) {
  if (session.status !== 'playing') {
    return { score: session.score, coins: session.rewardCoins };
  }
  session.status = 'ended';
  session.endTime = Date.now();
  const summary = scoreEngine.xiehouyuSummary(session);
  session.score = summary.score;
  session.rewardCoins = summary.coins;
  return summary;
}

module.exports = {
  DIFFICULTY_TEXT: DIFFICULTY_TEXT,
  createSession: createSession,
  getCurrent: getCurrent,
  buildOptionViews: buildOptionViews,
  answer: answer,
  useHint: useHint,
  finish: finish
};

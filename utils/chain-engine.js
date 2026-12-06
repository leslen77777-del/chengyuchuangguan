const idiomEngine = require('./idiom-engine.js');
const scoreEngine = require('./score-engine.js');
const randomUtils = require('./random-utils.js');

const TIME_LIMIT = { 1: 45, 2: 30, 3: 20 };
const MAX_ROUNDS = 30;
const DIFFICULTY_TEXT = { 1: '简单', 2: '普通', 3: '困难' };

function createSession(difficulty, rng) {
  const level = Number(difficulty) === 3 ? 3 : Number(difficulty) === 2 ? 2 : 1;
  const limit = TIME_LIMIT[level];
  const now = Date.now();
  const session = {
    sessionId: 'chain_' + now + '_' + Math.floor(Math.random() * 100000),
    mode: 'idiom-chain',
    status: 'playing',
    difficulty: level,
    difficultyText: DIFFICULTY_TEXT[level],
    timeLimit: limit,
    remaining: limit,
    score: 0,
    round: 0,
    currentChar: '',
    usedIdioms: [],
    history: [],
    startTime: now,
    endTime: 0,
    correctCount: 0,
    wrongCount: 0,
    computerCount: 0,
    streak: 0,
    maxStreak: 0,
    rewardCoins: 0,
    win: false,
    endReason: ''
  };
  const start = idiomEngine.randomStart(rng);
  if (start) {
    session.currentChar = start.lastChar;
    session.usedIdioms.push(start.word);
    session.history.push({
      type: 'system',
      word: start.word,
      pinyin: start.pinyin,
      explanation: start.explanation
    });
  }
  return session;
}

function validatePlayerWord(session, input) {
  const word = String(input || '').replace(/\s+/g, '');
  if (!idiomEngine.isValidLength(word)) {
    return { ok: false, reason: '请输入四字成语。' };
  }
  const idiom = idiomEngine.getByWord(word);
  if (!idiom) {
    return { ok: false, reason: '该成语不在词库中。' };
  }
  if (idiom.firstChar !== session.currentChar) {
    return { ok: false, reason: '首字不符合接龙规则，应以「' + session.currentChar + '」开头。' };
  }
  if (session.usedIdioms.indexOf(word) >= 0) {
    return { ok: false, reason: '这个成语已经使用过了。' };
  }
  return { ok: true, idiom: idiom };
}

function playWord(session, idiom) {
  session.usedIdioms.push(idiom.word);
  session.history.push({
    type: 'player',
    word: idiom.word,
    pinyin: idiom.pinyin,
    explanation: idiom.explanation
  });
  session.correctCount += 1;
  session.round += 1;
  session.streak += 1;
  session.maxStreak = Math.max(session.maxStreak, session.streak);
  session.score += 10;
  session.currentChar = idiom.lastChar;
  return session;
}

function computerPlay(session, rng) {
  const candidates = idiomEngine.getByFirst(session.currentChar).filter(function (item) {
    return session.usedIdioms.indexOf(item.word) < 0;
  });
  if (!candidates.length) return { ok: false, reason: '电脑无可用成语，玩家获胜。' };

  const scored = candidates.map(function (item) {
    return {
      idiom: item,
      followers: idiomEngine.getByFirst(item.lastChar).filter(function (next) {
        return session.usedIdioms.indexOf(next.word) < 0;
      }).length
    };
  });

  let pool = scored;
  if (session.difficulty === 1) {
    const easy = scored.filter(function (entry) {
      return entry.idiom.difficulty === 1 && entry.followers > 0;
    });
    pool = easy.length ? easy : scored.filter(function (entry) { return entry.followers > 0; });
  } else if (session.difficulty === 2) {
    const medium = scored.filter(function (entry) { return entry.followers > 0; });
    pool = medium.length ? medium : scored;
  } else {
    const hard = scored.filter(function (entry) { return entry.followers <= 2; });
    pool = hard.length ? hard : scored;
  }
  if (!pool.length) pool = scored;

  const chosen = randomUtils.pick(pool, rng).idiom;
  session.usedIdioms.push(chosen.word);
  session.history.push({
    type: 'computer',
    word: chosen.word,
    pinyin: chosen.pinyin,
    explanation: chosen.explanation
  });
  session.computerCount += 1;
  session.currentChar = chosen.lastChar;
  return { ok: true, idiom: chosen };
}

/**
 * 生成点选接龙选项：1 个可接成语 + 3 个干扰成语。
 * 儿童无需打字，直接点选即可完成接龙。
 */
function getChoiceOptions(session, rng) {
  if (!session) return { ok: false, options: [] };
  let valid = idiomEngine.getByFirst(session.currentChar).filter(function (item) {
    return session.usedIdioms.indexOf(item.word) < 0 && item.difficulty <= session.difficulty;
  });
  if (!valid.length) {
    valid = idiomEngine.getByFirst(session.currentChar).filter(function (item) {
      return session.usedIdioms.indexOf(item.word) < 0;
    });
  }
  if (!valid.length) return { ok: false, options: [], reason: '当前没有可接的成语。' };

  const answer = randomUtils.pick(valid, rng);
  const distractors = randomUtils.pickMany(idiomEngine.getAll().filter(function (item) {
    return item.firstChar !== session.currentChar
      && session.usedIdioms.indexOf(item.word) < 0
      && item.word !== answer.word;
  }), 3, rng).map(function (item) { return item.word; });

  return {
    ok: true,
    answer: answer.word,
    options: randomUtils.shuffle([answer.word].concat(distractors), rng)
  };
}

function getHint(session, rng) {
  const candidates = idiomEngine.getByFirst(session.currentChar).filter(function (item) {
    return session.usedIdioms.indexOf(item.word) < 0;
  });
  if (!candidates.length) return { ok: false, reason: '当前没有可用的接龙成语。', count: 0 };
  const chosen = randomUtils.pick(candidates, rng);
  return {
    ok: true,
    count: candidates.length,
    word: chosen.word,
    pinyin: chosen.pinyin,
    explanation: chosen.explanation
  };
}

function finish(session, outcome) {
  if (session.status !== 'playing') {
    return { score: session.score, coins: session.rewardCoins };
  }
  const info = outcome || {};
  session.status = 'ended';
  session.endTime = Date.now();
  session.win = !!info.win;
  session.endReason = info.reason || '游戏结束';
  const summary = scoreEngine.chainSummary(session, session.win);
  session.score = summary.score;
  session.rewardCoins = summary.coins;
  return summary;
}

module.exports = {
  TIME_LIMIT: TIME_LIMIT,
  MAX_ROUNDS: MAX_ROUNDS,
  DIFFICULTY_TEXT: DIFFICULTY_TEXT,
  createSession: createSession,
  validatePlayerWord: validatePlayerWord,
  playWord: playWord,
  computerPlay: computerPlay,
  getChoiceOptions: getChoiceOptions,
  getHint: getHint,
  finish: finish
};

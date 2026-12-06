/**
 * 儿童向玩法引擎：成语填字、看图猜成语、成语消消乐。
 * 全部为点选操作，不需要打字。纯逻辑，不依赖 wx API，便于 Node 测试。
 */
const idioms = require('../data/idioms.js');
const pictureQuestions = require('../data/picture-quiz.js');
const randomUtils = require('./random-utils.js');

const DIFFICULTY_TEXT = { 1: '简单', 2: '普通', 3: '困难' };
const CHOICE_COUNT = { 1: 8, 2: 10, 3: 12 };
const FILL_OPTION_COUNT = { 1: 4, 2: 6, 3: 8 };
const MATCH_LEVELS = { 1: 2, 2: 3, 3: 4 };
const MATCH_WORDS_PER_LEVEL = 3;
const FALLBACK_CHARS = '天地人心山水风云日月大小前后高低明暗'.split('');

function normalizeDifficulty(value) {
  const level = Number(value);
  return level === 3 ? 3 : level === 2 ? 2 : 1;
}

function sessionId(prefix) {
  return prefix + '_' + Date.now() + '_' + Math.floor(Math.random() * 100000);
}

/* ---------------- 选择题型：成语填字 / 看图猜成语 ---------------- */

function createChoiceSession(mode, difficulty, rng) {
  const level = normalizeDifficulty(difficulty);
  const total = CHOICE_COUNT[level];
  const questions = [];

  if (mode === 'fill-blank') {
    const pool = idioms.filter(function (item) {
      return item && /^[\u4e00-\u9fa5]{4}$/.test(item.word) && item.difficulty <= level;
    });
    const picked = randomUtils.pickMany(pool, total, rng);
    picked.forEach(function (item, index) {
      // 只挖一个字，且固定在中间两字之一，降低儿童理解难度
      const offset = rng ? rng() : Math.random();
      const blankIndex = offset < 0.5 ? 1 : 2;
      const answer = item.word.charAt(blankIndex);
      const ownChars = item.word.split('');
      const candidates = [];
      const others = randomUtils.shuffle(pool, rng);
      for (let i = 0; i < others.length && candidates.length < 40; i += 1) {
        if (others[i].word === item.word) continue;
        const chars = others[i].word.split('');
        for (let j = 0; j < chars.length; j += 1) {
          const ch = chars[j];
          if (ch !== answer && ownChars.indexOf(ch) < 0) candidates.push(ch);
          if (candidates.length >= 40) break;
        }
      }
      const distractors = randomUtils.unique(candidates).slice(0, FILL_OPTION_COUNT[level] - 1);
      for (let i = 0; i < FALLBACK_CHARS.length && distractors.length < FILL_OPTION_COUNT[level] - 1; i += 1) {
        const ch = FALLBACK_CHARS[i];
        if (ch !== answer && ownChars.indexOf(ch) < 0 && distractors.indexOf(ch) < 0) distractors.push(ch);
      }
      questions.push({
        id: 'fb_' + index,
        type: 'fill-blank',
        word: item.word,
        pinyin: item.pinyin,
        masked: item.word.slice(0, blankIndex) + '□' + item.word.slice(blankIndex + 1),
        blankIndex: blankIndex,
        answer: answer,
        options: randomUtils.shuffle([answer].concat(distractors), rng),
        explanation: item.explanation,
        category: item.category,
        answered: false,
        selected: -1,
        correct: false,
        eliminated: []
      });
    });
  } else {
    const pool = pictureQuestions.filter(function (item) { return item.difficulty <= level; });
    const source = pool.length >= total ? pool : pictureQuestions;
    randomUtils.pickMany(source, total, rng).forEach(function (item) {
      questions.push({
        id: item.id,
        type: 'picture-quiz',
        word: item.word,
        pinyin: item.pinyin,
        emoji: item.emoji,
        hint: item.hint,
        answer: item.word,
        options: randomUtils.shuffle(item.options, rng),
        explanation: item.explanation,
        category: item.category,
        answered: false,
        selected: -1,
        correct: false,
        eliminated: []
      });
    });
  }

  return {
    sessionId: sessionId(mode),
    mode: mode,
    status: 'playing',
    difficulty: level,
    difficultyText: DIFFICULTY_TEXT[level],
    questions: questions,
    currentIndex: 0,
    correctCount: 0,
    wrongCount: 0,
    streak: 0,
    maxStreak: 0,
    score: 0,
    rewardCoins: 0,
    wrongList: [],
    startTime: Date.now(),
    endTime: 0
  };
}

function getCurrentChoice(session) {
  if (!session || session.currentIndex >= session.questions.length) return null;
  return session.questions[session.currentIndex];
}

function buildOptionViews(question) {
  if (!question) return [];
  return question.options.map(function (text, index) {
    let state = 'normal';
    if (question.answered) {
      if (text === question.answer) state = 'correct';
      else if (index === question.selected) state = 'wrong';
      else state = 'muted';
    } else if (question.eliminated.indexOf(index) >= 0) {
      state = 'eliminated';
    }
    return { text: text, index: index, state: state };
  });
}

function answerChoice(session, index, selected) {
  const question = session.questions[index];
  if (!question || question.answered) return { ok: false, reason: '本题已经作答。' };
  if (question.eliminated.indexOf(selected) >= 0) return { ok: false, reason: '这个选项已被排除。' };
  const chosen = question.options[selected];
  if (chosen === undefined) return { ok: false, reason: '请选择答案。' };

  const correct = chosen === question.answer;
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
      word: question.word,
      answer: question.answer,
      selected: chosen,
      explanation: question.explanation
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

function useChoiceHint(session, index, rng) {
  const question = session.questions[index];
  if (!question || question.answered) return { ok: false, reason: '本题无法使用提示。' };
  const candidates = [];
  question.options.forEach(function (text, i) {
    if (text !== question.answer && question.eliminated.indexOf(i) < 0) candidates.push(i);
  });
  if (!candidates.length) return { ok: false, reason: '没有可排除的选项了。' };
  const count = session.difficulty === 1 ? 1 : 2;
  const removed = randomUtils.pickMany(candidates, Math.min(count, candidates.length), rng);
  removed.forEach(function (i) { question.eliminated.push(i); });
  return { ok: true, eliminated: removed, optionViews: buildOptionViews(question) };
}

function finishChoice(session) {
  if (session.status !== 'playing') {
    return { score: session.score, coins: session.rewardCoins };
  }
  session.status = 'ended';
  session.endTime = Date.now();
  const total = session.questions.length;
  const allCorrect = session.correctCount === total;
  const accuracy = total ? Math.round((session.correctCount / total) * 100) : 0;
  const score = session.correctCount * 10 + session.maxStreak * 3 + (allCorrect ? 30 : 0);
  const coins = Math.max(5, Math.round(score / 4));
  session.score = score;
  session.rewardCoins = coins;
  return {
    score: score,
    coins: coins,
    total: total,
    correct: session.correctCount,
    wrong: session.wrongCount,
    accuracy: accuracy,
    allCorrect: allCorrect,
    maxStreak: session.maxStreak
  };
}

/* ---------------- 成语消消乐：字阵按顺序消除 ---------------- */

function createMatchSession(difficulty, rng) {
  const level = normalizeDifficulty(difficulty);
  const levelCount = MATCH_LEVELS[level];
  const levels = [];
  const pool = idioms.filter(function (item) {
    return item && /^[\u4e00-\u9fa5]{4}$/.test(item.word) && item.difficulty <= level;
  });

  for (let l = 0; l < levelCount; l += 1) {
    const picked = randomUtils.pickMany(pool, MATCH_WORDS_PER_LEVEL, rng);
    const tiles = [];
    picked.forEach(function (item, wordIndex) {
      item.word.split('').forEach(function (char, charIndex) {
        tiles.push({
          id: 'L' + l + '_' + wordIndex + '_' + charIndex,
          char: char,
          removed: false
        });
      });
    });
    if (tiles.length < MATCH_WORDS_PER_LEVEL * 4) return null;
    levels.push({
      idioms: picked.map(function (item) {
        return { word: item.word, pinyin: item.pinyin, explanation: item.explanation };
      }),
      tiles: randomUtils.shuffle(tiles, rng),
      targetIndex: 0,
      cleared: []
    });
  }

  return {
    sessionId: sessionId('match'),
    mode: 'match-game',
    status: 'playing',
    difficulty: level,
    difficultyText: DIFFICULTY_TEXT[level],
    levels: levels,
    currentLevel: 0,
    picked: [],
    correctCount: 0,
    wrongCount: 0,
    combo: 0,
    maxCombo: 0,
    score: 0,
    rewardCoins: 0,
    startTime: Date.now(),
    endTime: 0
  };
}

function getMatchView(session) {
  if (!session || session.currentLevel >= session.levels.length) return null;
  const level = session.levels[session.currentLevel];
  return {
    level: session.currentLevel + 1,
    totalLevels: session.levels.length,
    target: level.idioms[level.targetIndex] || null,
    targetIndex: level.targetIndex,
    totalWords: level.idioms.length,
    tiles: level.tiles.map(function (tile) {
      return {
        id: tile.id,
        char: tile.char,
        removed: tile.removed,
        picked: session.picked.indexOf(tile.id) >= 0
      };
    }),
    cleared: level.cleared.slice(),
    picked: session.picked.slice()
  };
}

function finishMatch(session) {
  if (session.status !== 'playing') {
    return { score: session.score, coins: session.rewardCoins };
  }
  session.status = 'ended';
  session.endTime = Date.now();
  const totalWords = session.levels.reduce(function (sum, level) {
    return sum + level.idioms.length;
  }, 0);
  const allCleared = session.correctCount === totalWords;
  const score = session.score + (allCleared ? 100 : 0) + session.maxCombo * 5;
  const coins = Math.max(10, Math.round(score / 5));
  session.score = score;
  session.rewardCoins = coins;
  return {
    score: score,
    coins: coins,
    total: totalWords,
    correct: session.correctCount,
    wrong: session.wrongCount,
    accuracy: totalWords ? Math.round((session.correctCount / totalWords) * 100) : 0,
    allCorrect: allCleared,
    maxStreak: session.maxCombo,
    levels: session.currentLevel
  };
}

function tapTile(session, tileId) {
  if (!session || session.status !== 'playing') return { ok: false, reason: '游戏已结束。' };
  const level = session.levels[session.currentLevel];
  if (!level) return { ok: false, reason: '关卡已完成。' };
  const tile = level.tiles.find(function (item) { return item.id === tileId; });
  if (!tile || tile.removed) return { ok: false, reason: '这个字已经消除啦。' };

  const target = level.idioms[level.targetIndex];
  if (!target) return { ok: false, reason: '本关已完成。' };
  const expected = target.word.charAt(session.picked.length);
  if (tile.char !== expected) {
    session.wrongCount += 1;
    session.combo = 0;
    return { ok: false, reason: '不对哦，要找「' + expected + '」' };
  }

  tile.removed = true;
  session.picked.push(tile.id);
  if (session.picked.length < 4) {
    return {
      ok: true,
      complete: false,
      expected: target.word.charAt(session.picked.length),
      view: getMatchView(session)
    };
  }

  session.correctCount += 1;
  session.combo += 1;
  session.maxCombo = Math.max(session.maxCombo, session.combo);
  session.score += 20 + session.combo * 5;
  level.cleared.push(target.word);
  level.targetIndex += 1;
  session.picked = [];

  if (level.targetIndex >= level.idioms.length) {
    session.score += 50;
    session.currentLevel += 1;
    if (session.currentLevel >= session.levels.length) {
      return {
        ok: true,
        complete: true,
        levelComplete: true,
        gameComplete: true,
        word: target.word,
        summary: finishMatch(session),
        view: null
      };
    }
    return { ok: true, complete: true, levelComplete: true, word: target.word, view: getMatchView(session) };
  }
  return { ok: true, complete: true, levelComplete: false, word: target.word, view: getMatchView(session) };
}

function useMatchHint(session) {
  if (!session || session.status !== 'playing') return { ok: false, reason: '游戏已结束。' };
  const level = session.levels[session.currentLevel];
  if (!level) return { ok: false, reason: '关卡已完成。' };
  const target = level.idioms[level.targetIndex];
  if (!target) return { ok: false, reason: '本关已完成。' };
  const expected = target.word.charAt(session.picked.length);
  const tile = level.tiles.find(function (item) {
    return !item.removed && item.char === expected;
  });
  if (!tile) return { ok: false, reason: '没有可提示的字了。' };
  return { ok: true, tileId: tile.id, char: expected };
}

module.exports = {
  DIFFICULTY_TEXT: DIFFICULTY_TEXT,
  createChoiceSession: createChoiceSession,
  getCurrentChoice: getCurrentChoice,
  buildOptionViews: buildOptionViews,
  answerChoice: answerChoice,
  useChoiceHint: useChoiceHint,
  finishChoice: finishChoice,
  createMatchSession: createMatchSession,
  getMatchView: getMatchView,
  tapTile: tapTile,
  useMatchHint: useMatchHint,
  finishMatch: finishMatch
};

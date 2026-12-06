/* 核心规则测试：node tools/test-engines.js */
const assert = require('assert');
const idiomEngine = require('../utils/idiom-engine.js');
const chainEngine = require('../utils/chain-engine.js');
const xhEngine = require('../utils/xiehouyu-engine.js');
const dateUtils = require('../utils/date-utils.js');
const levelEngine = require('../utils/level-engine.js');
const kidEngine = require('../utils/kid-games-engine.js');

function seeded(seed) {
  return dateUtils.createSeededRandom(seed);
}

function testIdioms() {
  const all = idiomEngine.getAll();
  assert(all.length > 0, '成语库不能为空');
  const words = all.map(function (item) { return item.word; });
  assert.strictEqual(new Set(words).size, words.length, '成语不能重复');
  all.forEach(function (item) {
    assert(/^[\u4e00-\u9fa5]{4}$/.test(item.word), '成语必须为四字: ' + item.word);
    assert.strictEqual(item.firstChar, item.word.charAt(0));
    assert.strictEqual(item.lastChar, item.word.charAt(3));
  });
  console.log('✓ 成语库结构', all.length, '条');
}

function testChain() {
  const session = chainEngine.createSession(1, seeded('chain-test'));
  assert(session.history.length > 0, '起始成语不能为空');
  assert.strictEqual(session.currentChar, session.history[0].word.charAt(3));

  const invalidLength = chainEngine.validatePlayerWord(session, '一心');
  assert.strictEqual(invalidLength.ok, false);
  const unknown = chainEngine.validatePlayerWord(session, 'abcd');
  assert.strictEqual(unknown.ok, false);
  const wrongFirst = chainEngine.validatePlayerWord(session, '一心一意');
  if (session.currentChar !== '意') assert.strictEqual(wrongFirst.ok, false);

  const candidates = idiomEngine.getByFirst(session.currentChar).filter(function (item) {
    return session.usedIdioms.indexOf(item.word) < 0;
  });
  assert(candidates.length > 0, '起始成语应可接龙');
  const play = chainEngine.validatePlayerWord(session, candidates[0].word);
  assert.strictEqual(play.ok, true, play.reason);
  chainEngine.playWord(session, play.idiom);
  assert.strictEqual(session.correctCount, 1);
  const repeat = chainEngine.validatePlayerWord({ currentChar: candidates[0].word.charAt(3), usedIdioms: session.usedIdioms }, candidates[0].word);
  assert.strictEqual(repeat.ok, false, '重复成语必须被拦截');

  const computer = chainEngine.computerPlay(session, seeded('computer-test'));
  // 电脑无解时玩家获胜，是接龙规则的合法分支，不算失败。
  assert.strictEqual(typeof computer.ok, 'boolean');
  const summary = chainEngine.finish(session, { win: true, reason: '测试' });
  assert(summary.score > 0 && summary.coins > 0);
  console.log('✓ 成语接龙规则');
}

function testXiehouyu() {
  const session = xhEngine.createSession(1, 10, seeded('xhy-test'));
  assert.strictEqual(session.questions.length, 10);
  session.questions.forEach(function (q) {
    assert.strictEqual(q.options.length, 4);
    assert.strictEqual(new Set(q.options).size, 4);
    assert(q.options.indexOf(q.answer) >= 0);
  });
  const first = session.questions[0];
  const result = xhEngine.answer(session, 0, first.options.indexOf(first.answer));
  assert.strictEqual(result.correct, true);
  assert.strictEqual(session.correctCount, 1);
  const repeat = xhEngine.answer(session, 0, 0);
  assert.strictEqual(repeat.ok, false);
  const hint = xhEngine.useHint(session, 1);
  assert.strictEqual(hint.ok, true);
  const summary = xhEngine.finish(session);
  assert(summary.score > 0 && summary.coins > 0);
  console.log('✓ 歇后语答题规则');
}

function testLevels() {
  assert.strictEqual(levelEngine.getLevel(0).name, '初出茅庐');
  assert.strictEqual(levelEngine.getLevel(100).name, '文字新秀');
  assert.strictEqual(levelEngine.getLevel(8000).name, '国学宗师');
  console.log('✓ 等级计算');
}

function testKidChoice(mode, total, label) {
  const session = kidEngine.createChoiceSession(mode, 2, seeded(mode));
  assert.strictEqual(session.questions.length, total);
  session.questions.forEach(function (q) {
    assert(q.options.length >= 4, '选项数量不足');
    assert(q.options.indexOf(q.answer) >= 0, '选项缺少正确答案');
    assert(q.explanation, '缺少释义');
    if (mode === 'fill-blank') {
      assert.strictEqual(q.masked.split('□').length - 1, 1, '填字题应只挖一个空');
    } else {
      assert(q.emoji && q.hint, '看图题缺少图片或提示');
    }
  });
  const first = session.questions[0];
  const answerResult = kidEngine.answerChoice(session, 0, first.options.indexOf(first.answer));
  assert.strictEqual(answerResult.ok, true);
  assert.strictEqual(answerResult.correct, true);
  const summary = kidEngine.finishChoice(session);
  assert(summary.score > 0 && summary.coins > 0, '结算奖励异常');
  console.log('✓ ' + label + '规则');
}

function testMatch() {
  const session = kidEngine.createMatchSession(1, seeded('match'));
  assert.strictEqual(session.levels.length, 2);
  let guard = 0;
  while (session.status === 'playing' && guard++ < 100) {
    const view = kidEngine.getMatchView(session);
    if (!view) break;
    const expected = view.target.word.charAt(session.picked.length);
    const tile = view.tiles.find(function (item) { return !item.removed && item.char === expected; });
    assert(tile, '应能找到目标字块: ' + expected);
    const result = kidEngine.tapTile(session, tile.id);
    assert.strictEqual(result.ok, true, result.reason);
  }
  assert.strictEqual(session.status, 'ended');
  assert.strictEqual(session.correctCount, 6, '应消除 6 个成语');
  assert(session.score > 0, '消消乐得分异常');
  console.log('✓ 成语消消乐规则');
}

function testChainChoices() {
  const session = chainEngine.createSession(1, seeded('chain-choice'));
  const choices = chainEngine.getChoiceOptions(session, seeded('choice'));
  assert.strictEqual(choices.ok, true);
  assert.strictEqual(choices.options.length, 4);
  assert.strictEqual(choices.options.filter(function (word) {
    return word.charAt(0) === session.currentChar;
  }).length, 1, '应只有一个可接成语');
  const played = chainEngine.validatePlayerWord(session, choices.answer);
  assert.strictEqual(played.ok, true);
  console.log('✓ 成语接龙点选规则');
}

testIdioms();
testChain();
testXiehouyu();
testLevels();
testKidChoice('fill-blank', 10, '成语填字');
testKidChoice('picture-quiz', 10, '看图猜成语');
testMatch();
testChainChoices();
console.log('全部测试通过');

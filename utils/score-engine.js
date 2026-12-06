function chainSummary(session, win) {
  const correct = session.correctCount || 0;
  const maxStreak = session.maxStreak || 0;
  let score = correct * 10;
  if (maxStreak >= 5) score += 20;
  if (maxStreak >= 10) score += 50;
  score += 10;
  if (win) score += 20;
  const coins = Math.min(30, 10 + Math.floor(correct / 3) + (win ? 10 : 0));
  return {
    score: score,
    coins: coins,
    correct: correct,
    maxStreak: maxStreak
  };
}

function xiehouyuSummary(session) {
  const total = session.questions ? session.questions.length : 0;
  const correct = session.correctCount || 0;
  const allCorrect = total > 0 && correct === total;
  let score = correct * 10;
  if ((session.maxStreak || 0) >= 5) score += 20;
  if (allCorrect) score += 50;
  score += 10;
  const coins = Math.min(30, 10 + Math.floor(correct / 5) + (allCorrect ? 20 : 0));
  return {
    score: score,
    coins: coins,
    correct: correct,
    wrong: total - correct,
    total: total,
    accuracy: total ? Math.round((correct / total) * 100) : 0,
    allCorrect: allCorrect
  };
}

module.exports = {
  chainSummary: chainSummary,
  xiehouyuSummary: xiehouyuSummary
};

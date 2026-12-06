const levels = require('../data/levels.js');

function getLevel(totalScore) {
  const score = Math.max(0, Number(totalScore) || 0);
  let current = levels[0];
  for (let i = 0; i < levels.length; i++) {
    if (score >= levels[i].minScore) current = levels[i];
  }
  const index = levels.indexOf(current);
  const next = levels[index + 1] || null;
  const span = next ? next.minScore - current.minScore : 1;
  const progress = next ? Math.min(100, Math.round(((score - current.minScore) / span) * 100)) : 100;
  return {
    level: current.level,
    name: current.name,
    minScore: current.minScore,
    nextScore: next ? next.minScore : null,
    nextName: next ? next.name : '',
    progress: progress
  };
}

module.exports = {
  levels: levels,
  getLevel: getLevel
};

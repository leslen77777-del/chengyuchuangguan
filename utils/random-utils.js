function shuffle(list, rng) {
  const random = typeof rng === 'function' ? rng : Math.random;
  const result = Array.isArray(list) ? list.slice() : [];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

function pick(list, rng) {
  if (!Array.isArray(list) || list.length === 0) return null;
  const random = typeof rng === 'function' ? rng : Math.random;
  return list[Math.floor(random() * list.length)];
}

function pickMany(list, count, rng) {
  return shuffle(list, rng).slice(0, count);
}

function unique(list) {
  const seen = {};
  const result = [];
  (list || []).forEach(function (item) {
    const key = String(item);
    if (!seen[key]) {
      seen[key] = true;
      result.push(item);
    }
  });
  return result;
}

module.exports = {
  shuffle: shuffle,
  pick: pick,
  pickMany: pickMany,
  unique: unique
};

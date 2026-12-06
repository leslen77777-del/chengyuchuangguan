function pad(value) {
  return value < 10 ? '0' + value : String(value);
}

function getToday() {
  const now = new Date();
  return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
}

function parseDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const parts = dateStr.split('-');
  if (parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function diffDays(fromDate, toDate) {
  const a = parseDate(fromDate);
  const b = parseDate(toDate);
  if (!a || !b) return 999;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function formatDateCN(dateStr) {
  const date = parseDate(dateStr);
  if (!date) return dateStr || '';
  const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return (date.getMonth() + 1) + '月' + date.getDate() + '日 · ' + weeks[date.getDay()];
}

function createSeededRandom(seed) {
  const text = String(seed || '');
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0;
  return function seededRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

module.exports = {
  pad: pad,
  getToday: getToday,
  parseDate: parseDate,
  diffDays: diffDays,
  formatDateCN: formatDateCN,
  createSeededRandom: createSeededRandom
};

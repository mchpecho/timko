// Orientation ranges by age. Milk: INSPQ (ml per 24 h). Sleep: AASM (minutes per 24 h, naps included).

const MILK = [[0, 1, 450, 800], [1, 3, 500, 900], [3, 6, 850, 1000], [6, 12, 750, 850]];
const SLEEP = [[4, 12, 720, 960], [12, 24, 660, 840]];
const MIN_MILK_DAYS = 14;

function birthDate(birth, now) {
  if (typeof birth !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birth)) return null;
  const b = new Date(`${birth}T00:00:00`);
  return Number.isNaN(b.getTime()) || b.getTime() > now ? null : b;
}

export function ageMonths(birth, now) {
  const b = birthDate(birth, now);
  if (!b) return null;
  const n = new Date(now);
  const m = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth();
  return n.getDate() < b.getDate() ? m - 1 : m;
}

export function ageDays(birth, now) {
  const b = birthDate(birth, now);
  if (!b) return null;
  const n = new Date(now);
  return Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - b) / 86400000);
}

const pick = (table, months) => {
  const row = table.find(([from, to]) => months >= from && months < to);
  return row ? { min: row[2], max: row[3] } : null;
};

export function milkRange(birth, now) {
  const days = ageDays(birth, now);
  return days === null || days < MIN_MILK_DAYS ? null : pick(MILK, ageMonths(birth, now));
}

export function sleepRange(birth, now) {
  const months = ageMonths(birth, now);
  return months === null ? null : pick(SLEEP, months);
}

export const rangeStatus = (value, range) => (value < range.min ? 'under' : value > range.max ? 'over' : 'in');

// A day still running is not "under" yet.
export const dayStatus = (value, range, running) => {
  const s = rangeStatus(value, range);
  return running && s === 'under' ? 'pending' : s;
};

export function inRangeDays(series, range) {
  const days = series.filter((s) => s.value > 0);
  return { hit: days.filter((s) => rangeStatus(s.value, range) === 'in').length, total: days.length };
}

// Card showing a day's total against the orientation range for the child's age.
import { h } from '../ui.js';
import { fmtDur, fmtNum } from '../format.js';
import { dailyTotals } from '../logic.js';
import { milkRange, sleepRange, dayStatus } from '../norms.js';

const KINDS = {
  milk: { title: 'Mlieko', range: milkRange, value: (v) => `${fmtNum(v)} ml`, span: (r) => `${r.min} – ${r.max} ml` },
  sleep: { title: 'Spánok', range: sleepRange, value: fmtDur, span: (r) => `${r.min / 60} – ${r.max / 60} h` },
};
const PILLS = { in: 'v norme', under: 'pod normou', over: 'nad normou' };

// null without a birth date, outside the covered ages or on a day with no data.
export function normCard(kind, events, birth, ts, isToday) {
  const k = KINDS[kind];
  const range = k.range(birth, ts);
  const value = dailyTotals(events, kind, 1, ts)[0].value;
  if (!range || !value) return null;
  const status = dayStatus(value, range, isToday);
  const scale = Math.max(range.max, value) * 1.1;
  const meter = h('div', { class: 'meter', 'aria-hidden': 'true' }, h('span', { class: 'meter__band' }), h('span', { class: 'meter__fill' }));
  const pct = (n) => `${(n / scale) * 100}%`;
  meter.style.setProperty('--from', pct(range.min));
  meter.style.setProperty('--to', pct(range.max));
  meter.style.setProperty('--val', pct(value));
  return h('div', { class: 'card norm' },
    h('div', { class: 'norm__head' }, h('b', {}, isToday ? `${k.title} dnes` : k.title),
      PILLS[status] ? h('span', { class: `pill pill--${status}` }, PILLS[status]) : null),
    h('strong', { class: 'norm__value' }, k.value(value)),
    meter,
    h('p', { class: 'label-muted' }, `norma ${k.span(range)}`,
      status === 'pending' ? ` · do dolnej hranice zostáva ${k.value(range.min - value)}` : ''));
}

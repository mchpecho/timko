import { h } from '../ui.js';
import { getEvents, subscribe } from '../store.js';
import { dayKey, groupByDay } from '../logic.js';
import { fmtDur } from '../format.js';
import { eventRow } from './rows.js';

const DOW = ['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'];
const ARROW = (d) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return t.content.firstChild; };

// Monday-first grid of dates for a month; null pads the leading and trailing cells.
function monthCells(year, month) {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(year, month, i + 1))];
  while (cells.length % 7) cells.push(null);
  return cells;
}

export function renderHistory(root) {
  const start = new Date();
  let year = start.getFullYear();
  let month = start.getMonth();
  let selected = dayKey(start.getTime());

  const draw = () => {
    const now = Date.now();
    const byDay = groupByDay(getEvents());
    const isCurrentMonth = year === start.getFullYear() && month === start.getMonth();
    const label = new Date(year, month, 1).toLocaleDateString('sk-SK', { month: 'long', year: 'numeric' });
    const shift = (n) => { const d = new Date(year, month + n, 1); year = d.getFullYear(); month = d.getMonth(); draw(); };

    const grid = h('div', { class: 'calendar' },
      ...DOW.map((d) => h('span', { class: 'dow' }, d)),
      ...monthCells(year, month).map((date) => {
        if (!date) return h('span');
        const key = dayKey(date.getTime());
        const n = byDay.get(key)?.length ?? 0;
        return h('button', {
          type: 'button', 'aria-pressed': String(key === selected), 'aria-current': key === dayKey(now) ? 'date' : null, disabled: date.getTime() > now && key !== dayKey(now),
          'aria-label': `${date.toLocaleDateString('sk-SK', { weekday: 'long', day: 'numeric', month: 'long' })}, ${n} záznamov`,
          onclick: () => { selected = key; draw(); },
        }, String(date.getDate()), h('span', { class: 'dots' }, ...Array.from({ length: Math.min(3, n) }, () => h('i'))));
      }));

    const events = (byDay.get(selected) ?? []).slice().sort((a, b) => b.ts - a.ts);
    const feeds = events.filter((e) => e.type === 'feed').length;
    const sleepMin = events.filter((e) => e.type === 'sleep' && e.data.end !== null).reduce((s, e) => s + (e.data.end - e.ts) / 60000, 0);
    const [y, m, d] = selected.split('-').map(Number);
    const title = new Date(y, m - 1, d).toLocaleDateString('sk-SK', { weekday: 'long', day: 'numeric', month: 'numeric' });
    const summary = [feeds && `${feeds}× krmenie`, sleepMin && `${fmtDur(sleepMin)} spánku`].filter(Boolean).join(' · ');

    root.replaceChildren(
      h('div', { class: 'card' },
        h('div', { class: 'month-bar' },
          h('button', { type: 'button', 'aria-label': 'Predchádzajúci mesiac', onclick: () => shift(-1) }, ARROW('m15 6-6 6 6 6')),
          h('span', {}, label),
          h('button', { type: 'button', 'aria-label': 'Nasledujúci mesiac', disabled: isCurrentMonth, onclick: () => shift(1) }, ARROW('m9 6 6 6-6 6'))),
        grid),
      h('div', { class: 'section-head' }, h('h2', {}, title.charAt(0).toUpperCase() + title.slice(1)), h('span', {}, summary)),
      events.length ? h('div', { class: 'list' }, ...events.map((e) => eventRow(e)))
        : h('div', { class: 'card' }, h('strong', {}, 'V tento deň nie sú záznamy')));
  };

  const unsubscribe = subscribe(draw);
  draw();
  return unsubscribe;
}

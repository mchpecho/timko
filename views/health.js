import { h, icon } from '../ui.js';
import { getEvents, subscribe } from '../store.js';
import { dayKey, teethState } from '../logic.js';
import { fmtDate, fmtNum, fmtTime, daySpan, daysLabel } from '../format.js';
import { openMed, openIllnessOrTemp, openEdit } from '../sheets.js';
import { eventRow } from './rows.js';
import { openTeeth, teethCount } from './teeth.js';

const HEALTH_TYPES = ['med', 'illness', 'temp'];
const RECORD_LIMIT = 30;

export function renderHealth(root) {
  const draw = () => {
    const now = Date.now();
    const events = getEvents();
    const active = events.filter((e) => e.type === 'illness' && e.data.end === null);
    const lastMed = events.find((e) => e.type === 'med');
    const when = (e) => (dayKey(e.ts) === dayKey(now) ? fmtTime(e.ts) : fmtDate(e.ts));

    // teeth appear once per tooth (the newest record); active illnesses have their own card
    const records = [...events.filter((e) => HEALTH_TYPES.includes(e.type) && !(e.type === 'illness' && e.data.end === null)), ...teethState(events).values()]
      .sort((a, b) => b.ts - a.ts).slice(0, RECORD_LIMIT);
    const rowFor = (e) => {
      if (e.type === 'illness') return eventRow(e, { sub: `${fmtDate(e.ts)} až ${fmtDate(e.data.end)}`, value: daysLabel(daySpan(e.ts, e.data.end)) });
      return eventRow(e, { value: when(e) });
    };

    const activeCards = active.map((e) => {
      const lastTemp = events.find((t) => t.type === 'temp' && t.ts >= e.ts);
      const parts = [`od ${fmtDate(e.ts)}`, `${daySpan(e.ts, now)}. deň`, lastTemp && `posledná teplota ${fmtNum(lastTemp.data.c)} °C`].filter(Boolean);
      return h('button', { type: 'button', class: 'card card-button', onclick: () => openEdit(e) },
        h('span', { class: 'icon-box icon-box--temp' }, icon('temp')),
        h('span', { class: 'row-body' }, h('span', { class: 'row-title' }, e.data.name), h('span', { class: 'row-sub' }, parts.join(' · '))));
    });

    const action = (name, label, small, onclick) => h('button', { type: 'button', class: 'action', onclick },
      h('span', { class: 'action-box' }, icon(name)), label, h('small', {}, small));
    const actions = h('div', { class: 'actions actions--3' },
      action('med', 'Lieky', lastMed ? `${lastMed.data.name} ${when(lastMed)}` : '', () => openMed()),
      action('temp', 'Choroba', active[0] ? `${active[0].data.name}, ${daySpan(active[0].ts, now)}. deň` : '', () => openIllnessOrTemp()),
      action('tooth', 'Zúbky', `${teethCount(events)} z 20`, () => openTeeth()));

    root.replaceChildren(
      ...(active.length ? [h('h2', { class: 'group-title' }, 'Prebieha'), ...activeCards] : []),
      actions,
      h('h2', { class: 'group-title' }, 'Záznamy'),
      records.length ? h('div', { class: 'list' }, ...records.map(rowFor)) : h('div', { class: 'card' }, h('span', { class: 'label-muted' }, 'Zatiaľ nie je zapísaný žiadny záznam.')));
  };
  const unsubscribe = subscribe(draw);
  const timer = setInterval(draw, 30000);
  draw();
  return () => { unsubscribe(); clearInterval(timer); };
}

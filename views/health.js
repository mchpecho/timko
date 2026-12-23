import { h, icon } from '../ui.js';
import { getEvents, subscribe } from '../store.js';
import { dayKey, teethState } from '../logic.js';
import { describe, ago, fmtDate, fmtNum, daySpan, daysLabel } from '../format.js';
import { openMed, openIllnessOrTemp, openEdit } from '../sheets.js';
import { eventRow } from './rows.js';
import { teethDiagram } from './teeth.js';

const rowOf = (e, sub, value) => eventRow(e, { sub, value });

export function renderHealth(root) {
  const draw = () => {
    const now = Date.now();
    const events = getEvents();
    const illnesses = events.filter((e) => e.type === 'illness');
    const active = illnesses.filter((e) => e.data.end === null);
    const ended = illnesses.filter((e) => e.data.end !== null);
    const temps = events.filter((e) => e.type === 'temp');
    const meds = events.filter((e) => e.type === 'med');
    const medsToday = meds.filter((e) => dayKey(e.ts) === dayKey(now));
    const newestOfName = new Set();
    const medRows = medsToday.map((e) => {
      const key = e.data.name.toLowerCase();
      const first = !newestOfName.has(key);
      newestOfName.add(key);
      const d = describe(e);
      return rowOf(e, first ? `${d.sub} · ${ago(e.ts, now)}` : d.sub);
    });

    const teeth = teethDiagram(events);
    const lastTeeth = [...teethState(events).values()].sort((a, b) => b.ts - a.ts).slice(0, 5);

    const activeCards = active.map((e) => {
      const lastTemp = temps.find((t) => t.ts >= e.ts);
      const parts = [`od ${fmtDate(e.ts)}`, `${daySpan(e.ts, now)}. deň`, lastTemp && `posledná teplota ${fmtNum(lastTemp.data.c)} °C`].filter(Boolean);
      return h('button', { type: 'button', class: 'card card-button', onclick: () => openEdit(e) },
        h('span', { class: 'icon-box icon-box--temp' }, icon('temp')),
        h('span', { class: 'row-body' }, h('span', { class: 'row-title' }, e.data.name), h('span', { class: 'row-sub' }, parts.join(' · '))));
    });

    root.replaceChildren(
      ...(active.length ? [h('h2', { class: 'group-title' }, 'Prebieha'), ...activeCards] : []),
      h('h2', { class: 'group-title' }, 'Lieky a vitamíny dnes'),
      medRows.length ? h('div', { class: 'list' }, ...medRows) : h('div', { class: 'card' }, h('span', { class: 'label-muted' }, 'Dnes nie je zapísaný žiadny liek ani vitamín.')),
      h('button', { type: 'button', class: 'btn', onclick: () => openMed() }, 'Zapísať liek alebo vitamín'),
      h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => openIllnessOrTemp() }, 'Pridať chorobu alebo teplotu'),
      h('div', { class: 'section-head group-gap' }, h('h2', {}, 'Zúbky'), h('span', {}, `${teeth.count} z 20`)),
      teeth.node,
      ...(lastTeeth.length ? [h('div', { class: 'list' }, ...lastTeeth.map((e) => rowOf(e)))] : []),
      ...(temps.length ? [h('h2', { class: 'group-title group-gap' }, 'Teplota'), h('div', { class: 'list' }, ...temps.slice(0, 5).map((e) => rowOf(e, `${fmtNum(e.data.c)} °C`, `${fmtDate(e.ts)} ${describe(e).value}`)))] : []),
      ...(ended.length ? [h('h2', { class: 'group-title group-gap' }, 'Ukončené'),
        h('div', { class: 'list' }, ...ended.map((e) => rowOf(e, `${fmtDate(e.ts)} až ${fmtDate(e.data.end)}`, daysLabel(daySpan(e.ts, e.data.end)))))] : []));
  };
  const unsubscribe = subscribe(draw);
  const timer = setInterval(draw, 30000);
  draw();
  return () => { unsubscribe(); clearInterval(timer); };
}

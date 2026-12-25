// Presentation helpers (Slovak text, durations, one-line description of an event). No DOM.

import { ALLERGENS } from './logic.js';

export const fmtNum = (n) => String(n).replace('.', ',');

export function fmtDur(min) {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h >= 24) return `${Math.floor(h / 24)} d ${h % 24} h`;
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}

export function ago(ts, now) {
  const m = Math.floor((now - ts) / 60000);
  return m < 1 ? 'práve teraz' : `pred ${fmtDur(m)}`;
}

export const fmtTime = (ts) => new Date(ts).toLocaleTimeString('sk-SK', { hour: '2-digit', minute: '2-digit' });
export const fmtDate = (ts) => new Date(ts).toLocaleDateString('sk-SK', { day: 'numeric', month: 'numeric' });

const pad = (n) => String(n).padStart(2, '0');
export function toLocalInput(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const fromLocalInput = (s) => new Date(s).getTime();

// Calendar days from start to end inclusive (same day = 1), local time.
export function daySpan(startTs, endTs) {
  const midnight = (ts) => { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  return Math.round((midnight(endTs) - midnight(startTs)) / 86400000) + 1;
}
export const daysLabel = (n) => (n === 1 ? '1 deň' : n >= 2 && n <= 4 ? `${n} dni` : `${n} dní`);

const SIDE ={ L: 'ľavý', R: 'pravý', both: 'oba' };
const DIAPER = { wet: 'mokrá', dirty: 'veľká', both: 'obe' };

const TOOTH_NAME = [['stredný rezák', 'm'], ['bočný rezák', 'm'], ['očný zub', 'm'], ['prvá stolička', 'f'], ['druhá stolička', 'f']];
export function toothLabel(key) {
  const [name, g] = TOOTH_NAME[Number(key[2]) - 1];
  const f = g === 'f';
  const jaw = key[0] === 'h' ? (f ? 'horná' : 'horný') : (f ? 'dolná' : 'dolný');
  const side = key[1] === 'P' ? (f ? 'pravá' : 'pravý') : (f ? 'ľavá' : 'ľavý');
  return `${jaw} ${side} ${name}`;
}

// {icon, title, sub, value} for a list row.
export function describe(e, now = Date.now()) {
  const d = e.data;
  const value = fmtTime(e.ts);
  switch (e.type) {
    case 'feed':
      if (d.kind === 'bottle') return { icon: 'feed', title: 'Fľaša', sub: `${fmtNum(d.ml)} ml`, value };
      if (d.kind === 'breast') return { icon: 'feed', title: 'Prsník', sub: `${SIDE[d.side]} ${d.minutes} min`, value };
      return { icon: 'solid', title: 'Príkrm', sub: [d.food, d.amount && `${fmtNum(d.amount)} ${d.unit}`].filter(Boolean).join(' · '), value,
        allergens: ALLERGENS.filter(([k]) => d.allergens?.includes(k)).map(([, label]) => label) };
    case 'sleep':
      return { icon: 'sleep', title: 'Spánok', sub: d.end === null ? 'prebieha' : `${fmtDur((d.end - e.ts) / 60000)} · do ${fmtTime(d.end)}`, value };
    case 'diaper':
      return { icon: 'diaper', title: 'Plienka', sub: DIAPER[d.kind], value };
    case 'measure':
      return {
        icon: 'measure', title: 'Meranie', value,
        sub: [d.kg && `${fmtNum(d.kg)} kg`, d.cm && `${fmtNum(d.cm)} cm`, d.head && `hlava ${fmtNum(d.head)} cm`].filter(Boolean).join(' · '),
      };
    case 'med':
      return { icon: 'med', title: d.name, sub: `${fmtNum(d.dose)} ${d.unit}`, value };
    case 'illness':
      return { icon: 'temp', title: d.name, sub: d.end === null ? 'trvá' : 'ukončené', value };
    case 'tooth':
      return { icon: 'tooth', title: 'Zúbok', sub: toothLabel(d.tooth), value: fmtDate(e.ts) };
    case 'temp':
      return { icon: 'temp', title: 'Teplota', sub: `${fmtNum(d.c)} °C`, value };
    default:
      return { icon: 'measure', title: '', sub: '', value };
  }
}

import { h, openSheet } from '../ui.js';
import { teethState } from '../logic.js';
import { getEvents } from '../store.js';
import { toothLabel } from '../format.js';
import { openTooth } from '../sheets.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
};

// [width, height] of a tooth by its number from the middle: central, lateral, canine, 1st and 2nd molar
const SIZE = { 1: [24, 32], 2: [21, 30], 3: [22, 30], 4: [26, 30], 5: [27, 30] };

// Two arches of 10 teeth; the child's right side is on the viewer's left, like a dental chart.
function teethDiagram(events, onPick) {
  const state = teethState(events);
  const chart = svg('svg', { class: 'teeth', viewBox: '0 10 300 320', role: 'group', 'aria-label': 'Zúbky' });
  for (const upper of [true, false]) {
    const cy = upper ? 150 : 190;
    for (const side of [-1, 1]) {
      for (let n = 1; n <= 5; n++) {
        const t = ((n - 0.5) * 15 * Math.PI) / 180;
        const x = 150 + side * 128 * Math.sin(t);
        const y = upper ? cy - 118 * Math.cos(t) : cy + 118 * Math.cos(t);
        const [w, hh] = SIZE[n];
        const key = `${upper ? 'h' : 'd'}${side < 0 ? 'P' : 'L'}${n}`;
        const found = state.get(key);
        const open = () => onPick(key, found);
        const tooth = svg('rect', {
          class: found ? 'tooth on' : 'tooth', x: x - w / 2, y: y - hh / 2, width: w, height: hh, rx: 9,
          transform: `rotate(${(upper ? 1 : -1) * side * (t * 180) / Math.PI} ${x} ${y})`,
          role: 'button', tabindex: 0, 'aria-label': `${toothLabel(key)}, ${found ? 'objavený' : 'zatiaľ neobjavený'}`,
        });
        tooth.addEventListener('click', open);
        tooth.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
        chart.append(tooth);
      }
    }
  }
  chart.append(svg('text', { x: 150, y: 140, 'text-anchor': 'middle' }, 'Horná čeľusť'), svg('text', { x: 150, y: 210, 'text-anchor': 'middle' }, 'Dolná čeľusť'));
  return chart;
}

export const teethCount = (events) => teethState(events).size;

// Sheet with the mouth diagram; tapping a tooth continues in that tooth's date sheet.
export function openTeeth() {
  const events = getEvents();
  return openSheet(`Zúbky · ${teethCount(events)} z 20`, (close) => [
    teethDiagram(events, (key, found) => { close(); openTooth(key, found); }),
    h('button', { type: 'button', class: 'btn btn-ghost', onclick: close }, 'Zavrieť')]);
}

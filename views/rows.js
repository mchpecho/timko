import { h, icon } from '../ui.js';
import { describe } from '../format.js';
import { openEdit } from '../sheets.js';

// One tappable list row for an event; tapping opens its edit sheet. sub/value override the default text.
export function eventRow(e, { sub, value } = {}) {
  const d = describe(e);
  return h('button', { type: 'button', class: 'row', onclick: () => openEdit(e) },
    h('span', { class: `icon-box icon-box--${d.icon}` }, icon(d.icon)),
    h('span', { class: 'row-body' }, h('span', { class: 'row-title' }, d.title), h('span', { class: 'row-sub' }, sub ?? d.sub),
      d.allergens?.length ? h('span', { class: 'tags' }, ...d.allergens.map((a) => h('span', { class: 'tag' }, a))) : null),
    h('span', { class: 'row-value' }, value ?? d.value));
}

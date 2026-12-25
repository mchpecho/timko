import { h, toggleGroup } from '../ui.js';
import { getEvents, subscribe } from '../store.js';
import { dailyTotals, wakeWindowMin } from '../logic.js';
import { milkRange, sleepRange, inRangeDays } from '../norms.js';
import { fmtDur, fmtNum } from '../format.js';
import { getSetting } from '../db.js';
import { openMeasure } from '../sheets.js';
import { WHO } from '../who.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, ...kids) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
};

const W = 340, H = 160, PAD = { l: 34, r: 8, t: 8, b: 22 };
const PW = W - PAD.l - PAD.r, PH = H - PAD.t - PAD.b;
const shortDate = (key) => { const [, m, d] = key.split('-').map(Number); return `${d}. ${m}.`; };

// Round the axis maximum up to a step of 1, 2 or 5 × 10^n so the gridlines land on round numbers.
function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].map((s) => s * p).find((s) => s >= v);
}

function frame(yMax, yLabel, xLabels) {
  const g = svg('g');
  for (const f of [0, 0.5, 1]) {
    const y = PAD.t + PH - f * PH;
    g.append(svg('line', { class: f ? 'grid' : 'axis', x1: PAD.l, x2: W - PAD.r, y1: y, y2: y }),
      svg('text', { x: PAD.l - 6, y: y + 4, 'text-anchor': 'end' }, yLabel(yMax * f)));
  }
  for (const [x, label, anchor] of xLabels) g.append(svg('text', { x, y: H - 6, 'text-anchor': anchor }, label));
  return g;
}

// Top-rounded bar anchored to the baseline.
const barPath = (x, w, y, base) => {
  const r = Math.min(4, w / 2, base - y);
  return `M${x} ${base}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${base}Z`;
};

function barChart(title, series, fmtValue, yLabel, unit = 1, range = null, rangeText = '', hint = '') {
  const vals = series.map((s) => s.value);
  const filled = vals.filter((v) => v > 0);
  const avg = filled.length ? filled.reduce((a, b) => a + b, 0) / filled.length : 0;
  const yMax = niceMax(Math.max(...vals, avg, range?.max ?? 0) / unit) * unit;
  const step = PW / series.length;
  const bw = Math.min(24, step * 0.7);
  const base = PAD.t + PH;
  const last = series.length - 1;
  const chart = svg('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${title}: priemer ${avg ? fmtValue(avg) : 'bez údajov'}${range ? `, norma ${rangeText}` : ''}` },
    frame(yMax, yLabel, [[PAD.l + step / 2, shortDate(series[0].key), 'start'], [PAD.l + last * step + step / 2, shortDate(series[last].key), 'end']]));
  if (range) {
    const top = base - (range.max / yMax) * PH;
    chart.append(svg('rect', { class: 'zone', x: PAD.l, width: PW, y: top, height: ((range.max - range.min) / yMax) * PH }));
  }
  series.forEach((s, i) => {
    if (!s.value) return;
    const x = PAD.l + i * step + (step - bw) / 2;
    chart.append(svg('path', { class: 'mark', d: barPath(x, bw, base - (s.value / yMax) * PH, base) }, svg('title', {}, `${shortDate(s.key)}: ${fmtValue(s.value)}`)));
  });
  if (avg) {
    const y = base - (avg / yMax) * PH;
    chart.append(svg('line', { class: 'ref', x1: PAD.l, x2: W - PAD.r, y1: y, y2: y }));
  }
  // today is still running, so it is not judged
  const past = range ? inRangeDays(series.slice(0, -1), range) : null;
  return h('div', { class: 'card' },
    h('div', { class: 'chart-title' }, h('b', {}, title), h('span', {}, avg ? `priemer ${fmtValue(avg)}` : 'bez údajov')),
    chart,
    range ? h('p', { class: 'label-muted' }, `norma ${rangeText}`, past.total ? ` · v norme ${past.hit} z ${past.total} dní` : '', hint ? ` · ${hint}` : '') : null,
    table(series, fmtValue));
}

function table(series, fmtValue) {
  return h('details', { class: 'chart-table' }, h('summary', {}, 'Zobraziť tabuľku'),
    h('table', {}, h('tbody', {}, ...series.filter((s) => s.value).map((s) => h('tr', {}, h('td', {}, shortDate(s.key)), h('td', {}, fmtValue(s.value)))))));
}

const METRICS = { weight: ['Váha', 'kg', 'kg'], length: ['Dĺžka', 'cm', 'cm'], head: ['Hlava', 'head', 'cm'] };

function growthCard(events, birth, sex, metric) {
  const [label, field, unit] = METRICS[metric];
  const birthTs = birth ? new Date(`${birth}T00:00:00`).getTime() : null;
  const points = events.filter((e) => e.type === 'measure' && e.data[field] != null)
    .map((e) => ({ ts: e.ts, v: e.data[field] })).sort((a, b) => a.ts - b.ts)
    .map((p) => ({ ...p, x: birthTs ? (p.ts - birthTs) / (30.4375 * 86400000) : p.ts }));
  const head = h('div', { class: 'chart-title' }, h('b', {}, `${label} (${unit})`), h('span', {}, points.length ? `posledné ${fmtNum(points[points.length - 1].v)} ${unit}` : 'bez meraní'));
  if (points.length === 0) return h('div', { class: 'card' }, head, h('p', { class: 'label-muted' }, 'Zatiaľ žiadne meranie.'));

  const ref = birthTs && WHO[metric]?.[sex];
  const xs = points.map((p) => p.x);
  const xMax = ref ? Math.min(24, Math.max(6, Math.ceil(Math.max(...xs)) + 1)) : Math.max(...xs);
  const xMin = ref ? 0 : Math.min(...xs);
  const span = xMax - xMin || 1;
  const band = ref ? ref.slice(0, xMax + 1) : [];
  const allV = [...points.map((p) => p.v), ...band.flat()];
  const yLo = Math.floor(Math.min(...allV)), yHi = Math.ceil(Math.max(...allV));
  const sx = (x) => PAD.l + ((x - xMin) / span) * PW;
  const sy = (v) => PAD.t + PH - ((v - yLo) / (yHi - yLo || 1)) * PH;

  const chart = svg('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${label}: ${points.length} meraní` });
  for (const f of [0, 0.5, 1]) {
    const v = yLo + f * (yHi - yLo), y = sy(v);
    chart.append(svg('line', { class: f ? 'grid' : 'axis', x1: PAD.l, x2: W - PAD.r, y1: y, y2: y }), svg('text', { x: PAD.l - 6, y: y + 4, 'text-anchor': 'end' }, fmtNum(Math.round(v * 10) / 10)));
  }
  chart.append(svg('text', { x: PAD.l, y: H - 6, 'text-anchor': 'start' }, ref ? '0 mes.' : shortDate(dayOf(points[0].ts))),
    svg('text', { x: W - PAD.r, y: H - 6, 'text-anchor': 'end' }, ref ? `${xMax} mes.` : shortDate(dayOf(points[points.length - 1].ts))));
  if (band.length > 1) {
    const top = band.map((r, m) => `${sx(m)} ${sy(r[2])}`);
    const bottom = band.map((r, m) => `${sx(m)} ${sy(r[0])}`).reverse();
    chart.append(svg('path', { class: 'band', d: `M${top.join('L')}L${bottom.join('L')}Z` }),
      svg('path', { class: 'ref', d: `M${band.map((r, m) => `${sx(m)} ${sy(r[1])}`).join('L')}` }));
  }
  chart.append(svg('path', { class: 'line', d: `M${points.map((p) => `${sx(p.x)} ${sy(p.v)}`).join('L')}` }),
    ...points.map((p) => svg('circle', { class: 'mark', cx: sx(p.x), cy: sy(p.v), r: 4 }, svg('title', {}, `${shortDate(dayOf(p.ts))}: ${fmtNum(p.v)} ${unit}`))));
  return h('div', { class: 'card' }, head, chart,
    h('details', { class: 'chart-table' }, h('summary', {}, 'Zobraziť tabuľku'),
      h('table', {}, h('tbody', {}, ...points.slice().reverse().map((p) => h('tr', {}, h('td', {}, shortDate(dayOf(p.ts))), h('td', {}, `${fmtNum(p.v)} ${unit}`)))))));
}

const dayOf = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export function renderCharts(root) {
  let days = 7, wake = 'all', metric = 'weight', birth, sex, alive = true;
  const draw = () => {
    if (!alive) return;
    const events = getEvents(), now = Date.now();
    const milk = dailyTotals(events, 'milk', days, now), sleep = dailyTotals(events, 'sleep', days, now);
    const { current, average } = wakeWindowMin(events, now, wake);
    const stat = (label, value) => h('div', {}, h('small', {}, label), h('strong', {}, value));
    // shortcut: one band for the whole chart (today's age); per-day bands if a 90-day view across age steps matters
    const milkNorm = milkRange(birth, now), sleepNorm = sleepRange(birth, now);
    root.replaceChildren(
      toggleGroup('segmented', '', [[7, '7 dní'], [30, '30 dní'], [90, '90 dní']], days, (v) => { days = v; draw(); }),
      toggleGroup('segmented', '', [['day', 'Bdelé okno: deň'], ['all', 'Deň a noc']], wake, (v) => { wake = v; draw(); }),
      h('div', { class: 'stats' }, stat('Bdelé okno teraz', current == null ? '—' : fmtDur(current)), stat('Priemerné bdelé okno', average == null ? '—' : fmtDur(average))),
      barChart('Mlieko za deň', milk, (v) => `${Math.round(v)} ml`, (v) => String(Math.round(v)), 1,
        milkNorm, milkNorm && `${milkNorm.min} – ${milkNorm.max} ml`, 'počíta sa len mlieko z fľaše'),
      barChart('Spánok za deň', sleep, (v) => fmtDur(v), (v) => `${fmtNum(v / 60)} h`, 60,
        sleepNorm, sleepNorm && `${sleepNorm.min / 60} – ${sleepNorm.max / 60} h`),
      h('div', { class: 'section-head' }, h('h2', {}, 'Rast')),
      toggleGroup('segmented', '', Object.entries(METRICS).map(([k, m]) => [k, m[0]]), metric, (v) => { metric = v; draw(); }),
      growthCard(events, birth, sex, metric),
      h('button', { type: 'button', class: 'btn', onclick: () => openMeasure() }, 'Pridať meranie'));
  };
  Promise.all([getSetting('birth'), getSetting('sex')]).then(([b, s]) => { birth = b; sex = s; draw(); });
  const unsubscribe = subscribe(draw);
  return () => { alive = false; unsubscribe(); };
}

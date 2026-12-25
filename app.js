import { getSetting } from './db.js';
import { load } from './store.js';
import { renderToday } from './views/today.js';
import { renderHealth } from './views/health.js';
import { renderHistory } from './views/history.js';
import { renderCharts } from './views/charts.js';
import { renderMore } from './views/more.js';

const ICONS = {
  today: '<path d="M3 11 12 3l9 8M5 10v10h14V10"/>',
  history: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  charts: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  health: '<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/><path d="M12 9v5M9.5 11.5h5"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
};
const TITLES = { today: 'Dnes', history: 'História', charts: 'Grafy', health: 'Zdravie', more: 'Viac' };

// Screens: (root) => optional cleanup function, called when the route changes.
export const views = { today: renderToday, health: renderHealth, history: renderHistory, charts: renderCharts, more: renderMore };
let cleanup;

const head = document.getElementById('head');
const view = document.getElementById('view');
const tabs = document.getElementById('tabs');

const routeName = () => {
  const r = location.hash.replace('#/', '');
  return r in TITLES ? r : 'today';
};

const SUBTITLES = { health: 'lieky a choroby', more: 'nastavenia' };
function subtitle(route) {
  if (route !== 'today') return SUBTITLES[route] ?? '';
  const s = new Date().toLocaleDateString('sk-SK', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function render() {
  const route = routeName();
  tabs.replaceChildren(
    ...Object.keys(TITLES).map((k) => {
      const a = document.createElement('a');
      a.href = `#/${k}`;
      if (k === route) a.setAttribute('aria-current', 'page');
      a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg><span>${TITLES[k]}</span>`;
      return a;
    }),
  );
  head.innerHTML = '<small></small><h1></h1>';
  head.querySelector('small').textContent = subtitle(route);
  head.querySelector('h1').textContent = TITLES[route];
  cleanup?.();
  view.replaceChildren();
  view.scrollTop = 0;
  cleanup = views[route]?.(view);
}

const dark = matchMedia('(prefers-color-scheme: dark)');
export async function applyTheme() {
  const t = (await getSetting('theme')) ?? 'light';
  const root = document.documentElement;
  root.dataset.theme = t === 'system' ? (dark.matches ? 'dark' : 'light') : t;
  root.dataset.palette = (await getSetting('palette')) ?? 'uhol';
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--neutral-60').trim();
}
dark.addEventListener('change', applyTheme);

addEventListener('hashchange', render);
navigator.serviceWorker?.register('sw.js');
navigator.storage?.persist?.();
applyTheme();
load().finally(render);

import { h, icon, toast } from '../ui.js';
import { getEvents, subscribe, save } from '../store.js';
import { getSetting } from '../db.js';
import { dayKey, runningSleep, wakeWindowMin, makeEvent } from '../logic.js';
import { ago, fmtDur, fmtTime, fmtDate } from '../format.js';
import { openFeed, openDiaper, openMeasure } from '../sheets.js';
import { eventRow } from './rows.js';
import { normCard } from './norm.js';

const DOW = ['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'];

function weekDays(now) {
  const d = new Date(now);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return DOW.map((label, i) => {
    const x = new Date(d);
    x.setDate(d.getDate() + i);
    return { label, num: x.getDate(), key: dayKey(x.getTime()), future: x.getTime() > now && dayKey(x.getTime()) !== dayKey(now), ts: x.getTime() };
  });
}

function toggleSleep() {
  const running = runningSleep(getEvents());
  const now = Date.now();
  const ev = running ? makeEvent('sleep', running.ts, { end: Math.max(now, running.ts) }, { id: running.id }) : makeEvent('sleep', now, { end: null });
  return save(ev).catch(() => toast('Nepodarilo sa uložiť'));
}

export function renderToday(root) {
  let selected = dayKey(Date.now()), birth;

  const draw = () => {
    const now = Date.now();
    const events = getEvents();
    const todayKey = dayKey(now);
    const lastOf = (type) => events.find((e) => e.type === type);
    const lastFeed = lastOf('feed');
    const running = runningSleep(events);
    const wake = wakeWindowMin(events, now).current;
    const feedsToday = events.filter((e) => e.type === 'feed' && dayKey(e.ts) === todayKey).length;

    const week = h('div', { class: 'week' }, ...weekDays(now).map((d) => h('button', {
      type: 'button', 'aria-pressed': String(d.key === selected), disabled: d.future,
      'aria-label': new Date(d.ts).toLocaleDateString('sk-SK', { weekday: 'long', day: 'numeric', month: 'long' }),
      onclick: () => { selected = d.key; draw(); },
    }, d.label, h('b', {}, String(d.num)))));

    const hero = h('div', { class: 'hero' },
      h('small', {}, 'Posledné krmenie'),
      h('strong', {}, lastFeed ? ago(lastFeed.ts, now) : 'Zatiaľ nič'),
      h('p', {}, running ? `Spí už ${fmtDur((now - running.ts) / 60000)}` : wake !== null ? `Bdelé okno ${fmtDur(wake)}` : `Dnes ${feedsToday}× krmenie`));

    const action = (name, label, small, onclick, pressed, aria) => h('button', {
      type: 'button', class: 'action', onclick, 'aria-pressed': pressed === undefined ? null : String(pressed), 'aria-label': aria,
    }, h('span', { class: 'action-box' }, icon(name)), label, h('small', {}, small));
    const lastMeasure = lastOf('measure');
    const actions = h('div', { class: 'actions' },
      action('feed', 'Krmenie', lastFeed ? fmtTime(lastFeed.ts) : '', () => openFeed()),
      action('sleep', 'Spánok', running ? fmtDur((now - running.ts) / 60000) : '', toggleSleep, !!running,
        running ? `Spánok: spí od ${fmtTime(running.ts)}, ťuknutím ukončiť` : 'Spánok: ťuknutím začať'),
      action('diaper', 'Plienka', lastOf('diaper') ? fmtTime(lastOf('diaper').ts) : '', () => openDiaper()),
      action('measure', 'Meranie', lastMeasure ? fmtDate(lastMeasure.ts) : '', () => openMeasure()));

    const dayEvents = events.filter((e) => dayKey(e.ts) === selected);
    const isToday = selected === todayKey;
    const rows = dayEvents.map((e) => eventRow(e));

    const dayTs = isToday ? now : weekDays(now).find((d) => d.key === selected)?.ts ?? now;
    const norms = ['milk', 'sleep'].map((kind) => normCard(kind, events, birth, dayTs, isToday)).filter(Boolean);

    root.replaceChildren(week, hero, actions, ...norms,
      h('div', { class: 'section-head' }, h('h2', {}, isToday ? 'Dnešné záznamy' : 'Záznamy'), h('a', { href: '#/history', class: 'link-muted' }, 'Zobraziť všetko')),
      rows.length ? h('div', { class: 'list' }, ...rows)
        : h('div', { class: 'card' }, h('strong', {}, isToday ? 'Dnes zatiaľ nič nezapísané' : 'V tento deň nie sú záznamy'), isToday ? h('p', { class: 'label-muted' }, 'Ťuknite na niektorú z akcií vyššie.') : null));
  };

  const unsubscribe = subscribe(draw);
  const timer = setInterval(draw, 30000);
  draw();
  getSetting('birth').then((b) => { birth = b; draw(); });
  return () => { unsubscribe(); clearInterval(timer); };
}

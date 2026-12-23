// Entry sheets: create or edit one event. Validation messages go under the field; nothing is saved while any field is invalid.
import { h, openSheet, field, toggleGroup, toast } from './ui.js';
import { makeEvent, parseNumber, recentNames, suggest, runningSleep, lastGiven, isToday } from './logic.js';
import { getEvents, save, remove } from './store.js';
import { toLocalInput, fromLocalInput, fmtDate, fmtTime, ago, toothLabel, fmtNum } from './format.js';

function timeField(label, ts, name = 'time') {
  return field({ label, name, type: 'datetime-local', value: ts === null ? '' : toLocalInput(ts) });
}

// Reads a required positive number from a field, or marks it invalid.
function needNumber(f, message) {
  const v = parseNumber(f.input.value);
  if (v === null) f.setError(message);
  return v;
}

function needTime(f) {
  const ts = fromLocalInput(f.input.value);
  if (!Number.isFinite(ts)) {
    f.setError('Zadajte čas.');
    return null;
  }
  return ts;
}

// Save button, optional delete button and a form-level error line.
function footer(existing, close, submit) {
  const msg = h('p', { class: 'field-error', role: 'alert', hidden: true });
  const fail = (text) => { msg.textContent = text; msg.hidden = false; };
  async function commit(ev) {
    if (!ev) return fail('Hodnoty sú mimo povoleného rozsahu.');
    try {
      await save(ev);
      close();
    } catch {
      fail('Nepodarilo sa uložiť. Skúste znova.');
    }
  }
  const nodes = [msg, h('button', { type: 'button', class: 'btn', onclick: () => { msg.hidden = true; submit(commit); } }, 'Uložiť')];
  if (existing) nodes.push(h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => { close(); deleteWithUndo(existing); } }, 'Zmazať'));
  return nodes;
}

// Free-text name with the 5 most recent names as chips and suggestions from all history while typing.
// type: "solid" | "med". onPick(name) fires after a chip or suggestion is chosen; onChange(text) on every edit.
function namePicker(events, type, { label, name, noun, value = '', onPick, onChange }) {
  const f = field({ label, name, value });
  const box = h('div', { class: 'suggest', hidden: true });
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const pick = (n) => {
    f.input.value = n;
    f.setError(null);
    box.hidden = true;
    onPick?.(n);
    onChange?.(n);
  };
  f.input.addEventListener('input', () => {
    const q = f.input.value.trim();
    const matches = q ? suggest(events, type, q).slice(0, 4) : [];
    box.replaceChildren(
      ...matches.filter((m) => !same(m, q)).map((m) => h('button', { type: 'button', onclick: () => pick(m) }, m, h('small', {}, 'z histórie'))),
      ...(q && !matches.some((m) => same(m, q)) ? [h('button', { type: 'button', class: 'new', onclick: () => { box.hidden = true; } }, `Pridať „${q}" ako ${noun}`)] : []));
    box.hidden = !box.children.length;
    onChange?.(q);
  });
  const recent = recentNames(events, type);
  return {
    input: f.input,
    setError: f.setError,
    nodes: [...f.nodes, box,
      recent.length ? h('p', { class: 'field-label' }, 'Naposledy použité') : null,
      recent.length ? h('div', { class: 'chips' }, ...recent.map((r) => h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick: () => pick(r) }, r))) : null],
  };
}

export function deleteWithUndo(e) {
  remove(e.id)
    .then(() => toast('Záznam zmazaný', 'Späť', () => save(e)))
    .catch(() => toast('Nepodarilo sa zmazať'));
}

export function openFeed(existing) {
  const d = existing?.data ?? {};
  const events = getEvents();
  const lastBottle = events.find((e) => e.type === 'feed' && e.data.kind === 'bottle');
  const lastSolid = (food) => events.find((e) => e.type === 'feed' && e.data.kind === 'solid' && e.data.food.toLowerCase() === food.toLowerCase());
  let kind = d.kind ?? 'bottle';
  let side = d.side ?? 'L';

  return openSheet('Krmenie', (close) => {
    const panes = { bottle: h('div'), breast: h('div'), solid: h('div') };

    const ml = field({ label: 'Množstvo', name: 'ml', unit: 'ml', inputmode: 'decimal', value: d.ml ?? '' });
    const addMl = (n) => { ml.input.value = String((parseNumber(ml.input.value) ?? 0) + n); ml.setError(null); };
    const mlChips = h('div', { class: 'chips' },
      h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick: () => addMl(10) }, '+10'),
      h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick: () => addMl(30) }, '+30'),
      lastBottle && h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick: () => { ml.input.value = String(lastBottle.data.ml); ml.setError(null); } }, 'Ako naposledy'));
    panes.bottle.append(...ml.nodes, mlChips);

    const minutes = field({ label: 'Trvanie', name: 'minutes', unit: 'min', inputmode: 'decimal', value: d.minutes ?? '' });
    panes.breast.append(
      h('p', { class: 'field-label' }, 'Strana'),
      toggleGroup('chips', 'chip', [['L', 'Ľavý'], ['R', 'Pravý'], ['both', 'Oba']], side, (v) => { side = v; }),
      ...minutes.nodes);

    const amount = field({ label: 'Množstvo (nepovinné)', name: 'amount', inputmode: 'decimal', value: d.amount ?? '' });
    const unit = field({ label: 'Jednotka', name: 'unit', value: d.unit ?? events.find((e) => e.type === 'feed' && e.data.kind === 'solid' && e.data.unit)?.data.unit ?? 'lyžičky' });
    const reaction = field({ label: 'Reakcia (nepovinné)', name: 'reaction', placeholder: 'Napr. vyrážka, odmietol', value: d.reaction ?? '' });
    const food = namePicker(events, 'solid', {
      label: 'Jedlo', name: 'food', noun: 'nové jedlo', value: d.food ?? '',
      onPick: (name) => {
        const prev = lastSolid(name);
        if (prev && !existing) {
          unit.input.value = prev.data.unit ?? unit.input.value;
          amount.input.value = prev.data.amount ?? '';
        }
      },
    });
    panes.solid.append(...food.nodes, ...amount.nodes, ...unit.nodes, ...reaction.nodes);

    const time = timeField('Čas', existing?.ts ?? Date.now());
    const showPane = () => Object.entries(panes).forEach(([k, el]) => { el.hidden = k !== kind; });
    const kinds = toggleGroup('segmented', null, [['bottle', 'Fľaša'], ['breast', 'Prsník'], ['solid', 'Príkrm']], kind, (v) => { kind = v; showPane(); });
    showPane();

    return [kinds, ...Object.values(panes), ...time.nodes, ...footer(existing, close, (commit) => {
      const ts = needTime(time);
      let data = null;
      if (kind === 'bottle') {
        const v = needNumber(ml, 'Zadajte množstvo v ml.');
        data = v && { kind, ml: v };
      } else if (kind === 'breast') {
        const v = needNumber(minutes, 'Zadajte trvanie v minútach.');
        data = v && { kind, side, minutes: v };
      } else {
        const name = food.input.value.trim();
        if (!name) food.setError('Zadajte jedlo.');
        const raw = amount.input.value.trim();
        const a = raw ? needNumber(amount, 'Zadajte číslo.') : undefined;
        const u = unit.input.value.trim();
        if (a && !u) unit.setError('Zadajte jednotku.');
        if (name && a !== null && !(a && !u)) data = { kind, food: name, amount: a, unit: a ? u : undefined, reaction: reaction.input.value.trim() || undefined };
      }
      if (ts !== null && data) commit(makeEvent('feed', ts, data, existing ? { id: existing.id } : {}));
    })];
  });
}

export function openDiaper(existing) {
  let kind = existing?.data.kind ?? 'wet';
  return openSheet('Plienka', (close) => {
    const time = timeField('Čas', existing?.ts ?? Date.now());
    return [toggleGroup('chips', 'chip', [['wet', 'Mokrá'], ['dirty', 'Veľká'], ['both', 'Obe']], kind, (v) => { kind = v; }),
      ...time.nodes, ...footer(existing, close, (commit) => {
        const ts = needTime(time);
        if (ts !== null) commit(makeEvent('diaper', ts, { kind }, existing ? { id: existing.id } : {}));
      })];
  });
}

export function openMeasure(existing) {
  const d = existing?.data ?? {};
  return openSheet('Meranie', (close) => {
    const kg = field({ label: 'Váha', name: 'kg', unit: 'kg', inputmode: 'decimal', value: d.kg ?? '' });
    const cm = field({ label: 'Výška', name: 'cm', unit: 'cm', inputmode: 'decimal', value: d.cm ?? '' });
    const head = field({ label: 'Obvod hlavy', name: 'head', unit: 'cm', inputmode: 'decimal', value: d.head ?? '' });
    const time = timeField('Čas', existing?.ts ?? Date.now());
    return [...kg.nodes, ...cm.nodes, ...head.nodes, ...time.nodes, ...footer(existing, close, (commit) => {
      const vals = {};
      for (const [k, f] of [['kg', kg], ['cm', cm], ['head', head]]) {
        const raw = f.input.value.trim();
        if (!raw) continue;
        vals[k] = parseNumber(raw);
        if (vals[k] === null) f.setError('Zadajte kladné číslo.');
      }
      if (Object.values(vals).includes(null)) return;
      if (!Object.keys(vals).length) return kg.setError('Zadajte aspoň jednu hodnotu.');
      const ts = needTime(time);
      if (ts !== null) commit(makeEvent('measure', ts, vals, existing ? { id: existing.id } : {}));
    })];
  });
}

export function openSleepEdit(existing) {
  return openSheet('Spánok', (close) => {
    const start = timeField('Začiatok', existing.ts, 'start');
    const end = timeField('Koniec (prázdne = spí)', existing.data.end, 'end');
    return [...start.nodes, ...end.nodes, ...footer(existing, close, (commit) => {
      const s = needTime(start);
      const raw = end.input.value;
      const e = raw ? fromLocalInput(raw) : null;
      if (s === null) return;
      if (e !== null && !(e >= s)) return end.setError('Koniec musí byť po začiatku.');
      if (e === null && runningSleep(getEvents().filter((x) => x.id !== existing.id))) return end.setError('Iný spánok už prebieha.');
      commit(makeEvent('sleep', s, { end: e }, { id: existing.id }));
    })];
  });
}

const MED_UNITS = ['ml', 'mg', 'µg', 'g', 'kvapky', 'tableta', 'čapík'];

export function openMed(existing) {
  const d = existing?.data ?? {};
  const events = getEvents();
  return openSheet('Liek alebo vitamín', (close) => {
    const lastAny = events.find((e) => e.type === 'med');
    const dose = field({ label: 'Dávka', name: 'dose', inputmode: 'decimal', value: d.dose == null ? '' : fmtNum(d.dose) });
    let unit = d.unit ?? lastAny?.data.unit ?? 'ml';
    const unitBox = h('div');
    const drawUnits = () => {
      const options = [...MED_UNITS, ...(MED_UNITS.includes(unit) ? [] : [unit])];
      unitBox.replaceChildren(toggleGroup('chips', 'chip', options.map((u) => [u, u]), unit, (v) => { unit = v; }));
    };
    drawUnits();
    const hint = h('p', { class: 'hint', hidden: true });
    const showLast = (text) => {
      const last = text ? lastGiven(events.filter((e) => e.id !== existing?.id), text) : undefined;
      hint.hidden = !last;
      if (last) hint.textContent = `Posledný ${last.data.name}: ${isToday(last.ts, Date.now()) ? 'dnes' : fmtDate(last.ts)} ${fmtTime(last.ts)}, ${ago(last.ts, Date.now())}`;
    };
    const name = namePicker(events, 'med', {
      label: 'Názov', name: 'name', noun: 'nový liek', value: d.name ?? '',
      onPick: (n) => {
        const last = lastGiven(events, n);
        if (last && !existing) { dose.input.value = fmtNum(last.data.dose); unit = last.data.unit; drawUnits(); }
      },
      onChange: showLast,
    });
    showLast(d.name);
    const time = timeField('Čas', existing?.ts ?? Date.now());
    return [...name.nodes, ...dose.nodes, h('p', { class: 'field-label' }, 'Jednotka'), unitBox, hint, ...time.nodes, ...footer(existing, close, (commit) => {
      const n = name.input.value.trim();
      if (!n) name.setError('Zadajte názov.');
      const dv = needNumber(dose, 'Zadajte dávku.');
      const ts = needTime(time);
      if (n && dv !== null && ts !== null) commit(makeEvent('med', ts, { name: n, dose: dv, unit }, existing ? { id: existing.id } : {}));
    })];
  });
}

export function openTemp(existing) {
  return openSheet('Teplota', (close) => {
    const c = field({ label: 'Teplota', name: 'temp', unit: '°C', inputmode: 'decimal', value: existing ? fmtNum(existing.data.c) : '' });
    const time = timeField('Čas', existing?.ts ?? Date.now());
    return [...c.nodes, ...time.nodes, ...footer(existing, close, (commit) => {
      const v = needNumber(c, 'Zadajte teplotu.');
      const ts = needTime(time);
      if (v !== null && ts !== null) commit(makeEvent('temp', ts, { c: v }, existing ? { id: existing.id } : {}));
    })];
  });
}

export function openIllness(existing) {
  return openSheet('Choroba', (close) => {
    const name = field({ label: 'Názov', name: 'illness', value: existing?.data.name ?? '', placeholder: 'Napr. nádcha, zápal ucha' });
    const start = timeField('Začiatok', existing?.ts ?? Date.now(), 'start');
    const end = timeField('Koniec (prázdne = trvá)', existing?.data.end ?? null, 'end');
    const extra = existing && existing.data.end === null
      ? [h('button', { type: 'button', class: 'btn', onclick: async () => {
        try { await save(makeEvent('illness', existing.ts, { name: existing.data.name, end: Math.max(Date.now(), existing.ts) }, { id: existing.id })); close(); } catch { toast('Nepodarilo sa uložiť'); }
      } }, 'Ukončiť chorobu')]
      : [];
    return [...name.nodes, ...start.nodes, ...end.nodes, ...extra, ...footer(existing, close, (commit) => {
      const n = name.input.value.trim();
      if (!n) name.setError('Zadajte názov.');
      const s = needTime(start);
      const e = end.input.value ? fromLocalInput(end.input.value) : null;
      if (s !== null && e !== null && !(e >= s)) return end.setError('Koniec musí byť po začiatku.');
      if (n && s !== null) commit(makeEvent('illness', s, { name: n, end: e }, existing ? { id: existing.id } : {}));
    })];
  });
}

// Chooser opened by "Pridať chorobu alebo teplotu".
export function openIllnessOrTemp() {
  return openSheet('Pridať', (close) => [h('div', { class: 'list' },
    ...[['Choroba', openIllness, 'temp'], ['Teplota', openTemp, 'temp']].map(([label, open]) =>
      h('button', { type: 'button', class: 'row', onclick: () => { close(); open(); } }, h('span', { class: 'row-body' }, h('span', { class: 'row-title' }, label)))))]);
}

export function openTooth(key, existing) {
  return openSheet('Zúbok', (close) => {
    const date = field({ label: 'Kedy sa objavil', name: 'tooth-date', type: 'date', value: toLocalInput(existing?.ts ?? Date.now()).slice(0, 10) });
    date.input.max = toLocalInput(Date.now()).slice(0, 10);
    return [h('p', { class: 'label-muted' }, toothLabel(key)), ...date.nodes, ...footer(existing, close, (commit) => {
      const ts = new Date(`${date.input.value}T12:00`).getTime();
      if (!Number.isFinite(ts)) return date.setError('Zadajte dátum.');
      if (date.input.value > date.input.max) return date.setError('Dátum nemôže byť v budúcnosti.');
      commit(makeEvent('tooth', ts, { tooth: key }, existing ? { id: existing.id } : {}));
    })];
  });
}

export function openEdit(e) {
  if (e.type === 'tooth') return openTooth(e.data.tooth, e);
  if (e.type === 'feed') return openFeed(e);
  if (e.type === 'sleep') return openSleepEdit(e);
  if (e.type === 'diaper') return openDiaper(e);
  if (e.type === 'measure') return openMeasure(e);
  if (e.type === 'med') return openMed(e);
  if (e.type === 'illness') return openIllness(e);
  if (e.type === 'temp') return openTemp(e);
  return null;
}

// Pure logic for Timko: validation, grouping, suggestions, totals, export/import. No DOM, no storage.

const FEED_SIDES = ['L', 'R', 'both'];
// Milk tooth key: jaw h/d (upper/lower), side P/L (child's right/left), 1-5 counted from the middle.
const TOOTH_RE = /^[hd][PL][1-5]$/;
export const TOOTH_KEYS = ['h', 'd'].flatMap((j) => ['P', 'L'].flatMap((s) => [1, 2, 3, 4, 5].map((n) => `${j}${s}${n}`)));
const DIAPER_KINDS = ['wet', 'dirty', 'both'];
export const ALLERGENS = [
  ['gluten', 'Lepok'], ['crustaceans', 'Kôrovce'], ['eggs', 'Vajcia'], ['fish', 'Ryby'], ['peanuts', 'Arašidy'],
  ['soy', 'Sója'], ['milk', 'Mlieko'], ['nuts', 'Orechy'], ['celery', 'Zeler'], ['mustard', 'Horčica'],
  ['sesame', 'Sezam'], ['sulphites', 'Siričitany'], ['lupin', 'Lupina'], ['molluscs', 'Mäkkýše'],
];
// Several foods of one meal are stored as one string, "mrkva, zemiak".
export const splitFoods = (food) => food.split(', ').map((f) => f.trim()).filter(Boolean);

export function parseNumber(s) {
  const n = Number(String(s).trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

const str = (v, max) => {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  return s.length >= 1 && s.length <= max ? s : null;
};
const num = (v, max) => (typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= max ? v : null);
const absent = (v) => v === undefined || v === null;
const optStr = (v, max) => (absent(v) ? undefined : str(v, max));
const optNum = (v, max) => (absent(v) ? undefined : num(v, max));

// Returns the whitelisted data object, or null when invalid.
function buildData(type, ts, d) {
  switch (type) {
    case 'feed': {
      if (d.kind === 'bottle') {
        const ml = num(d.ml, 1000);
        return ml && { kind: 'bottle', ml };
      }
      if (d.kind === 'breast') {
        const minutes = num(d.minutes, 180);
        return FEED_SIDES.includes(d.side) && minutes ? { kind: 'breast', side: d.side, minutes } : null;
      }
      if (d.kind === 'solid') {
        const food = str(d.food, 120);
        const amount = optNum(d.amount, 1000);
        const unit = optStr(d.unit, 20);
        const reaction = optStr(d.reaction, 200);
        if (!food || amount === null || unit === null || reaction === null) return null;
        if ((amount === undefined) !== (unit === undefined)) return null;
        const out = { kind: 'solid', food };
        if (amount !== undefined) Object.assign(out, { amount, unit });
        if (reaction !== undefined) out.reaction = reaction;
        // unknown keys are dropped, not rejected: the record itself stays valid
        const allergens = Array.isArray(d.allergens) ? ALLERGENS.map(([k]) => k).filter((k) => d.allergens.includes(k)) : [];
        if (allergens.length) out.allergens = allergens;
        return out;
      }
      return null;
    }
    case 'sleep':
    case 'illness': {
      const end = absent(d.end) ? null : d.end;
      if (end !== null && !(Number.isFinite(end) && end >= ts)) return null;
      if (type === 'sleep') return { end };
      const name = str(d.name, 60);
      return name && { name, end };
    }
    case 'diaper':
      return DIAPER_KINDS.includes(d.kind) ? { kind: d.kind } : null;
    case 'measure': {
      const m = { kg: optNum(d.kg, 40), cm: optNum(d.cm, 150), head: optNum(d.head, 80) };
      if (Object.values(m).includes(null)) return null;
      const out = Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined));
      return Object.keys(out).length ? out : null;
    }
    case 'med': {
      const name = str(d.name, 60);
      const dose = num(d.dose, 10000);
      const unit = str(d.unit, 20);
      return name && dose && unit ? { name, dose, unit } : null;
    }
    case 'tooth':
      return typeof d.tooth === 'string' && TOOTH_RE.test(d.tooth) ? { tooth: d.tooth } : null;
    case 'temp':
      return typeof d.c === 'number' && d.c >= 30 && d.c <= 45 ? { c: d.c } : null;
    default:
      return null;
  }
}

export function makeEvent(type, ts, data, opts = {}) {
  if (!Number.isFinite(ts) || !data || typeof data !== 'object') return null;
  const d = buildData(type, ts, data);
  const id = opts.id ?? crypto.randomUUID();
  const upd = opts.upd ?? Date.now();
  if (!d || typeof id !== 'string' || id.length < 1 || id.length > 64 || !Number.isFinite(upd)) return null;
  return { id, type, ts, upd, data: d };
}

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const isToday = (ts, now) => dayKey(ts) === dayKey(now);

export function groupByDay(events) {
  const m = new Map();
  for (const e of events) {
    const k = dayKey(e.ts);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(e);
  }
  return m;
}

export const runningSleep = (events) => events.find((e) => e.type === 'sleep' && e.data.end === null);

const norm = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const namesOf = (e, type) =>
  type === 'solid' ? (e.type === 'feed' && e.data.kind === 'solid' ? splitFoods(e.data.food) : []) : e.type === 'med' ? [e.data.name] : [];

// Distinct names (case/diacritics-insensitive), newest first, keeping the newest spelling.
function distinctNames(events, type) {
  const seen = new Set();
  const out = [];
  for (const e of [...events].sort((a, b) => b.ts - a.ts)) {
    for (const name of namesOf(e, type)) {
      if (seen.has(norm(name))) continue;
      seen.add(norm(name));
      out.push(name);
    }
  }
  return out;
}

export const recentNames = (events, type, n = 5) => distinctNames(events, type).slice(0, n);
export const suggest = (events, type, query) => {
  const q = norm(query.trim());
  return distinctNames(events, type).filter((x) => norm(x).includes(q));
};

// tooth key -> newest tooth event (an imported duplicate never shows twice)
export function teethState(events) {
  const m = new Map();
  for (const e of events) {
    if (e.type !== 'tooth') continue;
    const cur = m.get(e.data.tooth);
    if (!cur || e.upd > cur.upd) m.set(e.data.tooth, e);
  }
  return m;
}

export function lastGiven(events, name) {
  const key = norm(name);
  return events.filter((e) => e.type === 'med' && norm(e.data.name) === key).sort((a, b) => b.ts - a.ts)[0];
}

export function dailyTotals(events, kind, days, now) {
  const totals = new Map();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    totals.set(dayKey(d.getTime()), 0);
  }
  const add = (ts, value) => {
    const k = dayKey(ts);
    if (totals.has(k)) totals.set(k, totals.get(k) + value);
  };
  for (const e of events) {
    if (kind === 'milk' && e.type === 'feed' && e.data.kind === 'bottle') add(e.ts, e.data.ml);
    if (kind === 'sleep' && e.type === 'sleep' && e.data.end !== null) {
      // a sleep over midnight belongs to each day by the time spent in it
      for (let from = e.ts; from < e.data.end;) {
        const midnight = new Date(from).setHours(24, 0, 0, 0);
        add(from, (Math.min(midnight, e.data.end) - from) / 60000);
        from = midnight;
      }
    }
  }
  return [...totals].map(([key, value]) => ({ key, value: Math.round(value) }));
}

// mode 'all' counts every gap between sleeps; 'day' skips gaps that start at a night wake-up.
// shortcut: night is fixed at 21:00-06:00 wake-ups, make it a setting if families disagree.
export function wakeWindowMin(events, now, mode = 'all') {
  const done = completedSleeps(events);
  const last = done[done.length - 1];
  const current = runningSleep(events) || !last ? null : Math.round((now - last.data.end) / 60000);
  return { current, average: wakeAverage(done, mode) };
}
const completedSleeps = (events) => events.filter((e) => e.type === 'sleep' && e.data.end !== null).sort((a, b) => a.ts - b.ts);
const isNight = (ts) => { const h = new Date(ts).getHours(); return h >= 21 || h < 6; };
function wakeAverage(sleeps, mode) {
  const gaps = sleeps.slice(1).map((e, i) => ({ from: sleeps[i].data.end, min: (e.ts - sleeps[i].data.end) / 60000 }))
    .filter((g) => g.min >= 0 && (mode !== 'day' || !isNight(g.from))).map((g) => g.min);
  return gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null;
}

// Guards against spreadsheet formula injection and quotes CSV specials.
const cell = (v) => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function toCsv(events) {
  const rows = [...events].sort((a, b) => a.ts - b.ts).map((e) =>
    [e.id, e.type, new Date(e.ts).toISOString(), Object.entries(e.data).filter(([, v]) => v !== null).map(([k, v]) => `${k}=${v}`).join(' ')].map(cell).join(','));
  return ['id,type,time_iso,details', ...rows].join('\n');
}

export const exportJson = (events, profile = {}) => JSON.stringify({ app: 'timko', version: 1, profile, events });

// Keeps only valid profile fields from untrusted input.
function cleanProfile(p) {
  const out = {};
  if (!p || typeof p !== 'object') return out;
  const name = typeof p.name === 'string' ? p.name.trim().slice(0, 40) : '';
  if (name) out.name = name;
  if (typeof p.birth === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.birth) && dayKey(new Date(`${p.birth}T12:00:00`).getTime()) === p.birth) out.birth = p.birth;
  if (p.sex === 'boys' || p.sex === 'girls') out.sex = p.sex;
  return out;
}

export function parseImport(text) {
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    return { error: 'Súbor nie je platný.' };
  }
  if (!obj || obj.app !== 'timko') return { error: 'Súbor nie je export z tejto aplikácie.' };
  if (obj.version !== 1) return { error: 'Súbor je z inej verzie aplikácie.' };
  if (!Array.isArray(obj.events)) return { error: 'Súbor neobsahuje záznamy.' };
  const events = [];
  let skipped = 0;
  for (const r of obj.events) {
    const ok = r && typeof r === 'object' && typeof r.id === 'string' && typeof r.upd === 'number';
    const e = ok ? makeEvent(r.type, r.ts, r.data, { id: r.id, upd: r.upd }) : null;
    if (e) events.push(e);
    else skipped++;
  }
  return { events, skipped, profile: cleanProfile(obj.profile) };
}

// shortcut: deletes do not propagate through import; add tombstones if automatic sync is ever needed
export function mergeEvents(existing, incoming) {
  const byId = new Map(existing.map((e) => [e.id, e]));
  for (const e of incoming) {
    const cur = byId.get(e.id);
    if (!cur || e.upd > cur.upd) byId.set(e.id, e);
  }
  return [...byId.values()];
}

import assert from 'node:assert/strict';
import * as L from './logic.js';
import * as F from './format.js';

const t = (d, h = 12, m = 0) => new Date(2026, 11, d, h, m).getTime();
const NOW = t(22, 15);
const solid = (food, ts) => L.makeEvent('feed', ts, { kind: 'solid', food });
const med = (name, ts, dose = 1, unit = 'kvapka') => L.makeEvent('med', ts, { name, dose, unit });
const sleep = (a, b) => L.makeEvent('sleep', a, { end: b });

// parseNumber
assert.equal(L.parseNumber('4,2'), 4.2);
assert.equal(L.parseNumber(' 7.5 '), 7.5);
assert.equal(L.parseNumber('0'), null);
assert.equal(L.parseNumber('-1'), null);
assert.equal(L.parseNumber('abc'), null);
assert.equal(L.parseNumber(''), null);

// makeEvent: valid
assert.ok(L.makeEvent('feed', NOW, { kind: 'bottle', ml: 180 }));
assert.ok(L.makeEvent('feed', NOW, { kind: 'breast', side: 'L', minutes: 12 }));
assert.equal(solid(' Mrkva ', NOW).data.food, 'Mrkva');
assert.ok(L.makeEvent('feed', NOW, { kind: 'solid', food: 'Mrkva', amount: 4, unit: 'lyžičky', reaction: 'bez reakcie' }));
assert.ok(sleep(NOW, null));
assert.ok(L.makeEvent('diaper', NOW, { kind: 'wet' }));
assert.ok(L.makeEvent('measure', NOW, { kg: 7.4, cm: 66 }));
assert.ok(med('Vitamín D', NOW));
assert.ok(L.makeEvent('illness', NOW, { name: 'Nádcha', end: null }));
assert.ok(L.makeEvent('temp', NOW, { c: 37.4 }));

// makeEvent: invalid
assert.equal(L.makeEvent('feed', NOW, { kind: 'bottle', ml: 0 }), null);
assert.equal(L.makeEvent('feed', NOW, { kind: 'bottle', ml: 5000 }), null);
assert.equal(L.makeEvent('feed', NOW, { kind: 'bottle', ml: 'x' }), null);
assert.equal(L.makeEvent('feed', NOW, { kind: 'breast', side: 'X', minutes: 5 }), null);
assert.equal(solid('   ', NOW), null);
assert.equal(L.makeEvent('feed', NOW, { kind: 'solid', food: 'Mrkva', amount: -1, unit: 'g' }), null);
assert.equal(sleep(NOW, NOW - 1), null);
assert.equal(L.makeEvent('diaper', NOW, { kind: 'dry' }), null);
assert.equal(L.makeEvent('measure', NOW, {}), null);
assert.equal(L.makeEvent('measure', NOW, { kg: 41 }), null);
assert.equal(med('', NOW), null);
assert.equal(med('x'.repeat(61), NOW), null);
assert.equal(med('Nurofen', NOW, 0, 'ml'), null);
assert.equal(L.makeEvent('temp', NOW, { c: 50 }), null);
assert.equal(L.makeEvent('nope', NOW, {}), null);
assert.equal(L.makeEvent('diaper', NaN, { kind: 'wet' }), null);

// makeEvent: whitelist and opts
const clean = L.makeEvent('diaper', NOW, { kind: 'wet', evil: 1 }, { id: 'abc', upd: 5 });
assert.deepEqual(clean.data, { kind: 'wet' });
assert.equal(clean.id, 'abc');
assert.equal(clean.upd, 5);

// days
assert.equal(L.dayKey(t(22, 23, 59)), '2026-12-22');
assert.equal(L.isToday(t(21, 23), NOW), false);
assert.equal(L.isToday(t(22, 0, 1), NOW), true);
const g = L.groupByDay([solid('a', t(21)), solid('b', t(22)), solid('c', t(22, 8))]);
assert.deepEqual([...g.keys()].sort(), ['2026-12-21', '2026-12-22']);
assert.equal(g.get('2026-12-22').length, 2);

// runningSleep
const done = sleep(t(22, 9), t(22, 10));
const running = sleep(t(22, 14), null);
assert.equal(L.runningSleep([done, running]), running);
assert.equal(L.runningSleep([done]), undefined);

// recentNames / suggest
const foods = [solid('Mrkva', t(1)), solid('Jablko', t(2)), solid('Ryža', t(3)), solid('mrkva', t(4)), solid('Tekvica', t(5)), solid('Hruška', t(6)), solid('Brokolica', t(7)), solid('Broskyňa', t(8))];
foods.push(L.makeEvent('feed', t(9), { kind: 'bottle', ml: 100 }));
const rec = L.recentNames(foods, 'solid');
assert.equal(rec.length, 5);
assert.deepEqual(rec, ['Broskyňa', 'Brokolica', 'Hruška', 'Tekvica', 'mrkva']);
assert.deepEqual(L.suggest(foods, 'solid', 'bro'), ['Broskyňa', 'Brokolica']);
assert.deepEqual(L.suggest(foods, 'solid', 'broskyna'), ['Broskyňa']);
assert.equal(L.suggest(foods, 'solid', '').length, 7);
const meds = [med('Vitamín D', t(1)), med('Nurofen', t(2), 5, 'ml'), med('Vitamín D', t(3))];
assert.deepEqual(L.suggest(meds, 'med', 'vitamin d'), ['Vitamín D']);
assert.deepEqual(L.recentNames(meds, 'med'), ['Vitamín D', 'Nurofen']);

// lastGiven
assert.equal(L.lastGiven(meds, 'nurofen').data.dose, 5);
assert.equal(L.lastGiven(meds, 'vitamín d').ts, t(3));
assert.equal(L.lastGiven(meds, 'iný'), undefined);

// dailyTotals
const milk = [L.makeEvent('feed', t(22, 8), { kind: 'bottle', ml: 100 }), L.makeEvent('feed', t(22, 12), { kind: 'bottle', ml: 200 }),
  L.makeEvent('feed', t(21, 9), { kind: 'bottle', ml: 300 }), L.makeEvent('feed', t(22, 9), { kind: 'breast', side: 'L', minutes: 10 })];
assert.deepEqual(L.dailyTotals(milk, 'milk', 3, NOW), [
  { key: '2026-12-20', value: 0 }, { key: '2026-12-21', value: 300 }, { key: '2026-12-22', value: 300 }]);
const sl = [sleep(t(22, 10), t(22, 11, 30)), sleep(t(22, 14), null)];
assert.equal(L.dailyTotals(sl, 'sleep', 1, NOW)[0].value, 90);
// a sleep over midnight is split between the days, also when it started before the window
const night = [sleep(t(21, 20), t(22, 6))];
assert.deepEqual(L.dailyTotals(night, 'sleep', 2, NOW).map((d) => d.value), [240, 360]);
assert.equal(L.dailyTotals(night, 'sleep', 1, NOW)[0].value, 360);
assert.deepEqual(L.dailyTotals([sleep(t(20, 23), t(22, 1))], 'sleep', 3, NOW).map((d) => d.value), [60, 1440, 60]);

// wakeWindowMin
const ws = [sleep(t(22, 10), t(22, 11)), sleep(t(22, 13), t(22, 14))];
assert.deepEqual(L.wakeWindowMin(ws, NOW), { current: 60, average: 120 });
assert.deepEqual(L.wakeWindowMin([...ws, sleep(t(22, 14, 30), null)], NOW).current, null);
assert.deepEqual(L.wakeWindowMin([], NOW), { current: null, average: null });
// night wake-ups (wake-up 21:00-06:00) are left out of the day-only average
const nw = [sleep(t(20, 22), t(21, 2)), sleep(t(21, 2, 30), t(21, 6, 30)), sleep(t(21, 9), t(21, 10))];
assert.equal(L.wakeWindowMin(nw, NOW).average, 90);
assert.equal(L.wakeWindowMin(nw, NOW, 'day').average, 150);
assert.equal(L.wakeWindowMin(nw, NOW, 'day').current, L.wakeWindowMin(nw, NOW).current);

// toCsv
assert.equal(L.toCsv([]), 'id,type,time_iso,details');
const csv = L.toCsv([solid('a,b', NOW)]).split('\n');
assert.equal(csv.length, 2);
assert.ok(csv[1].includes('"'));

// export / import
const evs = [solid('Mrkva', t(20)), med('Vitamín D', t(21))];
const round = L.parseImport(L.exportJson(evs));
assert.equal(round.skipped, 0);
assert.deepEqual(round.events, evs);
assert.deepEqual(L.parseImport(L.exportJson([])), { events: [], skipped: 0, profile: {} });
// profile travels with the export; garbage fields are dropped
const prof = { name: 'Adam', birth: '2026-06-22', sex: 'boys' };
assert.deepEqual(L.parseImport(L.exportJson(evs, prof)).profile, prof);
assert.deepEqual(L.parseImport(L.exportJson(evs, { name: '  ', birth: '2026-13-40', sex: 'x' })).profile, {});
assert.equal(L.parseImport(L.exportJson(evs, { name: 'A'.repeat(100) })).profile.name.length, 40);
assert.deepEqual(L.parseImport(JSON.stringify({ app: 'timko', version: 1, events: [] })).profile, {});
assert.ok(L.parseImport('not json').error);
assert.ok(L.parseImport(JSON.stringify({ app: 'other', version: 1, events: [] })).error);
assert.ok(L.parseImport(JSON.stringify({ app: 'timko', version: 2, events: [] })).error);
const mixed = JSON.parse(L.exportJson(evs));
mixed.events.push({ id: 123, type: 'diaper', ts: NOW, upd: 1, data: { kind: 'wet' } });
mixed.events.push({ id: 'x', type: 'feed', ts: 'zajtra', upd: 1, data: { kind: 'bottle', ml: 10 } });
mixed.events.push({ id: 'y', type: 'med', ts: NOW, upd: 1, data: { name: 'z'.repeat(100), dose: 1, unit: 'ml' } });
mixed.events.push(null);
const imp = L.parseImport(JSON.stringify(mixed));
assert.equal(imp.events.length, 2);
assert.equal(imp.skipped, 4);

// mergeEvents
const a = L.makeEvent('diaper', t(20), { kind: 'wet' }, { id: 'a', upd: 1 });
const a2 = L.makeEvent('diaper', t(20), { kind: 'dirty' }, { id: 'a', upd: 2 });
const b = L.makeEvent('diaper', t(21), { kind: 'wet' }, { id: 'b', upd: 1 });
const m = L.mergeEvents([a], [a2, b]);
assert.equal(m.length, 2);
assert.equal(m.find((e) => e.id === 'a').data.kind, 'dirty');
assert.equal(L.mergeEvents([a2], [a]).find((e) => e.id === 'a').data.kind, 'dirty');
assert.equal(L.mergeEvents([a, b], [a, b]).length, 2);

// format.js
assert.equal(F.fmtNum(7.4), '7,4');
assert.equal(F.fmtDur(0), '0 min');
assert.equal(F.fmtDur(59), '59 min');
assert.equal(F.fmtDur(60), '1 h');
assert.equal(F.fmtDur(130), '2 h 10 min');
assert.equal(F.fmtDur(1500), '1 d 1 h');
assert.equal(F.ago(NOW - 30000, NOW), 'práve teraz');
assert.equal(F.ago(NOW - 130 * 60000, NOW), 'pred 2 h 10 min');
assert.match(F.fmtTime(t(22, 14, 20)), /^0?14:20$/);
assert.equal(F.fromLocalInput(F.toLocalInput(t(22, 14, 20))), t(22, 14, 20));
assert.deepEqual(F.describe(L.makeEvent('feed', NOW, { kind: 'bottle', ml: 180 })).sub, '180 ml');
assert.equal(F.describe(solid('Mrkva', NOW)).sub, 'Mrkva');
assert.equal(F.describe(L.makeEvent('feed', NOW, { kind: 'solid', food: 'Mrkva', amount: 4, unit: 'lyžičky' })).sub, 'Mrkva · 4 lyžičky');
assert.equal(F.describe(sleep(NOW, null)).sub, 'prebieha');
assert.equal(F.describe(sleep(NOW - 95 * 60000, NOW)).sub, `1 h 35 min · do ${F.fmtTime(NOW)}`);
assert.equal(F.describe(L.makeEvent('measure', NOW, { kg: 7.4, cm: 66 })).sub, '7,4 kg · 66 cm');
assert.equal(F.describe(L.makeEvent('diaper', NOW, { kind: 'both' })).sub, 'obe');

assert.equal(F.daySpan(t(22, 23), t(22, 1)), 1);
assert.equal(F.daySpan(t(20), t(22)), 3);
assert.equal(F.daysLabel(1), '1 deň');
assert.equal(F.daysLabel(3), '3 dni');
assert.equal(F.daysLabel(7), '7 dní');

console.log('ok');

// release consistency: VERSION matches sw.js, every precached file exists
{
  const fs = await import('node:fs');
  const sw = fs.readFileSync('sw.js', 'utf8');
  assert.equal(sw.match(/const VERSION = '([^']+)'/)[1], fs.readFileSync('VERSION', 'utf8').trim());
  for (const f of [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1])) {
    if (f !== './') assert.ok(fs.existsSync(f), `precache missing: ${f}`);
  }
  console.log('release ok');
}

// teeth
{
  assert.deepEqual(L.makeEvent('tooth', t(22), { tooth: 'dP3' }).data, { tooth: 'dP3' });
  for (const bad of ['xx', 'hP6', 'hP0', 'xP1', 'hX1', '', 5, null]) assert.equal(L.makeEvent('tooth', t(22), { tooth: bad }), null);
  assert.equal(L.TOOTH_KEYS.length, 20);
  const a = L.makeEvent('tooth', t(20), { tooth: 'hP1' }, { id: 'a', upd: 1 });
  const b = L.makeEvent('tooth', t(21), { tooth: 'hP1' }, { id: 'b', upd: 2 });
  const c = L.makeEvent('tooth', t(21), { tooth: 'dL2' }, { id: 'c', upd: 1 });
  const st = L.teethState([a, b, c, sleep(t(22), null)]);
  assert.equal(st.size, 2);
  assert.equal(st.get('hP1').id, 'b');
  assert.equal(F.toothLabel('dP3'), 'dolný pravý očný zub');
  assert.equal(F.toothLabel('hL4'), 'horná ľavá prvá stolička');
  assert.equal(F.toothLabel('dL1'), 'dolný ľavý stredný rezák');
  const d = F.describe(a);
  assert.deepEqual([d.icon, d.title, d.sub], ['tooth', 'Zúbok', 'horný pravý stredný rezák']);
  assert.equal(L.parseImport(L.exportJson([a])).events.length, 1);
  console.log('teeth ok');
}

// norms
{
  const N = await import('./norms.js');
  const at = (y, mo, d) => new Date(y, mo - 1, d, 12).getTime();
  const born = '2026-01-15';
  const ageAt = (months, days = 0) => new Date(2026, 0 + months, 15 + days, 12).getTime();

  assert.equal(N.ageMonths(born, ageAt(0, 20)), 0);
  assert.equal(N.ageMonths(born, ageAt(1, -1)), 0);
  assert.equal(N.ageMonths(born, ageAt(1)), 1);
  assert.equal(N.ageMonths(born, ageAt(12)), 12);
  assert.equal(N.ageDays(born, ageAt(0, 14)), 14);
  for (const bad of [undefined, null, '', 'abc', '2027-01-01']) {
    assert.equal(N.ageMonths(bad, at(2026, 6, 1)), null);
    assert.equal(N.milkRange(bad, at(2026, 6, 1)), null);
    assert.equal(N.sleepRange(bad, at(2026, 6, 1)), null);
  }

  assert.equal(N.milkRange(born, ageAt(0, 13)), null);
  assert.deepEqual(N.milkRange(born, ageAt(0, 14)), { min: 450, max: 800 });
  for (const m of [1, 2]) assert.deepEqual(N.milkRange(born, ageAt(m)), { min: 500, max: 900 });
  for (const m of [3, 5]) assert.deepEqual(N.milkRange(born, ageAt(m)), { min: 850, max: 1000 });
  for (const m of [6, 11]) assert.deepEqual(N.milkRange(born, ageAt(m)), { min: 750, max: 850 });
  assert.equal(N.milkRange(born, ageAt(12)), null);

  for (const m of [0, 3]) assert.equal(N.sleepRange(born, ageAt(m)), null);
  for (const m of [4, 11]) assert.deepEqual(N.sleepRange(born, ageAt(m)), { min: 720, max: 960 });
  for (const m of [12, 23]) assert.deepEqual(N.sleepRange(born, ageAt(m)), { min: 660, max: 840 });
  assert.equal(N.sleepRange(born, ageAt(24)), null);

  const r = { min: 500, max: 900 };
  assert.equal(N.rangeStatus(499, r), 'under');
  assert.equal(N.rangeStatus(500, r), 'in');
  assert.equal(N.rangeStatus(900, r), 'in');
  assert.equal(N.rangeStatus(901, r), 'over');

  const series = [{ value: 600 }, { value: 0 }, { value: 950 }, { value: 500 }];
  assert.deepEqual(N.inRangeDays(series, r), { hit: 2, total: 3 });
  assert.deepEqual(N.inRangeDays([], r), { hit: 0, total: 0 });
  assert.equal(N.dayStatus(400, r, true), 'pending');
  assert.equal(N.dayStatus(400, r, false), 'under');
  assert.equal(N.dayStatus(600, r, true), 'in');
  assert.equal(N.dayStatus(950, r, true), 'over');
  console.log('norms ok');
}

// solids: allergens and multiple foods
{
  const mk = (data) => L.makeEvent('feed', t(22), { kind: 'solid', food: 'mrkva', ...data });
  assert.equal(L.ALLERGENS.length, 14);
  assert.deepEqual(mk({ allergens: ['milk', 'xx', 'eggs', 'milk', 5] }).data.allergens, ['eggs', 'milk']);
  for (const bad of ['eggs', [], ['xx'], null, 5, {}]) assert.deepEqual(mk({ allergens: bad }).data, { kind: 'solid', food: 'mrkva' });
  assert.ok(mk({ food: 'a'.repeat(120) }));
  assert.equal(mk({ food: 'a'.repeat(121) }), null);

  assert.deepEqual(L.splitFoods('mrkva, zemiak'), ['mrkva', 'zemiak']);
  assert.deepEqual(L.splitFoods('jogurt 3,5%'), ['jogurt 3,5%']);
  assert.deepEqual(L.splitFoods(' mrkva, , zemiak '), ['mrkva', 'zemiak']);
  const list = [solid('Mrkva, Zemiak', t(20)), solid('zemiak, Batát', t(21))];
  assert.deepEqual(L.recentNames(list, 'solid'), ['zemiak', 'Batát', 'Mrkva']);

  const e = mk({ allergens: ['eggs', 'milk'] });
  assert.deepEqual(F.describe(e).allergens, ['Vajcia', 'Mlieko']);
  assert.deepEqual(F.describe(mk({})).allergens, []);
  const imported = L.parseImport(JSON.stringify({ app: 'timko', version: 1, events: [{ ...e, data: { ...e.data, allergens: ['xx', 'eggs'] } }] }));
  assert.equal(imported.skipped, 0);
  assert.deepEqual(imported.events[0].data.allergens, ['eggs']);
  console.log('solids ok');
}

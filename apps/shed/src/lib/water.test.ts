import assert from 'node:assert/strict';
import test from 'node:test';
import { readShedData } from './backup.ts';
import { adjustWater, cleanWater, formatWater, fromUnit, MAX_DAY_FL_OZ, stepFlOz, waterFor } from './water.ts';

test('adjusting water never goes below zero or above the cap, and drops empty days', () => {
  let days = adjustWater([], '2026-12-02', 8);
  days = adjustWater(days, '2026-12-02', 8);
  assert.equal(waterFor(days, '2026-12-02'), 16);
  assert.equal(waterFor(days, '2026-12-01'), 0);
  assert.deepEqual(adjustWater(days, '2026-12-02', -100), []);
  assert.deepEqual(adjustWater([], '2026-12-02', -8), []);
  assert.equal(waterFor(adjustWater(days, '2026-12-02', 99999), '2026-12-02'), MAX_DAY_FL_OZ);
});

test('water units convert and format, with a cup as 8 fl oz', () => {
  assert.equal(fromUnit(3, 'cups'), 24);
  assert.equal(fromUnit(20, 'floz'), 20);
  assert.equal(stepFlOz('cups'), 8);
  assert.equal(stepFlOz('floz'), 4);
  assert.equal(formatWater(12, 'cups'), '1.5 cups');
  assert.equal(formatWater(12, 'floz'), '12 fl oz');
});

test('water data rebuilds from known fields, and bad values fall back', () => {
  assert.deepEqual(cleanWater(null).days, []);
  assert.equal(cleanWater('nope').settings.unit, 'cups');
  const w = cleanWater({
    settings: { unit: 'floz', goalFlOz: 64, show: false, collapsed: true, extra: 'dropped' },
    days: [
      { date: '2026-12-02', flOz: 24, extra: 'dropped' },
      { date: '2026-12-01', flOz: 8 },
      { date: '2026-12-01', flOz: 16 },
      { date: 'tomorrow', flOz: 8 },
      { date: '2026-11-30', flOz: -4 },
      { date: '2026-11-29', flOz: Number.NaN },
      { date: '2026-11-28', flOz: 99999 },
      null,
    ],
    __proto__: { polluted: true },
  });
  assert.deepEqual(w.settings, { unit: 'floz', goalFlOz: 64, show: false, collapsed: true });
  assert.deepEqual(w.days, [
    { date: '2026-11-28', flOz: MAX_DAY_FL_OZ },
    { date: '2026-12-01', flOz: 16 },
    { date: '2026-12-02', flOz: 24 },
  ]);
  const bad = cleanWater({ settings: { unit: 'gallons', goalFlOz: -5, show: 'x' } });
  assert.deepEqual(bad.settings, { unit: 'cups', goalFlOz: null, show: true, collapsed: false });
});

test('a backup without water gets the defaults', () => {
  const data = readShedData({ profile: {}, foods: [], log: [], plan: [] });
  assert.deepEqual(data?.water.days, []);
  assert.equal(data?.water.settings.show, true);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { readShedData } from './backup.ts';
import { adjustWater, cleanWater, MAX_DAY_FL_OZ, MAX_GOAL_FL_OZ, parseWaterTotal, setWater, waterFor } from './water.ts';

test('adjusting water never goes below zero or above the cap, and drops empty days', () => {
  let days = adjustWater([], '2026-12-02', 8);
  days = adjustWater(days, '2026-12-02', 8);
  assert.equal(waterFor(days, '2026-12-02'), 16);
  assert.deepEqual(adjustWater(days, '2026-12-02', -100), []);
  assert.equal(waterFor(adjustWater(days, '2026-12-02', 99999), '2026-12-02'), MAX_DAY_FL_OZ);
});

test('typed water totals clamp to 0 through 999, and empty or invalid leaves the total unchanged', () => {
  assert.equal(parseWaterTotal(''), null);
  assert.equal(parseWaterTotal('abc'), null);
  assert.equal(parseWaterTotal('32'), 32);
  assert.equal(parseWaterTotal('0'), 0);
  assert.equal(parseWaterTotal('999'), 999);
  assert.equal(parseWaterTotal('1000'), 999);
  assert.equal(parseWaterTotal('-4'), 0);
  assert.equal(MAX_DAY_FL_OZ, 999);
  assert.equal(MAX_GOAL_FL_OZ, 999);
  assert.equal(waterFor(setWater([], '2026-12-02', 40), '2026-12-02'), 40);
});

test('water data rebuilds from known fields, drops the cups setting, and clamps the cap', () => {
  assert.deepEqual(cleanWater(null).days, []);
  const w = cleanWater({
    settings: { unit: 'floz', goalFlOz: 64, show: false, collapsed: true, extra: 'dropped' },
    days: [
      { date: '2026-12-02', flOz: 24, extra: 'dropped' },
      { date: '2026-12-01', flOz: 8 },
      { date: '2026-11-28', flOz: 99999 },
    ],
  });
  assert.deepEqual(w.settings, { goalFlOz: 64 });
  assert.deepEqual(w.days, [
    { date: '2026-11-28', flOz: MAX_DAY_FL_OZ },
    { date: '2026-12-01', flOz: 8 },
    { date: '2026-12-02', flOz: 24 },
  ]);
});

test('a backup without water gets the defaults', () => {
  const data = readShedData({ profile: {}, foods: [], log: [] });
  assert.deepEqual(data?.water.days, []);
  assert.equal(data?.water.settings.goalFlOz, null);
});

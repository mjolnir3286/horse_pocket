import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_D2_STATS, countD2, countD20Crit, d2Percents, d2Tone, sanitizeD20Crits } from './stats.ts';
import { EMPTY_DATA, sanitizeData, starterData } from './data.ts';

test('d2 stats count 1s and 2s and color by the #250 thresholds', () => {
  let s = EMPTY_D2_STATS;
  assert.equal(d2Tone(s), null);
  assert.equal(d2Percents(s), null);
  for (const v of [1, 2, 1, 2, 1]) s = countD2(s, v);
  assert.deepEqual(s, { ones: 3, twos: 2 });
  assert.equal(d2Tone(s), 'red'); // 3 of 5 = 60/40
  assert.equal(d2Tone({ ones: 49, twos: 51 }), 'green');
  assert.equal(d2Tone({ ones: 48, twos: 52 }), 'amber'); // 4 apart, one not above 48
  assert.equal(d2Tone({ ones: 47, twos: 52 }), 'red'); // about 5.05 apart
  assert.equal(d2Tone({ ones: 19, twos: 21 }), 'red'); // exactly 5 apart
  assert.equal(d2Tone({ ones: 0, twos: 3 }), 'red');
});

test('d20 critical counters count 20s and 1s only and sanitize bad values', () => {
  let c = { successes: 0, failures: 0 };
  for (const v of [20, 1, 7, 20]) c = countD20Crit(c, v);
  assert.deepEqual(c, { successes: 2, failures: 1 });
  assert.deepEqual(sanitizeD20Crits(undefined), { successes: 0, failures: 0 });
  assert.deepEqual(sanitizeD20Crits({ successes: 4, failures: -1, extra: 9 }), { successes: 4, failures: 0 });
  assert.deepEqual(sanitizeD20Crits({ successes: 1.5, failures: '2' }), { successes: 0, failures: 0 });
});

test('saved data from before #250 keeps everything and starts the counters at 0', () => {
  const old = { wheel: ['A'], lists: [{ id: 'l1', name: 'Food', entries: ['Pizza'] }], recent: ['C'], settings: { vibrate: true } };
  assert.deepEqual(sanitizeData(old), { ...old, d20Crits: { successes: 0, failures: 0 } });
  const saved = { ...old, d20Crits: { successes: 3, failures: 2 } };
  assert.deepEqual(sanitizeData(JSON.parse(JSON.stringify(saved))), saved);
  assert.deepEqual(EMPTY_DATA.d20Crits, { successes: 0, failures: 0 });
  assert.deepEqual(starterData().d20Crits, { successes: 0, failures: 0 });
});

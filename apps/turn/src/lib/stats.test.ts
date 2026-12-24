import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_D2_STATS, countD2, countD20Crit, d2FaceLabel, d2Percents, d2StatsLabels, d2Tone, sanitizeD20Crits } from './stats.ts';
import { rollDie, rollGroup } from './dice.ts';
import { scripted } from './testRandom.ts';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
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
  assert.deepEqual(sanitizeData(old), { ...old, d20Crits: { successes: 0, failures: 0 }, slotStats: { pulls: 0, jackpots: 0 } });
  const saved = { ...old, d20Crits: { successes: 3, failures: 2 }, slotStats: { pulls: 0, jackpots: 0 } };
  assert.deepEqual(sanitizeData(JSON.parse(JSON.stringify(saved))), saved);
  assert.deepEqual(EMPTY_DATA.d20Crits, { successes: 0, failures: 0 });
  assert.deepEqual(starterData().d20Crits, { successes: 0, failures: 0 });
});

test('d2 Heads/Tails maps 1 to Heads and 2 to Tails, and keeps numbers when off (#338)', () => {
  assert.equal(d2FaceLabel(1, true), 'Heads');
  assert.equal(d2FaceLabel(2, true), 'Tails');
  assert.equal(d2FaceLabel(1, false), '1');
  assert.equal(d2FaceLabel(2, false), '2');
  assert.equal(d2FaceLabel(3, true), '3');
  assert.deepEqual(d2StatsLabels(true), { ones: 'Heads', twos: 'Tails' });
  assert.deepEqual(d2StatsLabels(false), { ones: '1s', twos: '2s' });
});

test('d2 Heads/Tails is a label only: rolls, stats counts, and saved data are unchanged (#338)', () => {
  assert.equal(rollDie('d2', scripted([0])).value, 1);
  assert.equal(rollDie('d2', scripted([1])).value, 2);
  const group = rollGroup({ d2: 3 }, scripted([0, 1, 1]));
  assert.deepEqual(group.rolls.map((r) => r.value), [1, 2, 2]);
  assert.equal(group.total, 5);
  const stats = countD2(countD2(EMPTY_D2_STATS, 1), 2);
  assert.deepEqual(stats, { ones: 1, twos: 1 });
  assert.ok(!JSON.stringify(EMPTY_DATA).toLowerCase().includes('heads'));
});

test('the Heads/Tails switch is only on the single d2 roll card, starts off, and is not saved (#338)', () => {
  const card = read('../components/RollCard.tsx');
  assert.match(card, /const \[headsTails, setHeadsTails\] = useState\(false\);/);
  assert.match(card, /\{isD2 && \(\s*<div className="roll-card-d2-switches">[\s\S]*<span>Heads\/Tails<\/span>[\s\S]*<span>Stats<\/span>/);
  assert.match(card, /headsTails=\{isD2 && headsTails\}/);
  assert.match(read('../components/RolledDie.tsx'), /roll\.die === 'd2' \? d2FaceLabel\(shown\.value, headsTails\)/);
  for (const file of ['../components/TabletopView.tsx', '../App.tsx', './data.ts', './stores.ts']) {
    assert.doesNotMatch(read(file), /headsTails|Heads\/Tails/, file);
  }
});

test('d100 Slot stats count pulls and jackpots, and sanitize bad values', async () => {
  const { countSlotPull, sanitizeSlotStats, EMPTY_SLOT_STATS } = await import('./stats.ts');
  let stats = { ...EMPTY_SLOT_STATS };
  for (const v of [42, 100, 1, 100]) stats = countSlotPull(stats, v);
  assert.deepEqual(stats, { pulls: 4, jackpots: 2 });
  assert.deepEqual(sanitizeSlotStats(undefined), { pulls: 0, jackpots: 0 });
  assert.deepEqual(sanitizeSlotStats({ pulls: 5, jackpots: 2, extra: 1 }), { pulls: 5, jackpots: 2 });
  assert.deepEqual(sanitizeSlotStats({ pulls: 1, jackpots: 3 }), { pulls: 1, jackpots: 1 });
  assert.deepEqual(sanitizeSlotStats({ pulls: -2, jackpots: '1' }), { pulls: 0, jackpots: 0 });
  // Saved before the Slot mode: everything kept, Slot stats start at 0. Saved Slot stats round-trip.
  const old = { wheel: ['A'], lists: [], recent: [], settings: { vibrate: false }, d20Crits: { successes: 1, failures: 0 } };
  assert.deepEqual(sanitizeData(old), { ...old, slotStats: { pulls: 0, jackpots: 0 } });
  const withSlot = { ...old, slotStats: { pulls: 12, jackpots: 1 } };
  assert.deepEqual(sanitizeData(JSON.parse(JSON.stringify(withSlot))), withSlot);
});

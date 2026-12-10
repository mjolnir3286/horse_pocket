import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DICE,
  expandGroup,
  MAX_GROUP_DICE,
  SIDES,
  changeCount,
  criticalOf,
  formatGroup,
  formatGroupResult,
  groupSize,
  rollDie,
  rollGroup,
  tensLabel,
} from './dice.ts';
import { randomIndex, scripted } from './testRandom.ts';

test('every die rolls 1 to its sides, and reaches every face', () => {
  for (const die of DICE) {
    const seen = new Set<number>();
    for (let i = 0; i < SIDES[die] * 60; i++) {
      const { value } = rollDie(die, randomIndex);
      assert.ok(Number.isInteger(value) && value >= 1 && value <= SIDES[die], `${die} gave ${value}`);
      seen.add(value);
    }
    assert.equal(seen.size, SIDES[die], die);
  }
});

test('a d20 is roughly even', () => {
  const counts = new Array<number>(21).fill(0);
  for (let i = 0; i < 40000; i++) counts[rollDie('d20', randomIndex).value]++;
  for (let face = 1; face <= 20; face++) assert.ok(Math.abs(counts[face] - 2000) < 250, `face ${face}: ${counts[face]}`);
});

test('a d100 is two d10s: tens and ones, with 00 + 0 read as 100', () => {
  assert.deepEqual(rollDie('d100', scripted([4, 7])), { die: 'd100', value: 47, d100: { tens: 4, ones: 7 } });
  assert.deepEqual(rollDie('d100', scripted([0, 0])), { die: 'd100', value: 100, d100: { tens: 0, ones: 0 } });
  assert.equal(rollDie('d100', scripted([0, 5])).value, 5);
  assert.equal(rollDie('d100', scripted([9, 9])).value, 99);
  assert.equal(tensLabel(0), '00');
  assert.equal(tensLabel(9), '90');
});

test('dice map the draw to a face by adding one', () => {
  assert.equal(rollDie('d6', scripted([0])).value, 1);
  assert.equal(rollDie('d6', scripted([5])).value, 6);
  assert.equal(rollDie('d2', scripted([1])).value, 2);
});

test('only a d20 has criticals', () => {
  assert.equal(criticalOf({ die: 'd20', value: 20 }), 'success');
  assert.equal(criticalOf({ die: 'd20', value: 1 }), 'failure');
  assert.equal(criticalOf({ die: 'd20', value: 12 }), null);
  assert.equal(criticalOf({ die: 'd12', value: 12 }), null);
  assert.equal(criticalOf({ die: 'd100', value: 1 }), null);
});

test('changeCount adds and removes dice within 0 and the cap', () => {
  let counts = changeCount({}, 'd6', 1);
  counts = changeCount(counts, 'd6', 1);
  counts = changeCount(counts, 'd8', 1);
  assert.deepEqual(counts, { d6: 2, d8: 1 });
  assert.equal(groupSize(counts), 3);
  counts = changeCount(counts, 'd8', -1);
  assert.deepEqual(counts, { d6: 2 });
  assert.equal(changeCount(counts, 'd4', -1), counts, 'removing a die that is not there changes nothing');
  let full = {};
  for (let i = 0; i < MAX_GROUP_DICE + 3; i++) full = changeCount(full, 'd20', 1);
  assert.equal(groupSize(full), MAX_GROUP_DICE);
  assert.equal(changeCount(full, 'd4', 1), full);
  assert.equal(groupSize(changeCount(full, 'd20', -1)), MAX_GROUP_DICE - 1);
});

test('formatGroup lists dice smallest first', () => {
  assert.equal(formatGroup({ d8: 1, d6: 2 }), '2d6 + 1d8');
  assert.equal(formatGroup({ d100: 1 }), '1d100');
  assert.equal(formatGroup({}), '');
});

test('rollGroup rolls each die once, in order, and totals them', () => {
  const random = scripted([3, 1, 6, 2, 9]);
  const result = rollGroup({ d8: 1, d6: 2, d100: 1 }, random);
  assert.deepEqual(
    result.rolls.map((roll) => [roll.die, roll.value]),
    [
      ['d6', 4],
      ['d6', 2],
      ['d8', 7],
      ['d100', 29],
    ],
  );
  assert.equal(result.total, 42);
  assert.equal(random.used(), 5);
  assert.equal(formatGroupResult(result), '4 + 2 + 7 + 29 = 42');
  assert.equal(formatGroupResult(rollGroup({ d20: 1 }, scripted([13]))), '14');
});

test('the numbers flicker fast, then slow down, and stop before the die settles', async () => {
  const { flickerTimes, FLICKER_END_MS, ROLL_MS } = await import('./animation.ts');
  const times = flickerTimes();
  assert.ok(times.length >= 8, `${times.length} flickers`);
  for (let i = 2; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= times[i - 1] - times[i - 2]);
  assert.ok(times[times.length - 1] < FLICKER_END_MS && FLICKER_END_MS < ROLL_MS);
});

test('expandGroup lists one entry per die, smallest first', () => {
  assert.deepEqual(expandGroup({ d8: 1, d6: 2 }), ['d6', 'd6', 'd8']);
  assert.deepEqual(expandGroup({}), []);
});

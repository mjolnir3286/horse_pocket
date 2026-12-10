import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TURN_ACHIEVEMENTS,
  rollAchievements,
  savedListAchievements,
  spinAchievements,
  wheelAchievements,
} from './achievements.ts';
import type { DieRoll } from './dice.ts';

const d = (die: DieRoll['die'], value: number): DieRoll => ({ die, value });

test('the list has the eight approved achievements, with unique ids', () => {
  assert.equal(TURN_ACHIEVEMENTS.length, 8);
  assert.equal(new Set(TURN_ACHIEVEMENTS.map((a) => a.id)).size, 8);
  assert.deepEqual(
    TURN_ACHIEVEMENTS.map((a) => a.name),
    ['Let It Roll', 'Round We Go', 'Shake It Up', 'Flick', 'Listed', 'Critical Success', 'Critical Failure', 'Fully Loaded']
  );
});

test('any landed roll earns Let It Roll', () => {
  assert.deepEqual(rollAchievements([d('d6', 3)], 'tap'), ['first-roll']);
});

test('a lone d20 showing 20 earns Critical Success, and 1 earns Critical Failure', () => {
  assert.deepEqual(rollAchievements([d('d20', 20)], 'tap'), ['first-roll', 'critical-success']);
  assert.deepEqual(rollAchievements([d('d20', 1)], 'tap'), ['first-roll', 'critical-failure']);
});

test('a lone d20 showing something else earns no crit', () => {
  assert.deepEqual(rollAchievements([d('d20', 19)], 'tap'), ['first-roll']);
  assert.deepEqual(rollAchievements([d('d20', 2)], 'tap'), ['first-roll']);
});

test('a d20 as part of a multi-die roll never earns a crit', () => {
  assert.deepEqual(rollAchievements([d('d20', 20), d('d6', 3)], 'tap'), ['first-roll']);
  assert.deepEqual(rollAchievements([d('d6', 3), d('d20', 1)], 'tap'), ['first-roll']);
  assert.deepEqual(rollAchievements([d('d20', 20), d('d20', 1)], 'tap'), ['first-roll']);
});

test('other single dice showing 1 or their top face earn no crit', () => {
  assert.deepEqual(rollAchievements([d('d12', 1)], 'tap'), ['first-roll']);
  assert.deepEqual(rollAchievements([d('d100', 100)], 'tap'), ['first-roll']);
  assert.deepEqual(rollAchievements([d('d2', 1)], 'tap'), ['first-roll']);
});

test('an empty roll (nothing rolled) earns nothing', () => {
  assert.deepEqual(rollAchievements([], 'tap'), []);
});

test('a shake to roll also earns Shake It Up, and keeps the lone-d20 crit rule', () => {
  assert.deepEqual(rollAchievements([d('d6', 3)], 'shake'), ['first-roll', 'first-shake']);
  assert.deepEqual(rollAchievements([d('d20', 20)], 'shake'), ['first-roll', 'first-shake', 'critical-success']);
  assert.deepEqual(rollAchievements([d('d20', 20), d('d4', 2)], 'shake'), ['first-roll', 'first-shake']);
});

test('a spin earns Round We Go; a swipe spin also earns Flick', () => {
  assert.deepEqual(spinAchievements('button'), ['first-spin']);
  assert.deepEqual(spinAchievements('swipe'), ['first-spin', 'first-swipe']);
});

test('saving a list earns Listed', () => {
  assert.deepEqual(savedListAchievements(), ['first-saved-list']);
});

test('Fully Loaded needs 12 entries on the wheel', () => {
  assert.deepEqual(wheelAchievements(11), []);
  assert.deepEqual(wheelAchievements(12), ['fully-loaded']);
  assert.deepEqual(wheelAchievements(0), []);
});

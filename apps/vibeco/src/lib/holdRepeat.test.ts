import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as a from './actions.ts';
import { HOLD_REPEAT_MS, TIERS } from './config.ts';
import { botRate } from './economy.ts';
import { foundStudio, newGame } from './state.ts';
import type { Bot, GameState } from './types.ts';

const T0 = new Date(2026, 0, 10, 12).getTime();
const emblem = { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 };
const near = (actual: number, expected: number, message?: string) => assert.ok(Math.abs(actual - expected) < 1e-9, message ?? `${actual} != ${expected}`);

function playing(): GameState {
  const s = newGame(T0);
  foundStudio(s, 'Test Labs', emblem, () => 0);
  s.tutorial = -1;
  return s;
}
const bot = (tier: number): Bot => ({ name: 'Byte', tier, ci: 0, skill: null, skillLevel: 0, retrainUntil: 0 });

/** Work one ENTER adds to Write Code on a fresh build (stage gain 1). */
function enterWork(s: GameState, heldRepeat = false): number {
  const before = s.newBars[0]!;
  assert.ok(a.pressEnter(s, 0, T0, heldRepeat));
  return s.newBars[0]! - before;
}

test('bot tiers work 1.5 times as fast, with burn, cooldown and costs unchanged', () => {
  assert.deepEqual(TIERS.map((t) => t.speed), [3, 5.4, 9, 14.4]);
  assert.deepEqual(TIERS.map((t) => t.burn), [0.028, 0.042, 0.063, 0.091]);
  assert.deepEqual(TIERS.map((t) => t.cooldown), [0.3, 0.22, 0.14, 0.08]);
  assert.deepEqual(TIERS.map((t) => [t.clicks, t.shares]), [[0, 0], [1000, 120], [12000, 1200], [100000, 9000]]);
  const s = playing();
  near(botRate(s, bot(0)), 2.1);
});

test('held ENTER repeats 4 times a second, in step with the beat', () => {
  assert.equal(HOLD_REPEAT_MS, 250);
});

test('a held-ENTER repeat does one Free bot beat of work, and single taps keep full value', () => {
  const s = playing();
  near(enterWork(s), 1.09);
  near(enterWork(s, true), 2.1 / 4);
  // Four repeats a second match one Free bot.
  near(a.heldRepeatWork(s) * (1000 / HOLD_REPEAT_MS), botRate(s, bot(0)));
});

test('held-ENTER repeats follow the player\'s Free bot upgrades, not an assigned bot\'s skills', () => {
  const s = playing();
  s.hw.npu = 10;
  s.hw.vram = 5;
  const expected = 3 * (1 + 0.03 * 10) * (1 - 0.3 * (1 - 0.02 * 5));
  near(botRate(s, bot(0)), expected);
  near(a.heldRepeatWork(s), expected / 4);
  s.bots.push({ ...bot(3), skill: 'build', skillLevel: 5 });
  near(a.heldRepeatWork(s), expected / 4);
});

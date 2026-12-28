import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as a from './actions.ts';
import { HOLD_REPEAT_MS, NPU_BONUS, TICKS_PER_SEC, TIERS } from './config.ts';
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

/** Work one ENTER adds to Write Code on a fresh build. */
function enterWork(s: GameState, heldRepeat = false): number {
  const before = s.newBars[0]!;
  assert.ok(a.pressEnter(s, 0, T0, heldRepeat));
  return s.newBars[0]! - before;
}

test('bot tiers use v3 tick units (1 / 1.8 / 3 / 4.8) at 4 ticks/s with burn and costs unchanged', () => {
  assert.equal(TICKS_PER_SEC, 4);
  assert.deepEqual(TIERS.map((t) => t.tickUnits), [1, 1.8, 3, 4.8]);
  assert.deepEqual(TIERS.map((t) => t.burn), [0.028, 0.042, 0.063, 0.091]);
  assert.deepEqual(TIERS.map((t) => [t.clicks, t.shares]), [[0, 0], [1000, 120], [12000, 1200], [100000, 9000]]);
  const s = playing();
  near(botRate(s, bot(0)), 4);
});

test('held ENTER repeats 4 times a second, in step with the beat', () => {
  assert.equal(HOLD_REPEAT_MS, 250);
});

test('single taps and held-ENTER repeats both equal one Free bot base tick (1 unit)', () => {
  const s = playing();
  near(enterWork(s), 1);
  near(enterWork(s, true), 1);
  // Four repeats a second match one base Free bot.
  near(a.heldRepeatWork(s) * (1000 / HOLD_REPEAT_MS), botRate(s, bot(0)));
});

test('bot-only upgrades (NPU and VRAM) speed bots above tapping', () => {
  const s = playing();
  s.hw.npu = 10;
  s.hw.vram = 5;  // Free cooldown 0.30 -> 0.27, average duty 0.73 / 0.70
  near(botRate(s, bot(0)), 4 * (1 + 10 * NPU_BONUS) * (0.73 / 0.7));
  near(a.heldRepeatWork(s), 1);
});

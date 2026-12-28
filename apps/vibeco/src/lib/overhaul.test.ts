import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as a from './actions.ts';
import { v2StageCaps } from './cascade.ts';
import { CHECKIN_TOKENS, HW_DEFS, RETRAIN_TOKENS, STAGE_WEIGHT_STEP, STAGES } from './config.ts';
import { decodeSave, encodeSave } from './data.ts';
import { bucketCycles, bucketFraction, hwCost, promptTokens, stageGains, tankSize } from './economy.ts';
import { catchUp, checkIn, tick } from './engine.ts';
import { foundStudio, newGame } from './state.ts';
import type { GameState } from './types.ts';

const T0 = new Date(2026, 0, 10, 12).getTime();
const HOUR = 3600_000;
const emblem = { shape: 0, frame: 0, glyph: 0, color: 0, back: 9 };
const input = { name: 'BitCalc', genre: 'tool' as const, accent: 0, emblem };
const still = { rng: () => 0.5, noIncome: true } as const;

function shipped(): GameState {
  const s = newGame(T0);
  foundStudio(s, 'Test Labs', emblem, () => 0);
  while (a.pressEnter(s, 0, T0));
  a.shipApp(s, input, T0, () => 0);
  s.tutorial = -1;
  a.toggleAssign(s, 0, 0);
  return s;
}

test('stage upgrades add +0.0025 weight per level to only that stage and cap at 1.00', () => {
  assert.equal(STAGE_WEIGHT_STEP, 0.0025);
  const s = shipped();
  assert.deepEqual(stageGains(s, []), STAGES.map((st) => st.weight));
  s.stageLevels[2] = 4; // Commit: 0.90 + 4 * 0.0025 = 0.91
  assert.ok(Math.abs(stageGains(s, [])[2]! - 0.91) < 1e-9);
  s.stageLevels[2] = 40; // hits cap 1.00
  assert.ok(Math.abs(stageGains(s, [])[2]! - 1.0) < 1e-9);
  s.stageLevels[2] = 999; // still capped at 1.00
  assert.ok(Math.abs(stageGains(s, [])[2]! - 1.0) < 1e-9);
  assert.equal(stageGains(s, [])[1], STAGES[1]!.weight);
});

test('the console log emits user flavor lines and ready/shipped events', () => {
  const s = newGame(T0);
  foundStudio(s, 'Test Labs', emblem, () => 0);
  let t = T0;
  while (a.pressEnter(s, 0, t)) t += 400;
  assert.ok(s.log.length >= 2, 'logged user activity lines');
  assert.ok(s.log.some((l) => l.includes('ready to ship')));
  a.shipApp(s, input, t, () => 0);
  assert.ok(s.log.some((l) => l.includes('shipped')));
});

test('the Daily Usage Reset refills at local midnight and nothing trickles in between', () => {
  const s = shipped();
  s.bots[0]!.ci = null;
  s.tokens = 50;
  tick(s, 3600, T0, still);
  assert.equal(s.tokens, 50, 'no trickle');
  const midnight = new Date(2026, 0, 11, 0, 0, 1).getTime();
  tick(s, 1, midnight, still);
  assert.equal(s.tokens, 400);
  assert.equal(s.tokenDay, '2026-01-11');
  s.tokens = 10;
  tick(s, 1, midnight + 60_000, still);
  assert.equal(s.tokens, 10, 'once per day');
  tick(s, 1, midnight - 2 * 24 * HOUR, still);
  assert.equal(s.tokenDay, '2026-01-11', 'a clock set back does not reset');
  assert.ok(s.log.some((l) => l.startsWith('Daily usage reset')));
});

test('bots stop at 0 Tokens and wait for a prompt before resuming', () => {
  const s = shipped();
  s.tokens = 3;
  for (let i = 0; i < 120; i++) tick(s, 1, T0 + i * 1000, still);
  assert.equal(s.tokens, 0);
  assert.equal(s.tokenPause, true);
  const bars = [...s.apps[0]!.bars];
  s.tokens = promptTokens(s) - 1;
  tick(s, 5, T0 + 200_000, still);
  assert.deepEqual(s.apps[0]!.bars, bars, 'still paused below the prompt');
  s.tokens = promptTokens(s);
  tick(s, 5, T0 + 210_000, still);
  assert.equal(s.tokenPause, false);
  assert.notDeepEqual(s.apps[0]!.bars, bars);
});

const away = (s: GameState, from: number, ms: number) => {
  s.lastSeen = from;
  s.maxSeen = from;
  return catchUp(s, from + ms)!;
};

test('away 30 minutes with Tokens left on the same day keeps bots assigned', () => {
  const s = shipped();
  s.tokens = 400;
  const summary = away(s, T0, 30 * 60_000);
  assert.equal(summary.outOfTokens, false);
  assert.equal(summary.unassigned, 0);
  assert.equal(s.bots[0]!.ci, 0);
  assert.ok(!s.log.some((l) => l.startsWith('Session ended')));
  const quick = shipped();
  away(quick, T0, 30_000);
  assert.equal(quick.bots[0]!.ci, 0, 'a quick switch keeps assignments');
});

test('away a few hours with Tokens left on the same day keeps bots assigned', () => {
  const s = shipped();
  s.hw.tokenLimit = 60;
  s.tokens = 9000;
  const summary = away(s, T0, 3 * HOUR);
  assert.equal(summary.outOfTokens, false);
  assert.equal(s.bots[0]!.ci, 0);
});

test('bots are unassigned when they ran out of Tokens while away', () => {
  const s = shipped();
  s.tokens = 5;
  const summary = away(s, T0, 3 * HOUR);
  assert.equal(summary.outOfTokens, true);
  assert.equal(summary.unassigned, 1);
  assert.equal(s.bots[0]!.ci, null);
  assert.ok(s.log.some((l) => l === 'Session ended: 1 bot unassigned'));
});

test('bots are unassigned when the offline cap was reached', () => {
  const s = shipped();
  const start = new Date(2026, 0, 10, 0, 30).getTime();
  s.tokenDay = '2026-01-10';
  s.hw.tokenLimit = 60;
  s.tokens = 9000;
  const summary = away(s, start, 13 * HOUR);
  assert.equal(summary.capped, true);
  assert.equal(s.bots[0]!.ci, null);
});

test('bots are unassigned when a Daily Usage Reset happened while away', () => {
  const s = shipped();
  const start = new Date(2026, 0, 10, 23, 0).getTime();
  s.tokenDay = '2026-01-10';
  s.hw.tokenLimit = 60;
  s.tokens = 9000;
  const summary = away(s, start, 2 * HOUR);
  assert.equal(summary.capped, false);
  assert.equal(summary.unassigned, 1);
  assert.equal(s.bots[0]!.ci, null);
});

test('Auto-Assign places idle bots on open builds', () => {
  const s = shipped();
  s.qol.autoAssign = true;
  s.bots[0]!.ci = null;
  assert.equal(a.autoAssign(s, T0), 1);
  assert.equal(s.bots[0]!.ci, 0);
  assert.equal(a.autoAssign(s, T0), 0);
});

test('hardware multipliers buy several vertical levels and milestones stay single', () => {
  const s = shipped();
  s.shares = 1e9;
  let cost = 0;
  for (let i = 0; i < 5; i++) cost += hwCost(s, 'clock', i)!;
  const before = s.shares;
  assert.ok(a.buyHardware(s, 'clock', 5));
  assert.equal(s.hw.clock, 5);
  assert.equal(before - s.shares, cost);
  s.shares = 1e15;
  assert.ok(a.buyHardware(s, 'clock', 'max'));
  assert.equal(s.hw.clock, HW_DEFS.clock.max, 'MAX stops at the cap');
  s.hw.clock = HW_DEFS.clock.max;
  s.shares = 1e9;
  assert.ok(a.buyHardware(s, 'parallel', 5));
  assert.equal(s.hw.parallel, 1, 'horizontal milestones buy one');
});

test('a 0.2.0 save keeps its bar fractions and loads the new fields', () => {
  const s = shipped();
  const old = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
  delete old.pipeline;
  delete old.tokenDay;
  delete old.qol;
  delete old.log;
  const caps = v2StageCaps(40);
  (old.apps as { bars: number[] }[])[0]!.bars = caps.map((c) => c / 2);
  const blob = encodeSave(old as unknown as GameState);
  // encodeSave stamps pipeline 3, so rebuild an old blob by hand.
  const body = blob.split('.')[1]!;
  const json = JSON.parse(Buffer.from(body, 'base64').toString()) as Record<string, unknown>;
  delete json.pipeline;
  const raw = Buffer.from(JSON.stringify(json)).toString('base64');
  let h = 0x811c9dc5;
  for (const ch of 'vibeco:' + raw) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  const loaded = decodeSave('VC1.' + raw + '.' + (h >>> 0).toString(16).padStart(8, '0'))!;
  assert.ok(loaded);
  assert.ok(Math.abs(bucketFraction(loaded, 'app1') - 0.5) < 1e-3);
  assert.equal(loaded.apps[0]!.cycles, Math.floor(0.5 * bucketCycles(loaded, 'app1')));
  assert.equal(loaded.qol.autoAssign, false);
  assert.equal(loaded.tokenDay, '2026-01-10');
});

test('the Daily Usage Reset refills the full tank and never takes Tokens away', () => {
  const s = shipped();
  s.bots[0]!.ci = null;
  s.tokens = 20;
  const midnight = new Date(2026, 0, 11, 0, 0, 1).getTime();
  tick(s, 1, midnight, still);
  assert.equal(s.tokens, tankSize(s));
  assert.equal(s.tokens, 400);
  s.tokens = 650;
  tick(s, 1, midnight + 24 * HOUR, still);
  assert.equal(s.tokens, 650, 'a higher balance is kept');
});

test('the Daily Usage Reset fills the tank to exactly its max, whatever Billing Cycle is', () => {
  const s = shipped();
  s.bots[0]!.ci = null;
  s.hw.billing = 10;
  s.tokens = 0;
  tick(s, 1, new Date(2026, 0, 11, 0, 0, 1).getTime(), still);
  assert.equal(s.tokens, tankSize(s));
  s.tokens = tankSize(s) + 50;
  tick(s, 1, new Date(2026, 0, 12, 0, 0, 1).getTime(), still);
  assert.equal(s.tokens, tankSize(s) + 50, 'never lowers Tokens already above the tank');
});

test('Billing Cycle boosts the daily check-in grant by 3% per level, even past the tank', () => {
  const s = shipped();
  s.tutorial = -1;
  s.hw.billing = 10;
  s.tokens = tankSize(s);
  const got = checkIn(s, new Date(2026, 0, 11, 9).getTime());
  assert.equal(got, Math.round(CHECKIN_TOKENS[0]! * 1.3));
  assert.ok(s.tokens > tankSize(s));
});

test('one Free bot burns about 400 Tokens in about 4 hours, and two in about 2 hours', () => {
  const hours = (bots: number) => {
    const s = shipped();
    s.hw.seats = 1;
    if (bots === 2) s.bots.push({ name: 'Pip', tier: 0, ci: 0, skill: null, skillLevel: 0, retrainUntil: 0 });
    s.hw.nodes = 1;
    s.tokens = 400;
    let t = 0;
    while (s.tokens > 0 && t < 12 * 3600) {
      tick(s, 10, T0 + t * 1000, still);
      t += 10;
    }
    return t / 3600;
  };
  const one = hours(1);
  const two = hours(2);
  assert.ok(one > 3.6 && one < 4.4, 'one bot hours: ' + one);
  assert.ok(two > 1.8 && two < 2.2, 'two bots hours: ' + two);
});

test('the daily check-in always adds its Tokens, even past the tank', () => {
  const s = shipped();
  s.tokens = 400;
  assert.equal(checkIn(s, T0), 100);
  assert.equal(s.tokens, 500);
  assert.equal(checkIn(s, T0 + HOUR), 0, 'once per day');
});

test('packs can be bought up to the tank and not beyond it', () => {
  const s = shipped();
  s.clicks = 1e6;
  s.tokens = 350;
  assert.equal(a.cashIn(s, 'clicks', T0), true);
  assert.equal(s.tokens, 400);
  assert.equal(a.cashIn(s, 'clicks', T0), false, 'a pack that would pass the ceiling is blocked');
  assert.equal(s.tokens, 400);
  s.hw.billing = 10; // Billing Cycle no longer raises the ceiling
  assert.equal(a.cashIn(s, 'clicks', T0), false);
  assert.equal(s.tokens, 400);
});

test('Spike Sniper respects the same ceiling', () => {
  const s = shipped();
  s.autoCashUnlocked = true;
  s.autoCashOn = true;
  s.qol.spikeSniper = true;
  s.spikeSniperOn = true;
  s.clicks = 1e6;
  s.shares = 1e6;
  s.hw.billing = 10; // ceiling is the tank, 400
  s.tokens = 300;
  s.market.blipUntil = T0 + 60_000;
  s.market.blipValue = 1.3;
  tick(s, 1, T0, { rng: () => 0.5, noIncome: true, noBots: true });
  assert.ok(s.tokens > 300, 'buys during a spike');
  assert.ok(s.tokens <= 400 + 1e-9, 'stays within the tank: ' + s.tokens);
  assert.ok(s.tokens + 65 > 400, 'stopped once the next pack would not fit: ' + s.tokens);
});

test('retraining costs 50 Tokens', () => {
  const s = shipped();
  s.stageLevels = [60, 60, 60, 60, 60, 60, 60, 60];
  s.clicks = s.shares = 1000;
  assert.ok(a.trainSkill(s, 0, 'front'));
  s.tokens = 50;
  assert.ok(a.retrain(s, 0, 'build', T0));
  assert.equal(s.tokens, 0);
  assert.equal(RETRAIN_TOKENS, 50);
});

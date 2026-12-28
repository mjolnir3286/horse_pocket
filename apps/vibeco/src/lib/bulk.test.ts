import assert from 'node:assert/strict';
import test from 'node:test';
import * as a from './actions.ts';
import { BUY_MULTS, formatBuyMult, nextBuyMult, parseBuyMult, quoteBulk } from './bulk.ts';
import { HW_DEFS, stageMaxLevel } from './config.ts';
import { formatNumber, hwCost, stageCost } from './economy.ts';
import { newGame } from './state.ts';

const T0 = Date.UTC(2026, 6, 1, 12, 0, 0);

test('multiplier cycle covers ×1, ×2, ×5, ×10, ×100, MAX and wraps', () => {
  assert.deepEqual(BUY_MULTS, [1, 2, 5, 10, 100, 'max']);
  let m = BUY_MULTS[0];
  const seen = [formatBuyMult(m)];
  for (let i = 0; i < BUY_MULTS.length; i++) {
    m = nextBuyMult(m);
    seen.push(formatBuyMult(m));
  }
  assert.deepEqual(seen, ['×1', '×2', '×5', '×10', '×100', 'MAX', '×1']);
});

test('parseBuyMult migrates legacy buyTen saves and rejects invalid values', () => {
  assert.equal(parseBuyMult(undefined, false), 1);
  assert.equal(parseBuyMult(undefined, true), 10);
  assert.equal(parseBuyMult(100, false), 100);
  assert.equal(parseBuyMult('max', true), 'max');
  assert.equal(parseBuyMult(25, true), 10);
});

test('Stage ×10 is atomic: cannot be bought when Clicks are short of the 10-level total', () => {
  const s = newGame(T0);
  const max = stageMaxLevel(6); // Debug has 260 levels
  s.stageLevels[6] = 137;
  let total10 = 0;
  for (let lv = 137; lv < 147; lv++) total10 += stageCost(6, lv);
  s.clicks = total10 - 1;
  const q = quoteBulk(137, max, s.clicks, 10, (lv) => stageCost(6, lv));
  assert.equal(q.cost, total10);
  assert.equal(q.can, false);
  assert.equal(q.count, 0);
  assert.equal(a.buyStage(s, 6, 10), false);
  assert.equal(s.stageLevels[6], 137);
  assert.equal(s.clicks, total10 - 1);
  assert.ok(formatNumber(total10).length > 0);
});

test('Stage ×10 is disabled when Clicks only cover 4 levels, while MAX buys those 4 levels', () => {
  const s = newGame(T0);
  const max = stageMaxLevel(2);
  s.stageLevels[2] = 14;
  let cost4 = 0;
  for (let lv = 14; lv < 18; lv++) cost4 += stageCost(2, lv);
  const cost5 = cost4 + stageCost(2, 18);
  s.clicks = cost4 + Math.min(8, cost5 - cost4 - 1);

  const q10 = quoteBulk(14, max, s.clicks, 10, (lv) => stageCost(2, lv));
  assert.equal(q10.can, false);
  assert.equal(a.buyStage(s, 2, 10), false);
  assert.equal(s.stageLevels[2], 14);

  const qMax = quoteBulk(14, max, s.clicks, 'max', (lv) => stageCost(2, lv));
  assert.equal(qMax.can, true);
  assert.equal(qMax.count, 4);
  assert.equal(qMax.cost, cost4);
  assert.equal(a.buyStage(s, 2, 'max'), true);
  assert.equal(s.stageLevels[2], 18);
});

test('Fixed ×N buys exact N levels at the exact cost boundary and rejects 1 short', () => {
  const max = stageMaxLevel(6); // Debug: 260 levels
  for (const mult of [1, 2, 5, 10, 100] as const) {
    const s = newGame(T0);
    let exact = 0;
    for (let n = 0; n < mult; n++) exact += stageCost(6, n);

    s.clicks = exact - 1;
    assert.equal(quoteBulk(0, max, s.clicks, mult, (lv) => stageCost(6, lv)).can, false);
    assert.equal(a.buyStage(s, 6, mult), false);
    assert.equal(s.stageLevels[6], 0);
    assert.equal(s.clicks, exact - 1);

    s.clicks = exact;
    const q = quoteBulk(0, max, s.clicks, mult, (lv) => stageCost(6, lv));
    assert.equal(q.can, true);
    assert.equal(q.count, mult);
    assert.equal(q.cost, exact);
    assert.equal(a.buyStage(s, 6, mult), true);
    assert.equal(s.stageLevels[6], mult);
    assert.equal(s.clicks, 0);
  }
});

test('Fixed ×N is disabled and buys nothing when fewer than N levels remain below cap', () => {
  const s = newGame(T0);
  const max = stageMaxLevel(6); // 260
  s.stageLevels[6] = max - 50;
  s.clicks = 1e15;
  const q100 = quoteBulk(max - 50, max, s.clicks, 100, (lv) => stageCost(6, lv));
  assert.equal(q100.can, false);
  assert.equal(q100.exceedsCap, true);
  assert.equal(q100.cost, null);
  assert.equal(a.buyStage(s, 6, 100), false);
  assert.equal(s.stageLevels[6], max - 50);

  // MAX still buys the remaining 50 levels up to cap.
  const qMax = quoteBulk(max - 50, max, s.clicks, 'max', (lv) => stageCost(6, lv));
  assert.equal(qMax.can, true);
  assert.equal(qMax.count, 50);
  assert.equal(a.buyStage(s, 6, 'max'), true);
  assert.equal(s.stageLevels[6], max);

  // At cap, every multiplier is atMax and disabled.
  const qDone = quoteBulk(max, max, s.clicks, 1, (lv) => stageCost(6, lv));
  assert.equal(qDone.atMax, true);
  assert.equal(qDone.can, false);
  assert.equal(qDone.cost, null);
});

test('Hardware ×5/×10/×100 are atomic, cap-safe, and MAX buys all affordable', () => {
  const s = newGame(T0);
  const c1 = hwCost(s, 'clock', 0)!;
  let c5 = 0;
  for (let n = 0; n < 5; n++) c5 += hwCost(s, 'clock', n)!;

  // Afford 1 level but not 5: ×5 must be disabled and buy nothing.
  s.shares = c1;
  const q5 = quoteBulk(0, HW_DEFS.clock.max, s.shares, 5, (lv) => hwCost(s, 'clock', lv));
  assert.equal(q5.can, false);
  assert.equal(q5.cost, c5);
  assert.equal(a.buyHardware(s, 'clock', 5), false);
  assert.equal(s.hw.clock, 0);
  assert.equal(s.shares, c1);

  // With exact c5, ×5 succeeds.
  s.shares = c5;
  assert.equal(a.buyHardware(s, 'clock', 5), true);
  assert.equal(s.hw.clock, 5);
  assert.equal(s.shares, 0);

  // Fewer than 10 remaining: ×10 disabled, MAX buys remaining.
  s.hw.clock = HW_DEFS.clock.max - 4;
  s.shares = 1e15;
  assert.equal(a.buyHardware(s, 'clock', 10), false);
  assert.equal(s.hw.clock, HW_DEFS.clock.max - 4);
  assert.equal(a.buyHardware(s, 'clock', 'max'), true);
  assert.equal(s.hw.clock, HW_DEFS.clock.max);

  // Horizontal milestones still buy 1 even under ×10 or MAX.
  s.shares = 1e9;
  assert.equal(a.buyHardware(s, 'parallel', 10), true);
  assert.equal(s.hw.parallel, 1);
  assert.equal(a.buyHardware(s, 'parallel', 'max'), true);
  assert.equal(s.hw.parallel, 2);
});

test('MAX with 0 affordable shows 1-level cost, is disabled, and buys nothing', () => {
  const s = newGame(T0);
  s.clicks = stageCost(0, 0) - 1;
  const q = quoteBulk(0, stageMaxLevel(6), s.clicks, 'max', (lv) => stageCost(0, lv));
  assert.equal(q.can, false);
  assert.equal(q.count, 0);
  assert.equal(q.cost, stageCost(0, 0));
  assert.equal(a.buyStage(s, 6, 'max'), false);
  assert.equal(s.stageLevels[6], 0);
});

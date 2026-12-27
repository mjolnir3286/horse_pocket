import assert from 'node:assert/strict';
import test from 'node:test';
import * as a from './actions.ts';
import { BUY_MULTS, formatBuyMult, nextBuyMult, parseBuyMult, quoteBulk } from './bulk.ts';
import { HW_DEFS, STAGE_UPGRADE_MAX } from './config.ts';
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

test('Stage ×10 is atomic: 60.3K upgrade cannot be bought with 50,500 Clicks', () => {
  const s = newGame(T0);
  s.stageLevels[0] = 137;
  s.clicks = 50_500;
  const q = quoteBulk(137, STAGE_UPGRADE_MAX, s.clicks, 10, (lv) => stageCost(0, lv));
  assert.equal(formatNumber(q.cost!), '60.3K');
  assert.equal(q.can, false);
  assert.equal(q.count, 0);
  assert.equal(a.buyStage(s, 0, 10), false);
  assert.equal(s.stageLevels[0], 137);
  assert.equal(s.clicks, 50_500);
});

test('Stage ×10 is disabled at 94 Clicks for Commit Lv.14 (253), while MAX buys 4 levels for 86', () => {
  const s = newGame(T0);
  s.stageLevels[2] = 14;
  s.clicks = 94;

  const q10 = quoteBulk(14, STAGE_UPGRADE_MAX, s.clicks, 10, (lv) => stageCost(2, lv));
  assert.equal(q10.cost, 253);
  assert.equal(q10.can, false);
  assert.equal(a.buyStage(s, 2, 10), false);
  assert.equal(s.stageLevels[2], 14);
  assert.equal(s.clicks, 94);

  const qMax = quoteBulk(14, STAGE_UPGRADE_MAX, s.clicks, 'max', (lv) => stageCost(2, lv));
  assert.equal(qMax.can, true);
  assert.equal(qMax.count, 4);
  assert.equal(qMax.cost, 86);
  assert.equal(a.buyStage(s, 2, 'max'), true);
  assert.equal(s.stageLevels[2], 18);
  assert.equal(s.clicks, 8);
});

test('Fixed ×N buys exact N levels at the exact cost boundary and rejects 1 short', () => {
  for (const mult of [1, 2, 5, 10, 100] as const) {
    const s = newGame(T0);
    let exact = 0;
    for (let n = 0; n < mult; n++) exact += stageCost(0, n);

    s.clicks = exact - 1;
    assert.equal(quoteBulk(0, STAGE_UPGRADE_MAX, s.clicks, mult, (lv) => stageCost(0, lv)).can, false);
    assert.equal(a.buyStage(s, 0, mult), false);
    assert.equal(s.stageLevels[0], 0);
    assert.equal(s.clicks, exact - 1);

    s.clicks = exact;
    const q = quoteBulk(0, STAGE_UPGRADE_MAX, s.clicks, mult, (lv) => stageCost(0, lv));
    assert.equal(q.can, true);
    assert.equal(q.count, mult);
    assert.equal(q.cost, exact);
    assert.equal(a.buyStage(s, 0, mult), true);
    assert.equal(s.stageLevels[0], mult);
    assert.equal(s.clicks, 0);
  }
});

test('Fixed ×N is disabled and buys nothing when fewer than N levels remain below cap', () => {
  const s = newGame(T0);
  s.stageLevels[0] = 150;
  s.clicks = 1e15;
  const q100 = quoteBulk(150, STAGE_UPGRADE_MAX, s.clicks, 100, (lv) => stageCost(0, lv));
  assert.equal(q100.can, false);
  assert.equal(q100.exceedsCap, true);
  assert.equal(q100.cost, null);
  assert.equal(a.buyStage(s, 0, 100), false);
  assert.equal(s.stageLevels[0], 150);

  // MAX still buys the remaining 50 levels up to cap.
  const qMax = quoteBulk(150, STAGE_UPGRADE_MAX, s.clicks, 'max', (lv) => stageCost(0, lv));
  assert.equal(qMax.can, true);
  assert.equal(qMax.count, 50);
  assert.equal(a.buyStage(s, 0, 'max'), true);
  assert.equal(s.stageLevels[0], STAGE_UPGRADE_MAX);

  // At cap, every multiplier is atMax and disabled.
  const qDone = quoteBulk(STAGE_UPGRADE_MAX, STAGE_UPGRADE_MAX, s.clicks, 1, (lv) => stageCost(0, lv));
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
  const q = quoteBulk(0, STAGE_UPGRADE_MAX, s.clicks, 'max', (lv) => stageCost(0, lv));
  assert.equal(q.can, false);
  assert.equal(q.count, 0);
  assert.equal(q.cost, stageCost(0, 0));
  assert.equal(a.buyStage(s, 0, 'max'), false);
  assert.equal(s.stageLevels[0], 0);
});

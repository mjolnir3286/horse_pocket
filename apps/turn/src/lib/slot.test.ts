import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LEVER_THRESHOLD,
  SLOT_JACKPOT_BEAT_MS,
  SLOT_SETTLE_MS,
  SLOT_STOP_ORDER,
  isJackpot,
  leverPulled,
  rollSlot,
  slotDigits,
  slotEndMs,
  slotStopTimes,
} from './slot.ts';
import { scripted } from './testRandom.ts';

test('d100 results split into three digits, 001 to 100', () => {
  assert.deepEqual(slotDigits(1), { hundreds: 0, tens: 0, ones: 1 });
  assert.deepEqual(slotDigits(9), { hundreds: 0, tens: 0, ones: 9 });
  assert.deepEqual(slotDigits(10), { hundreds: 0, tens: 1, ones: 0 });
  assert.deepEqual(slotDigits(42), { hundreds: 0, tens: 4, ones: 2 });
  assert.deepEqual(slotDigits(99), { hundreds: 0, tens: 9, ones: 9 });
  assert.deepEqual(slotDigits(100), { hundreds: 1, tens: 0, ones: 0 });
  for (let v = 1; v <= 100; v++) {
    const d = slotDigits(v);
    assert.equal(d.hundreds * 100 + d.tens * 10 + d.ones, v);
    assert.ok(d.hundreds === 0 || d.hundreds === 1);
  }
});

test('the slot rolls a fair d100 from two d10 draws, 00 + 0 reading 100', () => {
  const seen = new Set<number>();
  for (let tens = 0; tens < 10; tens++) {
    for (let ones = 0; ones < 10; ones++) {
      const res = rollSlot(scripted([tens, ones]));
      seen.add(res.value);
      assert.equal(res.roll.die, 'd100');
      assert.equal(res.roll.value, res.value);
      assert.deepEqual(res.roll.d100, { tens, ones });
      assert.equal(res.digits.hundreds * 100 + res.digits.tens * 10 + res.digits.ones, res.value);
    }
  }
  assert.equal(seen.size, 100);
  assert.ok(seen.has(1) && seen.has(100));
  assert.deepEqual(rollSlot(scripted([0, 0])).digits, { hundreds: 1, tens: 0, ones: 0 });
});

test('reels stop right to left: ones, then tens, then hundreds', () => {
  assert.deepEqual(SLOT_STOP_ORDER, ['ones', 'tens', 'hundreds']);
  for (const v of [1, 7, 42, 90, 99]) {
    const t = slotStopTimes(v);
    assert.ok(t.ones < t.tens && t.tens < t.hundreds, String(v));
  }
});

test('a normal roll finishes in about 1.7 s', () => {
  assert.equal(slotEndMs(42), 1700);
  assert.equal(SLOT_SETTLE_MS, 300);
});

test('100 is the jackpot, and the hundreds reel waits a beat when ones and tens land on 0', () => {
  assert.equal(isJackpot(100), true);
  for (const v of [1, 10, 50, 99]) assert.equal(isJackpot(v), false);
  const normal = slotStopTimes(42);
  const jackpot = slotStopTimes(100);
  assert.equal(jackpot.ones, normal.ones);
  assert.equal(jackpot.tens, normal.tens);
  assert.equal(jackpot.hundreds, normal.hundreds + SLOT_JACKPOT_BEAT_MS);
  assert.equal(slotEndMs(100), 2050);
  // Only 100 shows 0 on both ones and tens.
  for (let v = 1; v < 100; v++) {
    const d = slotDigits(v);
    assert.ok(!(d.ones === 0 && d.tens === 0), String(v));
  }
});

test('the lever pulls once dragged past the threshold', () => {
  assert.equal(leverPulled(0), false);
  assert.equal(leverPulled(LEVER_THRESHOLD - 0.01), false);
  assert.equal(leverPulled(LEVER_THRESHOLD), true);
  assert.equal(leverPulled(1), true);
});

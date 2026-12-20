import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_ENTRIES, SWIPE_MIN_PX, buildSlices, pickSpin, repeatsFor, sliceAtPointer, spinRotation, swipeSpinDirection } from './spinner.ts';
import { randomIndex, scripted } from './testRandom.ts';

test('short lists repeat to at least 6 slices; longer ones appear once', () => {
  assert.deepEqual(
    [2, 3, 4, 5, 6, 7, MAX_ENTRIES].map((n) => buildSlices(n).length),
    [6, 6, 8, 10, 6, 7, MAX_ENTRIES],
  );
  assert.equal(repeatsFor(0), 0);
});

test('slices alternate, so an entry never sits next to itself, even across the top', () => {
  for (let n = 2; n <= MAX_ENTRIES; n++) {
    const slices = buildSlices(n);
    slices.forEach((entry, i) => assert.notEqual(entry, slices[(i + 1) % slices.length], `n=${n} slice ${i}`));
    for (let e = 0; e < n; e++) assert.equal(slices.filter((s) => s === e).length, repeatsFor(n));
  }
});

test('pickSpin picks the winner first, then one of its slices', () => {
  // 3 entries repeat twice: slices are 0 1 2 0 1 2. Winner 2, second copy, middle of the slice.
  const pick = pickSpin(3, scripted([2, 1, 35]));
  assert.deepEqual(pick, { entry: 2, slice: 5, offset: 0.5 });
  assert.equal(buildSlices(3)[pick.slice], pick.entry);
});

test('repeats never change the odds: each entry wins about equally often', () => {
  const n = 4;
  const wins = new Array<number>(n).fill(0);
  for (let i = 0; i < 40000; i++) {
    const pick = pickSpin(n, randomIndex);
    assert.equal(buildSlices(n)[pick.slice], pick.entry);
    assert.ok(pick.offset >= 0.15 && pick.offset <= 0.85);
    wins[pick.entry]++;
  }
  for (const count of wins) assert.ok(Math.abs(count - 10000) < 500, `wins: ${wins.join(', ')}`);
});

// Floating-point noise can put a spin of exactly 5 turns a hair under 1800 (e.g. 1799.9999999999995).
const TURN_EPSILON = 1e-6;

test('the wheel stops with the pointer on the picked slice, after the extra turns', () => {
  for (const count of [6, 7, 8, 12]) {
    let rotation = 0;
    for (let i = 0; i < 50; i++) {
      const pick = pickSpin(count, randomIndex);
      const slices = buildSlices(count);
      const next = spinRotation(rotation, pick.slice, slices.length, pick.offset);
      assert.ok(next - rotation >= 5 * 360 - TURN_EPSILON && next - rotation < 6 * 360, `spun ${next - rotation}`);
      assert.equal(sliceAtPointer(next, slices.length), pick.slice);
      rotation = next;
    }
  }
});

test('a counter-clockwise spin lands the pointer on the picked slice, 5 or more turns back', () => {
  for (const count of [6, 7, 8, 12]) {
    // Start from a clockwise result and from an earlier counter-clockwise one.
    for (let rotation of [0, 2022.84, -1500.5]) {
      for (let i = 0; i < 50; i++) {
        const pick = pickSpin(count, randomIndex);
        const next = spinRotation(rotation, pick.slice, buildSlices(count).length, pick.offset, undefined, 'counterclockwise');
        assert.ok(rotation - next >= 5 * 360 - TURN_EPSILON && rotation - next < 6 * 360, `spun ${rotation - next}`);
        assert.equal(sliceAtPointer(next, buildSlices(count).length), pick.slice);
        rotation = next;
      }
    }
  }
});

test('spinning again to the same spot still turns 5 full turns, both ways', () => {
  // Landing on the spot the wheel already shows is a zero step: exactly 5 turns, where rounding can dip under 1800.
  for (const sliceCount of [6, 7, 8, 10, 12]) {
    for (let slice = 0; slice < sliceCount; slice++) {
      for (const offset of [0.15, 0.33, 0.5, 0.71, 0.85]) {
        for (const direction of ['clockwise', 'counterclockwise'] as const) {
          const first = spinRotation(123.45, slice, sliceCount, offset, undefined, direction);
          const second = spinRotation(first, slice, sliceCount, offset, undefined, direction);
          assert.ok(Math.abs(Math.abs(second - first) - 5 * 360) < TURN_EPSILON, `${direction} ${sliceCount}/${slice}@${offset}: ${second - first}`);
          assert.equal(sliceAtPointer(second, sliceCount), slice);
        }
      }
    }
  }
});

test('both directions stop at the same angle on the wheel', () => {
  const pick = pickSpin(4, scripted([1, 0, 35]));
  const cw = spinRotation(300, pick.slice, 8, pick.offset);
  const ccw = spinRotation(300, pick.slice, 8, pick.offset, undefined, 'counterclockwise');
  assert.ok(cw > 300 && ccw < 300);
  assert.equal((((cw - ccw) % 360) + 360) % 360, 0);
});

test('a swipe turns the wheel the way the finger moves along its edge', () => {
  const center = { x: 200, y: 300 };
  // Right side, swipe down: clockwise. Left side, swipe down: counter-clockwise.
  assert.equal(swipeSpinDirection(center, { x: 320, y: 300 }, { x: 0, y: 60 }), 'clockwise');
  assert.equal(swipeSpinDirection(center, { x: 80, y: 300 }, { x: 0, y: 60 }), 'counterclockwise');
  // Top, swipe right: clockwise. Bottom, swipe right: counter-clockwise.
  assert.equal(swipeSpinDirection(center, { x: 200, y: 180 }, { x: 60, y: 0 }), 'clockwise');
  assert.equal(swipeSpinDirection(center, { x: 200, y: 420 }, { x: 60, y: 0 }), 'counterclockwise');
  // Diagonal swipes count too.
  assert.equal(swipeSpinDirection(center, { x: 280, y: 220 }, { x: 30, y: 30 }), 'clockwise');
  assert.equal(swipeSpinDirection(center, { x: 280, y: 220 }, { x: -30, y: -30 }), 'counterclockwise');
});

test('short swipes and swipes with no turning direction do not spin', () => {
  const center = { x: 200, y: 300 };
  assert.equal(swipeSpinDirection(center, { x: 320, y: 300 }, { x: 0, y: SWIPE_MIN_PX - 1 }), null);
  assert.equal(swipeSpinDirection(center, { x: 320, y: 300 }, { x: 0, y: SWIPE_MIN_PX }), 'clockwise');
  // Straight through the center from the right side, or starting on the center.
  assert.equal(swipeSpinDirection(center, { x: 320, y: 300 }, { x: -60, y: 0 }), null);
  assert.equal(swipeSpinDirection(center, center, { x: 0, y: 60 }), null);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_ENTRIES, buildSlices, pickSpin, repeatsFor, sliceAtPointer, spinRotation } from './spinner.ts';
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

test('the wheel stops with the pointer on the picked slice, after the extra turns', () => {
  for (const count of [6, 7, 8, 12]) {
    let rotation = 0;
    for (let i = 0; i < 50; i++) {
      const pick = pickSpin(count, randomIndex);
      const slices = buildSlices(count);
      const next = spinRotation(rotation, pick.slice, slices.length, pick.offset);
      assert.ok(next - rotation >= 5 * 360 && next - rotation < 6 * 360, `spun ${next - rotation}`);
      assert.equal(sliceAtPointer(next, slices.length), pick.slice);
      rotation = next;
    }
  }
});

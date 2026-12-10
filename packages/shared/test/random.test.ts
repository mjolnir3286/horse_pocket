import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickRandom, randomIndex } from '../src/core/random.ts';

/** Runs `fn` with crypto.getRandomValues replaced by `fake`, then puts the real one back. */
function withDraws(fake: (array: Uint32Array) => void, fn: () => void): void {
  const original = crypto.getRandomValues;
  Object.defineProperty(crypto, 'getRandomValues', {
    configurable: true,
    value: (array: Uint32Array) => {
      fake(array);
      return array;
    },
  });
  try {
    fn();
  } finally {
    Object.defineProperty(crypto, 'getRandomValues', { configurable: true, value: original });
  }
}

/** Hands out the given 32-bit draws in order, and counts how many were used. */
function scriptedDraws(values: number[]) {
  let used = 0;
  return {
    fake: (array: Uint32Array) => {
      assert.ok(used < values.length, 'asked for more draws than the test scripted');
      array[0] = values[used++];
    },
    used: () => used,
  };
}

test('randomIndex stays in [0, n) and reaches every value', () => {
  for (const n of [2, 3, 6, 7, 20, 100]) {
    const seen = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      const value = randomIndex(n);
      assert.ok(Number.isInteger(value) && value >= 0 && value < n, `n=${n} gave ${value}`);
      seen.add(value);
    }
    assert.equal(seen.size, n, `n=${n} should hit every value`);
  }
});

test('randomIndex returns 0 for n = 1 without drawing', () => {
  withDraws(
    () => assert.fail('n = 1 should not draw'),
    () => assert.equal(randomIndex(1), 0),
  );
});

test('randomIndex throws a RangeError for bad n', () => {
  for (const bad of [0, -1, 2.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 32 + 1, 2 ** 53]) {
    assert.throws(() => randomIndex(bad), RangeError, `n=${bad}`);
  }
});

test('randomIndex accepts the largest n, 2^32', () => {
  const value = randomIndex(2 ** 32);
  assert.ok(value >= 0 && value < 2 ** 32);
});

test('randomIndex is roughly even across values', () => {
  const n = 6;
  const rolls = 60000;
  const counts = new Array<number>(n).fill(0);
  for (let i = 0; i < rolls; i++) counts[randomIndex(n)]++;
  // Expected 10000 each. A fair die's standard deviation is about 91 here, so allow 5%.
  for (const count of counts) {
    assert.ok(Math.abs(count - rolls / n) < (rolls / n) * 0.05, `counts: ${counts.join(', ')}`);
  }
});

test('randomIndex rejects a draw in the leftover top slice and draws again', () => {
  // For n = 6, 2^32 = 715827882 * 6 + 4, so draws 2^32 - 4 ... 2^32 - 1 are rejected.
  const limit = 2 ** 32 - 4;
  const draws = scriptedDraws([2 ** 32 - 1, limit, limit - 1]);
  withDraws(draws.fake, () => {
    assert.equal(randomIndex(6), (limit - 1) % 6); // 5
  });
  assert.equal(draws.used(), 3);
});

test('randomIndex keeps draws when n divides 2^32 (no leftover slice)', () => {
  const draws = scriptedDraws([2 ** 32 - 1]);
  withDraws(draws.fake, () => {
    assert.equal(randomIndex(8), 7);
  });
  assert.equal(draws.used(), 1);
});

test('randomIndex maps draws to values by modulo', () => {
  const draws = scriptedDraws([0, 1, 19, 20, 21]);
  withDraws(draws.fake, () => {
    assert.deepEqual([0, 1, 2, 3, 4].map(() => randomIndex(20)), [0, 1, 19, 0, 1]);
  });
});

test('pickRandom returns an item from the list', () => {
  const items = ['a', 'b', 'c'];
  for (let i = 0; i < 200; i++) assert.ok(items.includes(pickRandom(items)));
  assert.equal(pickRandom(['only']), 'only');
});

test('pickRandom throws a RangeError on an empty list', () => {
  assert.throws(() => pickRandom([]), RangeError);
});

/**
 * Fair random picks (#157): an unbiased random index from the browser's secure random source,
 * `crypto.getRandomValues`. Never `Math.random`.
 *
 * For Couch and Loft's die button (random "watch next" / "read next") and for Turn's dice and
 * spinner (#158).
 */

/** How many different values one 32-bit draw can have: 0 to 2^32 - 1. */
const UINT32_RANGE = 2 ** 32;

const draw = new Uint32Array(1);

/**
 * Returns a random whole number in [0, n), where every value is equally likely.
 *
 * `n` must be a whole number from 1 to 2^32 (one 32-bit draw can tell apart at most 2^32 values).
 * Anything else, such as 0, a negative number, a fraction, NaN or Infinity, throws a RangeError.
 * `n = 1` always returns 0.
 *
 * Why rejection sampling: taking a draw modulo n favors the low values when 2^32 is not a
 * multiple of n. So we throw away the few draws in the leftover top slice (the part above the
 * largest multiple of n that fits in 2^32) and draw again. Every kept draw then maps to each
 * value the same number of times.
 */
export function randomIndex(n: number): number {
  if (!Number.isSafeInteger(n) || n < 1 || n > UINT32_RANGE) {
    throw new RangeError(`randomIndex needs a whole number from 1 to 2^32, got ${n}`);
  }
  if (n === 1) return 0;

  // How many draws at the top are thrown away: 2^32 % n (exact here, since 2^32 and n are
  // whole numbers well within the range where JavaScript numbers are exact).
  const leftover = UINT32_RANGE % n;
  const limit = UINT32_RANGE - leftover;

  for (;;) {
    crypto.getRandomValues(draw);
    if (draw[0] < limit) return draw[0] % n;
  }
}

/**
 * Returns one random item from `items`, each equally likely. Throws a RangeError when the list
 * is empty, so check `items.length` first if an empty list is normal for your app.
 */
export function pickRandom<T>(items: readonly T[]): T {
  if (items.length === 0) {
    throw new RangeError('pickRandom needs at least one item');
  }
  return items[randomIndex(items.length)];
}

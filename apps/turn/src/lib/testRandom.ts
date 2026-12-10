/** Test helpers: scripted draws, and the real fair pick from the pinned shared snapshot. */
import assert from 'node:assert/strict';
export { randomIndex } from '../../../../packages/shared/published/0.15.0/src/core/random.ts';

/** Hands out `values` in order and checks each one is in range for the n it was asked for. */
export function scripted(values: number[]) {
  let i = 0;
  const random = (n: number) => {
    assert.ok(i < values.length, 'asked for more draws than scripted');
    const value = values[i++];
    assert.ok(value >= 0 && value < n, `scripted ${value} is out of range for ${n}`);
    return value;
  };
  return Object.assign(random, { used: () => i });
}

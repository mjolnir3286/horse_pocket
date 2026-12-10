/**
 * Shake detection for "Shake to roll". Pure: the app feeds it `devicemotion` samples.
 *
 * A jolt is a sudden push well above normal handling. With `acceleration` (gravity removed) the
 * limit is JOLT_LINEAR; phones that only report `accelerationIncludingGravity` get JOLT_WITH_GRAVITY,
 * which allows for the 9.8 m/s² of gravity always in the reading. After a jolt, COOLDOWN_MS must
 * pass before the next one counts, so one shake rolls once.
 */

export const JOLT_LINEAR = 15; // m/s²
export const JOLT_WITH_GRAVITY = 24; // m/s²
export const COOLDOWN_MS = 1200;

export interface MotionSample {
  x?: number | null;
  y?: number | null;
  z?: number | null;
}

function magnitude(sample: MotionSample | null | undefined): number | null {
  if (!sample) return null;
  const { x, y, z } = sample;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number') return null;
  return Math.hypot(x, y, z);
}

/** True when one sample is strong enough to be a deliberate shake. */
export function isJolt(linear: MotionSample | null | undefined, withGravity: MotionSample | null | undefined): boolean {
  const plain = magnitude(linear);
  if (plain !== null) return plain >= JOLT_LINEAR;
  const total = magnitude(withGravity);
  return total !== null && total >= JOLT_WITH_GRAVITY;
}

/** Returns a function that says whether a sample at time `now` (ms) should trigger a roll. */
export function createShakeDetector(cooldownMs = COOLDOWN_MS) {
  let last = -Infinity;
  return (linear: MotionSample | null | undefined, withGravity: MotionSample | null | undefined, now: number): boolean => {
    if (!isJolt(linear, withGravity) || now - last < cooldownMs) return false;
    last = now;
    return true;
  };
}

/**
 * What a shake rolls (#158, 2026-12-10): the open roll card, else the group when one is set up,
 * else nothing.
 */
export function shakeTarget(openCard: boolean, groupSize: number): 'card' | 'group' | null {
  if (openCard) return 'card';
  if (groupSize > 0) return 'group';
  return null;
}

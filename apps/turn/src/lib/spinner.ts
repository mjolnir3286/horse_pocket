/**
 * Spinner rules: slices, the fair pick, and where the wheel stops. Pure TypeScript; the random
 * source is passed in (`randomIndex` from `@hp/shared` in the app).
 */
import type { RandomIndex } from './dice.ts';

export const MIN_ENTRIES = 2;
/** Most entries on one wheel, so labels stay readable. */
export const MAX_ENTRIES = 12;
/** Short lists are repeated until the wheel has at least this many slices. */
export const MIN_SLICES = 6;

/**
 * How many times each entry appears. Short lists repeat so the wheel has a good spread:
 * 2 entries give 6 slices, 3 give 6, 4 give 8, 5 give 10, 6 or more appear once each.
 */
export function repeatsFor(entryCount: number): number {
  if (entryCount <= 0) return 0;
  return Math.max(1, Math.ceil(MIN_SLICES / entryCount));
}

/**
 * The entry index on each slice, clockwise from the top. Entries alternate (A B C A B C), so the
 * same entry never sits next to itself, and each entry keeps one color on all its slices.
 */
export function buildSlices(entryCount: number): number[] {
  const total = entryCount * repeatsFor(entryCount);
  return Array.from({ length: total }, (_, slice) => slice % entryCount);
}

export interface SpinPick {
  /** The winning entry. */
  entry: number;
  /** Which of the winner's slices the wheel lands on. */
  slice: number;
  /** Where inside that slice the pointer stops, from 0.15 to 0.85 of its width (never on a line). */
  offset: number;
}

/**
 * Picks the winner first, with every entry equally likely, then one of its slices and a spot
 * inside it. The repeats only change where the wheel stops, never the odds.
 */
export function pickSpin(entryCount: number, random: RandomIndex): SpinPick {
  const entry = random(entryCount);
  const repeat = random(repeatsFor(entryCount));
  const offset = 0.15 + random(71) / 100;
  return { entry, slice: repeat * entryCount + entry, offset };
}

/** Extra full turns before the wheel stops. */
export const SPIN_TURNS = 5;

/** Which way the wheel turns. Clockwise is the Spin button's default. */
export type SpinDirection = 'clockwise' | 'counterclockwise';

/** Degrees to turn clockwise from `from` to `to` (both in [0, 360)), in [0, 360). */
function forwardStep(to: number, from: number): number {
  const step = (((to - from) % 360) + 360) % 360;
  // Floating-point noise can turn a zero step into 359.999…; that means no extra turn.
  return step > 360 - 1e-9 ? 0 : step;
}

/**
 * The wheel's next rotation in degrees, so the pointer at the top ends on `slice` at `offset`,
 * after `turns` extra full turns in `direction`. Clockwise always gives a larger rotation,
 * counter-clockwise a smaller one. Slice `i` covers [i, i + 1) × (360 / count) degrees
 * clockwise from the top when the wheel is at 0.
 */
export function spinRotation(
  current: number,
  slice: number,
  sliceCount: number,
  offset: number,
  turns = SPIN_TURNS,
  direction: SpinDirection = 'clockwise',
): number {
  const width = 360 / sliceCount;
  const spot = (slice + offset) * width;
  const target = (((360 - spot) % 360) + 360) % 360;
  const now = ((current % 360) + 360) % 360;
  if (direction === 'counterclockwise') {
    const step = forwardStep(now, target);
    return current - turns * 360 - step;
  }
  const step = forwardStep(target, now);
  return current + turns * 360 + step;
}

/** The slice under the pointer when the wheel is at `rotation`. */
export function sliceAtPointer(rotation: number, sliceCount: number): number {
  const width = 360 / sliceCount;
  const spot = (((-rotation % 360) + 360) % 360) / width;
  return Math.floor(spot) % sliceCount;
}

/** A swipe must move at least this far (CSS px) before it spins the wheel. */
export const SWIPE_MIN_PX = 24;

export interface Point {
  x: number;
  y: number;
}

/**
 * Which way a swipe turns the wheel: the sign of the 2D cross product of the vector from the
 * wheel center to the touch point and the swipe vector (screen coordinates, y down), so a swipe
 * along the wheel's edge turns it the way the finger went. Null until the swipe reaches
 * `SWIPE_MIN_PX`, and when the touch starts on the center or the swipe runs straight through it
 * (no turning direction).
 */
export function swipeSpinDirection(center: Point, touch: Point, swipe: Point, minDistance = SWIPE_MIN_PX): SpinDirection | null {
  if (Math.hypot(swipe.x, swipe.y) < minDistance) return null;
  const cross = (touch.x - center.x) * swipe.y - (touch.y - center.y) * swipe.x;
  if (cross === 0) return null;
  return cross > 0 ? 'clockwise' : 'counterclockwise';
}

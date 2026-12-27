/**
 * The odometer pipeline. A build is eight bars. Work fills the first; every time a bar fills it wraps,
 * keeps the overflow, and pushes steps into the next one. A full last bar finishes the build.
 * `gains[0]` multiplies incoming work, and `gains[i]` is the steps one finished bar `i - 1` adds to bar `i`.
 */
import { STAGES, V2_STAGES } from './config.ts';

export type Bars = number[];
const LAST = STAGES.length - 1;
/** Absorbs floating point error, so a bar filled by many small steps still wraps on time. */
const EPS = 1e-7;
const ONES: readonly number[] = STAGES.map(() => 1);

export const emptyBars = (): Bars => STAGES.map(() => 0);
export const stageCaps = (scale: number): number[] => STAGES.map((s, i) => (i === 0 ? s.cap : Math.max(s.cap, Math.round(s.cap * scale ** s.weight))));
/** The 0.2.0 caps, for migrating old saves. */
export const v2StageCaps = (scale: number): number[] => V2_STAGES.map((s) => s.cap * scale ** s.weight);
export const isComplete = (bars: Bars, caps: readonly number[]): boolean => bars[LAST]! >= caps[LAST]! - EPS;

/** Work still needed to finish, before `gains[0]`. */
export function unitsToFinish(bars: Bars, caps: readonly number[], gains: readonly number[] = ONES): number {
  if (isComplete(bars, caps)) return 0;
  let need = caps[LAST]! - bars[LAST]!;
  for (let i = LAST; i > 0; i--) {
    const wraps = Math.ceil(need / gains[i]! - EPS);
    need = wraps * caps[i - 1]! - bars[i - 1]!;
  }
  return Math.max(0, need) / gains[0]!;
}

/**
 * Pours work into the first bar, carrying all overflow up the chain, however many times a bar wraps.
 * Changes `bars` and returns the work used, which is less than given when the build finishes early.
 */
export function feed(bars: Bars, caps: readonly number[], gains: readonly number[], units: number, wrapsOut?: number[]): number {
  if (units <= 0 || isComplete(bars, caps)) return 0;
  const need = unitsToFinish(bars, caps, gains);
  if (units >= need - EPS) {
    if (wrapsOut) {
      // Count the cycles each bar still had to finish.
      let left = caps[LAST]! - bars[LAST]!;
      wrapsOut[LAST] = (wrapsOut[LAST] ?? 0) + 1;
      for (let i = LAST; i > 0; i--) {
        const w = Math.ceil(left / gains[i]! - EPS);
        wrapsOut[i - 1] = (wrapsOut[i - 1] ?? 0) + w;
        left = w * caps[i - 1]! - bars[i - 1]!;
      }
    }
    for (let i = 0; i <= LAST; i++) bars[i] = caps[i]!;
    return need;
  }
  let add = units * gains[0]!;
  for (let i = 0; i < LAST; i++) {
    const total = bars[i]! + add;
    const wraps = Math.floor(total / caps[i]! + EPS);
    bars[i] = Math.max(0, total - wraps * caps[i]!);
    if (wraps === 0) return units;
    if (wrapsOut) wrapsOut[i] = (wrapsOut[i] ?? 0) + wraps;
    add = wraps * gains[i + 1]!;
  }
  bars[LAST]! += add;
  return units;
}

/** How far a whole build is, 0 to 1, by the work still needed. */
export const overall = (bars: Bars, caps: readonly number[]): number =>
  Math.max(0, Math.min(1, 1 - unitsToFinish(bars, caps) / unitsToFinish(emptyBars(), caps)));

/** Times per second each bar fills, for work arriving at `input` units per second. */
export function fillRates(input: number, caps: readonly number[], gains: readonly number[]): number[] {
  let arriving = input;
  return caps.map((cap, i) => {
    const rate = (arriving * gains[i]!) / cap;
    arriving = rate;
    return rate;
  });
}

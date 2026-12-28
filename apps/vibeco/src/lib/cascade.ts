/**
 * Parallel stage cycles math. Each of the 8 stages runs from 0 to 100 at the same time from incoming
 * work units multiplied by that stage's gain (weight × combo multiplier). When every bar reaches 100,
 * one cycle completes and all bars reset to 0 (carrying overflow into the next cycle). A deploy finishes
 * once `cycles` reaches `totalCycles`.
 */
import { STAGE_BAR_MAX, STAGES, V2_STAGES } from './config.ts';

export type Bars = number[];
const EPS = 1e-9;

export const emptyBars = (): Bars => STAGES.map(() => 0);
export const fullBars = (): Bars => STAGES.map(() => STAGE_BAR_MAX);

/** Every stage bar runs 0..100. */
export const stageCaps = (): number[] => STAGES.map(() => STAGE_BAR_MAX);

/** Caps of the 0.2.0 pipeline, for migrating old saves. */
export const v2StageCaps = (scale: number): number[] =>
  V2_STAGES.map((s) => Math.max(1, Math.round(s.cap * scale ** s.weight)));

export const isCycleComplete = (bars: Bars): boolean =>
  STAGES.every((_, i) => (bars[i] ?? 0) >= STAGE_BAR_MAX - EPS);

export const isComplete = (cycles: number, totalCycles: number): boolean =>
  totalCycles <= 0 || cycles >= totalCycles;

/** Input work units needed to finish the current cycle from `bars`. */
export function unitsToFinishCycle(bars: Bars, gains: readonly number[]): number {
  let need = 0;
  for (let i = 0; i < STAGES.length; i++) {
    const left = Math.max(0, STAGE_BAR_MAX - (bars[i] ?? 0));
    if (left <= EPS) continue;
    const g = Math.max(EPS, gains[i] ?? 1);
    need = Math.max(need, left / g);
  }
  return need;
}

/** Input work units needed to finish one full empty cycle. */
export function unitsPerCycle(gains: readonly number[]): number {
  let need = 0;
  for (let i = 0; i < STAGES.length; i++) {
    const g = Math.max(EPS, gains[i] ?? 1);
    need = Math.max(need, STAGE_BAR_MAX / g);
  }
  return need;
}

/** Input work units still needed to finish the whole deploy. */
export function unitsToFinish(bars: Bars, cycles: number, totalCycles: number, gains: readonly number[]): number {
  if (isComplete(cycles, totalCycles)) return 0;
  const remainingAfterThis = Math.max(0, totalCycles - cycles - 1);
  return unitsToFinishCycle(bars, gains) + remainingAfterThis * unitsPerCycle(gains);
}

/**
 * Feeds `units` of work into every unfinished stage in parallel, scaled by `gains[i]`.
 * Completes cycles as bars fill to 100 and carries overflow into subsequent cycles.
 * Mutates `bars` and returns `{ used, cycles }` with the new completed-cycle count.
 */
export function feed(
  bars: Bars,
  cycles: number,
  totalCycles: number,
  gains: readonly number[],
  units: number,
): { used: number; cycles: number } {
  if (units <= 0 || isComplete(cycles, totalCycles)) return { used: 0, cycles };
  let left = units;
  let used = 0;
  let done = cycles;

  // 1. Finish the current partial cycle if we have enough work.
  const needNow = unitsToFinishCycle(bars, gains);
  if (left >= needNow - EPS) {
    used += needNow;
    left = Math.max(0, left - needNow);
    done += 1;
    if (done >= totalCycles) {
      for (let i = 0; i < STAGES.length; i++) bars[i] = STAGE_BAR_MAX;
      return { used, cycles: totalCycles };
    }
    for (let i = 0; i < STAGES.length; i++) bars[i] = 0;

    // 2. Fast-forward whole empty cycles in O(1).
    const perCycle = unitsPerCycle(gains);
    if (perCycle > EPS && left >= perCycle - EPS) {
      const whole = Math.min(totalCycles - done, Math.floor(left / perCycle + EPS));
      if (whole > 0) {
        done += whole;
        const spent = whole * perCycle;
        used += spent;
        left = Math.max(0, left - spent);
        if (done >= totalCycles) {
          for (let i = 0; i < STAGES.length; i++) bars[i] = STAGE_BAR_MAX;
          return { used, cycles: totalCycles };
        }
      }
    }
  }

  // 3. Apply remaining work to the active cycle's bars.
  if (left > EPS) {
    used += left;
    for (let i = 0; i < STAGES.length; i++) {
      const next = (bars[i] ?? 0) + left * Math.max(EPS, gains[i] ?? 1);
      bars[i] = next >= STAGE_BAR_MAX - EPS ? STAGE_BAR_MAX : next;
    }
  }
  return { used, cycles: done };
}

/** How far the current cycle is, 0 to 1, averaged across all 8 bars. */
export function cycleFraction(bars: Bars): number {
  let sum = 0;
  for (let i = 0; i < STAGES.length; i++) {
    sum += Math.min(STAGE_BAR_MAX, Math.max(0, bars[i] ?? 0));
  }
  return Math.max(0, Math.min(1, sum / (STAGES.length * STAGE_BAR_MAX)));
}

/** How far a whole deploy is, 0 to 1: (cycles done + current cycle fraction) / totalCycles. */
export function overall(bars: Bars, cycles: number, totalCycles: number): number {
  if (totalCycles <= 0 || cycles >= totalCycles) return 1;
  return Math.max(0, Math.min(1, (cycles + cycleFraction(bars)) / totalCycles));
}

/** Bars per second each stage fills, for work arriving at `input` units per second. */
export function fillRates(input: number, gains: readonly number[]): number[] {
  return STAGES.map((_, i) => (input * (gains[i] ?? 1)) / STAGE_BAR_MAX);
}

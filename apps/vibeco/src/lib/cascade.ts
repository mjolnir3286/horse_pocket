/**
 * Parallel stage build math. Each of the 8 stages fills its own bar at the same time from incoming
 * work units, multiplied by that stage's gain. A build finishes once every stage bar is full, so the
 * slowest stage sets the pace.
 */
import { STAGES, V2_STAGES } from './config.ts';

export type Bars = number[];
const EPS = 1e-9;

export const emptyBars = (): Bars => STAGES.map(() => 0);

/** Work needed to fill each stage bar for a build whose Write Code work is `work`. */
export const stageCaps = (work: number): number[] =>
  STAGES.map((s) => Math.max(1, Math.round(work * s.weight)));

/** Caps of the 0.2.0 pipeline, for migrating old saves. */
export const v2StageCaps = (scale: number): number[] =>
  V2_STAGES.map((s) => Math.max(1, Math.round(s.cap * scale ** s.weight)));

export const isComplete = (bars: Bars, caps: readonly number[]): boolean =>
  caps.every((cap, i) => (bars[i] ?? 0) >= cap - EPS);

/**
 * Input work units still needed to finish the build (determined by the slowest unfinished stage).
 * Defaults to gains = 1 when omitted.
 */
export function unitsToFinish(bars: Bars, caps: readonly number[], gains?: readonly number[]): number {
  let need = 0;
  for (let i = 0; i < caps.length; i++) {
    const left = Math.max(0, caps[i]! - (bars[i] ?? 0));
    if (left <= EPS) continue;
    const g = Math.max(EPS, gains ? (gains[i] ?? 1) : 1);
    need = Math.max(need, left / g);
  }
  return need;
}

/**
 * Feeds `units` of work into every unfinished stage in parallel, scaled by each stage's `gains[i]`.
 * Mutates `bars`, records newly completed stages (0 or 1) in `wrapsOut`, and returns the input units
 * actually consumed (capped at what the build needed to finish).
 */
export function feed(bars: Bars, caps: readonly number[], gains: readonly number[], units: number, wrapsOut?: number[]): number {
  if (units <= 0 || isComplete(bars, caps)) return 0;
  const need = unitsToFinish(bars, caps, gains);
  const used = Math.min(units, need);
  for (let i = 0; i < caps.length; i++) {
    const cap = caps[i]!;
    if ((bars[i] ?? 0) >= cap - EPS) continue;
    const next = (bars[i] ?? 0) + used * Math.max(EPS, gains[i] ?? 1);
    if (next >= cap - EPS) {
      bars[i] = cap;
      if (wrapsOut) wrapsOut[i] = (wrapsOut[i] ?? 0) + 1;
    } else {
      bars[i] = next;
    }
  }
  return used;
}

/** How far a whole build is, 0 to 1, by total bar progress across all stages. */
export function overall(bars: Bars, caps: readonly number[]): number {
  let done = 0;
  let total = 0;
  for (let i = 0; i < caps.length; i++) {
    const cap = caps[i]!;
    total += cap;
    done += Math.min(cap, Math.max(0, bars[i] ?? 0));
  }
  return total > 0 ? Math.max(0, Math.min(1, done / total)) : 1;
}

/** Bars per second each stage fills, for work arriving at `input` units per second. */
export function fillRates(input: number, caps: readonly number[], gains: readonly number[]): number[] {
  return caps.map((cap, i) => (cap > 0 ? (input * (gains[i] ?? 1)) / cap : 0));
}

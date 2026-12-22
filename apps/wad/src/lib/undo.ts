import type { PlanState } from './data.ts';

/** Puts a deleted row back at its old spot, or at the end if the list got shorter. Does nothing if it is back already. */
export function restoreRowAt<T extends { id: string }>(rows: readonly T[], row: T, index: number): T[] {
  if (rows.some((r) => r.id === row.id)) return [...rows];
  const next = [...rows];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, row);
  return next;
}

/** Finds a row and where it is, so Undo can put it back. */
export function captureRow<T extends { id: string }>(rows: readonly T[], id: string): { item: T; index: number } | null {
  const index = rows.findIndex((r) => r.id === id);
  return index < 0 ? null : { item: rows[index], index };
}

export type PlanCalculator = keyof PlanState;

/** Puts a cleared Plan calculator's values back, leaving the other calculators as they are now. */
export function restoreCalculator<K extends PlanCalculator>(plan: PlanState, key: K, before: PlanState[K]): PlanState {
  return { ...plan, [key]: before };
}

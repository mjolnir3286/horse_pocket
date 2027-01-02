/**
 * Progress values for slow on-device work (#262). Pure: no browser APIs, so `node --test` can run it.
 */

/** A progress value between 0 and 1, or null while the total isn't known yet. */
export type ProgressValue = number | null;

/** Clamps to 0..1. Anything that isn't a finite number means "not known yet" (null). */
export function clampProgress(value: unknown): ProgressValue {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.min(1, Math.max(0, value));
}

/** Progress from a count done out of a total, such as bytes downloaded or seconds transcribed. */
export function progressOf(done: number, total: number): ProgressValue {
  if (!Number.isFinite(total) || total <= 0) return null;
  return clampProgress(done / total);
}

/** Megabytes with one decimal, for "12.3 / 40.0 MB". */
export function megabytes(bytes: number): string {
  return (Math.max(0, bytes) / 1_000_000).toFixed(1);
}

/**
 * Shared alerts range (#330): how far ahead (Stall) or back (Couch, Loft) alert checks look.
 * Pure TypeScript, so `node --test` can run it.
 */

export type AlertsRange = 'off' | '1d' | '1w' | '1m' | '1y';
export type AlertsDirection = 'forward' | 'backward';

export const ALERTS_RANGES: readonly AlertsRange[] = ['off', '1d', '1w', '1m', '1y'];

/** Default range: 1 week. */
export const DEFAULT_ALERTS_RANGE: AlertsRange = '1w';

const LABELS: Record<AlertsDirection, Record<AlertsRange, string>> = {
  forward: { off: 'Off', '1d': 'Next day', '1w': 'Next week', '1m': 'Next month', '1y': 'Next year' },
  backward: { off: 'Off', '1d': 'Past day', '1w': 'Past week', '1m': 'Past month', '1y': 'Past year' },
};

export function isAlertsRange(value: unknown): value is AlertsRange {
  return typeof value === 'string' && (ALERTS_RANGES as readonly string[]).includes(value);
}

/** A saved or imported range, or the default when it is missing or not a supported value. */
export function normalizeAlertsRange(value: unknown): AlertsRange {
  return isAlertsRange(value) ? value : DEFAULT_ALERTS_RANGE;
}

/** Dropdown options in order, with labels for the direction. */
export function alertsRangeOptions(direction: AlertsDirection): { value: AlertsRange; label: string }[] {
  return ALERTS_RANGES.map((value) => ({ value, label: LABELS[direction][value] }));
}

export function alertsRangeLabel(range: AlertsRange, direction: AlertsDirection): string {
  return LABELS[direction][range];
}

function shift(now: Date, range: AlertsRange, sign: 1 | -1): number {
  const d = new Date(now.getTime());
  if (range === '1d') d.setDate(d.getDate() + sign);
  else if (range === '1w') d.setDate(d.getDate() + 7 * sign);
  else if (range === '1m' || range === '1y') {
    const day = d.getDate();
    d.setDate(1);
    if (range === '1m') d.setMonth(d.getMonth() + sign);
    else d.setFullYear(d.getFullYear() + sign);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, last));
  }
  return d.getTime();
}

/**
 * The far edge of the range's window, in ms: the latest time ahead for `forward`, the earliest
 * time back for `backward`. `'off'` returns `now` (an empty window); callers skip checks when off.
 */
export function alertsWindowEdge(range: AlertsRange, now: Date, direction: AlertsDirection): number {
  if (range === 'off') return now.getTime();
  return shift(now, range, direction === 'forward' ? 1 : -1);
}

/** True when `time` (ms) falls inside the range's window around `now`. Always false when off. */
export function isInAlertsWindow(time: number, range: AlertsRange, now: Date, direction: AlertsDirection): boolean {
  if (range === 'off' || !Number.isFinite(time)) return false;
  const edge = alertsWindowEdge(range, now, direction);
  const nowMs = now.getTime();
  return direction === 'forward' ? time <= edge : time >= edge && time <= nowMs;
}

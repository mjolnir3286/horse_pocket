/**
 * Stall's alerts, like Couch's new-episode alerts: when the app opens, or on "Check now", find the
 * events whose next date is in the selected Upcoming range and that haven't been alerted yet.
 * Pure TypeScript, so `node --test` can run it.
 */
import { toMs, upcomingList, type Listed, type Range, type StallEvent } from './events.ts';
import type { AlertedOccurrence } from './data.ts';

export function occurrenceKey(item: Listed): string {
  return `${item.event.id}@${toMs(item.when)}`;
}

/** Events in the range whose next occurrence hasn't been alerted yet. Search is ignored. */
export function newAlerts(events: readonly StallEvent[], now: Date, range: Range, alerted: readonly AlertedOccurrence[]): Listed[] {
  const seen = new Set(alerted.map((a) => a.key));
  return upcomingList(events, now, range, '').filter((item) => !seen.has(occurrenceKey(item)));
}

/**
 * Adds the alerted occurrences and drops ones whose start is far in the past, which can't come up again.
 * Kept for about a year, because a long multi-day event can still be under way well after its start.
 */
export function rememberAlerts(alerted: readonly AlertedOccurrence[], items: readonly Listed[], now: Date): AlertedOccurrence[] {
  const cutoff = now.getTime() - 366 * 86_400_000;
  const kept = alerted.filter((a) => a.at >= cutoff);
  const keys = new Set(kept.map((a) => a.key));
  const added = items.filter((item) => !keys.has(occurrenceKey(item))).map((item) => ({ key: occurrenceKey(item), at: toMs(item.when) }));
  return [...kept, ...added];
}

/** The notification or toast text for a set of alerts. */
export function alertBody(items: readonly Listed[]): string {
  if (items.length === 0) return '';
  const first = items[0].event.title;
  return items.length === 1 ? `${first} is coming up.` : `${first} and ${items.length - 1} more ${items.length === 2 ? 'is' : 'are'} coming up.`;
}

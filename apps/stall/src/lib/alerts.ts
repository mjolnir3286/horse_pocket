/**
 * Stall's alerts (#330): when the app opens, or on Refresh in the Alerts sheet, find the events
 * whose next date is in the alerts range and add them to the Alerts sheet list.
 * Pure TypeScript, so `node --test` can run it. The range window comes from `@hp/shared`
 * (`alertsWindowEdge`), passed in as `windowEnd`.
 */
import { occurrenceEnd, isAllDay, toMs, upcomingList, type Listed, type Parts, type StallEvent } from './events.ts';
import type { AlertedOccurrence } from './data.ts';

export function occurrenceKey(item: Listed): string {
  return `${item.event.id}@${toMs(item.when)}`;
}

/** An alert shown in the Alerts sheet. Kept in the `alert_items` store, out of backups. */
export interface StallAlert {
  /** Occurrence key: `<event id>@<occurrence start ms>`. */
  id: string;
  eventId: string;
  /** Occurrence start, ms. */
  at: number;
  read: boolean;
  createdAt: string;
}

/** Events whose next occurrence is within the alerts window, in date order. */
export function eventsInWindow(events: readonly StallEvent[], now: Date, windowEnd: number): Listed[] {
  return upcomingList(events, now, 'all', '').filter((item) => toMs(item.when) <= windowEnd);
}

/**
 * Automatic check: events in the window whose occurrence hasn't been alerted yet.
 * A manual Refresh passes an empty `alerted` list, so every event in the window is included.
 */
export function newAlerts(events: readonly StallEvent[], now: Date, windowEnd: number, alerted: readonly AlertedOccurrence[]): Listed[] {
  const seen = new Set(alerted.map((a) => a.key));
  return eventsInWindow(events, now, windowEnd).filter((item) => !seen.has(occurrenceKey(item)));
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

/** Adds new alerts as unread rows at the top. An occurrence already listed is marked unread again (manual Refresh). */
export function addAlertItems(items: readonly StallAlert[], found: readonly Listed[], now: Date): StallAlert[] {
  const foundKeys = new Set(found.map(occurrenceKey));
  const existing = new Set(items.map((a) => a.id));
  const createdAt = now.toISOString();
  const added = found
    .filter((item) => !existing.has(occurrenceKey(item)))
    .map((item) => ({ id: occurrenceKey(item), eventId: item.event.id, at: toMs(item.when), read: false, createdAt }));
  const updated = items.map((a) => (foundKeys.has(a.id) && a.read ? { ...a, read: false } : a));
  return [...added.reverse(), ...updated];
}

function partsFromMs(ms: number): Parts {
  const d = new Date(ms);
  return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), min: d.getMinutes() };
}

/** When an alert's occurrence is over: its end, or its start when it has no end. */
export function alertOver(event: StallEvent, at: number): number {
  const start = partsFromMs(at);
  const end = occurrenceEnd(event, start);
  if (!end) return at;
  // All-day events last through their last day.
  return isAllDay(event) ? toMs(end) - 1 : toMs(end);
}

/** Drops alerts whose event was deleted or whose occurrence has passed. */
export function pruneAlertItems(items: readonly StallAlert[], events: readonly StallEvent[], now: Date): StallAlert[] {
  const byId = new Map(events.map((e) => [e.id, e]));
  const nowMs = now.getTime();
  return items.filter((a) => {
    const event = byId.get(a.eventId);
    return event !== undefined && alertOver(event, a.at) >= nowMs;
  });
}

/** The notification or toast text for a set of alerts. */
export function alertBody(items: readonly Listed[]): string {
  if (items.length === 0) return '';
  const first = items[0].event.title;
  return items.length === 1 ? `${first} is coming up.` : `${first} and ${items.length - 1} more ${items.length === 2 ? 'is' : 'are'} coming up.`;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Rebuilds the alert rows from storage, dropping anything malformed. */
export function sanitizeAlertItems(raw: unknown): StallAlert[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.flatMap((item) => {
    if (!isObject(item) || typeof item.id !== 'string' || typeof item.eventId !== 'string') return [];
    if (typeof item.at !== 'number' || !Number.isFinite(item.at) || seen.has(item.id)) return [];
    if (item.id !== `${item.eventId}@${item.at}`) return [];
    seen.add(item.id);
    return [{
      id: item.id,
      eventId: item.eventId,
      at: item.at,
      read: item.read === true,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt.slice(0, 40) : '',
    }];
  });
}


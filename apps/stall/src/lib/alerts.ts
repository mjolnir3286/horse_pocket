/**
 * Stall's alerts (#330): when the app opens, or on Refresh in the Alerts sheet, find the events
 * whose next date is in the alerts range and merge them into the Alerts sheet list with the shared
 * `mergeAlerts` (deleted alerts stay out, listed alerts keep their read state, new ones are unread).
 * Pure TypeScript, so `node --test` can run it. The range window comes from `@hp/shared`
 * (`alertsWindowEdge`), passed in as `windowEnd`.
 */
import { occurrenceEnd, isAllDay, toMs, upcomingList, type Listed, type Parts, type StallEvent } from './events.ts';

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

/** Alert candidates for every event in the window, in date order. The shared merge drops deleted ones. */
export function alertCandidates(events: readonly StallEvent[], now: Date, windowEnd: number): StallAlert[] {
  const createdAt = now.toISOString();
  return eventsInWindow(events, now, windowEnd).map((item) => ({
    id: occurrenceKey(item),
    eventId: item.event.id,
    at: toMs(item.when),
    read: false,
    createdAt,
  }));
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

/**
 * Drops deleted IDs that can no longer come back: occurrences whose event was deleted or that are over.
 * Keeps the deleted set small.
 */
export function pruneDeletedAlertIds(deletedIds: readonly string[], events: readonly StallEvent[], now: Date): string[] {
  const byId = new Map(events.map((e) => [e.id, e]));
  const nowMs = now.getTime();
  return deletedIds.filter((id) => {
    const split = id.lastIndexOf('@');
    if (split < 0) return false;
    const event = byId.get(id.slice(0, split));
    const at = Number(id.slice(split + 1));
    return event !== undefined && Number.isFinite(at) && alertOver(event, at) >= nowMs;
  });
}

/** The notification or toast text for a set of alerts. */
export function alertBody(items: readonly { event: Pick<StallEvent, 'title'> }[]): string {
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

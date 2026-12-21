import type { AppData } from './data.ts';
import type { StallEvent } from './events.ts';
import type { StallAlert } from './alerts.ts';

/** Puts an item back at its old position, or at the end if the list got shorter. */
function insertAt<T>(list: readonly T[], item: T, index: number): T[] {
  const next = [...list];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, item);
  return next;
}

/** Puts back items that are missing, each in its old spot. */
function restoreMissing<T extends { id: string }>(current: readonly T[], removed: readonly { item: T; index: number }[]): T[] {
  let next = [...current];
  for (const { item, index } of [...removed].sort((a, b) => a.index - b.index)) {
    if (!next.some((x) => x.id === item.id)) next = insertAt(next, item, index);
  }
  return next;
}

/** A deleted event, where it was, and the alerts and deleted alert IDs that belonged to it, so Undo brings back its prior state. */
export interface DeletedEvent {
  event: StallEvent;
  index: number;
  alerts: { item: StallAlert; index: number }[];
  deletedAlertIds: string[];
}

const belongsTo = (alertId: string, eventId: string) => alertId.slice(0, alertId.lastIndexOf('@')) === eventId;

export function captureDeletedEvent(data: AppData, id: string, alerts: readonly StallAlert[], deletedAlertIds: readonly string[]): DeletedEvent | null {
  const index = data.events.findIndex((e) => e.id === id);
  if (index < 0) return null;
  return {
    event: data.events[index],
    index,
    alerts: alerts.flatMap((item, i) => (item.eventId === id ? [{ item, index: i }] : [])),
    deletedAlertIds: deletedAlertIds.filter((d) => belongsTo(d, id)),
  };
}

export function restoreDeletedEvent(data: AppData, deleted: DeletedEvent): AppData {
  if (data.events.some((e) => e.id === deleted.event.id)) return data;
  return { ...data, events: insertAt(data.events, deleted.event, deleted.index) };
}

/** Puts back the event's alerts that were dropped while it was deleted. */
export function restoreEventAlerts(alerts: readonly StallAlert[], deleted: DeletedEvent): StallAlert[] {
  return restoreMissing(alerts, deleted.alerts);
}

/** Puts back the event's deleted alert IDs that were forgotten while it was deleted, so alerts the user deleted stay deleted. */
export function restoreEventDeletedIds(deletedAlertIds: readonly string[], deleted: DeletedEvent): string[] {
  const next = [...deletedAlertIds];
  for (const id of deleted.deletedAlertIds) if (!next.includes(id)) next.push(id);
  return next;
}

/** Alerts removed by a row delete or Clear read, each with its old spot. */
export interface RemovedAlerts {
  alerts: { item: StallAlert; index: number }[];
}

export function captureRemovedAlerts(alerts: readonly StallAlert[], ids: ReadonlySet<string>): RemovedAlerts {
  return { alerts: alerts.flatMap((item, index) => (ids.has(item.id) ? [{ item, index }] : [])) };
}

export function restoreRemovedAlerts(alerts: readonly StallAlert[], removed: RemovedAlerts): StallAlert[] {
  return restoreMissing(alerts, removed.alerts);
}

/** Forgets the removed alerts' IDs, so later checks can list them again. */
export function forgetRemovedAlertIds(deletedAlertIds: readonly string[], removed: RemovedAlerts): string[] {
  const ids = new Set(removed.alerts.map((a) => a.item.id));
  return deletedAlertIds.filter((id) => !ids.has(id));
}

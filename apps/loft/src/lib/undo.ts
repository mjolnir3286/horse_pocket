import type { FollowedAuthor, LibraryItem } from './books.ts';
import type { LoftAlert } from './alerts.ts';

/** Puts an item back at its old position, or at the end if the list got shorter. */
function insertAt<T>(list: readonly T[], item: T, index: number): T[] {
  const next = [...list];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, item);
  return next;
}

/** A Readlist book or followed author removed by the user, and where it was, so Undo can put it back. */
export interface RemovedAt<T> {
  item: T;
  index: number;
}

export function captureReadlistBook(library: readonly LibraryItem[], key: string): RemovedAt<LibraryItem> | null {
  const index = library.findIndex((b) => b.key === key);
  return index < 0 ? null : { item: library[index], index };
}

/** Puts a removed Readlist book back in its old spot, with its Finished mark, rating, and notes. Does nothing if it is back already. */
export function restoreReadlistBook(library: readonly LibraryItem[], removed: RemovedAt<LibraryItem>): LibraryItem[] {
  if (library.some((b) => b.key === removed.item.key)) return [...library];
  return insertAt(library, removed.item, removed.index);
}

export function captureFollowedAuthor(follows: readonly FollowedAuthor[], key: string): RemovedAt<FollowedAuthor> | null {
  const index = follows.findIndex((f) => f.key === key);
  return index < 0 ? null : { item: follows[index], index };
}

export function restoreFollowedAuthor(follows: readonly FollowedAuthor[], removed: RemovedAt<FollowedAuthor>): FollowedAuthor[] {
  if (follows.some((f) => f.key === removed.item.key)) return [...follows];
  return insertAt(follows, removed.item, removed.index);
}

/** Alerts removed by a row delete or Clear read, each with its old spot. */
export interface RemovedAlerts {
  alerts: { item: LoftAlert; index: number }[];
}

export function captureRemovedAlerts(alerts: readonly LoftAlert[], ids: ReadonlySet<string>): RemovedAlerts {
  return { alerts: alerts.flatMap((item, index) => (ids.has(item.id) ? [{ item, index }] : [])) };
}

export function restoreRemovedAlerts(alerts: readonly LoftAlert[], removed: RemovedAlerts): LoftAlert[] {
  let next = [...alerts];
  for (const { item, index } of [...removed.alerts].sort((a, b) => a.index - b.index)) {
    if (!next.some((x) => x.id === item.id)) next = insertAt(next, item, index);
  }
  return next;
}

/** Forgets the removed alerts' IDs, so later checks can list them again. */
export function forgetRemovedAlertIds(deletedAlertIds: readonly string[], removed: RemovedAlerts): string[] {
  const ids = new Set(removed.alerts.map((a) => a.item.id));
  return deletedAlertIds.filter((id) => !ids.has(id));
}

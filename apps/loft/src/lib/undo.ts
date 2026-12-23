import type { FollowedAuthor, LibraryItem } from './books.ts';
import type { LoftAlert } from './alerts.ts';
import type { NamedList } from '@hp/shared/lists';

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

/** Readlist books removed together (from a list or "Remove from…"), each with its old spot (#444). */
export interface RemovedReadlistBooks {
  books: RemovedAt<LibraryItem>[];
}

/** Puts removed Readlist books back where they were, keeping books added since. */
export function restoreReadlistBooks(library: readonly LibraryItem[], removed: RemovedReadlistBooks): LibraryItem[] {
  let next = [...library];
  for (const r of [...removed.books].sort((a, b) => a.index - b.index)) next = restoreReadlistBook(next, r);
  return next;
}

/** Where removed books sat on each list, so Undo can put them back (#444). */
export type RemovedMemberships = { listId: string; entries: { item: string; index: number }[] }[];

export function captureMemberships(lists: readonly NamedList[], keys: readonly string[]): RemovedMemberships {
  const gone = new Set(keys);
  return lists.flatMap((list) => {
    const entries = list.itemIds.flatMap((item, index) => (gone.has(item) ? [{ item, index }] : []));
    return entries.length ? [{ listId: list.id, entries }] : [];
  });
}

/** Changes made since the removal stay; a list deleted in the meantime is not brought back. */
export function restoreMemberships(lists: readonly NamedList[], removed: RemovedMemberships): NamedList[] {
  return lists.map((list) => {
    const hit = removed.find((entry) => entry.listId === list.id);
    if (!hit) return list;
    let itemIds = [...list.itemIds];
    for (const { item, index } of [...hit.entries].sort((a, b) => a.index - b.index)) {
      if (!itemIds.includes(item)) itemIds = insertAt(itemIds, item, index);
    }
    return { ...list, itemIds };
  });
}

import type { NamedList } from '@hp/shared/lists';
import type { FollowedTitle } from '../services/follows.ts';
import type { NewEpisodeAlert } from '../types/streaming.ts';

/** Puts an item back at its old position, or at the end if the list got shorter. */
function insertAt<T>(list: readonly T[], item: T, index: number): T[] {
  const next = [...list];
  next.splice(Math.max(0, Math.min(index, next.length)), 0, item);
  return next;
}

/** Puts back items that are missing, each in its old spot. */
function restoreMissing<T>(current: readonly T[], removed: readonly { item: T; index: number }[], same: (a: T, b: T) => boolean): T[] {
  let next = [...current];
  for (const { item, index } of [...removed].sort((a, b) => a.index - b.index)) {
    if (!next.some((x) => same(x, item))) next = insertAt(next, item, index);
  }
  return next;
}

const normalizeTitle = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Watchlist items removed by one removal (a card toggle, the Watchlist trash, the title card, or an Upcoming lead),
 * each with its old spot, plus the Upcoming lead names dropped with them. Watched marks are stored apart from the
 * Watchlist and aren't touched by a removal, so they are still there after Undo.
 */
export interface RemovedWatchlist {
  follows: { item: FollowedTitle; index: number }[];
  leadNames: { item: string; index: number }[];
}

export function captureRemovedFollows(follows: readonly FollowedTitle[], leadNames: readonly string[], remove: (f: FollowedTitle) => boolean, removeLeadName: (name: string) => boolean = () => false): RemovedWatchlist {
  return {
    follows: follows.flatMap((item, index) => (remove(item) ? [{ item, index }] : [])),
    leadNames: leadNames.flatMap((item, index) => (removeLeadName(item) ? [{ item, index }] : [])),
  };
}

export function restoreWatchlistFollows(follows: readonly FollowedTitle[], removed: RemovedWatchlist): FollowedTitle[] {
  return restoreMissing(follows, removed.follows, (a, b) => a.key === b.key);
}

export function restoreWatchlistLeadNames(leadNames: readonly string[], removed: RemovedWatchlist): string[] {
  return restoreMissing(leadNames, removed.leadNames, (a, b) => normalizeTitle(a) === normalizeTitle(b));
}

/** Where removed titles sat on each list, so Undo can put them back (#444). */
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
    return hit ? { ...list, itemIds: restoreMissing(list.itemIds, hit.entries, (a, b) => a === b) } : list;
  });
}

/** Alerts removed by a row delete or Clear read, each with its old spot. */
export interface RemovedAlerts {
  alerts: { item: NewEpisodeAlert; index: number }[];
}

export function captureRemovedAlerts(alerts: readonly NewEpisodeAlert[], ids: ReadonlySet<string>): RemovedAlerts {
  return { alerts: alerts.flatMap((item, index) => (ids.has(item.id) ? [{ item, index }] : [])) };
}

export function restoreRemovedAlerts(alerts: readonly NewEpisodeAlert[], removed: RemovedAlerts): NewEpisodeAlert[] {
  return restoreMissing(alerts, removed.alerts, (a, b) => a.id === b.id);
}

/** Forgets the removed alerts' IDs, so later checks can list them again. */
export function forgetRemovedAlertIds(deletedAlertIds: readonly string[], removed: RemovedAlerts): string[] {
  const ids = new Set(removed.alerts.map((a) => a.item.id));
  return deletedAlertIds.filter((id) => !ids.has(id));
}

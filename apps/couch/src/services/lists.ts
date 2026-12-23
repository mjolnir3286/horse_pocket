/**
 * Couch's custom watchlists (#444). A list holds follow keys, so a title's watched marks and details stay
 * in one place. The list rules are the shared ones (`@hp/shared/lists`, no React, so tests run in Node);
 * this adds what a shared list file carries, how it merges, and removal from one list.
 */
import { mergeImportedList, removeItemsFromList, type NamedList, type SharedList } from '@hp/shared/lists';
import { followKey, type FollowedTitle } from './follows';
import { isIsoDate } from '../lib/watchlistView';
import { captureMemberships, type RemovedMemberships, type RemovedWatchlist } from '../lib/undo';

/** What a list file is for; only a Couch watchlist file imports. */
export const WATCHLIST_LIST_TYPE = 'watchlist';
/** The most titles a Watchlist holds, so its backup always imports again. */
export const MAX_FOLLOWS = 2000;

/** A title as a shared list carries it: what it is, and nothing about the person who shared it. */
export interface SharedTitle {
  mediaType: 'movie' | 'tv';
  tmdbId: number | null;
  tvmazeId: number | null;
  title: string;
  year: string | null;
  releaseDate: string | null;
  posterPath: string | null;
}

export function toSharedTitle(f: FollowedTitle): SharedTitle {
  return {
    mediaType: f.mediaType,
    tmdbId: f.tmdbId,
    tvmazeId: f.tvmazeId,
    title: f.title,
    year: f.year,
    releaseDate: f.releaseDate ?? null,
    posterPath: f.posterPath,
  };
}

const id = (v: unknown): number | null => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : null);

/** Rebuilds one title from a list file from known fields, or null when it can't be identified. */
export function parseSharedTitle(raw: unknown): SharedTitle | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r.mediaType !== 'movie' && r.mediaType !== 'tv') return null;
  const tmdbId = id(r.tmdbId);
  const tvmazeId = r.mediaType === 'tv' ? id(r.tvmazeId) : null;
  if (tmdbId === null && tvmazeId === null) return null;
  if (typeof r.title !== 'string' || !r.title.trim()) return null;
  return {
    mediaType: r.mediaType,
    tmdbId,
    tvmazeId,
    title: r.title.slice(0, 500),
    year: typeof r.year === 'string' && r.year.length <= 10 ? r.year : null,
    releaseDate: isIsoDate(r.releaseDate) ? (r.releaseDate as string) : null,
    // A TMDB image path such as /abc.jpg, never a whole address.
    posterPath: typeof r.posterPath === 'string' && /^\/[\w.-]{1,200}$/.test(r.posterPath) ? r.posterPath : null,
  };
}

const sharedKey = (t: SharedTitle) => (t.tmdbId !== null ? followKey(t.mediaType, t.tmdbId) : `tvmaze-${t.tvmazeId}`);

/**
 * Merges one shared list: titles already on the Watchlist (same TMDB id and type, or same TVmaze show)
 * are reused, new ones are added unwatched, and the list is made or the same-named one is filled.
 */
export function mergeImportedWatchlist(
  follows: readonly FollowedTitle[],
  lists: readonly NamedList[],
  shared: SharedList<SharedTitle>,
  now: Date = new Date()
): { follows: FollowedTitle[]; added: FollowedTitle[]; lists: NamedList[] } {
  const existingKey = (t: SharedTitle) =>
    (
      follows.find((f) => t.tmdbId !== null && f.mediaType === t.mediaType && f.tmdbId === t.tmdbId) ??
      follows.find((f) => t.tvmazeId !== null && f.mediaType === t.mediaType && f.tvmazeId === t.tvmazeId)
    )?.key;
  const fresh = new Set<string>();
  const imported = shared.items.filter((t) => {
    if (existingKey(t) !== undefined || fresh.has(sharedKey(t))) return true;
    if (follows.length + fresh.size >= MAX_FOLLOWS) return false;
    fresh.add(sharedKey(t));
    return true;
  });
  let made = 0;
  const merged = mergeImportedList<FollowedTitle, SharedTitle>({
    items: follows,
    lists,
    name: shared.name,
    imported,
    getId: (f) => f.key,
    getKey: (f) => f.key,
    getImportKey: (t) => existingKey(t) ?? sharedKey(t),
    createItem: (t) => ({
      ...t,
      key: sharedKey(t),
      // The Watchlist sorts newest first, so step back a millisecond per title to keep the file's order.
      followedAt: new Date(now.getTime() - made++).toISOString(),
      lastNotifiedEpisodeId: null,
      lastNotifiedAirstamp: null,
    }),
  });
  return { follows: [...merged.added, ...follows], added: merged.added, lists: merged.lists };
}

/**
 * Takes titles off one list. A title left on no list also leaves the Watchlist. Returns what Undo
 * needs to put back both.
 */
export function planListRemoval(
  follows: readonly FollowedTitle[],
  lists: readonly NamedList[],
  listId: string,
  keys: readonly string[]
): { lists: NamedList[]; removed: RemovedWatchlist; memberships: RemovedMemberships } {
  const result = removeItemsFromList(lists, listId, keys);
  const orphaned = new Set(result.orphanedItemIds);
  return {
    lists: result.lists,
    removed: { follows: follows.flatMap((item, index) => (orphaned.has(item.key) ? [{ item, index }] : [])), leadNames: [] },
    memberships: captureMemberships(lists.filter((list) => list.id === listId), keys),
  };
}

/**
 * Takes titles off several custom lists at once ("Remove from…"). A title that was on one of those
 * lists and is left on no list also leaves the Watchlist. Returns what Undo needs to put back both.
 */
export function planListsRemoval(
  follows: readonly FollowedTitle[],
  lists: readonly NamedList[],
  listIds: readonly string[],
  keys: readonly string[]
): { lists: NamedList[]; removed: RemovedWatchlist; memberships: RemovedMemberships } {
  let next = [...lists];
  const chosen = new Set(listIds);
  const touched = new Set<string>();
  for (const list of lists) {
    if (!chosen.has(list.id)) continue;
    for (const key of keys) if (list.itemIds.includes(key)) touched.add(key);
  }
  for (const listId of chosen) next = removeItemsFromList(next, listId, keys).lists;
  const stillListed = new Set(next.flatMap((list) => list.itemIds));
  const orphaned = new Set([...touched].filter((key) => !stillListed.has(key)));
  return {
    lists: next,
    removed: { follows: follows.flatMap((item, index) => (orphaned.has(item.key) ? [{ item, index }] : [])), leadNames: [] },
    memberships: captureMemberships(lists.filter((list) => chosen.has(list.id)), keys),
  };
}

/** The custom lists any of these titles is on, in list order. */
export function listsHolding(lists: readonly NamedList[], keys: readonly string[]): NamedList[] {
  const wanted = new Set(keys);
  return lists.filter((list) => list.itemIds.some((id) => wanted.has(id)));
}

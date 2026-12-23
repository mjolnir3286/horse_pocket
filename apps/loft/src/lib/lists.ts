/**
 * Loft's custom lists (#444). A list holds book keys, so a book's Finished mark, rating, and notes stay
 * in one place. The list rules are the shared ones (`@hp/shared/lists`, no React, so tests run in Node);
 * this adds what a shared list file carries, how it merges, and removal from one list. Mirrors Couch's lists service.
 */
import { mergeImportedList, removeItemsFromList, sanitizeLists, type NamedList, type SharedList } from '@hp/shared/lists';
import { LIMITS, cleanBook, readLoftData, type Book, type LibraryItem, type LoftBackupData } from './books.ts';
import { captureMemberships, type RemovedMemberships, type RemovedReadlistBooks } from './undo.ts';

/** What a list file is for; only a Loft Readlist file imports. */
export const READLIST_LIST_TYPE = 'readlist';

/** A book as a shared list carries it: what it is, and nothing about the person who shared it. */
export type SharedBook = Book;

export function toSharedBook(b: Book): SharedBook {
  return {
    key: b.key,
    title: b.title,
    authors: b.authors.map((a) => ({ key: a.key, name: a.name })),
    year: b.year,
    coverId: b.coverId,
    editionKey: b.editionKey,
    isbn: b.isbn,
    formats: [...b.formats],
    subjects: [...b.subjects],
    series: b.series,
  };
}

/** Rebuilds one book from a list file from known fields, or null when it can't be identified. */
export function parseSharedBook(raw: unknown): SharedBook | null {
  return cleanBook(raw);
}

/**
 * Merges one shared list: books already on the Readlist (same key) are reused, new ones are added not
 * finished, and the list is made or the same-named one is filled. Nothing already saved is changed or removed.
 */
export function mergeImportedReadlist(
  library: readonly LibraryItem[],
  lists: readonly NamedList[],
  shared: SharedList<SharedBook>,
  now: Date = new Date()
): { library: LibraryItem[]; added: LibraryItem[]; lists: NamedList[] } {
  const saved = new Set(library.map((b) => b.key));
  const fresh = new Set<string>();
  const imported = shared.items.filter((b) => {
    if (saved.has(b.key) || fresh.has(b.key)) return true;
    if (library.length + fresh.size >= LIMITS.library) return false;
    fresh.add(b.key);
    return true;
  });
  let made = 0;
  const merged = mergeImportedList<LibraryItem, SharedBook>({
    items: library,
    lists,
    name: shared.name,
    imported,
    getId: (b) => b.key,
    getKey: (b) => b.key,
    getImportKey: (b) => b.key,
    createItem: (b) => {
      const ts = new Date(now.getTime() - made++).toISOString();
      // The Readlist sorts newest first, so step back a millisecond per book to keep the file's order.
      return { ...toSharedBook(b), finished: false, rating: null, notes: '', addedAt: ts, updatedAt: ts, readAt: null };
    },
  });
  return { library: [...merged.added, ...library], added: merged.added, lists: merged.lists };
}

const removedBooks = (library: readonly LibraryItem[], orphaned: ReadonlySet<string>): RemovedReadlistBooks => ({
  books: library.flatMap((item, index) => (orphaned.has(item.key) ? [{ item, index }] : [])),
});

/**
 * Takes books off one list. A book left on no list also leaves the Readlist. Returns what Undo
 * needs to put back both.
 */
export function planListRemoval(
  library: readonly LibraryItem[],
  lists: readonly NamedList[],
  listId: string,
  keys: readonly string[]
): { lists: NamedList[]; removed: RemovedReadlistBooks; memberships: RemovedMemberships } {
  const result = removeItemsFromList(lists, listId, keys);
  return {
    lists: result.lists,
    removed: removedBooks(library, new Set(result.orphanedItemIds)),
    memberships: captureMemberships(lists.filter((list) => list.id === listId), keys),
  };
}

/**
 * Takes books off several custom lists at once ("Remove from…"). A book that was on one of those
 * lists and is left on no list also leaves the Readlist. Returns what Undo needs to put back both.
 */
export function planListsRemoval(
  library: readonly LibraryItem[],
  lists: readonly NamedList[],
  listIds: readonly string[],
  keys: readonly string[]
): { lists: NamedList[]; removed: RemovedReadlistBooks; memberships: RemovedMemberships } {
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
    removed: removedBooks(library, orphaned),
    memberships: captureMemberships(lists.filter((list) => chosen.has(list.id)), keys),
  };
}

/** The custom lists any of these books is on, in list order. */
export function listsHolding(lists: readonly NamedList[], keys: readonly string[]): NamedList[] {
  const wanted = new Set(keys);
  return lists.filter((list) => list.itemIds.some((id) => wanted.has(id)));
}

/** A Loft backup's data with its custom lists (#444). */
export interface LoftBackupWithLists extends LoftBackupData {
  /** Custom lists (#444). Older backups have none. */
  lists: NamedList[];
}

/**
 * `readLoftData`, plus the custom lists. Kept here, not in books.ts, because the subdomain bridge tests
 * import books.ts where `@hp/shared` isn't installed. Older backups have no lists. Ids with no saved book are dropped.
 */
export function readLoftBackup(raw: unknown): LoftBackupWithLists | null {
  const data = readLoftData(raw);
  if (!data) return null;
  const lists = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>).lists : undefined;
  return { ...data, lists: sanitizeLists(lists, { itemIds: data.library.map((b) => b.key) }) };
}

/**
 * How Loft's data sits in its IndexedDB database (`loft_data`), and the one-time move from the
 * `localStorage` keys older versions used. Pure TypeScript with no React or `@hp/shared` runtime
 * imports, so `node --test` can run it. The database comes in as a small interface.
 *
 * Stores: `library` and `follows` hold one record per book or author (keyed by Open Library key), and
 * `view` holds the sort and filter choices as field records, one record per tab's choices and one for
 * the Finished eye (#152), so two tabs changing different choices keep both. `lists` holds the custom lists
 * the same way, one record (`lists`), which keeps their order (#444). A collection comes back in key order, so both
 * lists are sorted again on load.
 */
import { sanitizeLists, type NamedList } from '@hp/shared/lists';
import {
  LEGACY_FOLLOWS_KEY,
  LEGACY_LIBRARY_KEY,
  LEGACY_VIEW_KEY,
  cleanFollows,
  cleanLibrary,
  type FollowedAuthor,
  type LibraryItem,
} from './books.ts';
import { sanitizeView, type LoftView } from './views.ts';

export const STORES = { library: 'library', follows: 'follows', view: 'view', lists: 'lists' } as const;
export const STORE_NAMES: readonly string[] = Object.values(STORES);

/**
 * The IndexedDB version. 2 adds the shared `achievements` store (#126); 3 adds custom lists (#444). The bump keeps existing stores and data.
 * Add a store and raise this together, or the new store is never created.
 */
export const DB_VERSION = 3;

/** The localStorage keys the one-time move reads and then removes. */
export const LEGACY_KEY_LIST: readonly string[] = [LEGACY_LIBRARY_KEY, LEGACY_FOLLOWS_KEY, LEGACY_VIEW_KEY];

/** What Loft needs from the database. `AppDatabase` provides all of it. */
export interface LoftDatabase {
  loadDoc<T>(store: string): Promise<T | undefined>;
  loadCollection<T>(store: string): Promise<T[]>;
  saveDoc(store: string, value: unknown): Promise<boolean>;
  loadFields(store: string): Promise<Record<string, unknown>>;
  saveFields(store: string, fields: Readonly<Record<string, unknown>>): Promise<boolean>;
  saveCollection<T>(store: string, items: readonly T[], getId: (item: T) => string): Promise<boolean>;
}

export interface LoftData {
  library: LibraryItem[];
  follows: FollowedAuthor[];
  view: LoftView;
  lists: NamedList[];
}

const byKey = (a: { key: string }, b: { key: string }) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/** The Readlist lists the newest first, the way a new book is added to the top. */
const newestFirst = (a: LibraryItem, b: LibraryItem) => (a.addedAt < b.addedAt ? 1 : a.addedAt > b.addedAt ? -1 : byKey(a, b));
/** Followed authors keep the order they were followed in. */
const oldestFirst = (a: FollowedAuthor, b: FollowedAuthor) => (a.followedAt < b.followedAt ? -1 : a.followedAt > b.followedAt ? 1 : byKey(a, b));

export async function loadLoftData(db: LoftDatabase): Promise<LoftData> {
  const [library, follows, view, lists] = await Promise.all([
    db.loadCollection<unknown>(STORES.library),
    db.loadCollection<unknown>(STORES.follows),
    db.loadFields(STORES.view),
    db.loadFields(STORES.lists),
  ]);
  const cleanLib = cleanLibrary(library).sort(newestFirst);
  return {
    library: cleanLib,
    lists: sanitizeLists(lists.lists, { itemIds: cleanLib.map((b) => b.key) }),
    follows: cleanFollows(follows).sort(oldestFirst),
    view: sanitizeView(Object.hasOwn(view, OLD_DOC_KEY) ? view[OLD_DOC_KEY] : view),
  };
}

const key = (item: { key: string }) => item.key;

export const saveLibrary = (db: LoftDatabase, library: readonly LibraryItem[]) => db.saveCollection(STORES.library, library, key);
export const saveFollows = (db: LoftDatabase, follows: readonly FollowedAuthor[]) => db.saveCollection(STORES.follows, follows, key);
/**
 * The key a document store keeps its one record under (`DOC_KEY` in `@hp/shared`). Before the one-time
 * move (#152), `view` was one document; that layout is still read.
 */
export const OLD_DOC_KEY = 'doc';

/** Meta key marking the one-time move of the `view` document into field records (#152). */
export const VIEW_SPLIT_MARK = 'split_view_v1';

/** The view choices as field records, one record per value. */
export const viewFields = (view: LoftView): Record<string, unknown> => ({ ...view });

export const saveView = (db: LoftDatabase, view: LoftView) => db.saveFields(STORES.view, viewFields(view));
export const saveLists = (db: LoftDatabase, lists: readonly NamedList[]) => db.saveFields(STORES.lists, { lists: [...lists] });

function parse(raw: string | undefined): unknown {
  if (raw === undefined) return undefined;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Writes what older versions saved in localStorage into the database, rebuilt from known fields.
 * Returns how many records each store should hold, for the move's check. Throws if a write fails.
 * A key that is missing or unreadable moves nothing: the old version would have ignored it too.
 */
export async function copyLegacyData(db: LoftDatabase, old: Readonly<Record<string, string>>): Promise<Record<string, number>> {
  const expected: Record<string, number> = {};
  const check = (ok: boolean) => {
    if (!ok) throw new Error('Could not save the moved data');
  };
  const library = parse(old[LEGACY_LIBRARY_KEY]);
  if (library !== undefined) {
    const items = cleanLibrary(library);
    check(await saveLibrary(db, items));
    expected[STORES.library] = items.length;
  }
  const follows = parse(old[LEGACY_FOLLOWS_KEY]);
  if (follows !== undefined) {
    const items = cleanFollows(follows);
    check(await saveFollows(db, items));
    expected[STORES.follows] = items.length;
  }
  const view = parse(old[LEGACY_VIEW_KEY]);
  if (view !== undefined) {
    check(await db.saveDoc(STORES.view, sanitizeView(view)));
    expected[STORES.view] = 1;
  }
  return expected;
}

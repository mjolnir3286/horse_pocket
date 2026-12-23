/**
 * How Couch's lists sit in its IndexedDB database (`couch_data`), and the one-time move from the
 * `localStorage` keys older versions used. Pure TypeScript with no React or `@hp/shared` runtime
 * imports, so the tests can run it in Node. The database comes in as a small interface.
 *
 * Stores: `follows`, `alerts`, and `watched` hold one record per item (keyed by follow key, alert id,
 * and watched key), `leads` holds the followed lead names as field records, one record (`names`), and `lists` holds the custom watchlists
 * the same way, one record (`lists`), which keeps their order. A collection comes back in key
 * order, so follows and alerts are sorted again on load. The small settings (filters, sort, Hide
 * watched, My services, the welcome card, the last check time) stay in `localStorage`.
 */
import { sanitizeLists, type NamedList } from '@hp/shared/lists';
import type { NewEpisodeAlert } from '../types/streaming';
import { cleanAlert, cleanFollow } from './backup';
import type { FollowedTitle } from './follows';
import { sanitizeWatched, type WatchedStore } from './watched';

export const STORES = { follows: 'follows', alerts: 'alerts', watched: 'watched', leads: 'leads', lists: 'lists' } as const;
/**
 * The shared achievements store (`ACHIEVEMENTS_STORE` in `@hp/shared`, checked by a test), kept out of backups.
 * Added in database version 2; version 1 databases get it, and keep every other store, on the upgrade.
 */
export const ACHIEVEMENTS_STORE_NAME = 'achievements';
export const STORE_NAMES: readonly string[] = [...Object.values(STORES), ACHIEVEMENTS_STORE_NAME];
/** IndexedDB version of `couch_data`. 1: the first four stores. 2: adds the achievements store (#127). 3: adds custom lists (#444). */
export const DB_VERSION = 3;

const LEGACY_KEYS = {
  follows: 'couch_follows_v1',
  alerts: 'couch_alerts_v1',
  watched: 'couch_watched_v1',
  leads: 'horse_pocket_followed_leads_v1',
} as const;

/**
 * The localStorage keys the one-time move reads and then removes. The last three are dead keys
 * (an old status chip, an example watchlist, a premium preview) that nothing reads, removed with the rest.
 */
export const LEGACY_KEY_LIST: readonly string[] = [
  ...Object.values(LEGACY_KEYS),
  'horse_pocket_upcoming_status_v1',
  'horse_pocket_watchlist_v2',
  'horse_pocket_premium_preview_v1',
];

/** What Couch needs from the database. `AppDatabase` provides all of it. */
export interface CouchDatabase {
  loadDoc<T>(store: string): Promise<T | undefined>;
  loadCollection<T>(store: string): Promise<T[]>;
  saveDoc(store: string, value: unknown): Promise<boolean>;
  loadFields(store: string): Promise<Record<string, unknown>>;
  saveFields(store: string, fields: Readonly<Record<string, unknown>>): Promise<boolean>;
  saveCollection<T>(store: string, items: readonly T[], getId: (item: T) => string): Promise<boolean>;
}

export interface CouchLists {
  follows: FollowedTitle[];
  alerts: NewEpisodeAlert[];
  watched: WatchedStore;
  followedLeadNames: string[];
  lists: NamedList[];
}

const MAX_ALERTS = 30;
const MAX_LEAD_NAMES = 1000;

const ms = (iso: string) => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : 0;
};
const byKey = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The Watchlist adds a new follow at the top, so newest first. */
const newestFollowFirst = (a: FollowedTitle, b: FollowedTitle) => ms(b.followedAt) - ms(a.followedAt) || byKey(a.key, b.key);
/** Alerts are listed newest first. */
const newestAlertFirst = (a: NewEpisodeAlert, b: NewEpisodeAlert) => ms(b.detectedAt) - ms(a.detectedAt) || byKey(a.id, b.id);

function cleanFollowList(raw: unknown): FollowedTitle[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: FollowedTitle[] = [];
  for (const item of raw) {
    const f = cleanFollow(item);
    if (!f || seen.has(f.key)) continue;
    seen.add(f.key);
    out.push(f);
  }
  return out;
}

function cleanAlertList(raw: unknown): NewEpisodeAlert[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: NewEpisodeAlert[] = [];
  for (const item of raw) {
    const a = cleanAlert(item);
    if (!a || seen.has(a.id)) continue;
    seen.add(a.id);
    out.push(a);
  }
  return out;
}

export function cleanLeadNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((s): s is string => typeof s === 'string' && s.length <= 500).slice(0, MAX_LEAD_NAMES);
}

/** Watched marks are stored one record per title; rebuild the key-to-entry object the app uses. */
function watchedFromRecords(records: readonly unknown[]): WatchedStore {
  const pairs: Array<[string, unknown]> = [];
  for (const r of records) {
    const key = typeof r === 'object' && r !== null ? (r as { key?: unknown }).key : undefined;
    if (typeof key === 'string') pairs.push([key, r]);
  }
  return sanitizeWatched(Object.fromEntries(pairs));
}

export async function loadCouchLists(db: CouchDatabase): Promise<CouchLists> {
  const [follows, alerts, watched, leads, lists] = await Promise.all([
    db.loadCollection<unknown>(STORES.follows),
    db.loadCollection<unknown>(STORES.alerts),
    db.loadCollection<unknown>(STORES.watched),
    db.loadFields(STORES.leads),
    db.loadFields(STORES.lists),
  ]);
  const cleanFollows = cleanFollowList(follows).sort(newestFollowFirst);
  return {
    follows: cleanFollows,
    lists: sanitizeLists(lists.lists, { itemIds: cleanFollows.map((f) => f.key) }),
    alerts: cleanAlertList(alerts).sort(newestAlertFirst).slice(0, MAX_ALERTS),
    watched: watchedFromRecords(watched),
    followedLeadNames: leadsFromFields(leads),
  };
}

export const saveFollows = (db: CouchDatabase, follows: readonly FollowedTitle[]) => db.saveCollection(STORES.follows, follows, (f) => f.key);
export const saveAlerts = (db: CouchDatabase, alerts: readonly NewEpisodeAlert[]) =>
  db.saveCollection(STORES.alerts, alerts.slice(0, MAX_ALERTS), (a) => a.id);
export const saveWatched = (db: CouchDatabase, watched: WatchedStore) => db.saveCollection(STORES.watched, Object.values(watched), (e) => e.key);
/** The followed lead names as field records: one record, `names` (#152). */
export const leadFields = (names: readonly string[]): Record<string, unknown> => ({ names: [...names] });

export const saveLeadNames = (db: CouchDatabase, names: readonly string[]) => db.saveFields(STORES.leads, leadFields(names));

export const saveLists = (db: CouchDatabase, lists: readonly NamedList[]) => db.saveFields(STORES.lists, { lists: [...lists] });

/**
 * Reads the followed lead names from the `leads` field records. Before the one-time move (#152) they
 * were one document `{ names }` under the key `doc`; that older layout is still read.
 */
export function leadsFromFields(fields: Record<string, unknown>): string[] {
  if (Object.hasOwn(fields, 'names')) return cleanLeadNames(fields.names);
  const doc = fields[OLD_DOC_KEY] as { names?: unknown } | undefined;
  return cleanLeadNames(doc?.names);
}

/** The key a document store keeps its one record under (`DOC_KEY` in `@hp/shared`). */
export const OLD_DOC_KEY = 'doc';

/** Meta key marking the one-time move of the `leads` document into field records (#152). */
export const LEADS_SPLIT_MARK = 'split_leads_v1';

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
export async function copyLegacyData(db: CouchDatabase, old: Readonly<Record<string, string>>): Promise<Record<string, number>> {
  const expected: Record<string, number> = {};
  const check = (ok: boolean) => {
    if (!ok) throw new Error('Could not save the moved data');
  };
  const follows = parse(old[LEGACY_KEYS.follows]);
  if (follows !== undefined) {
    const items = cleanFollowList(follows);
    check(await saveFollows(db, items));
    expected[STORES.follows] = items.length;
  }
  const alerts = parse(old[LEGACY_KEYS.alerts]);
  if (alerts !== undefined) {
    const items = cleanAlertList(alerts).sort(newestAlertFirst).slice(0, MAX_ALERTS);
    check(await saveAlerts(db, items));
    expected[STORES.alerts] = items.length;
  }
  const watched = parse(old[LEGACY_KEYS.watched]);
  if (watched !== undefined) {
    const store = sanitizeWatched(watched);
    check(await saveWatched(db, store));
    expected[STORES.watched] = Object.keys(store).length;
  }
  const leads = parse(old[LEGACY_KEYS.leads]);
  if (leads !== undefined) {
    // Written as the old document; the one-time move that follows turns it into field records.
    check(await db.saveDoc(STORES.leads, { names: cleanLeadNames(leads) }));
    expected[STORES.leads] = 1;
  }
  return expected;
}

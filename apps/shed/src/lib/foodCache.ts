/**
 * Keeps food search and barcode results on the device (#40, #196), so a repeat lookup is instant and
 * works offline. Barcode misses are kept for 1 hour (`TTL.upcMiss`): a miss costs up to 3 USDA calls at the
 * relay and the relay doesn't cache it, so repeat scans of an unknown code would spend the shared key's
 * hourly limit. Saved foods are checked before this cache, so a saved food always wins over a cached miss. One localStorage key with the `shed_` prefix, so Reset app data clears it. It is a
 * cache, not user data, so it is never part of a backup. Pure TypeScript: storage is passed in.
 */
import { cleanFdcFood, cleanQuery, cleanSearchPage, upcKey, type FdcFood, type FoodLookupClient, type SearchPage } from './foodSearch.ts';

/**
 * v2 (#196 review): the published v1 cache kept barcode misses for 24 hours, and this one keeps them for 1 hour.
 * Using a new key means those old miss entries are never read. Reset app data clears every `shed_` key, v1 included.
 */
export const FOOD_CACHE_KEY = 'shed_food_cache_v2';

/** The cache key the published version used. It may hold up to 300 KB nobody reads any more (#196 review). */
export const LEGACY_FOOD_CACHE_KEYS = ['shed_food_cache_v1', 'shed_food_cache_v1_mock'] as const;

interface RemovableStore {
  removeItem(key: string): void;
}

/** Deletes the old v1 cache once, when the device cache is built. Storage that is blocked or missing is ignored. */
export function dropLegacyFoodCache(store: RemovableStore | undefined): void {
  if (!store) return;
  for (const key of LEGACY_FOOD_CACHE_KEYS) {
    try {
      store.removeItem(key);
    } catch {
      // storage blocked: nothing to clean
    }
  }
}

export interface CacheStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const TTL = {
  search: 7 * 24 * 60 * 60 * 1000,
  upc: 30 * 24 * 60 * 60 * 1000,
  /** A barcode USDA doesn't know. Short, so a code USDA adds later shows up within an hour. */
  upcMiss: 60 * 60 * 1000,
} as const;

export const CACHE_MAX_ENTRIES = 60;
/** localStorage is shared with the other apps on this origin, so the cache stays small. */
export const CACHE_MAX_BYTES = 300 * 1024;

interface Entry {
  e: number; // expires (ms)
  t: number; // saved (ms)
  v: unknown;
}

function read(store: CacheStore | undefined, key: string): Record<string, Entry> {
  const out = Object.create(null) as Record<string, Entry>;
  if (!store) return out;
  try {
    const parsed: unknown = JSON.parse(store.getItem(key) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return out;
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      const e = v as Entry;
      if (e && typeof e === 'object' && typeof e.e === 'number' && typeof e.t === 'number') out[k] = { e: e.e, t: e.t, v: e.v };
    }
  } catch {
    // unreadable: start over
  }
  return out;
}

export function cacheGet(store: CacheStore | undefined, key: string, name: string, now = Date.now()): { value: unknown } | undefined {
  const entry = read(store, key)[name];
  return entry && entry.e > now ? { value: entry.v } : undefined;
}

/** Saves one value. Expired entries go first, then the oldest, until the cache fits both limits. */
export function cacheSet(store: CacheStore | undefined, key: string, name: string, value: unknown, ttlMs: number, now = Date.now()): void {
  if (!store) return;
  const data = read(store, key);
  data[name] = { e: now + ttlMs, t: now, v: value };
  const entries = Object.entries(data)
    .filter(([, v]) => v.e > now)
    .sort((a, b) => b[1].t - a[1].t)
    .slice(0, CACHE_MAX_ENTRIES);
  let json = JSON.stringify(Object.fromEntries(entries));
  while (json.length > CACHE_MAX_BYTES && entries.length > 0) {
    entries.pop();
    json = JSON.stringify(Object.fromEntries(entries));
  }
  try {
    store.setItem(key, json);
  } catch {
    // storage full or blocked: the cache is optional
  }
}

/** Wraps a client so answers come from the device cache when they can. Errors are never cached. */
export function withDeviceCache(
  inner: FoodLookupClient,
  store: CacheStore | undefined,
  key = FOOD_CACHE_KEY,
  now: () => number = Date.now
): FoodLookupClient {
  return {
    async search(query, page, signal) {
      const name = `s:${page}:${cleanQuery(query).toLowerCase()}`;
      const hit = cacheGet(store, key, name, now());
      if (hit) return cleanSearchPage(hit.value, page);
      const result: SearchPage = await inner.search(query, page, signal);
      cacheSet(store, key, name, result, TTL.search, now());
      return result;
    },
    async lookupUpc(upc, signal) {
      const name = upcEntryName(upc);
      const hit = cacheGet(store, key, name, now());
      if (hit) {
        if (hit.value === null) return null; // a miss from the last hour
        const cached = cleanFdcFood(hit.value);
        if (cached) return cached;
      }
      const food: FdcFood | null = await inner.lookupUpc(upc, signal);
      cacheSet(store, key, name, food, food ? TTL.upc : TTL.upcMiss, now());
      return food;
    },
  };
}

/** The cache entry name for a barcode, without leading zeros (the same key the relay compares by). */
const upcEntryName = (upc: string) => `u:${upcKey(upc.replace(/[\s-]/g, ''))}`;

/**
 * Forgets a cached barcode miss for this code, called when a food with it is saved, so the cache holds nothing
 * that contradicts the saved food. A cached *found* food is left alone. Saved foods are checked before the
 * cache anyway, so this only tidies up.
 */
export function clearCachedUpcMiss(store: CacheStore | undefined, code: string, key = FOOD_CACHE_KEY): void {
  if (!store) return;
  const name = upcEntryName(code);
  const data = read(store, key);
  if (!Object.prototype.hasOwnProperty.call(data, name) || data[name].v !== null) return;
  delete data[name];
  try {
    store.setItem(key, JSON.stringify(data));
  } catch {
    // storage full or blocked: the cache is optional
  }
}

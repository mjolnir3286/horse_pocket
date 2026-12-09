/**
 * Keeps food search and found-barcode results on the device (#40, #196: misses are not kept), so a repeat lookup is instant and
 * works offline. One localStorage key with the `shed_` prefix, so Reset app data clears it. It is a
 * cache, not user data, so it is never part of a backup. Pure TypeScript: storage is passed in.
 */
import { cleanFdcFood, cleanQuery, cleanSearchPage, upcKey, type FdcFood, type FoodLookupClient, type SearchPage } from './foodSearch.ts';

export const FOOD_CACHE_KEY = 'shed_food_cache_v1';

export interface CacheStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const TTL = {
  search: 7 * 24 * 60 * 60 * 1000,
  upc: 30 * 24 * 60 * 60 * 1000,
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
      const name = `u:${upcKey(upc.replace(/[\s-]/g, ''))}`;
      const hit = cacheGet(store, key, name, now());
      // Only found foods are kept (#196). Versions before this one also kept "not found" for a day, so a stored
      // miss is ignored and asked again: USDA, or a fix, may have the code now.
      const cached = hit && hit.value !== null ? cleanFdcFood(hit.value) : null;
      if (cached) return cached;
      const food: FdcFood | null = await inner.lookupUpc(upc, signal);
      if (food) cacheSet(store, key, name, food, TTL.upc, now());
      return food;
    },
  };
}

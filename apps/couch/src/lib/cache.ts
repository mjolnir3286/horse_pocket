/**
 * Small JSON cache in localStorage or sessionStorage, plus in-flight request deduping.
 * The localStorage caches (`couch_tmdb_*`, `couch_tvmaze_*`) are expendable and never backed up. They share
 * localStorage's quota with the other apps on this origin, so together they stay under CACHE_MAX_BYTES:
 * the oldest saved entries are dropped first, and the same happens (harder) when a write fails.
 */

export interface CacheEntry<T> {
  expires: number;
  value: T;
  /** When it was saved (ms). Entries from older versions have none and count as oldest. */
  saved?: number;
}

/** What the cache needs from localStorage, so tests can pass a fake. */
export interface CacheStorage {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** All localStorage caches together, serialized. */
export const CACHE_MAX_BYTES = 1024 * 1024;
/** One response over this is not cached. */
export const CACHE_MAX_ENTRY_BYTES = CACHE_MAX_BYTES / 4;
const LOCAL_CACHE_PREFIXES = ['couch_tmdb_', 'couch_tvmaze_'];

const isLocalCacheName = (name: string) => LOCAL_CACHE_PREFIXES.some((p) => name.startsWith(p));

function localCacheNames(storage: CacheStorage): string[] {
  const names: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const name = storage.key(i);
    if (name && isLocalCacheName(name)) names.push(name);
  }
  return names;
}

function parseStore(raw: string | null): Record<string, CacheEntry<unknown>> {
  try {
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, CacheEntry<unknown>>) : {};
  } catch {
    return {};
  }
}

/** Serialized size of every localStorage cache, without parsing them. */
export function cacheBytes(storage: CacheStorage): number {
  return localCacheNames(storage).reduce((sum, name) => sum + name.length + (storage.getItem(name)?.length ?? 0), 0);
}

/**
 * Drops expired entries, then the oldest saved entries across all localStorage caches, until they
 * fit in `maxBytes`. Does nothing, and parses nothing, when they already fit.
 */
export function trimCaches(storage: CacheStorage, maxBytes = CACHE_MAX_BYTES, now = Date.now()): void {
  try {
    if (cacheBytes(storage) <= maxBytes) return;
    const stores = new Map<string, Record<string, CacheEntry<unknown>>>();
    const all: Array<{ name: string; key: string; saved: number; size: number }> = [];
    let total = 0;
    for (const name of localCacheNames(storage)) {
      const data = parseStore(storage.getItem(name));
      const fresh: Record<string, CacheEntry<unknown>> = {};
      for (const [key, entry] of Object.entries(data)) {
        if (!entry || typeof entry.expires !== 'number' || entry.expires <= now) continue;
        fresh[key] = entry;
        const size = key.length + JSON.stringify(entry).length;
        total += size;
        all.push({ name, key, saved: typeof entry.saved === 'number' ? entry.saved : 0, size });
      }
      stores.set(name, fresh);
    }
    all.sort((a, b) => a.saved - b.saved);
    for (const item of all) {
      if (total <= maxBytes) break;
      delete stores.get(item.name)![item.key];
      total -= item.size;
    }
    for (const [name, data] of stores) {
      if (Object.keys(data).length === 0) storage.removeItem(name);
      else storage.setItem(name, JSON.stringify(data));
    }
  } catch {
    // The cache is optional.
  }
}

function readStore(kind: 'session' | 'local', name: string): Record<string, CacheEntry<unknown>> {
  try {
    return parseStore((kind === 'session' ? sessionStorage : localStorage).getItem(name));
  } catch {
    return {};
  }
}

function writeStore(kind: 'session' | 'local', name: string, data: Record<string, CacheEntry<unknown>>, now: number) {
  const fresh: Record<string, CacheEntry<unknown>> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v.expires === 'number' && v.expires > now) fresh[k] = v;
  }
  try {
    const storage = kind === 'session' ? sessionStorage : localStorage;
    const json = JSON.stringify(fresh);
    try {
      storage.setItem(name, json);
    } catch {
      if (kind !== 'local') return;
      // Storage full: the caches go first, so drop the older half of them and try once more.
      trimCaches(storage, Math.floor(cacheBytes(storage) / 2), now);
      storage.setItem(name, json);
    }
    if (kind === 'local') trimCaches(storage, CACHE_MAX_BYTES, now);
  } catch {
    // storage full or blocked
  }
}

export function cacheGet<T>(kind: 'session' | 'local', name: string, key: string): T | undefined {
  const entry = readStore(kind, name)[key];
  if (!entry || entry.expires <= Date.now()) return undefined;
  return entry.value as T;
}

export function cacheSet<T>(kind: 'session' | 'local', name: string, key: string, value: T, ttlMs: number, now = Date.now()) {
  const entry: CacheEntry<T> = { expires: now + ttlMs, value, saved: now };
  if (kind === 'local' && JSON.stringify(entry).length > CACHE_MAX_ENTRY_BYTES) return; // too big to keep
  const data = readStore(kind, name);
  data[key] = entry;
  writeStore(kind, name, data, now);
}

const inflight = new Map<string, Promise<unknown>>();

/** If the same request is already in flight (this tab or overlapping views), reuse it. */
export function dedupe<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key);
  if (existing) return existing as Promise<T>;
  const pending = fn().finally(() => {
    inflight.delete(key);
  });
  inflight.set(key, pending);
  return pending;
}

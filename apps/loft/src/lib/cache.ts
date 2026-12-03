/**
 * A small expiring JSON cache for Open Library responses, kept in one localStorage key
 * (CACHE_KEY, `loft_` prefix, so Reset app data clears it). It is never part of a backup.
 * Pure TypeScript: the storage is passed in, so tests can use a fake.
 */
export interface CacheStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

interface Entry {
  e: number; // expires (ms)
  v: unknown;
  t?: number; // when it was saved (ms); entries without one count as oldest
}

export const CACHE_MAX_ENTRIES = 80;
/** The cache shares localStorage's quota with the other apps on this origin, so it stays small: about 500 KB serialized. */
export const CACHE_MAX_BYTES = 500 * 1024;

function read(store: CacheStore | undefined, name: string): Record<string, Entry> {
  if (!store) return {};
  try {
    const raw = store.getItem(name);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
    const out: Record<string, Entry> = Object.create(null) as Record<string, Entry>;
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'object' && v !== null && typeof (v as Entry).e === 'number') out[k] = v as Entry;
    }
    return out;
  } catch {
    return {};
  }
}

export function cacheGet<T>(store: CacheStore | undefined, name: string, key: string, now = Date.now()): T | undefined {
  const entry = read(store, name)[key];
  return entry && entry.e > now ? (entry.v as T) : undefined;
}

/** Newest first: by save time, then by expiry. */
const newestFirst = (a: [string, Entry], b: [string, Entry]) => (b[1].t ?? 0) - (a[1].t ?? 0) || b[1].e - a[1].e;

/**
 * Saves a value. Expired entries are dropped, then the oldest saved entries go first until there are
 * at most CACHE_MAX_ENTRIES and the serialized cache is at most CACHE_MAX_BYTES. A value that alone is
 * over the cap is not cached.
 */
export function cacheSet(store: CacheStore | undefined, name: string, key: string, value: unknown, ttlMs: number, now = Date.now()): void {
  if (!store) return;
  const entry: Entry = { e: now + ttlMs, v: value, t: now };
  if (JSON.stringify({ [key]: entry }).length > CACHE_MAX_BYTES) return; // too big to keep; leave the cache as it is
  const data = read(store, name);
  data[key] = entry;
  const entries = Object.entries(data)
    .filter(([, v]) => v.e > now)
    .sort(newestFirst)
    .slice(0, CACHE_MAX_ENTRIES);
  let json = JSON.stringify(Object.fromEntries(entries));
  while (json.length > CACHE_MAX_BYTES && entries.length > 0) {
    entries.pop(); // the oldest
    json = JSON.stringify(Object.fromEntries(entries));
  }
  try {
    store.setItem(name, json);
  } catch {
    // Storage full or blocked: try once with only the new entry, then give up. The cache is optional.
    try {
      store.setItem(name, JSON.stringify({ [key]: entry }));
    } catch {
      // ignore
    }
  }
}

/** Empties the cache (used to make room when saving the Readlist fails). */
export function cacheClear(store: CacheStore | undefined, name: string): void {
  try {
    store?.removeItem?.(name);
  } catch {
    // ignore
  }
}

/**
 * A small expiring JSON cache for Open Library responses, kept in one localStorage key
 * (CACHE_KEY, `loft_` prefix, so Reset app data clears it). It is never part of a backup.
 * Pure TypeScript: the storage is passed in, so tests can use a fake.
 */
export interface CacheStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface Entry {
  e: number; // expires (ms)
  v: unknown;
}

export const CACHE_MAX_ENTRIES = 80;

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

/** Saves a value, dropping expired entries and the soonest-to-expire ones past the cap. */
export function cacheSet(store: CacheStore | undefined, name: string, key: string, value: unknown, ttlMs: number, now = Date.now()): void {
  if (!store) return;
  const data = read(store, name);
  data[key] = { e: now + ttlMs, v: value };
  const fresh = Object.entries(data)
    .filter(([, v]) => v.e > now)
    .sort((a, b) => b[1].e - a[1].e)
    .slice(0, CACHE_MAX_ENTRIES);
  try {
    store.setItem(name, JSON.stringify(Object.fromEntries(fresh)));
  } catch {
    // Storage full or blocked: try once with only the new entry.
    try {
      store.setItem(name, JSON.stringify({ [key]: data[key] }));
    } catch {
      // give up quietly; the cache is optional
    }
  }
}

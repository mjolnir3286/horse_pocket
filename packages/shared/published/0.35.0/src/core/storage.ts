/**
 * Tiny versioned-localStorage helpers. Keys and validators stay in each app;
 * these only wrap the try/catch that blocked or full storage needs.
 */

function defaultStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/** Reads and JSON-parses `key`, then runs it through the app's validator. Returns `fallback` on any failure. */
export function readStorage<T>(key: string, validate: (raw: unknown) => T | null, fallback: T, storage: Storage | undefined = defaultStorage()): T {
  if (!storage) return fallback;
  try {
    const text = storage.getItem(key);
    if (text === null) return fallback;
    const value = validate(JSON.parse(text) as unknown);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

/** Writes JSON to `key`. Returns false if storage is blocked or full. */
export function writeStorage(key: string, value: unknown, storage: Storage | undefined = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

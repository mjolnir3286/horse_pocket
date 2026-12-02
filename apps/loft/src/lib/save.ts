/**
 * Saving the user's own data (Readlist, follows, view choices) to localStorage. The Open Library cache
 * shares the same quota, so when a save fails the cache is cleared and the save is tried once more.
 * Pure TypeScript: the storage is passed in, so tests can use a fake.
 */
export interface SaveStorage {
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function tryWrite(storage: SaveStorage, key: string, json: string): boolean {
  try {
    storage.setItem(key, json);
    return true;
  } catch {
    return false;
  }
}

/** True when saved. On any setItem error (quota or blocked), clears `cacheKey` and retries once. */
export function saveWithRetry(storage: SaveStorage | undefined, key: string, value: unknown, cacheKey: string): boolean {
  if (!storage) return false;
  let json: string;
  try {
    json = JSON.stringify(value);
  } catch {
    return false;
  }
  if (tryWrite(storage, key, json)) return true;
  try {
    storage.removeItem(cacheKey);
  } catch {
    // ignore
  }
  return tryWrite(storage, key, json);
}

import { writeStorage } from './storage.ts';

/**
 * Tracks whether the last save of the person's own data worked, so every app can show one
 * message when browser storage is full or blocked instead of failing silently.
 * Use `saveUserData` for data people create. Caches should keep using `writeStorage`: a failed
 * cache write is harmless and must not raise the alarm.
 */

type Listener = () => void;

let failed = false;
const listeners = new Set<Listener>();

/** Records the result of a save. Listeners run only when the status changes. */
export function reportSaveResult(ok: boolean): void {
  if (failed === !ok) return;
  failed = !ok;
  for (const listener of [...listeners]) listener();
}

export function hasSaveFailed(): boolean {
  return failed;
}

/** Subscribes to status changes. Returns the unsubscribe function. */
export function subscribeSaveStatus(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Like `writeStorage`, and reports the result. A later successful save clears the failure. */
export function saveUserData(key: string, value: unknown, storage?: Storage): boolean {
  const ok = storage ? writeStorage(key, value, storage) : writeStorage(key, value);
  reportSaveResult(ok);
  return ok;
}

/**
 * Browsers allow about 5 MB of localStorage for the whole site, and every Horse Pocket app
 * shares it. This is the usual limit, not a promise.
 */
export const LOCAL_STORAGE_LIMIT_CHARS = 5 * 1024 * 1024;

/** Share of the limit at which the apps warn. */
export const STORAGE_WARN_RATIO = 0.8;

export interface LocalStorageUsage {
  /** Characters used by keys starting with the app prefix (keys plus values). */
  appChars: number;
  /** Characters used by every key on the site, other apps included. */
  originChars: number;
}

/** Measures localStorage. Never throws: blocked storage reads as zero. */
export function measureLocalStorage(appId: string, storage?: Storage): LocalStorageUsage {
  const usage: LocalStorageUsage = { appChars: 0, originChars: 0 };
  let store = storage;
  try {
    store ??= typeof window === 'undefined' ? undefined : window.localStorage;
    if (!store) return usage;
    const prefix = `${appId}_`;
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key === null) continue;
      const chars = key.length + (store.getItem(key)?.length ?? 0);
      usage.originChars += chars;
      if (key.startsWith(prefix)) usage.appChars += chars;
    }
  } catch {
    return usage;
  }
  return usage;
}

export function isStorageNearlyFull(usage: LocalStorageUsage): boolean {
  return usage.originChars >= LOCAL_STORAGE_LIMIT_CHARS * STORAGE_WARN_RATIO;
}

/** "840 KB" or "1.3 MB". Counts characters as bytes, which is close enough for a gauge. */
export function formatStorageSize(chars: number): string {
  if (chars < 1024) return `${chars} B`;
  if (chars < 1024 * 1024) return `${Math.round(chars / 1024)} KB`;
  return `${(chars / (1024 * 1024)).toFixed(1)} MB`;
}

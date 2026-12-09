import { writeStorage } from './storage.ts';

/**
 * Tracks whether the last save of the person's own data worked, so every app can show one
 * message when browser storage is full or blocked instead of failing silently.
 * Data people create goes in the app's IndexedDB database (`AppDatabase` reports its own saves).
 * Use `saveUserData` for the small settings that stay in localStorage. Caches should keep using
 * `writeStorage`: a failed cache write is harmless and must not raise the alarm.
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

/** Share of the browser's allowance at which the apps warn. */
export const STORAGE_WARN_RATIO = 0.8;

export function isStorageNearlyFull(estimate: { usage: number; quota: number }): boolean {
  return estimate.quota > 0 && estimate.usage / estimate.quota >= STORAGE_WARN_RATIO;
}

/** "840 KB", "1.3 MB" or "2.0 GB". Counts characters as bytes, which is close enough for a gauge. */
export function formatStorageSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

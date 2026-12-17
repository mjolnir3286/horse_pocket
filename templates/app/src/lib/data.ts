/**
 * The app's saved data: its shape, key, and a sanitizer. Pure TypeScript with no React or
 * `@hp/shared` imports, so `node --test` can run it. Replace `note` with your own fields.
 */

/**
 * The app's data lives in its own IndexedDB database (`my-app_data`, named from `APP_ID`).
 * This field store holds one record per top-level field (`saveFields`). Put lists in their own
 * per-record stores with `saveList`, not in one big document (shared README, "Store layout", #266).
 * Reset app data deletes the whole database.
 */
export const DATA_STORE = 'fields';

/** The app's own data version, written into backups. Bump it when the shape changes. */
export const DATA_VERSION = 1;

export const NOTE_MAX_LENGTH = 2000;

export interface AppData {
  note: string;
}

export const EMPTY_DATA: AppData = { note: '' };

/**
 * Rebuilds data from known fields only, from anything untrusted (storage or an imported backup).
 * Never copy unknown fields across. Returns null if the input isn't usable.
 */
export function sanitizeData(raw: unknown): AppData | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const note = (raw as { note?: unknown }).note;
  return { note: typeof note === 'string' ? note.slice(0, NOTE_MAX_LENGTH) : '' };
}

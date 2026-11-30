/**
 * The app's saved data: its shape, key, and a sanitizer. Pure TypeScript with no React or
 * `@hp/shared` imports, so `node --test` can run it. Replace `note` with your own fields.
 */

/** Every key must start with the app prefix so Reset app data clears it. */
export const DATA_KEY = 'my-app_data_v1';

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

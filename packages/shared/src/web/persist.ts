/**
 * Asks the browser to keep this app's storage instead of clearing it when the device is short on
 * space. It cannot stop a person clearing site data by hand. Feature-detected, never throws.
 *
 * Asked once per device: the answer is remembered under `<prefix>persist_asked_v1` (a key that
 * stays out of backups and is cleared on Reset). If storage is already persistent it asks nothing.
 * Call it once the app has data (browsers grant it more readily after some use).
 */
import { backupReminderKeys } from '../core/backupReminder.ts';

/** The part of `navigator.storage` this uses. */
export interface PersistManager {
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
}

export interface PersistOptions {
  /** App key prefix such as `shed_`. */
  prefix: string;
  /** Defaults to `navigator.storage`. */
  manager?: PersistManager;
  /** Defaults to `localStorage`. */
  storage?: Storage;
}

/** Resolves true if storage is persistent, false if not, and null if unsupported, already asked, or on error. */
export async function requestPersistentStorage(options: PersistOptions): Promise<boolean | null> {
  try {
    const manager = options.manager ?? (typeof navigator === 'undefined' ? undefined : (navigator.storage as PersistManager | undefined));
    if (!manager || typeof manager.persist !== 'function') return null;
    if (typeof manager.persisted === 'function' && (await manager.persisted())) return true;
    const store = options.storage ?? (typeof window === 'undefined' ? undefined : window.localStorage);
    const key = backupReminderKeys(options.prefix).persistAsked;
    if (store) {
      if (store.getItem(key) !== null) return null;
      store.setItem(key, '1');
    }
    return await manager.persist();
  } catch {
    return null;
  }
}

/**
 * One-time move of an app's saved data from localStorage into its IndexedDB database.
 *
 * Order matters, so a crash at any point loses nothing:
 *   1. copy the old data into the database (the copy can safely run twice),
 *   2. check that the database holds as many records as were copied,
 *   3. record the move as done in the database,
 *   4. only then delete the old localStorage keys.
 * If any step fails the old keys stay and the move is tried again at the next start.
 *
 * The "done" mark lives in the database, not in localStorage, so it still works when
 * localStorage is full. Without it, a leftover old key would overwrite newer edits.
 */

/** What the move needs from the database. `AppDatabase` provides all of it. */
export interface MigrationDatabase {
  readMeta(key: string): Promise<unknown>;
  writeMeta(key: string, value: unknown): Promise<boolean>;
  countRecords(store: string): Promise<number>;
}

export interface LocalStorageMigration {
  appId: string;
  database: MigrationDatabase;
  /** The localStorage keys that hold the old data. They are removed after a verified copy. */
  keys: readonly string[];
  /**
   * Writes the old data into the database. `old` maps each key that exists to its raw text.
   * Rebuild every record from known fields (the app's sanitizers) and return how many records
   * each store should now hold, for example `{ log: 120, foods: 14 }`.
   */
  copy(old: Readonly<Record<string, string>>): Promise<Record<string, number>>;
  /** Defaults to `localStorage`. */
  storage?: Storage;
  /** Defaults to the browser's Web Locks. Pass `null` to run without a lock. */
  locks?: Pick<LockManager, 'request'> | null;
}

export type MigrationResult = 'already-done' | 'nothing-to-move' | 'moved' | 'failed';

export const MIGRATION_FLAG = 'migrated_v1';

function readOld(storage: Storage | undefined, keys: readonly string[]): Record<string, string> {
  const old: Record<string, string> = {};
  if (!storage) return old;
  for (const key of keys) {
    try {
      const raw = storage.getItem(key);
      if (raw !== null) old[key] = raw;
    } catch {
      // blocked storage holds nothing to move
    }
  }
  return old;
}

function removeOld(storage: Storage | undefined, keys: readonly string[]): void {
  if (!storage) return;
  for (const key of keys) {
    try {
      storage.removeItem(key);
    } catch {
      // a leftover key is cleaned up at the next start
    }
  }
}

function defaultStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

async function runMove(options: LocalStorageMigration, storage: Storage | undefined): Promise<MigrationResult> {
  const { database, keys } = options;
  if (await database.readMeta(MIGRATION_FLAG)) {
    removeOld(storage, keys);
    return 'already-done';
  }
  const old = readOld(storage, keys);
  if (Object.keys(old).length === 0) {
    return (await database.writeMeta(MIGRATION_FLAG, true)) ? 'nothing-to-move' : 'failed';
  }
  const expected = await options.copy(old);
  for (const [store, count] of Object.entries(expected)) {
    if ((await database.countRecords(store)) !== count) return 'failed';
  }
  if (!(await database.writeMeta(MIGRATION_FLAG, true))) return 'failed';
  removeOld(storage, keys);
  return 'moved';
}

/**
 * Runs the move once per device. Two tabs opening at the same time take turns (Web Locks), and
 * the second finds it already done. Never throws: a failure returns `'failed'` and keeps the old data.
 */
export async function migrateFromLocalStorage(options: LocalStorageMigration): Promise<MigrationResult> {
  const storage = options.storage ?? defaultStorage();
  const locks = options.locks === undefined ? (typeof navigator === 'undefined' ? null : (navigator.locks ?? null)) : options.locks;
  const run = async (): Promise<MigrationResult> => {
    try {
      return await runMove(options, storage);
    } catch {
      return 'failed';
    }
  };
  if (!locks) return run();
  try {
    return await locks.request(`${options.appId}_migrate`, run);
  } catch {
    return run();
  }
}

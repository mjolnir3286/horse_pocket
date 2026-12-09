import { diffEntries, entriesById, recordSignature } from './recordDiff.ts';
import { reportSaveResult } from './saveStatus.ts';

/**
 * An app's own IndexedDB database, written by us with no library.
 *
 * - One database per app, named `<appId>_data`. It never touches other databases on the site
 *   (Tesseract keeps its own `keyval-store`).
 * - One object store per collection. Records are keyed by id, so a save writes only the
 *   records that changed (see `core/recordDiff.ts`).
 * - Records come back in id order, not saved order. Sort after loading, or keep a position field.
 * - Load each store once at startup. The database remembers what it loaded and saved, and
 *   diffs every later save against that.
 * - Saves are queued, so they never overlap. If a store is saved again before its queued save
 *   starts, only the newest state is written.
 * - Every save reports success or failure to `reportSaveResult`, which drives the failed-save banner.
 */

const META_STORE = '_meta';
const PERSIST_ASKED = 'persist_asked';
const DOC_KEY = 'doc';

/** IndexedDB is missing or blocked (private browsing, a browser setting, a full disk). */
export class StorageUnavailableError extends Error {
  constructor(message = 'Browser storage is unavailable.') {
    super(message);
    this.name = 'StorageUnavailableError';
  }
}

export interface AppDatabaseOptions {
  /** The app's id and storage prefix, for example `shed`. */
  appId: string;
  /** Object store names. Add a name and raise `version` to add a store later. */
  stores: readonly string[];
  /** Defaults to 1. Raise it only when `stores` gains a name. */
  version?: number;
}

export interface SaveOptions {
  /** Don't report this save's result to the failed-save banner. */
  quiet?: boolean;
}

export function databaseName(appId: string): string {
  return `${appId}_data`;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export class AppDatabase {
  private readonly signatures = new Map<string, Map<string, string>>();
  private readonly loaded = new Set<string>();
  private readonly pending = new Map<string, { entries: Map<string, unknown>; quiet: boolean; promise: Promise<boolean> }>();
  private queue: Promise<unknown> = Promise.resolve();

  private readonly db: IDBDatabase;
  readonly stores: readonly string[];

  constructor(db: IDBDatabase, stores: readonly string[]) {
    this.db = db;
    this.stores = stores;
    // Another tab upgrading or deleting this database (for example Reset) must not be blocked by us.
    db.onversionchange = () => db.close();
  }

  private saved(store: string): Map<string, string> {
    let map = this.signatures.get(store);
    if (!map) {
      map = new Map();
      this.signatures.set(store, map);
    }
    return map;
  }

  private assertStore(store: string): void {
    if (!this.stores.includes(store)) throw new Error(`Unknown store: ${store}`);
  }

  /** Reads every record of a store, and remembers them so later saves write only the changes. */
  async loadCollection<T>(store: string): Promise<T[]> {
    this.assertStore(store);
    const tx = this.db.transaction(store, 'readonly');
    const os = tx.objectStore(store);
    const [keys, values] = await Promise.all([requestResult(os.getAllKeys()), requestResult(os.getAll())]);
    const map = this.saved(store);
    map.clear();
    keys.forEach((key, i) => map.set(String(key), recordSignature(values[i])));
    this.loaded.add(store);
    return values as T[];
  }

  /** Reads a document store's one record, or `undefined` if none is saved. */
  async loadDoc<T>(store: string): Promise<T | undefined> {
    this.assertStore(store);
    const value = (await requestResult(this.db.transaction(store, 'readonly').objectStore(store).get(DOC_KEY))) as T | undefined;
    const map = this.saved(store);
    map.clear();
    if (value !== undefined) map.set(DOC_KEY, recordSignature(value));
    this.loaded.add(store);
    return value;
  }

  /**
   * Saves the whole list. Only records that changed, appeared or vanished are written.
   * `options.quiet` keeps the result out of the failed-save banner, for optional data such as achievements (#49).
   */
  saveCollection<T>(store: string, items: readonly T[], getId: (item: T) => string, options?: SaveOptions): Promise<boolean> {
    return this.enqueue(store, entriesById(items, getId), options?.quiet === true);
  }

  /** Saves a document store's one record. Skips the write when nothing changed. Use a store for either `saveDoc` or `saveCollection`, not both. */
  saveDoc(store: string, value: unknown): Promise<boolean> {
    return this.enqueue(store, new Map([[DOC_KEY, value]]));
  }

  private enqueue(store: string, entries: Map<string, unknown>, quiet = false): Promise<boolean> {
    try {
      this.assertStore(store);
    } catch {
      if (!quiet) reportSaveResult(false);
      return Promise.resolve(false);
    }
    const waiting = this.pending.get(store);
    if (waiting) {
      waiting.entries = entries;
      return waiting.promise;
    }
    const job = { entries, quiet, promise: Promise.resolve(false) };
    job.promise = this.queue.then(() => {
      this.pending.delete(store);
      return this.write(store, job.entries, job.quiet);
    });
    this.queue = job.promise;
    this.pending.set(store, job);
    return job.promise;
  }

  private async write(store: string, entries: Map<string, unknown>, quiet: boolean): Promise<boolean> {
    let tx: IDBTransaction | undefined;
    try {
      const saved = this.saved(store);
      const changes = diffEntries(saved, entries);
      if (changes.puts.length > 0 || changes.deletes.length > 0) {
        tx = this.db.transaction(store, 'readwrite');
        const os = tx.objectStore(store);
        for (const { id, value } of changes.puts) os.put(value, id);
        for (const id of changes.deletes) os.delete(id);
        await transactionDone(tx);
        // Only now is the saved state known: a failed save is retried in full next time.
        for (const { id, signature } of changes.puts) saved.set(id, signature);
        for (const id of changes.deletes) saved.delete(id);
        if (this.loaded.has(store)) void this.requestPersistenceOnce();
      }
      if (!quiet) reportSaveResult(true);
      return true;
    } catch {
      try {
        tx?.abort(); // keep the write all-or-nothing
      } catch {
        // already finished
      }
      if (!quiet) reportSaveResult(false);
      return false;
    }
  }

  /** How many records a store holds right now. */
  async countRecords(store: string): Promise<number> {
    this.assertStore(store);
    return requestResult(this.db.transaction(store, 'readonly').objectStore(store).count());
  }

  /** Small internal values (such as the migration mark), kept apart from user data. */
  async readMeta(key: string): Promise<unknown> {
    return requestResult(this.db.transaction(META_STORE, 'readonly').objectStore(META_STORE).get(key));
  }

  async writeMeta(key: string, value: unknown): Promise<boolean> {
    try {
      const tx = this.db.transaction(META_STORE, 'readwrite');
      tx.objectStore(META_STORE).put(value, key);
      await transactionDone(tx);
      return true;
    } catch {
      return false;
    }
  }

  /** About how much text the app's saved records take, from what was loaded and saved. A gauge, not an exact size. */
  approxChars(): number {
    let total = 0;
    for (const map of this.signatures.values()) {
      for (const [id, signature] of map) total += id.length + signature.length;
    }
    return total;
  }

  /**
   * Asks the browser not to evict this site's storage. Asked once, after the first real change
   * the person saves, because Firefox shows a prompt for it. The answer is the browser's.
   */
  private async requestPersistenceOnce(): Promise<void> {
    try {
      if (!navigator.storage?.persist) return;
      if (await this.readMeta(PERSIST_ASKED)) return;
      if (!(await this.writeMeta(PERSIST_ASKED, true))) return;
      await navigator.storage.persist();
    } catch {
      // not supported, or blocked
    }
  }

  close(): void {
    this.db.close();
  }
}

/** Opens (creating if needed) the app's database. Rejects with `StorageUnavailableError`. */
export function openAppDatabase(options: AppDatabaseOptions): Promise<AppDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new StorageUnavailableError());
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(databaseName(options.appId), options.version ?? 1);
    } catch {
      reject(new StorageUnavailableError());
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of [META_STORE, ...options.stores]) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
      }
    };
    request.onsuccess = () => resolve(new AppDatabase(request.result, options.stores));
    request.onerror = () => reject(new StorageUnavailableError());
  });
}

/**
 * Deletes the app's database, for "Reset app data". Waits at most a few seconds, because another
 * open tab can hold the delete back. Never throws.
 */
export function deleteAppDatabase(appId: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, 3000);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    try {
      const request = indexedDB.deleteDatabase(databaseName(appId));
      request.onsuccess = done;
      request.onerror = done;
    } catch {
      done();
    }
  });
}

export interface StorageEstimate {
  /** Bytes the whole site uses, all Horse Pocket apps and their caches together. */
  usage: number;
  /** Bytes the browser allows the site. */
  quota: number;
}

/** Asks the browser how much storage the site uses. `null` where the browser can't say. */
export async function estimateStorage(): Promise<StorageEstimate | null> {
  try {
    if (!navigator.storage?.estimate) return null;
    const { usage, quota } = await navigator.storage.estimate();
    if (typeof usage !== 'number' || typeof quota !== 'number' || quota <= 0) return null;
    return { usage, quota };
  } catch {
    return null;
  }
}

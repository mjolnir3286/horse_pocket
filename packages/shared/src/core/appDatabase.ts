import { diffEntries, entriesById, fieldEntries, listEntries, listFromRecords, recordSignature } from './recordDiff.ts';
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
 * - After a save that wrote something, other open tabs of the same app hear about it
 *   (`onChangedElsewhere`), so they can reload instead of saving over it with a stale copy (#152).
 * - Store layout (#266): lists go in per-record stores (`saveList`), separate values such as
 *   settings in a field store (`saveFields`), one record per field. Avoid one big document.
 */

const META_STORE = '_meta';
const PERSIST_ASKED = 'persist_asked';
const DOC_KEY = 'doc';

/** IndexedDB is missing or blocked (private browsing, a browser setting, a full disk). */
export class StorageUnavailableError extends Error {
  constructor(message = 'Storage is unavailable.') {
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
  private readonly channel: BroadcastChannel | null = null;
  private readonly listeners = new Set<(stores: ReadonlySet<string>) => void>();
  private heard = new Set<string>();
  private heardTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly db: IDBDatabase;
  readonly stores: readonly string[];

  constructor(db: IDBDatabase, stores: readonly string[]) {
    this.db = db;
    this.stores = stores;
    // Another tab upgrading or deleting this database (for example Reset) must not be blocked by us.
    db.onversionchange = () => db.close();
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this.channel = new BroadcastChannel(db.name);
        this.channel.onmessage = (event: MessageEvent) => this.hear(event.data);
      }
    } catch {
      // no cross-tab notice; saves still work
    }
  }

  /** Collects other tabs' save notices for a moment, then tells the listeners once. */
  private hear(message: unknown): void {
    const store = (message as { store?: unknown } | null)?.store;
    if (typeof store !== 'string' || !this.stores.includes(store)) return;
    this.heard.add(store);
    if (this.heardTimer !== undefined) return;
    this.heardTimer = setTimeout(() => {
      const stores = this.heard;
      this.heard = new Set();
      this.heardTimer = undefined;
      for (const listener of this.listeners) listener(stores);
    }, 150);
  }

  /**
   * Calls `listener` when another tab of this app saved changes, with the stores it changed.
   * Reload those stores (`loadList`, `loadFields`, ...) and show the result, so this tab doesn't
   * save over the other tab's edit (#152). Returns a function that stops listening.
   */
  onChangedElsewhere(listener: (stores: ReadonlySet<string>) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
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

  /**
   * Reads a list saved with `saveList`, in the saved order. Remembers the records so later saves
   * write only the changes.
   */
  async loadList<T>(store: string): Promise<T[]> {
    const { keys, values } = await this.readAll(store);
    return listFromRecords<T>(keys, values);
  }

  /**
   * Saves an ordered list, one record per item, each holding its place. Only new, changed, moved or
   * removed items are written, so two tabs editing different items keep both edits.
   */
  saveList<T>(store: string, items: readonly T[], getId: (item: T) => string, options?: SaveOptions): Promise<boolean> {
    return this.enqueue(store, listEntries(items, getId), options?.quiet === true);
  }

  /** Reads a field store saved with `saveFields`: one value per field name. */
  async loadFields(store: string): Promise<Record<string, unknown>> {
    const { keys, values } = await this.readAll(store);
    const fields: Record<string, unknown> = {};
    keys.forEach((key, i) => {
      fields[key] = values[i];
    });
    return fields;
  }

  /** Saves separate values (settings, counters) one record per field. Only changed fields are written. */
  saveFields(store: string, fields: Readonly<Record<string, unknown>>): Promise<boolean> {
    return this.enqueue(store, fieldEntries(fields));
  }

  private async readAll(store: string): Promise<{ keys: string[]; values: unknown[] }> {
    this.assertStore(store);
    const tx = this.db.transaction(store, 'readonly');
    const os = tx.objectStore(store);
    const [rawKeys, values] = await Promise.all([requestResult(os.getAllKeys()), requestResult(os.getAll())]);
    const keys = rawKeys.map((key) => String(key));
    const map = this.saved(store);
    map.clear();
    keys.forEach((key, i) => map.set(key, recordSignature(values[i])));
    this.loaded.add(store);
    return { keys, values };
  }

  /** Every record of a store as saved, by key. For checks such as a migration's; doesn't change what later saves diff against. */
  async readEntries(store: string): Promise<Map<string, unknown>> {
    this.assertStore(store);
    const os = this.db.transaction(store, 'readonly').objectStore(store);
    const [keys, values] = await Promise.all([requestResult(os.getAllKeys()), requestResult(os.getAll())]);
    return new Map(keys.map((key, i) => [String(key), values[i]]));
  }

  /** Reads a document store's one record without remembering it. For migrations. */
  async readDoc(store: string): Promise<unknown> {
    this.assertStore(store);
    return requestResult(this.db.transaction(store, 'readonly').objectStore(store).get(DOC_KEY));
  }

  /**
   * Empties the given stores and writes the given records, all in one transaction: either all of it
   * is saved or none. For migrations only (see `splitDocStore`).
   */
  async replaceStores(contents: ReadonlyMap<string, ReadonlyMap<string, unknown>>): Promise<void> {
    const names = [...contents.keys()];
    names.forEach((name) => this.assertStore(name));
    if (names.length === 0) return;
    const tx = this.db.transaction(names, 'readwrite');
    try {
      for (const [name, entries] of contents) {
        const os = tx.objectStore(name);
        os.clear();
        for (const [id, value] of entries) os.put(value, id);
      }
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // already finished
      }
      throw error;
    }
    await transactionDone(tx);
    for (const [name, entries] of contents) {
      const map = this.saved(name);
      map.clear();
      for (const [id, value] of entries) map.set(id, recordSignature(value));
    }
  }

  /** Deletes a document store's one record. For removing an old document after a verified migration. */
  async deleteDoc(store: string): Promise<boolean> {
    try {
      this.assertStore(store);
      const tx = this.db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(DOC_KEY);
      await transactionDone(tx);
      this.saved(store).clear();
      return true;
    } catch {
      return false;
    }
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
        try {
          this.channel?.postMessage({ store });
        } catch {
          // other tabs reload at their next start
        }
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
    clearTimeout(this.heardTimer);
    this.channel?.close();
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

/**
 * One-time move of an app's data from one big document into per-record stores (#266, #152).
 *
 * Order matters, so a crash or a failed step loses nothing:
 *   1. build the new records from the old document (the app's `split`),
 *   2. write them all in one transaction (all or nothing; the new stores are emptied first, so a retry is safe),
 *   3. read them back and check they match exactly, then run the app's own `check`,
 *   4. record the move as done in the database,
 *   5. only then delete the old document.
 * If any step before 4 fails, the old document stays and the move is tried again at the next start.
 * Two tabs starting at once take turns (Web Locks); the second finds the move done.
 */
import { sameEntries } from './recordDiff.ts';

/** What the move needs from the database. `AppDatabase` provides all of it. */
export interface SplitDatabase {
  readMeta(key: string): Promise<unknown>;
  writeMeta(key: string, value: unknown): Promise<boolean>;
  readDoc(store: string): Promise<unknown>;
  readEntries(store: string): Promise<Map<string, unknown>>;
  replaceStores(contents: ReadonlyMap<string, ReadonlyMap<string, unknown>>): Promise<void>;
  deleteDoc(store: string): Promise<boolean>;
}

export interface DocSplit {
  appId: string;
  database: SplitDatabase;
  /** The old document store. Keep it in the app's store list, so it can still be read. */
  from: string;
  /**
   * Builds the new stores' records from the old document, with the same helpers the app saves with
   * (`listEntries`, `fieldEntries`). Rebuild from known fields (the app's sanitizer). Return `null` when
   * the old document isn't usable: the move is then marked done and the old document is left in place.
   */
  split(old: unknown): Map<string, Map<string, unknown>> | null;
  /** The app's own check after the records are verified, for example "loading gives the same data". */
  check?(old: unknown): Promise<boolean>;
  /** Meta key for the done mark. Defaults to `split_v1`. */
  mark?: string;
  /** Defaults to the browser's Web Locks. Pass `null` to run without a lock. */
  locks?: Pick<LockManager, 'request'> | null;
}

export type DocSplitResult = 'already-done' | 'nothing-to-move' | 'moved' | 'unusable' | 'failed';

export const SPLIT_FLAG = 'split_v1';

async function runSplit(options: DocSplit): Promise<DocSplitResult> {
  const { database, from } = options;
  const mark = options.mark ?? SPLIT_FLAG;
  const done = await database.readMeta(mark);
  if (done) {
    // A verified move whose cleanup didn't finish. Safe to remove now.
    if (done !== 'unusable' && (await database.readDoc(from)) !== undefined) await database.deleteDoc(from);
    return 'already-done';
  }
  const old = await database.readDoc(from);
  if (old === undefined) return (await database.writeMeta(mark, new Date().toISOString())) ? 'nothing-to-move' : 'failed';
  const contents = options.split(old);
  if (!contents) return (await database.writeMeta(mark, 'unusable')) ? 'unusable' : 'failed';
  await database.replaceStores(contents);
  for (const [store, expected] of contents) {
    if (!sameEntries(expected, await database.readEntries(store))) return 'failed';
  }
  if (options.check && !(await options.check(old))) return 'failed';
  if (!(await database.writeMeta(mark, new Date().toISOString()))) return 'failed';
  await database.deleteDoc(from);
  return 'moved';
}

/**
 * Runs the move once per device. Never throws: a failure returns `'failed'` and keeps the old document.
 * Don't start the app on the new stores after `'failed'`; show the can't-open screen, so a retry can't
 * overwrite new edits.
 */
export async function splitDocStore(options: DocSplit): Promise<DocSplitResult> {
  const locks = options.locks === undefined ? (typeof navigator === 'undefined' ? null : (navigator.locks ?? null)) : options.locks;
  const run = async (): Promise<DocSplitResult> => {
    try {
      return await runSplit(options);
    } catch {
      return 'failed';
    }
  };
  if (!locks) return run();
  try {
    return await locks.request(`${options.appId}_split`, run);
  } catch {
    return run();
  }
}

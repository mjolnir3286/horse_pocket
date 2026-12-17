/**
 * Works out which records changed between the last saved state and the next one, so an app
 * that holds thousands of records writes only the few that changed. Pure: no browser APIs.
 *
 * A record's signature is its JSON text. Two records with the same fields in a different
 * order count as different, which only costs one extra write.
 */

export interface RecordChanges<T> {
  /** Records to write: new, or different from the saved copy. */
  puts: { id: string; value: T; signature: string }[];
  /** Ids that were saved before and are gone now. */
  deletes: string[];
}

/** Signatures of what is saved, by record id. */
export type SavedSignatures = ReadonlyMap<string, string>;

export function recordSignature(value: unknown): string {
  return JSON.stringify(value);
}

/** Turns a list into id-keyed entries. If two records share an id, the later one wins. */
export function entriesById<T>(items: readonly T[], getId: (item: T) => string): Map<string, T> {
  const entries = new Map<string, T>();
  for (const item of items) entries.set(getId(item), item);
  return entries;
}

export function diffEntries<T>(saved: SavedSignatures, next: ReadonlyMap<string, T>): RecordChanges<T> {
  const changes: RecordChanges<T> = { puts: [], deletes: [] };
  for (const [id, value] of next) {
    const signature = recordSignature(value);
    if (saved.get(id) !== signature) changes.puts.push({ id, value, signature });
  }
  for (const id of saved.keys()) {
    if (!next.has(id)) changes.deletes.push(id);
  }
  return changes;
}

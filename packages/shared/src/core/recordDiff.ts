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

/** A list record as saved by `saveList`: the item plus its place in the list. */
export interface ListRecord<T> {
  position: number;
  value: T;
}

/** Turns an ordered list into id-keyed records that remember their place. */
export function listEntries<T>(items: readonly T[], getId: (item: T) => string): Map<string, ListRecord<T>> {
  const entries = new Map<string, ListRecord<T>>();
  items.forEach((value, position) => entries.set(getId(value), { position, value }));
  return entries;
}

/**
 * Rebuilds the list from saved records: by place, then by id when two tabs added at the same place.
 * Records that aren't list records are skipped.
 */
export function listFromRecords<T>(keys: readonly string[], records: readonly unknown[]): T[] {
  const rows: { key: string; position: number; value: T }[] = [];
  records.forEach((record, i) => {
    if (typeof record !== 'object' || record === null || !('value' in record)) return;
    const position = (record as { position?: unknown }).position;
    rows.push({ key: keys[i], position: typeof position === 'number' && Number.isFinite(position) ? position : Number.MAX_SAFE_INTEGER, value: (record as { value: T }).value });
  });
  rows.sort((a, b) => a.position - b.position || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return rows.map((r) => r.value);
}

/** One record per field, for a store of separate values (settings, counters). `undefined` fields are left out. */
export function fieldEntries(fields: Readonly<Record<string, unknown>>): Map<string, unknown> {
  const entries = new Map<string, unknown>();
  for (const [key, value] of Object.entries(fields)) if (value !== undefined) entries.set(key, value);
  return entries;
}

/** True when the stored records are exactly the expected ones. */
export function sameEntries(expected: ReadonlyMap<string, unknown>, actual: ReadonlyMap<string, unknown>): boolean {
  if (expected.size !== actual.size) return false;
  for (const [id, value] of expected) {
    if (!actual.has(id) || recordSignature(actual.get(id)) !== recordSignature(value)) return false;
  }
  return true;
}

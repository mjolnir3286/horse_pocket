/**
 * Stall's store layout (#266): events one record each, in their saved order. Pure TypeScript, so
 * `node --test` can run it.
 *
 * Stall 0.2.x saved the events as one document in the `data` store. The first start of this version
 * moves it with `splitDocStore` (see App.tsx), which deletes the old document only after the new
 * records are read back and checked.
 */
import { EMPTY_DATA, sanitizeData, type AppData } from './data.ts';

export const EVENTS_STORE = 'events';

/** IndexedDB version of `stall_data`. 1: data. 2: plus alerts. 3: plus events. */
export const DB_VERSION = 3;

/** The records the events store holds for this data. Must match what App.tsx saves. */
export function splitData(data: AppData): Map<string, Map<string, unknown>> {
  return new Map([[EVENTS_STORE, new Map<string, unknown>(data.events.map((value, position) => [value.id, { position, value }]))]]);
}

/** Rebuilds the data from the loaded events. */
export function joinData(events: unknown[]): AppData {
  return sanitizeData({ events }) ?? EMPTY_DATA;
}

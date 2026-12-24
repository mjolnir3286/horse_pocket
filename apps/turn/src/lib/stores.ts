/**
 * Turn's store layout (#266): saved lists one record each, and the separate values (the wheel,
 * recent entries, settings, d20 counters, d100 Slot stats) in a field store. Pure TypeScript, so `node --test` can run it.
 *
 * Turn 0.4.x and earlier saved everything as one document in the `data` store. The first start of
 * this version moves it with `splitDocStore` (see App.tsx), which deletes the old document only
 * after the new records are read back and checked.
 */
import { sanitizeData, starterData, type AppData } from './data.ts';

export const STORES = {
  lists: 'lists',
  /** `wheel`, `recent`, `settings`, `d20Crits` and `slotStats`, one record each. */
  fields: 'fields',
} as const;

/** IndexedDB version of `turn_data`. 1: data. 2: plus achievements. 3: plus the per-record stores. */
export const DB_VERSION = 3;

/** The records each store holds for this data. Must match what App.tsx saves. */
export function splitData(data: AppData): Map<string, Map<string, unknown>> {
  return new Map<string, Map<string, unknown>>([
    [STORES.lists, new Map(data.lists.map((value, position) => [value.id, { position, value }]))],
    [STORES.fields, new Map<string, unknown>(Object.entries(dataFields(data)))],
  ]);
}

/** The field store's values. */
export function dataFields(data: AppData): Record<string, unknown> {
  return { wheel: data.wheel, recent: data.recent, settings: data.settings, d20Crits: data.d20Crits, slotStats: data.slotStats };
}

/** Rebuilds the data from the loaded stores. Nothing saved yet (first visit, after Reset) gives the starter lists (#246). */
export function joinData(lists: unknown[], fields: Record<string, unknown>): AppData {
  if (lists.length === 0 && Object.keys(fields).length === 0) return starterData();
  return sanitizeData({ ...fields, lists }) ?? starterData();
}

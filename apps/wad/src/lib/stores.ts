/**
 * Wad's store layout (#266): each list one record per row, and the separate values in a field store.
 * Pure TypeScript with no browser or `@hp/shared` imports, so `node --test` can run it.
 *
 * Wad 0.5.x and earlier saved everything as one document in the `data` store. The first start of
 * this version moves it with `splitDocStore` (see App.tsx), which deletes the old document only
 * after the new records are read back and checked.
 */
import { emptyData, sanitizeData, type AppData } from './data.ts';

export const STORES = {
  income: 'income',
  taxes: 'taxes',
  expenses: 'expenses',
  /** `timeframe` and `plan`, one record each. */
  fields: 'fields',
} as const;

/** IndexedDB version of `wad_data`. 1: data. 2: plus achievements. 3: plus the per-record stores. */
export const DATABASE_VERSION = 3;

export const LIST_STORES = [STORES.income, STORES.taxes, STORES.expenses] as const;

interface ListRecord {
  position: number;
  value: unknown;
}

const byId = (row: { id: string }) => row.id;

function listEntries<T extends { id: string }>(rows: readonly T[]): Map<string, ListRecord> {
  return new Map(rows.map((value, position) => [byId(value), { position, value }]));
}

/** The records each store holds for this data. Must match what `saveData` writes. */
export function splitData(data: AppData): Map<string, Map<string, unknown>> {
  return new Map<string, Map<string, unknown>>([
    [STORES.income, listEntries(data.incomeRows)],
    [STORES.taxes, listEntries(data.taxes)],
    [STORES.expenses, listEntries(data.expenses)],
    [STORES.fields, new Map<string, unknown>([['timeframe', data.timeframe], ['plan', data.plan]])],
  ]);
}

export interface StoredParts {
  incomeRows: unknown[];
  taxes: unknown[];
  expenses: unknown[];
  fields: Record<string, unknown>;
}

/** Rebuilds the data from the loaded stores. Nothing saved yet (first start, after Reset) gives the starting data. */
export function joinData(parts: StoredParts): AppData {
  const nothing = parts.incomeRows.length === 0 && parts.taxes.length === 0 && parts.expenses.length === 0 && Object.keys(parts.fields).length === 0;
  if (nothing) return emptyData();
  return sanitizeData({ ...parts.fields, incomeRows: parts.incomeRows, taxes: parts.taxes, expenses: parts.expenses }) ?? emptyData();
}

/**
 * Local header-search helpers for Shed's History, Plan, and saved-food lists.
 * Only type imports from `@hp/shared`, so `node --test` can run this file.
 */
import type { ListQuery } from '@hp/shared';
import type { FoodItem } from './storage.ts';

/** Match a food, log entry, or plan item by its name. */
export function foodNameText(item: { name: string }): readonly (string | null | undefined)[] {
  return [item.name];
}

/** Filter a day's logged or planned foods by name. Keeps the list's existing order. */
export function byNameQuery<T extends { name: string }>(query: string): ListQuery<T> {
  return { query, textOf: foodNameText };
}

/** Saved foods: filter by name, then most recently used first (same order as the old Add-tab list). */
export function savedFoodsQuery(query: string): ListQuery<FoodItem> {
  return {
    query,
    textOf: foodNameText,
    compare: (a, b) => (a.lastUsedAt < b.lastUsedAt ? 1 : a.lastUsedAt > b.lastUsedAt ? -1 : 0),
  };
}
